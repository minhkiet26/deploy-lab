---
tags: [devops]
loai: dự án
status: chưa học
---

# Dự án khởi động: Tự deploy chính trang học này

> [!abstract] Bạn sẽ làm gì
> Đưa **chính website bạn đang đọc** lên `https://learn.TEN_MIEN` theo đúng quy trình của khóa: CI kiểm tra mỗi PR, merge xong thì image lên GHCR, VPS chỉ **kéo image theo digest**, rồi deploy tự động qua SSH bằng khóa chỉ chạy được một lệnh, và diễn tập rollback.
>
> | Phần | Làm khi nào | Thời gian |
> |---|---|---|
> | Mốc 0–3: chạy image, CI, deploy tay, HTTPS | Ngay sau [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]], **trước** [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR\|Lab 3]] | 2 buổi |
> | Mốc 4–5: CD tự động, diễn tập sự cố | Sau [[Bài 12 - CD tự động qua SSH\|Bài 12]], **trước** [[Lab 4 - CD tự động và diễn tập rollback\|Lab 4]] | 1–2 buổi |
>
> **Cần:** VPS đã chuẩn bị ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]] (user `deploy` trong nhóm `docker`, Nginx, đã `docker login ghcr.io`), một tên miền (hoặc DuckDNS), tài khoản GitHub.

> [!question] Vì sao làm trang học trước, rồi mới tới Ondo-Shop?
> Trang này chỉ có **một image, không database, không bí mật của ứng dụng**. Mọi phần khó của Ondo-Shop (migration, backup, `ondo_app`, cookie đăng nhập, AI) được gỡ ra, chỉ còn **đường ống**: build → registry → VPS → HTTPS → CD → rollback. Bạn đi hết đường ống ở nơi làm sai cũng không mất dữ liệu ai. Lab 3 và Lab 4 sau đó lắp phần khó vào **cùng một đường ống** bạn đã quen tay.

## Sơ đồ mục tiêu

```mermaid
flowchart LR
    Dev["git push / PR"] --> CI["GitHub Actions<br/>build + check"]
    CI -->|"merge main"| GHCR[("GHCR<br/>deploy-lab@sha256")]
    CI -->|"SSH khóa CI<br/>command= wrapper"| W["wrapper → script deploy<br/>trên VPS"]
    W -->|"pull theo digest"| GHCR
    W --> C["container web<br/>127.0.0.1:8090"]
    U["Trình duyệt"] -->|"HTTPS 443"| N["Nginx host<br/>+ Let's Encrypt"]
    N --> C
```

## Mốc 0: Lấy mã nguồn và đọc hiểu

**[Tải trang-hoc.zip](trang-hoc.zip)** (khoảng 0,5 MB), giải nén vào `C:\hoc` (trong zip đã có sẵn thư mục `trang-hoc`, nên bạn được `C:\hoc\trang-hoc`). Windows Explorer hay gợi ý giải nén vào `...\trang-hoc\`: sửa ô đường dẫn thành `C:\hoc`, kẻo thành `C:\hoc\trang-hoc\trang-hoc`. Kiểm: `C:\hoc\trang-hoc\package.json` phải tồn tại. Bản tải về **không kèm file âm thanh** của video cho nhẹ: video vẫn chạy, chỉ không có tiếng.

> [!info] Các file trong `scripts/` bạn không cần đụng tới
> Chỉ `build.mjs` và `check.mjs` được dùng trong dự án này (`npm run build`, `npm run check`, gọi trong Dockerfile và CI). `voice.mjs`, `voice-test.mjs`, `tts_batch.py`, `audio-check.mjs`, `terms-check.mjs` là công cụ tác giả dùng để thu giọng đọc video; `sync.mjs`, `zip-sample.mjs` để soạn trang. Cứ để nguyên.

Repo đã có sẵn phần **đóng gói** và **CI**. Phần **CD** là việc của bạn ở Mốc 4.

| File | Vai trò | Ứng với |
|---|---|---|
| `Dockerfile` | Giai đoạn `build` (Node) sinh `dist/`, giai đoạn `final` chỉ có Nginx + file tĩnh, ghi `release.json` chứa SHA | [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core\|Bài 1]], [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| `.dockerignore` | Không gửi `node_modules`, `dist`, `.git` vào build context | [[Build context]] |
| `deploy/web.conf` | Nginx **trong** container: chỉ phục vụ file tĩnh | [[Nginx]] |
| `deploy/compose.yaml` | Compose trên VPS, image theo `WEB_IMAGE` trong `.env`, chỉ bind `127.0.0.1:8090`, giới hạn RAM và log | [[Bài 3 - Docker Compose và vòng đời container\|Bài 3]], [[Port publish]] |
| `deploy/host-nginx.conf` | Nginx **trên host**: tên miền → `127.0.0.1:8090`, Certbot thêm HTTPS | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] |
| `.github/workflows/ci.yml` | `build` (mọi PR) → `publish` (chỉ khi push `main`) đẩy image, in digest | [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| `scripts/check.mjs` | Cổng kiểm tra: liên kết nội bộ hỏng hoặc quiz sai đáp án thì CI đỏ | [[Continuous Integration]] |

> [!todo] Trước khi sang Mốc 1, trả lời ra giấy
> - [ ] Trong image cuối có Node không? Vì sao?
> - [ ] Vì sao `compose.yaml` ghi `127.0.0.1:8090:80` chứ không phải `8090:80`?
> - [ ] Nếu bạn chỉ sửa một file trong `content/`, lớp `npm ci` có phải chạy lại không?

## Mốc 1: Chạy image trên máy

**Máy cá nhân · PowerShell**, ở thư mục `trang-hoc`, Docker Desktop đang chạy. **Ghi dự đoán** kích thước image trước khi chạy.

```powershell
docker build --build-arg GIT_SHA=local-test -t deploy-lab:local .
docker image ls deploy-lab
docker run -d --name dl-test -p 127.0.0.1:8090:80 deploy-lab:local
curl.exe -s http://127.0.0.1:8090/release.json
```

Mở `http://127.0.0.1:8090` trong trình duyệt và làm thử một câu quiz. Sau đó:

```powershell
docker run --rm --entrypoint sh deploy-lab:local -c "which node || echo 'khong co node'; du -sh /usr/share/nginx/html"
docker rm -f dl-test
```

> [!success]- Xong mốc 1 khi [Đã chạy]
> `release.json` in `{"sha":"local-test"}`. Image cuối không có `node`. Đã chạy với bản tải về (12/2026): image **khoảng 105 MB**, trong đó nội dung trang chỉ khoảng **9 MB**; phần còn lại là Nginx alpine và lớp nền. Giai đoạn `build` (có Node và `node_modules`) lớn hơn nhiều nhưng không nằm trong image cuối. Nếu bạn có cả file âm thanh, trang nặng thêm khoảng 60 MB.

## Mốc 2: GitHub, CI và image trên GHCR

1. Đưa thư mục lên một repo **công khai** tên `trang-hoc` theo [[Git tối thiểu cho khóa này#3. Đưa dự án mẫu lên GitHub (làm ở đầu Lab 2)|Git tối thiểu]]. Repo công khai vì trong đó không có bí mật nào, và branch protection miễn phí chỉ có cho repo công khai ([[Branch protection]]).
2. Bật **ruleset** cho `main`: bắt buộc job `build` xanh trước khi merge, danh sách *Bypass* để trống ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]).
3. **Cố ý làm hỏng:** tạo nhánh, thêm vào cuối file `extra/Dự án khởi động - Tự deploy chính trang học này.md` một dòng `[thử](khong-ton-tai.html)`, mở PR.

> [!success]- Kết quả mong đợi ở bước 3
> Job `build` đỏ ở bước `npm run check` với dòng `liên kết tới trang không có: khong-ton-tai.html`, và nút Merge bị khóa. Xóa dòng đó, push lại: PR xanh.

4. Merge một PR xanh. Mở tab **Actions** → lượt chạy trên `main` → phần **Summary** có dòng `web = ghcr.io/.../deploy-lab@sha256:...`. Chép lại digest đó.

> [!tip]- Nếu job publish báo lỗi quyền
> Kiểm tra `permissions: packages: write` ở job `publish`, và trong **Settings → Actions → General** của repo, *Workflow permissions* không bị khóa ở mức chỉ đọc. Tên image phải viết thường: workflow đã đổi `OWNER` sang chữ thường bằng `${OWNER,,}`.

## Mốc 3: Deploy lần đầu bằng tay

Làm tay **một lần** để thấy từng bước chạy bằng mắt, giống [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]. Thay `OWNER`, `TEN_MIEN`, digest bằng giá trị thật.

**Máy cá nhân · PowerShell**, ở thư mục `trang-hoc`: chép file Compose lên VPS bằng `scp` (có sẵn trong Windows 10/11).

```powershell
scp deploy/compose.yaml deploy@IP_VPS:/tmp/compose.yaml
```

**VPS · Bash (deploy)**

```bash
sudo install -d -o deploy -g deploy -m 750 /opt/deploy-lab
cd /opt/deploy-lab
mv /tmp/compose.yaml .
printf 'WEB_IMAGE=ghcr.io/OWNER/deploy-lab@sha256:<64 ký tự hex>\n' > .env
chmod 600 .env
docker compose config --quiet && echo "config OK"
docker compose pull
docker compose up -d --wait
docker compose ps
curl -fsS http://127.0.0.1:8090/release.json
```

Nếu `pull` báo `denied`: VPS chưa đăng nhập GHCR ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]). Nếu `docker` báo `permission denied`: `deploy` chưa vào nhóm `docker` hoặc bạn chưa SSH lại ([[sudo và user deploy]]).

Tiếp theo:
1. Tạo bản ghi **DNS A** `learn` → IP VPS. Kiểm tra từ máy bạn: `nslookup learn.TEN_MIEN`.
2. Chép `deploy/host-nginx.conf` lên VPS (cũng bằng `scp` vào `/tmp`), rồi `sudo mv /tmp/host-nginx.conf /etc/nginx/sites-available/deploy-lab`, sửa `server_name` bằng `sudo nano`, bật site: `sudo ln -s /etc/nginx/sites-available/deploy-lab /etc/nginx/sites-enabled/`, rồi `sudo nginx -t && sudo systemctl reload nginx`.
3. `sudo certbot --nginx -d learn.TEN_MIEN`, rồi `sudo certbot renew --dry-run`.

> [!success]- Xong mốc 3 khi
> Từ **điện thoại dùng 4G** (không phải Wi-Fi nhà), `https://learn.TEN_MIEN` mở được, có ổ khóa. `https://learn.TEN_MIEN/release.json` trả đúng SHA của commit đã merge. Từ máy bạn, `curl.exe -m 5 http://IP_VPS:8090` **không** kết nối được.

> [!tip] Đến đây, sang [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]]
> Quay lại Mốc 4 sau khi đọc [[Bài 12 - CD tự động qua SSH|Bài 12]].

## Mốc 4: CD tự động qua SSH (sau Bài 12)

Đây là phần **bạn tự viết**, theo mẫu của [[Bài 12 - CD tự động qua SSH|Bài 12]] nhưng đơn giản hơn: chỉ một digest, không backup, không migration. Yêu cầu:

1. Một **khóa SSH riêng cho CI** (không passphrase), dòng của nó trong `authorized_keys` có `restrict,command="/usr/local/sbin/deploy-lab-wrapper"`. **Bắt buộc**, không phải "cho chặt hơn": `deploy` ở trong nhóm `docker` nên một shell của `deploy` gần như là root.
2. **Wrapper** đọc `SSH_ORIGINAL_COMMAND`, chỉ chấp nhận đúng `SHA(40 hex) DIGEST(sha256:64 hex) [ACTOR]`, rồi gọi script deploy qua `sudo -n`. Sudoers chỉ cho phép đúng script đó.
3. **Script deploy** có `flock`; các pha `prepare` (config, pull) → `rollout` → `verify` (`release.json` khớp SHA, thử lại tối đa khoảng 40 giây) → `record` (chỉ lúc này mới ghi digest mới vào `.env`, thêm một dòng vào `deploy-history.log` có cả người deploy). Verify thất bại thì **tự quay về** image trong `.env` cũ.
4. Job `deploy-production` trong `ci.yml`: `needs: publish`, environment `production` (có người duyệt), `concurrency` riêng **không** hủy giữa chừng, `StrictHostKeyChecking=yes` với `known_hosts` lưu trong variable, gửi kèm `github.actor`, bước cuối kiểm tra `release.json` **từ Internet**. Concurrency cấp workflow trong `ci.yml` đã được đặt chỉ hủy với PR, nên lượt chạy trên `main` không bị hủy giữa job deploy.

Viết xong, so với lời giải bên dưới. Khác nhau không sao, miễn bạn giải thích được vì sao.

> [!example]- Lời giải: wrapper và sudoers
> ```bash
> #!/usr/bin/env bash
> # /usr/local/sbin/deploy-lab-wrapper  (root:root 755)
> set -Eeuo pipefail
> read -r sha digest actor extra <<< "${SSH_ORIGINAL_COMMAND:-}" || true
> [[ -z ${extra:-} && ${sha:-} =~ ^[0-9a-f]{40}$ && ${digest:-} =~ ^sha256:[0-9a-f]{64}$ ]] \
>   || { echo 'Usage: SHA DIGEST [ACTOR]' >&2; exit 2; }
> [[ -z ${actor:-} || $actor =~ ^[A-Za-z0-9-]{1,39}$ ]] || { echo 'Bad actor' >&2; exit 2; }
> exec sudo -n /usr/local/sbin/deploy-lab-deploy "$sha" "$digest" "${actor:-ci}"
> ```
>
> ```text
> # /etc/sudoers.d/deploy-lab   (tạo bằng: sudo visudo -f /etc/sudoers.d/deploy-lab)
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
> sha=$1 digest=$2 actor=${3:-${SUDO_USER:-unknown}}
> [[ $sha =~ ^[0-9a-f]{40}$ && $digest =~ ^sha256:[0-9a-f]{64}$ ]] || exit 2
> phase=start
> trap 'echo "deploy failed in phase: $phase" >&2' ERR
>
> cd /opt/deploy-lab
> exec 9>/var/lock/deploy-lab.lock
> flock -n 9 || { echo 'Another deployment holds the lock' >&2; exit 75; }
>
> image="ghcr.io/OWNER/deploy-lab@$digest"
> old=$(grep '^WEB_IMAGE=' .env | cut -d= -f2-)
> # sudo XÓA biến môi trường, nên phải truyền bằng "env" ngay trong lệnh.
> # Biến môi trường được ưu tiên hơn .env, nên .env vẫn trỏ bản cũ cho tới pha record.
> dc() { sudo -u deploy env WEB_IMAGE="$image" docker compose --project-directory /opt/deploy-lab "$@"; }
>
> phase=prepare; dc config --quiet; dc pull web
> phase=rollout; dc up -d web
> phase=verify;  ok=false
>                for _ in $(seq 1 20); do
>                  [[ $(curl -fsS -m 3 http://127.0.0.1:8090/release.json 2>/dev/null) == *"\"$sha\""* ]] && { ok=true; break; }
>                  sleep 2
>                done
> if [[ $ok != true ]]; then
>   phase=rollback
>   sudo -u deploy docker compose --project-directory /opt/deploy-lab up -d web   # không có env → đọc .env = bản cũ
>   echo "$(date -u +%FT%TZ) rollback $sha $digest by=$actor (kept $old)" >> deploy-history.log
>   exit 1
> fi
> phase=record;  sed -i "s|^WEB_IMAGE=.*|WEB_IMAGE=$image|" .env
>                echo "$(date -u +%FT%TZ) success $sha $digest by=$actor" >> deploy-history.log
> ```
> Tự quay về được ở đây vì trang **không có dữ liệu**: quay về image cũ là quay về hoàn toàn. Ondo-Shop đã chạy migration thì database không lùi theo, nên script của Ondo-Shop **không** tự quay về mà dừng lại cho người quyết định ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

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
>           SSH_KEY: ${{ secrets.VPS_SSH_KEY }}
>           KNOWN_HOSTS: ${{ vars.VPS_KNOWN_HOSTS }}
>           VPS_HOST: ${{ vars.VPS_HOST }}
>           SHA: ${{ github.sha }}
>           DIGEST: ${{ needs.publish.outputs.digest }}
>           ACTOR: ${{ github.actor }}
>         run: |
>           install -m 700 -d ~/.ssh
>           printf '%s\n' "$SSH_KEY" > ~/.ssh/id_ed25519 && chmod 600 ~/.ssh/id_ed25519
>           printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
>           ssh -o BatchMode=yes -o StrictHostKeyChecking=yes "deploy@$VPS_HOST" "$SHA $DIGEST $ACTOR"
>       - name: Smoke test from the Internet
>         run: curl -fsS https://learn.example.com/release.json | grep -q "${{ github.sha }}"
> ```
> `VPS_KNOWN_HOSTS` lấy bằng `ssh-keyscan -t ed25519 IP_VPS` **rồi đối chiếu** fingerprint với `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` chạy trên chính VPS, không tin mù kết quả keyscan.

> [!success]- Xong mốc 4 khi
> Sửa một chữ trong trang chủ, merge PR, duyệt deploy: vài phút sau `https://learn.TEN_MIEN/release.json` đổi sang SHA mới mà bạn **không SSH vào máy**. `deploy-history.log` có dòng `success ... by=TEN_GITHUB`. Thử `ssh -i khoa-ci deploy@IP_VPS bash` từ máy bạn: bị từ chối với `Usage: SHA DIGEST [ACTOR]`.

## Mốc 5: Diễn tập sự cố và rollback

Mỗi bài tập: **ghi dự đoán**, làm, rồi đối chiếu.

1. **Deploy hỏng:** trên một nhánh, sửa `Dockerfile` để `release.json` ghi sai SHA (ví dụ `"$GIT_SHA-x"`). Merge. Pha `verify` phải thất bại, script tự quay về bản cũ, trang vẫn chạy. Sau đó **revert** PR đó trên GitHub.
2. **Rollback có chủ đích, không cần GitHub:** trên VPS, `tail -n 5 /opt/deploy-lab/deploy-history.log`, lấy SHA và digest của một dòng `success` cũ hơn, rồi chạy `sudo /usr/local/sbin/deploy-lab-deploy SHA_CU DIGEST_CU`. Kiểm tra `release.json`. Cách này chạy được với bản cũ bao lâu cũng được, miễn image còn trên GHCR (nút **Re-run** của GitHub chỉ dùng được cho lượt chạy trong vòng 30 ngày).
3. **502 có chủ đích:** trên VPS `docker compose --project-directory /opt/deploy-lab stop web`. Mở trang: thấy gì? Đi theo thứ tự chẩn đoán của [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]] (DNS → TCP 443 → TLS → mã HTTP → `curl 127.0.0.1:8090` → container/log) cho tới khi chỉ ra đúng tầng hỏng. `docker compose ... up -d web` để sửa.
4. **Thử thách thêm:** CI hiện không kiểm tra `deploy/web.conf`. Thêm một bước chạy `nginx -t` trên image vừa build, rồi cố ý xóa một dấu `;` để thấy PR đỏ.

> [!success]- Kết quả mong đợi
> (1) Job deploy đỏ ở pha verify, `deploy-history.log` có dòng `rollback`, trang không gián đoạn lâu. (2) `release.json` về SHA cũ. (3) Nginx host trả **502 Bad Gateway**: DNS, TLS, Nginx đều ổn, hỏng ở chặng Nginx → container.

> [!tip] Đến đây, sang [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]
> Ondo-Shop dùng cùng đường ống, thêm: image `api`, PostgreSQL và migration, backup trước deploy, verify bằng `/health/ready` + nhãn `revision`, và **không** tự quay về khi verify lỗi.

## Quiz

> [!question] 1. Vì sao container web chỉ bind `127.0.0.1:8090` mà không bind `0.0.0.0:8090`?
> - A. Vì Nginx trong container chỉ chạy được trên cổng thấp
> - B. Vì bind `0.0.0.0` làm trang tải chậm hơn rất nhiều
> - C. Vì chỉ Nginx host cần tới nó, và cổng Docker publish có thể vượt UFW
> - D. Vì Let's Encrypt chỉ cấp chứng chỉ cho địa chỉ loopback
>
> > [!success]- Đáp án: C
> > Mọi request từ Internet phải đi qua Nginx host (HTTPS). Cổng publish ra `0.0.0.0` có thể truy cập thẳng từ Internet dù UFW chặn, vì Docker tự thêm luật firewall. Xem [[Port publish]] và [[Địa chỉ 0.0.0.0 và 127.0.0.1]].

> [!question] 2. CI đẩy image với tag là SHA commit. Vì sao VPS vẫn chạy theo digest?
> - A. Digest là mã băm nội dung, không thể bị đẩy đè như tag
> - B. Docker trên Ubuntu không đọc được tag dài 40 ký tự
> - C. GHCR tự xóa mọi tag sau khi image được kéo về
> - D. Digest giúp image nhỏ hơn khi kéo qua mạng chậm
>
> > [!success]- Đáp án: A
> > Ai có quyền ghi vẫn có thể đẩy một image khác lên cùng tag. Digest gắn với nội dung: thứ CI đã build và kiểm tra chính là thứ VPS chạy. Xem [[Tag và digest]].

> [!question] 3. Verify thất bại, script chạy lại `up -d` với `.env` cũ. Vì sao làm vậy an toàn ở trang học nhưng không tự động an toàn ở Ondo-Shop?
> - A. Vì Ondo-Shop dùng nhiều RAM hơn nên khởi động lâu hơn
> - B. Vì GHCR không lưu image cũ của các dự án có database
> - C. Vì Nginx host của Ondo-Shop không hỗ trợ đổi upstream
> - D. Vì Ondo-Shop có migration: schema mới có thể không hợp với code cũ
>
> > [!success]- Đáp án: D
> > Trang học không có trạng thái ngoài image, nên quay về image cũ là quay về hoàn toàn. Ondo-Shop đã chạy migration thì database không tự lùi theo; rollback app chỉ an toàn khi schema còn tương thích. Xem [[Rollback]].

> [!question] 4. Kẻ lấy được khóa CI chạy `ssh deploy@VPS bash`. Chuyện gì xảy ra?
> - A. Mở được shell với quyền của user `deploy`
> - B. Wrapper chạy thay, thấy `bash` không đúng định dạng và thoát
> - C. SSH từ chối vì khóa CI không có passphrase
> - D. Script deploy chạy với tham số rỗng và gỡ trang
>
> > [!success]- Đáp án: B
> > `command=` buộc mọi kết nối bằng khóa đó chạy wrapper; chuỗi `bash` chỉ nằm trong `SSH_ORIGINAL_COMMAND` và bị kiểm tra từ chối. Kẻ xấu tối đa chỉ deploy được một digest hợp lệ từ registry của bạn.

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
> - [ ] Đã diễn tập một deploy hỏng tự quay về, một lần rollback từ `deploy-history.log`, và một lần 502 tự chẩn đoán ra đúng tầng.
> - [ ] Giải thích được cho người khác từng dòng của script deploy.

## Liên quan
- [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · [[Bài 12 - CD tự động qua SSH]] · [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]] · [[Lab 4 - CD tự động và diễn tập rollback]]
- [[Bản đồ tra nhanh]] · [[00 - Mục lục]]
