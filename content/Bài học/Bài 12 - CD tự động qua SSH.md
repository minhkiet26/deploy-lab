---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 12: CD tự động qua SSH

> [!abstract] Mục tiêu bài
> Giao cho pipeline đúng chuỗi lệnh bạn đã gõ tay ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]: sau khi merge, job deploy SSH vào VPS bằng một khóa **chỉ được chạy đúng một lệnh**, script trên VPS kéo đúng hai digest, backup, migrate, thay container, kiểm tra, rồi ghi lại "production đang chạy cái gì". Dùng **GitHub Environments** để production cần người duyệt và chặn hai lần deploy chồng nhau.
> **Thời gian:** khoảng 90 phút · **Cần:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]], VPS đã chạy từ [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Kể thứ tự lệnh deploy bạn đã gõ ở Bài 11, từ `pull` tới kiểm tra label.
> 2. Vì sao token GHCR trên VPS chỉ có `read:packages`?
> 3. Nginx host chia đường thế nào giữa `api` và `web`?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Hành vi Environments và `concurrency` theo GitHub Docs được dẫn link (đối chiếu 09/12/2026). Script deploy rút gọn từ `deploy-release.sh` trong bộ `deploy-playbook` của bạn; **chưa chạy** trên VPS thật.

## Vấn đề mở đầu

Cách nhanh nhất để "có CD": bỏ khóa SSH quyền `sudo` vào GitHub Secrets, workflow SSH vào chạy một loạt lệnh tùy ý. Chạy được. Nhưng: ai lấy được secret đó là có **toàn quyền VPS**; hai lần push liên tiếp làm hai lần deploy chồng nhau; và không ai trả lời được "production đang chạy commit nào". Image theo digest bạn đã có từ [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]; bài này lo phần **ai được ra lệnh cho VPS, và ra lệnh gì**.

---

## Phần 1. Hai khóa SSH, hai mục đích

| Khóa | Ai giữ khóa riêng | Được làm gì trên VPS |
|---|---|---|
| Khóa quản trị của bạn | Laptop (có passphrase) | Mọi thứ qua `sudo` |
| **Khóa CI** | GitHub Environment secret | **Chỉ** chạy lệnh deploy |

Giới hạn khóa CI ngay trong `authorized_keys` của user `deploy`:

```text
restrict,command="/usr/local/sbin/ondo-deploy-wrapper" ssh-ed25519 AAAA... ondo-ci
```

- `restrict` tắt forwarding, PTY... `command=` buộc mọi kết nối bằng khóa này chạy **đúng** wrapper, bất kể client gửi lệnh gì. Lệnh client gửi nằm trong biến `SSH_ORIGINAL_COMMAND` **[Chính thức]** ([sshd: AUTHORIZED_KEYS FILE FORMAT](https://manpages.ubuntu.com/manpages/noble/man8/sshd.8.html)).
- Wrapper **kiểm tra chặt** tham số (SHA 40 ký tự hex, hai digest `sha256:` + 64 hex) rồi mới gọi script deploy bằng `sudo`, qua `sudoers` chỉ cho phép đúng đường dẫn đó.

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-deploy-wrapper  (root:root 755)
set -Eeuo pipefail
read -r sha api web extra <<< "${SSH_ORIGINAL_COMMAND:-}"
[[ -z ${extra:-} && $sha =~ ^[0-9a-f]{40}$ && $api =~ ^sha256:[0-9a-f]{64}$ && $web =~ ^sha256:[0-9a-f]{64}$ ]] \
  || { echo 'Usage: SHA API_DIGEST WEB_DIGEST' >&2; exit 1; }
exec sudo -n /usr/local/sbin/ondo-production-deploy "$sha" "$api" "$web"
```

```text
# /etc/sudoers.d/ondo-deploy  (sửa bằng: sudo visudo -f /etc/sudoers.d/ondo-deploy)
deploy ALL=(root) NOPASSWD: /usr/local/sbin/ondo-production-deploy
```

Lộ khóa CI thì kẻ xấu chỉ deploy được **một image có digest hợp lệ từ registry của bạn**, không mở được shell.

`known_hosts` của VPS là variable của workflow, để runner **kiểm tra host key** thay vì tắt `StrictHostKeyChecking`.

## Phần 2. Script deploy trên VPS: các pha

Chính là chuỗi lệnh của [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 3. Kéo image và khởi động đúng thứ tự|Bài 11 Phần 3]], thêm backup, khóa và ghi lịch sử. Rút gọn từ `deploy-release.sh` ([[Phụ lục - Bộ mẫu deploy-playbook|Phụ lục]] có bản đầy đủ):

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-production-deploy  (root:root 755)
set -Eeuo pipefail
sha=$1 api_digest=$2 web_digest=$3
[[ $sha =~ ^[0-9a-f]{40}$ && $api_digest =~ ^sha256:[0-9a-f]{64}$ && $web_digest =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1

cd /opt/ondo-shop/run
exec 9>/var/lock/ondo-deploy.lock
flock -n 9 || { echo 'Another deployment holds the lock'; exit 1; }

prefix=ghcr.io/owner/ondo-shop
export API_IMAGE="$prefix-api@$api_digest" WEB_IMAGE="$prefix-web@$web_digest"
dc() { sudo -u deploy docker compose --env-file .env -f compose.yaml "$@"; }

phase=prepare;   dc config --quiet; dc pull api web; dc up -d --wait db
phase=backup;    f="/var/backups/ondo-shop/$(date -u +%Y%m%dT%H%M%SZ)-$sha.dump"
                 dc exec -T db pg_dump -U postgres -d ondo_shop -Fc > "$f"
                 dc exec -T db pg_restore --list < "$f" > /dev/null
phase=migration; dc run --rm migrate
phase=rollout;   dc up -d --no-deps api web
phase=verify;    ok=false
                 for i in $(seq 1 30); do
                   curl -fsS http://127.0.0.1:8080/health/ready >/dev/null && curl -fsS http://127.0.0.1:8081/ >/dev/null && { ok=true; break; }
                   sleep 3
                 done
                 [[ $ok == true ]]
                 actual=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$(dc ps -q api)")
                 [[ $actual == "$sha" ]]
phase=record;    sed -i "s|^API_IMAGE=.*|API_IMAGE=$API_IMAGE|; s|^WEB_IMAGE=.*|WEB_IMAGE=$WEB_IMAGE|" .env
                 cp -f current-release.json previous-release.json 2>/dev/null || true
                 printf '{"sha":"%s","api_digest":"%s","web_digest":"%s"}\n' "$sha" "$api_digest" "$web_digest" > current-release.json
                 echo "$(date -u +%FT%TZ) success $sha" >> deploy-history.log
```

| Pha | Lỗi ở đây nghĩa là |
|---|---|
| prepare | Cấu hình hoặc registry có vấn đề; production **chưa bị đụng** |
| backup | Không có điểm khôi phục → **dừng**, không migrate |
| migration | Schema có thể đã đổi một phần → xem DB **trước khi** thử lại |
| rollout / verify | App mới không lên đúng → cân nhắc rollback app ([[Bài 13 - Rollback, backup và khôi phục\|Bài 13]]) |
| record | Chỉ chạy khi mọi thứ đã đúng |

- Digest mới chỉ được ghi vào `.env` **sau khi** kiểm tra xong. Deploy lỗi giữa chừng thì `.env` vẫn trỏ bản cũ, nên một lần `docker compose up -d` bằng tay sẽ đưa về bản đang tốt.
- `dc` chạy Compose bằng user `deploy`, để dùng thông tin đăng nhập GHCR đã lưu ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR|Bài 6]].
- `flock` chặn hai lần deploy chạy cùng lúc trên VPS. `current-release.json` + `deploy-history.log` trả lời "đang chạy gì, ai deploy lúc nào".

## Phần 3. Job deploy và Environments

Thêm vào `ci.yml` của [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]:

```yaml
  deploy-production:
    needs: publish
    runs-on: ubuntu-latest
    environment:
      name: production
      url: https://shop.example.com
    concurrency:
      group: deploy-production
      cancel-in-progress: false
    steps:
      - name: Deploy over SSH
        env:
          SSH_KEY: ${{ secrets.DEPLOY_SSH_KEY }}
          KNOWN_HOSTS: ${{ vars.VPS_KNOWN_HOSTS }}
        run: |
          install -m 700 -d ~/.ssh
          printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
          printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
          ssh -o BatchMode=yes -o StrictHostKeyChecking=yes deploy@${{ vars.VPS_HOST }} \
            "${{ github.sha }} ${{ needs.publish.outputs.api_digest }} ${{ needs.publish.outputs.web_digest }}"
      - name: Smoke test from the Internet
        run: curl -fsS "https://shop.example.com/api/v1/product?Paginator.PageSize=1"
```

- **Environment** `production` giữ secret riêng và có **required reviewers**: job dừng chờ người duyệt **[Chính thức]** ([Managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)). Với repo **riêng tư**, required reviewers phụ thuộc gói GitHub của bạn; kiểm tra trước. Bỏ reviewer thì thành Continuous Deployment.
- `concurrency` với `cancel-in-progress: false`: tối đa **một** đang chạy và **một** đang chờ trong nhóm; lần mới hơn **thay thế** lần đang chờ cũ (không phải hàng đợi) **[Chính thức]** ([Control concurrency](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs)). Deploy **không** dùng `cancel-in-progress: true`: hủy giữa pha migration là tình huống tệ nhất.
- Bước cuối kiểm tra **từ Internet**, không chỉ trên VPS: DNS, TLS, Nginx cũng nằm trên đường đi.

### Staging: có cần không?

Phần này để hiểu, không có lab riêng. **Staging** là bản sao của production, nhận **đúng digest** sẽ lên production, để bạn thử trước khi khách thấy. Pipeline: `publish` → `deploy-staging` (tự động) → kiểm tra → `deploy-production` (có người duyệt). Job staging giống hệt job production, chỉ khác environment `staging`, host và secret.

| Cách | Chi phí | Rủi ro |
|---|---|---|
| Không có staging | 0 | Lỗi chỉ lộ ra trên production; bù lại bằng rollback nhanh và backup trước migration |
| Staging **cùng VPS** (thư mục, project Compose, subnet, cổng và tên miền con khác) | Thêm RAM cho một bộ api/web/db | Staging ăn RAM hoặc ổ đầy là production ảnh hưởng; nhầm `.env` là trỏ vào DB thật |
| Staging **VPS riêng** | Thêm một VPS | Cách ly thật; tốn tiền và công cập nhật hai máy |

Những điều bắt buộc nếu làm staging **[Đề xuất]**:

- **Database riêng**, không bao giờ trỏ vào DB production. Dữ liệu thử là dữ liệu giả hoặc bản sao **đã xóa thông tin cá nhân**.
- **Secret riêng**: JWT key, key Groq, key gửi email, khóa CI khác production. Lộ staging không được lộ production.
- **Không gửi email thật cho khách**: dùng hộp thư thử của dịch vụ gửi email, hoặc chỉ cho phép gửi tới địa chỉ của bạn.
- Chặn công cụ tìm kiếm và người lạ: basic auth trên Nginx hoặc chỉ mở cho IP của bạn.

Khi nào đáng làm: khi migration bắt đầu phức tạp, khi có nhiều người cùng merge, hoặc khi một lần lỗi trên production đắt hơn tiền một VPS. Với Ondo-Shop lúc mới lên, **chưa cần**: rollback ở [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] và backup ở [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] là lưới an toàn đủ dùng.

## Tóm tắt nhớ nhanh

- Pipeline chạy đúng chuỗi lệnh Bài 11; bạn không còn SSH để deploy.
- Khóa CI: `restrict,command=` → wrapper kiểm tra tham số → sudoers đúng một script.
- Script chia pha; backup lỗi thì không migrate; migrate lỗi thì không rollout.
- Digest mới chỉ vào `.env` sau khi kiểm tra xong.
- `flock` trên VPS + `concurrency` không hủy giữa chừng trên GitHub.
- Environment production có reviewer; smoke test từ Internet; ghi `current-release.json`.

## Nguồn chính nên đọc
- [Managing environments for deployment](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)
- [Control the concurrency of workflows and jobs](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs)

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: job deploy đỏ thì tìm dòng `DEPLOY FAILED in phase: ...` trong log. Kết nối SSH bị từ chối thì trên VPS chạy `sudo journalctl -u ssh --since "10 min ago"`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Job deploy gửi `SHA DIGEST_API DIGEST_WEB` qua SSH. Ai quyết định lệnh thật sự chạy trên VPS?
> - A. Chuỗi lệnh mà job deploy gửi lên VPS
> - B. Wrapper khai báo trong `command=` của khóa
> - C. Shell mặc định của tài khoản `deploy`
> - D. File workflow `ci.yml` nằm trong repo
>
> > [!success]- Đáp án: B
> > Chuỗi gửi lên chỉ là dữ liệu trong `SSH_ORIGINAL_COMMAND`; wrapper kiểm tra rồi mới gọi script.

> [!question] 2. Khóa CI có `command="/usr/local/sbin/ondo-deploy-wrapper"`. Kẻ lấy được khóa chạy `ssh deploy@vps "rm -rf /"`. Chuyện gì xảy ra?
> - A. Lệnh `rm -rf /` chạy với quyền của `deploy`
> - B. Lệnh chạy với quyền root nhờ cấu hình sudoers
> - C. SSH từ chối kết nối vì lệnh có ký tự nguy hiểm
> - D. Wrapper chạy, thấy tham số sai định dạng và từ chối
>
> > [!success]- Đáp án: D
> > `command=` buộc chạy wrapper; chuỗi `rm -rf /` không khớp định dạng SHA/digest.

> [!question] 3. Pha `backup` của script deploy thất bại. Script nên làm gì?
> - A. Bỏ qua backup và chạy migration tiếp
> - B. Dừng hẳn, không migrate, không rollout
> - C. Xóa volume và khởi tạo lại database
> - D. Rollback image về bản trước rồi thử lại
>
> > [!success]- Đáp án: B
> > Không có điểm khôi phục thì không được đụng schema. Production lúc này chưa thay đổi.

> [!question] 4. Ba lần push vào `main` liên tiếp; deploy production dùng `concurrency` với `cancel-in-progress: false`. Lần thứ hai đang chờ khi lần thứ ba tới. Kết quả?
> - A. Cả ba chạy tuần tự theo thứ tự push
> - B. Lần một bị hủy để lần ba chạy ngay
> - C. Lần ba thay lần hai trong trạng thái chờ
> - D. Lần ba bị từ chối vì đã có lần chờ
>
> > [!success]- Đáp án: C
> > Mặc định mỗi nhóm có tối đa một đang chạy và một đang chờ; lần chờ mới hơn thay lần cũ.

> [!question] 5. Deploy lỗi ở pha `verify`. Vì sao `.env` trên VPS vẫn trỏ digest cũ?
> - A. Vì digest mới chỉ được ghi ở pha `record`
> - B. Vì Docker tự hoàn tác `.env` khi container lỗi
> - C. Vì GitHub gửi lại digest cũ khi job thất bại
> - D. Vì `.env` chỉ đọc được, script không sửa được
>
> > [!success]- Đáp án: A
> > Ghi sau cùng nên lỗi giữa chừng không làm "bản tốt" bị quên; `up -d` bằng tay đưa về bản cũ.

## Thực hành

Phần thực hành chính là [[Lab 4 - CD tự động và diễn tập rollback]].

### Bài tập 1: Đọc script thật
Mở `deploy-release.sh` trong [[Phụ lục - Bộ mẫu deploy-playbook|Phụ lục]]. Chỉ ra: dòng kiểm tra tham số, dòng `flock`, các `phase=`, chỗ ghi `previous-release.json`. So với script rút gọn ở Phần 2: bản gốc có thêm gì?

### Bài tập 2: Đối chiếu với Bài 11
Đặt lệnh bạn gõ ở Bài 11 cạnh script Phần 2. Đánh dấu dòng nào giống hệt, dòng nào được thêm, và vì sao thêm.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Vẽ được đường đi: merge → CI → GHCR → (duyệt) → SSH wrapper → script → `current-release.json`.
> - [ ] Nói được pha nào lỗi thì production còn nguyên, pha nào thì không.
> - [ ] Giải thích vì sao khóa CI lộ ra vẫn không mở được shell.

## Liên quan
- Bài trước: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · Thực hành: [[Lab 4 - CD tự động và diễn tập rollback]] · Tiếp theo: [[Bài 13 - Rollback, backup và khôi phục]]
- Khái niệm: [[Release]] · [[Continuous Delivery]] · [[SSH key]] · [[Tag và digest]]
- [[00 - Mục lục]]
