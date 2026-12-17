---
tags: [devops]
loai: hướng dẫn
---

# Bản đồ tra nhanh

> [!abstract] Dùng trang này khi
> Bạn đang làm lab và tự hỏi "lệnh này chạy ở máy nào?", "bí mật này đặt ở đâu?", "cổng này là gì?". Mọi tên dưới đây khớp với dự án mẫu ([[Trước khi bắt đầu#2. Ondo-Shop là gì, lấy ở đâu|tải ở đây]]).

## 1. Ba nơi chạy lệnh

```mermaid
flowchart LR
  M["Máy cá nhân<br/>PowerShell 7<br/>thư mục ondo-shop-mau"] -- "git push" --> G["GitHub<br/>repo + Actions runner"]
  G -- "docker push" --> R[("GHCR<br/>ghcr.io/owner/ondo-shop/api, web")]
  G -- "SSH bằng khóa CI<br/>(chỉ chạy được 1 lệnh)" --> V["VPS Ubuntu<br/>user deploy<br/>/opt/ondo-shop/run"]
  M -- "ssh deploy@IP<br/>(khóa của bạn)" --> V
  V -- "docker pull" --> R
```

| Việc | Máy cá nhân | GitHub Actions | VPS |
|---|---|---|---|
| Sửa code, chạy lab Compose | ✔ | | |
| Build và test cho mỗi PR | (tùy chọn) | ✔ | |
| Build image và đẩy lên GHCR | (thử tay ở Bài 10) | ✔ | **Không bao giờ build** |
| Kéo image, migrate, chạy app | | | ✔ |
| Backup đêm, kiểm tra ổ đĩa | | | ✔ (systemd timer) |
| Khôi phục thử bản backup | ✔ (lab) hoặc VPS mới | | |

## 2. Các lệnh Compose hay dùng

| Lệnh | Làm gì | Mất gì |
|---|---|---|
| `docker compose up -d --wait` | Tạo container còn thiếu, **tạo lại** container có cấu hình/image đổi; chờ healthy | Không |
| `docker compose up -d --wait api` | Như trên, chỉ cho `api` (và các service nó `depends_on`) | Không |
| `docker compose up -d --no-deps api` | Chỉ đụng `api`, không đụng `db` | Không |
| `docker compose restart api` | Tắt rồi bật **đúng container cũ**. **Không** nhận `.env` hay image mới | Không |
| `docker compose stop` | Tắt container, giữ nguyên để bật lại | Không |
| `docker compose down` | Xóa container và mạng | Lớp ghi của container (volume còn nguyên) |
| `docker compose down -v` | Xóa cả **volume** | **Database, khóa đăng nhập**. Chỉ dùng ở lab |
| `docker compose run --rm migrate` | Chạy một container dùng một lần (service trong profile `tools`) rồi xóa | Không |
| `docker compose exec db psql -U postgres -d ondo_shop` | Mở một lệnh **bên trong** container đang chạy | Không |
| `docker compose logs api --tail 50 -f` | Xem log, `-f` để theo dõi tiếp (Ctrl+C để thoát) | Không |
| `docker compose ps` / `ps -a` | Container đang chạy / cả container đã thoát | |
| `docker compose config` | In file Compose sau khi điền biến. **In cả mật khẩu**: đừng chụp màn hình gửi người khác | |
| `docker compose config --images` | Chỉ in tên image sẽ dùng | |
| `docker compose pull` | Kéo image mới từ registry | |

> [!tip] Đổi `.env` thì làm gì
> Sửa `.env` → `docker compose up -d TEN_SERVICE`. Compose thấy cấu hình đổi nên **tạo lại** container. `restart` không đủ.

> [!warning] Trước mọi lệnh đụng tới dữ liệu: chụp hiện trạng
> `docker compose ls -a` (project nào, file compose ở thư mục nào) · `docker volume ls --filter label=com.docker.compose.project=TEN_PROJECT` · `docker compose ps -a` · `docker inspect -f '{{range .Mounts}}{{.Type}} {{.Name}} -> {{.Destination}}{{println}}{{end}}' CONTAINER_DB`. Giữ output lại. Chi tiết và cách đọc: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật#Các lệnh không tương đương nhau|Bài 2]].

## 3. Bí mật nằm ở đâu

| Bí mật | Máy cá nhân (lab) | VPS | GitHub | Ai đọc |
|---|---|---|---|---|
| `POSTGRES_PASSWORD` | `ondo-shop-mau/.env` | `/opt/ondo-shop/run/.env` | | container `db`, `migrate` |
| `APP_DB_PASSWORD` (role `ondo_app`) | `.env` | `.env` trên VPS | | `db` (lần đầu), `api` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `.env`, **xóa mật khẩu** sau khi tạo admin | như vậy | | `admin` (chạy một lần) |
| `GROQ_API_KEY` | `.env` (tùy chọn) | `.env` trên VPS | | `api` |
| Khóa SSH cá nhân | `~/.ssh/id_ed25519` | `~deploy/.ssh/authorized_keys` (chỉ public key) | | bạn |
| Khóa SSH của CI | **không lưu** sau khi dán | `authorized_keys` có `restrict,command=...` | Environment `production` → secret `VPS_SSH_KEY` | job deploy |
| Token đọc GHCR | | `~deploy/.docker/config.json` (sau `docker login`) | | `docker pull` trên VPS |
| Quyền đẩy GHCR | | | `GITHUB_TOKEN` tự có, `packages: write` | job publish |
| Khóa mã hóa backup (age) | **private key** cất ngoài VPS (trình quản lý mật khẩu) | chỉ **public key** trong `/etc/ondo-backup/backup.env` | | `ondo-backup` |
| Key object storage | key **chỉ đọc** để khôi phục | key ghi trong `/etc/ondo-backup/rclone.conf` (root, 600) | | `ondo-backup` |
| URL Healthchecks | | `/etc/ondo-backup/backup.env` | | `ondo-backup`, `ondo-disk-check` |
| Data Protection keys (mã hóa cookie) | volume `dpkeys` | volume `dpkeys` | | `api` |

Biến không bí mật mà CI cần đặt ở **vars** (ai xem repo cũng thấy): `DEPLOY_ENABLED`, `VPS_HOST`, `VPS_KNOWN_HOSTS`, `SITE_HOST`.

## 4. Cổng

| Cổng | Ở đâu | Ai gọi được |
|---|---|---|
| 22 | VPS: SSH | Internet (chỉ khóa, không mật khẩu) |
| 80, 443 | VPS: Nginx trên host | Internet |
| 8080 | `api` publish ra `127.0.0.1:8080` | Chỉ chính VPS (Nginx, `curl` khi kiểm tra) |
| 8081 | `web` publish ra `127.0.0.1:8081` | Chỉ chính VPS |
| 5432 | `db`, **không publish** | Chỉ container cùng mạng `appnet` |
| 11434 | `ollama`, **không publish** | Chỉ container cùng mạng |
| 8000 | **Chỉ ở lab**: `proxy` đóng vai Nginx host | Máy cá nhân |

## 5. File trên VPS

| Đường dẫn | Chủ, quyền | Là gì |
|---|---|---|
| `/opt/ondo-shop/run/compose.yaml` | deploy, 644 | Chép từ `deploy/vps/compose.yaml` |
| `/opt/ondo-shop/run/.env` | deploy, **600** | Mọi giá trị riêng + 3 dòng `API_IMAGE`, `WEB_IMAGE`, `RELEASE_ID` (script deploy tự sửa) |
| `/opt/ondo-shop/run/init-db.sh` | deploy, 755 | Tạo role `ondo_app` lần đầu |
| `/opt/ondo-shop/run/release.json` | deploy | Bản đang chạy: sha, image, thời điểm, `by` (ai/cái gì deploy) |
| `/opt/ondo-shop/run/previous-release.json` | deploy | Bản chạy **ngay trước** lần deploy gần nhất (là bản quay về khi rollback 1 bước) |
| `/opt/ondo-shop/run/deploy-history.log` | deploy | Mỗi lần deploy thành công một dòng. `ondo-rollback` đọc file này |
| `/usr/local/sbin/ondo-deploy-wrapper` | root, 755 | Khóa CI bị ép chạy file này; nó kiểm tra tham số rồi gọi script dưới |
| `/usr/local/sbin/ondo-deploy-release` | root, 755 | Deploy 7 pha: prepare, backup, pull, migrate, rollout, verify, record |
| `/usr/local/sbin/ondo-rollback` | root, 755 | Liệt kê và quay về bản cũ (người chạy, có hỏi `yes`) |
| `/usr/local/sbin/ondo-backup`, `ondo-disk-check` | root, 755 | Backup đêm; kiểm tra ổ đĩa mỗi giờ |
| `/etc/systemd/system/ondo-*.service`, `.timer` | root | Hẹn giờ cho hai script trên |
| `/etc/sudoers.d/ondo-deploy` | root, 440 | Cho `deploy` chạy `ondo-deploy-release` bằng root không hỏi mật khẩu |
| `/etc/ondo-backup/backup.env`, `rclone.conf` | root, 600 | Cấu hình backup |
| `/etc/nginx/sites-available/ondo-shop` | root | Cấu hình Nginx (Certbot tự thêm phần HTTPS) |
| `/var/backups/ondo-shop/` | `deploy:deploy`, 700 (Bài 6 tạo; script root giữ đúng chủ này). File bên trong do script root ghi: chủ `root`, thường quyền 644. `deploy` vẫn **đọc** được (restore, `scp` về máy) và **xóa** được (xóa file là quyền của chủ thư mục). Chủ thư mục là `deploy` để các lệnh chạy bằng `deploy` không cần `sudo`: `pg_dump` tay ở Bài 13 Phần 2, `ls`, `scp` bản backup về laptop. Người khác trên VPS không vào được nhờ quyền 700 | Dump trước mỗi deploy (giữ 10) và dump đêm (giữ theo `KEEP_LOCAL_DAYS`) |
| `/var/log/nginx/ondo-shop.access.log` | root | Log Nginx có cột `rid=` |

## 6. Tài khoản cần có

| Tài khoản | Khi nào | Ghi chú |
|---|---|---|
| GitHub | Chặng 3 | Repo **công khai** để dùng branch protection và người duyệt miễn phí |
| Nhà cung cấp VPS | Bài 6 | Bật MFA. Ghi lại cách mở console cứu hộ |
| Tên miền (hoặc DuckDNS) | Bài 11 | |
| Object storage (R2/B2) | Bài 13 | Tạo bucket riêng, hai key: ghi (cho VPS), đọc (cho bạn) |
| Healthchecks.io | Bài 13 | Hai check: `backup` (1 ngày), `disk` (1 giờ) |
| Uptime monitor (UptimeRobot, Better Stack…) | Bài 15 | Gọi một request nghiệp vụ, ví dụ `https://shop.example.com/api/v1/product?pageSize=1` mỗi 5 phút, từ khóa `"success":true` (không gọi `/health/live`) |
| Groq (tùy chọn) | Bài 14 | |

## 7. Bảng mã thoát và mã HTTP hay gặp

| Thấy | Nghĩa thường gặp | Xem |
|---|---|---|
| `$LASTEXITCODE` = 2 sau `run --rm admin` | Thiếu `ADMIN_EMAIL` hoặc mật khẩu < 16 ký tự | [[Bài 8 - Database, migration và seed]] |
| `$LASTEXITCODE` = 3 sau `run --rm admin` | Email đã có nhưng không phải admin | [[Bài 8 - Database, migration và seed]] |
| Exit 137 | Hết RAM (OOM) | [[Exit code và OOM]] |
| HTTP 400 khi `curl` | Tên trong header `Host` không có trong `ALLOWED_HOSTS` | [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]] |
| HTTP 401 | Chưa đăng nhập, hoặc cookie không được gửi (thường do HTTP thay vì HTTPS) | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] |
| HTTP 429 | Rate limit của shop, hoặc của Groq | [[Rate limit]] |
| HTTP 502 | Nginx không gọi được app (app chết, sai cổng) | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] |
| HTTP 503 ở `/health/ready` | API sống nhưng chưa nối được database | [[Liveness và readiness]] |
| HTTP 504 | App trả lời quá lâu | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] |

## Liên quan
- [[Trước khi bắt đầu]] · [[Từ điển cho người mới]] · [[Sổ vận hành mẫu]]
