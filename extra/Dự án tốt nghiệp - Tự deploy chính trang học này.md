---
tags: [devops]
loai: dự án
status: chưa học
---

# Dự án tốt nghiệp: Tự deploy chính trang học này

> [!abstract] Bạn sẽ làm gì
> Đưa **chính website bạn đang đọc** lên `https://learn.TEN_MIEN` theo đúng quy trình của khóa: CI kiểm tra mỗi PR, merge xong thì image lên GHCR, VPS chỉ **kéo image theo digest**, deploy tự động qua SSH với khóa chỉ chạy được một lệnh, và bạn đã **diễn tập rollback** ít nhất một lần.
>
> **Học sau:** [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] · **Cần:** VPS đã chuẩn bị ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], một tên miền, tài khoản GitHub · **Thời gian:** 2–3 buổi

> [!question] Vì sao lại deploy trang học, không làm thẳng Ondo-Shop?
> Trang này chỉ có **một image, không database, không bí mật của ứng dụng**. Mọi phần khó của Ondo-Shop (migration, backup, `ondo_app`, AI) được gỡ ra, chỉ còn lại **đường ống**: build → registry → VPS → HTTPS → CD → rollback. Bạn đi hết đường ống một lần ở nơi sai cũng không mất dữ liệu ai, rồi mới lắp phần khó vào ở Mốc 6.

## Sơ đồ mục tiêu

```mermaid
flowchart LR
    Dev["git push / PR"] --> CI["GitHub Actions<br/>build + check"]
    CI -->|"merge main"| GHCR[("GHCR<br/>deploy-lab@sha256")]
    CI -->|"SSH khóa CI<br/>command= wrapper"| W["wrapper + script deploy<br/>trên VPS"]
    W -->|"pull theo digest"| GHCR
    W --> C["container web<br/>127.0.0.1:8090"]
    U["Trình duyệt"] -->|"HTTPS 443"| N["Nginx host<br/>+ Let's Encrypt"]
    N --> C
```

## Mốc 0: Đọc hiểu repo trước khi chạy gì

Repo của trang này đã có sẵn phần **đóng gói** và **CI**. Phần **CD** là việc của bạn.

| File | Vai trò | Ứng với |
|---|---|---|
| `Dockerfile` | Giai đoạn `build` (Node) sinh `dist/`, giai đoạn `final` chỉ có Nginx + file tĩnh, ghi `release.json` chứa SHA | [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core\|Bài 1]], [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| `.dockerignore` | Không gửi `node_modules`, `dist`, `.git` vào build context | [[Build context]] |
| `deploy/web.conf` | Nginx **trong** container: chỉ phục vụ file tĩnh | [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| `deploy/compose.yaml` | Compose trên VPS, image theo `WEB_IMAGE` trong `.env`, chỉ bind `127.0.0.1:8090` | [[Bài 3 - Docker Compose và vòng đời container\|Bài 3]], [[Port publish]] |
| `deploy/host-nginx.conf` | Nginx **trên host**: tên miền → `127.0.0.1:8090`, Certbot thêm HTTPS | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] |
| `.github/workflows/ci.yml` | `build` (mọi PR) → `publish` (chỉ khi push `main`) đẩy image, xuất digest | [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| `scripts/check.mjs` | Cổng kiểm tra: liên kết nội bộ hỏng hoặc quiz sai đáp án thì CI đỏ | [[Continuous Integration]] |

> [!todo] Trước khi sang Mốc 1, trả lời ra giấy
> - [ ] Trong image cuối có Node không? Vì sao?
> - [ ] Vì sao `compose.yaml` ghi `127.0.0.1:8090:80` chứ không phải `8090:80`?
> - [ ] Nếu bạn chỉ sửa một file trong `content/`, lớp `npm ci` có phải chạy lại không?

## Mốc 1: Chạy image trên máy

**Máy cá nhân · PowerShell**, ở thư mục repo, Docker Desktop đang chạy. **Ghi dự đoán** cho lệnh `curl` cuối trước khi chạy.

```powershell
docker build --build-arg GIT_SHA=local-test -t deploy-lab:local .
docker image ls deploy-lab
docker run -d --name dl-test -p 127.0.0.1:8090:80 deploy-lab:local
curl.exe -s http://127.0.0.1:8090/release.json
```

Mở `http://127.0.0.1:8090` trong trình duyệt và làm thử một câu quiz. Sau đó:

```powershell
docker run --rm --entrypoint sh deploy-lab:local -c "which node || echo 'không có node'"
docker rm -f dl-test
```

> [!success]- Xong mốc 1 khi
> `release.json` in `{"sha":"local-test"}`. Image cuối không có `node` (so với giai đoạn `build` vài trăm MB), `docker image ls` báo khoảng 100 MB: gần hết là Nginx alpine, nội dung trang chỉ vài MB. Trang mở được, quiz bấm được.

## Mốc 2: GitHub, CI và image trên GHCR

1. Tạo repo **riêng tư** trên GitHub, push code lên nhánh `main`.
2. Bật **branch protection / ruleset** cho `main`: bắt buộc job `build` xanh trước khi merge ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]).
3. **Cố ý làm hỏng:** tạo nhánh, thêm vào cuối file này một dòng `[thử](khong-ton-tai.html)`, mở PR.

> [!success]- Kết quả mong đợi ở bước 3
> Job `build` đỏ ở bước `npm run check` với dòng `liên kết tới trang không có: khong-ton-tai.html`, và nút Merge bị khóa. Xóa dòng đó, push lại: PR xanh.

4. Merge một PR xanh. Mở tab **Actions** → lượt chạy trên `main` → phần **Summary** có dòng `web = ghcr.io/.../deploy-lab@sha256:...`. Chép lại digest đó.

> [!tip]- Nếu job publish báo lỗi quyền
> Kiểm tra `permissions: packages: write` ở job `publish`, và trong **Settings → Actions → General** của repo, quyền của `GITHUB_TOKEN` không bị khóa ở mức chỉ đọc cho package. Tên image phải viết thường: workflow đã đổi `OWNER` sang chữ thường bằng `${OWNER,,}`.

## Mốc 3: Deploy lần đầu bằng tay

Làm tay **một lần** để thấy từng bước chạy bằng mắt, giống [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]. Thay `OWNER`, `TEN_MIEN`, digest bằng giá trị thật.

**VPS · Bash**, đăng nhập bằng user `deploy`:

```bash
sudo install -d -o deploy -g deploy -m 750 /opt/deploy-lab
cd /opt/deploy-lab
# chép deploy/compose.yaml từ repo vào đây (scp từ máy, hoặc dán bằng nano)
printf 'WEB_IMAGE=ghcr.io/OWNER/deploy-lab@sha256:<64 ký tự hex>\n' > .env
chmod 600 .env
docker compose config --quiet
docker compose pull
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:8090/release.json
```

Nếu `pull` báo `denied`: VPS chưa đăng nhập GHCR bằng token `read:packages` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR|Bài 6 Phần 7]]).

Tiếp theo:
1. Tạo bản ghi **DNS A** `learn` → IP VPS. Kiểm tra từ máy bạn: `nslookup learn.TEN_MIEN`.
2. Chép `deploy/host-nginx.conf` vào `/etc/nginx/sites-available/deploy-lab`, sửa `server_name`, bật site, `sudo nginx -t && sudo systemctl reload nginx`.
3. `sudo certbot --nginx -d learn.TEN_MIEN`, rồi `sudo certbot renew --dry-run`.

> [!success]- Xong mốc 3 khi
> Từ **điện thoại dùng 4G** (không phải wifi nhà), `https://learn.TEN_MIEN` mở được, có ổ khóa. `https://learn.TEN_MIEN/release.json` trả đúng SHA của commit đã merge. Từ máy bạn, `curl.exe -m 5 http://IP_VPS:8090` **không** kết nối được.

## Mốc 4: CD tự động qua SSH

Đây là phần **bạn tự viết**, theo mẫu của [[Bài 12 - CD tự động qua SSH|Bài 12]] nhưng đơn giản hơn: chỉ một digest, không backup, không migration. Yêu cầu:

1. Một **khóa SSH riêng cho CI** (không passphrase), dòng của nó trong `authorized_keys` có `restrict,command="/usr/local/sbin/deploy-lab-wrapper"`.
2. **Wrapper** đọc `SSH_ORIGINAL_COMMAND`, chỉ chấp nhận đúng `SHA(40 hex) DIGEST(sha256:64 hex)`, rồi gọi script deploy qua `sudo -n`. Sudoers chỉ cho phép đúng script đó.
3. **Script deploy** có `flock`; các pha `prepare` (config, pull) → `rollout` → `verify` (`release.json` khớp SHA, thử lại tối đa ~40 giây) → `record` (chỉ lúc này mới ghi digest mới vào `.env`, thêm một dòng vào `deploy-history.log`). Verify thất bại thì tự quay về image trong `.env` cũ.
4. Job `deploy-production` trong `ci.yml`: `needs: publish`, environment `production` (có người duyệt nếu gói GitHub của bạn hỗ trợ), `concurrency` **không** hủy giữa chừng, `StrictHostKeyChecking=yes` với `known_hosts` lưu trong variable, và bước cuối kiểm tra `release.json` **từ Internet**.

Viết xong, so với lời giải bên dưới. Khác nhau không sao, miễn bạn giải thích được vì sao.

> [!example]- Lời giải: wrapper và sudoers
> ```bash
> #!/usr/bin/env bash
> # /usr/local/sbin/deploy-lab-wrapper  (root:root 755)
> set -Eeuo pipefail
> read -r sha digest extra <<< "${SSH_ORIGINAL_COMMAND:-}"
> [[ -z ${extra:-} && $sha =~ ^[0-9a-f]{40}$ && $digest =~ ^sha256:[0-9a-f]{64}$ ]] \
>   || { echo 'Usage: SHA DIGEST' >&2; exit 1; }
> exec sudo -n /usr/local/sbin/deploy-lab-deploy "$sha" "$digest"
> ```
>
> ```text
> # /etc/sudoers.d/deploy-lab   (sửa bằng: sudo visudo -f /etc/sudoers.d/deploy-lab)
> deploy ALL=(root) NOPASSWD: /usr/local/sbin/deploy-lab-deploy
>
> # ~deploy/.ssh/authorized_keys (một dòng)
> restrict,command="/usr/local/sbin/deploy-lab-wrapper" ssh-ed25519 AAAA... deploy-lab-ci
> ```

> [!example]- Lời giải: script deploy
> ```bash
> #!/usr/bin/env bash
> # /usr/local/sbin/deploy-lab-deploy  (root:root 755), xuống dòng LF
> set -Eeuo pipefail
> sha=$1 digest=$2
> [[ $sha =~ ^[0-9a-f]{40}$ && $digest =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
> phase=start
> trap 'echo "deploy failed in phase: $phase" >&2' ERR
>
> cd /opt/deploy-lab
> exec 9>/var/lock/deploy-lab.lock
> flock -n 9 || { echo 'Another deployment holds the lock' >&2; exit 1; }
>
> image="ghcr.io/OWNER/deploy-lab@$digest"
> old=$(grep '^WEB_IMAGE=' .env | cut -d= -f2-)
> # biến môi trường được ưu tiên hơn .env, nên .env vẫn trỏ bản cũ cho tới pha record
> dc() { sudo -u deploy env WEB_IMAGE="$image" docker compose -f compose.yaml "$@"; }
>
> phase=prepare; dc config --quiet; dc pull web
> phase=rollout; dc up -d web
> phase=verify;  ok=false
>                for i in $(seq 1 20); do
>                  [[ $(curl -fsS http://127.0.0.1:8090/release.json 2>/dev/null) == *"\"$sha\""* ]] && { ok=true; break; }
>                  sleep 2
>                done
> if [[ $ok != true ]]; then
>   phase=rollback
>   sudo -u deploy docker compose -f compose.yaml up -d web   # .env chưa đổi = bản cũ
>   echo "$(date -u +%FT%TZ) rollback $sha (kept $old)" >> deploy-history.log
>   exit 1
> fi
> phase=record;  sed -i "s|^WEB_IMAGE=.*|WEB_IMAGE=$image|" .env
>                echo "$(date -u +%FT%TZ) success $sha $digest (previous $old)" >> deploy-history.log
> ```

> [!example]- Lời giải: job deploy-production
> ```yaml
>   deploy-production:
>     needs: publish
>     runs-on: ubuntu-latest
>     environment:
>       name: production
>       url: https://learn.example.com
>     concurrency:
>       group: deploy-production
>       cancel-in-progress: false
>     steps:
>       - name: Deploy over SSH
>         env:
>           SSH_KEY: ${{ secrets.DEPLOY_SSH_KEY }}
>           KNOWN_HOSTS: ${{ vars.VPS_KNOWN_HOSTS }}
>           VPS_HOST: ${{ vars.VPS_HOST }}
>         run: |
>           install -m 700 -d ~/.ssh
>           printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
>           printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
>           ssh -o BatchMode=yes -o StrictHostKeyChecking=yes "deploy@$VPS_HOST" \
>             "${{ github.sha }} ${{ needs.publish.outputs.digest }}"
>       - name: Smoke test from the Internet
>         run: curl -fsS https://learn.example.com/release.json | grep -q "${{ github.sha }}"
> ```
> `VPS_KNOWN_HOSTS` lấy bằng `ssh-keyscan -t ed25519 IP_VPS` **rồi đối chiếu** fingerprint với `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` chạy trên chính VPS, không tin mù kết quả keyscan.

> [!success]- Xong mốc 4 khi
> Sửa một chữ trong trang chủ, merge PR, duyệt deploy: vài phút sau `https://learn.TEN_MIEN/release.json` đổi sang SHA mới mà bạn **không SSH vào máy**. `deploy-history.log` có dòng `success`. Thử `ssh -i khoa-ci deploy@VPS bash` từ máy bạn: bị từ chối với `Usage: SHA DIGEST`.

## Mốc 5: Diễn tập sự cố và rollback

Mỗi bài tập: **ghi dự đoán**, làm, rồi đối chiếu.

1. **Deploy hỏng:** trên một nhánh, sửa `Dockerfile` để `release.json` ghi sai SHA (ví dụ `"$GIT_SHA-x"`). Merge. Pha `verify` phải thất bại, script tự quay về bản cũ, trang vẫn chạy. Sau đó revert commit.
2. **Rollback có chủ đích:** lấy digest của lần deploy trước trong `deploy-history.log`, chạy lại job deploy với commit cũ (re-run job của lượt chạy cũ trên tab Actions). Kiểm tra `release.json`.
3. **502 có chủ đích:** trên VPS `docker compose stop web`. Mở trang: thấy gì? Đi theo thứ tự chẩn đoán của [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]] (DNS → TCP 443 → TLS → mã HTTP → `curl 127.0.0.1:8090` → container/log) cho tới khi chỉ ra đúng tầng hỏng. `docker compose up -d web` để sửa.
4. **Thử thách thêm:** CI hiện không kiểm tra `deploy/web.conf`. Thêm một bước chạy `nginx -t` trên image vừa build, rồi cố ý gõ sai một dấu `;` để thấy PR đỏ.

> [!success]- Kết quả mong đợi
> (1) Job deploy đỏ ở pha verify, `deploy-history.log` có dòng `rollback`, trang không gián đoạn lâu. (2) `release.json` về SHA cũ. (3) Nginx host trả **502 Bad Gateway**: DNS, TLS, Nginx đều ổn, hỏng ở chặng Nginx → container.

## Mốc 6: Lắp phần khó vào, đưa Ondo-Shop lên

Đường ống bạn vừa dựng là **bộ khung**. Ondo-Shop thêm những thứ sau, mỗi thứ đã có bài riêng:

| Deploy Lab | Ondo-Shop thêm gì | Học ở |
|---|---|---|
| 1 image `web` | Thêm image `api`, Nginx host chia `/api`, `/hubs` → `:8080` | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] |
| Không có dữ liệu | PostgreSQL + volume `pgdata`, tài khoản `ondo_app` quyền hẹp | [[Bài 8 - Database, migration và seed\|Bài 8]] |
| Rollback luôn an toàn | Rollback app chỉ an toàn khi schema còn tương thích; cần backup **trước** migration | [[Bài 13 - Rollback, backup và khôi phục\|Bài 13]] |
| Verify bằng `release.json` | Verify bằng `/health/ready` + label `revision` của container | [[Bài 12 - CD tự động qua SSH\|Bài 12]] |
| Không bí mật ứng dụng | JWT key, mật khẩu DB, key Groq trong `.env` trên VPS, không trong image | [[Biến môi trường và secret]] |
| Không cần backup | Backup mã hóa mỗi đêm ra ngoài VPS, có cảnh báo, đã restore thử | [[Lab 5 - Backup tự động và diễn tập khôi phục\|Lab 5]] |

Khi Ondo-Shop chạy trên tên miền thật theo cùng quy trình này, bạn đã làm được đúng câu hỏi xuyên suốt khóa học.

## Quiz

> [!question] 1. Vì sao container web chỉ bind `127.0.0.1:8090` mà không bind `0.0.0.0:8090`?
> - A. Vì Nginx trong container chỉ chạy được trên cổng thấp
> - B. Vì bind `0.0.0.0` làm trang tải chậm hơn rất nhiều
> - C. Vì chỉ Nginx host cần tới nó, và cổng Docker publish có thể vượt UFW
> - D. Vì Let's Encrypt chỉ cấp chứng chỉ cho địa chỉ loopback
>
> > [!success]- Đáp án: C
> > Mọi request từ Internet phải đi qua Nginx host (HTTPS). Cổng publish ra `0.0.0.0` có thể truy cập thẳng từ Internet dù UFW chặn, vì Docker tự thêm luật firewall. Xem [[Port publish]].

> [!question] 2. CI đẩy image với tag là SHA commit. Vì sao VPS vẫn chạy theo digest?
> - A. Digest là mã băm nội dung, không thể bị đẩy đè như tag
> - B. Docker trên Ubuntu không đọc được tag dài 40 ký tự
> - C. GHCR tự xóa mọi tag sau khi image được kéo về
> - D. Digest giúp image nhỏ hơn khi kéo qua mạng chậm
>
> > [!success]- Đáp án: A
> > Ai có quyền ghi vẫn có thể đẩy một image khác lên cùng tag. Digest gắn với nội dung: thứ CI đã build và kiểm tra chính là thứ VPS chạy. Xem [[Tag và digest]].

> [!question] 3. Verify thất bại, script chạy lại `up -d` với `.env` cũ. Vì sao làm vậy an toàn ở Deploy Lab nhưng không tự động an toàn ở Ondo-Shop?
> - A. Vì Ondo-Shop dùng nhiều RAM hơn nên khởi động lâu hơn
> - B. Vì GHCR không lưu image cũ của các dự án có database
> - C. Vì Nginx host của Ondo-Shop không hỗ trợ đổi upstream
> - D. Vì Ondo-Shop có migration: schema mới có thể không hợp với code cũ
>
> > [!success]- Đáp án: D
> > Deploy Lab không có trạng thái ngoài image, nên quay về image cũ là quay về hoàn toàn. Ondo-Shop đã chạy migration thì database không tự lùi theo; rollback app chỉ an toàn khi schema còn tương thích. Xem [[Rollback]].

> [!question] 4. Kẻ lấy được khóa CI chạy `ssh deploy@VPS bash`. Chuyện gì xảy ra?
> - A. Mở được shell với quyền của user `deploy`
> - B. Wrapper chạy thay, thấy `bash` không đúng định dạng và thoát
> - C. SSH từ chối vì khóa CI không có passphrase
> - D. Script deploy chạy với tham số rỗng và gỡ trang
>
> > [!success]- Đáp án: B
> > `command=` buộc mọi kết nối bằng khóa đó chạy wrapper; chuỗi `bash` chỉ nằm trong `SSH_ORIGINAL_COMMAND` và bị regex từ chối. Kẻ xấu tối đa chỉ deploy được một digest hợp lệ từ registry của bạn.

> [!question] 5. Bạn sửa CSS rồi merge. Trên VPS, thứ gì thay đổi?
> - A. Container web cũ tự nạp lại file CSS mới qua mạng
> - B. File CSS được chép sang VPS bằng `scp` trong CI
> - C. Một image mới được kéo về và container web được tạo lại từ nó
> - D. Nginx host tự build lại `dist/` từ mã nguồn trên GitHub
>
> > [!success]- Đáp án: C
> > VPS không bao giờ build hay nhận file chép tay: nó chỉ kéo image theo digest và tạo container mới. Container cũ không đổi nội dung ([[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]]).

> [!todo] Tiêu chí hoàn thành
> - [ ] PR làm hỏng liên kết bị CI chặn, không merge được.
> - [ ] `https://learn.TEN_MIEN` có HTTPS, mở được từ mạng khác; cổng 8090 không truy cập được từ Internet.
> - [ ] Merge một thay đổi: production đổi đúng SHA mà không SSH tay.
> - [ ] Khóa CI không mở được shell.
> - [ ] Đã diễn tập một deploy hỏng tự quay về, và một lần 502 tự chẩn đoán ra đúng tầng.
> - [ ] Giải thích được cho người khác từng dòng của script deploy.

## Liên quan
- Trước đó: [[Lab 4 - CD tự động và diễn tập rollback]] · [[Bài 12 - CD tự động qua SSH]]
- Đọc kèm: [[Phụ lục - Bộ mẫu deploy-playbook]] · [[Sơ đồ kiến trúc.canvas|Sơ đồ kiến trúc]]
- [[00 - Mục lục]]
