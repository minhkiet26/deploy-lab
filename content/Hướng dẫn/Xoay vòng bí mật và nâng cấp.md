---
tags: [devops]
loai: hướng dẫn
---

# Xoay vòng bí mật và nâng cấp

> [!abstract] Khi nào dùng
> - Nghi một mật khẩu, khóa hay token bị lộ (lỡ commit, lỡ dán vào chat, người từng có quyền rời nhóm).
> - Định kỳ, ví dụ mỗi 6 tháng.
> - Nâng cấp Ubuntu, Docker, PostgreSQL, .NET, Nginx, Ollama.
>
> Nguyên tắc chung khi xoay vòng: **tạo cái mới → cho hệ thống dùng cái mới → kiểm tra → mới thu hồi cái cũ.** Thu hồi trước là tự làm sập dịch vụ.

## 1. Xoay vòng từng bí mật

Mọi lệnh dưới đây: **VPS · Bash (deploy)**, ở `/opt/ondo-shop/run`, trừ khi ghi khác. Tạo giá trị mới: `openssl rand -hex 32`.

### Mật khẩu database của API (`APP_DB_PASSWORD`)

Đổi trong `.env` **không** đổi mật khẩu đã lưu trong PostgreSQL (biến này chỉ dùng lần đầu tạo volume). Phải đổi trong database trước:

```bash
NEW=$(openssl rand -hex 32)
docker compose exec -T db psql -U postgres -d ondo_shop -v pw="$NEW" <<'SQL'
ALTER ROLE ondo_app PASSWORD :'pw';
SQL
sed -i "s|^APP_DB_PASSWORD=.*|APP_DB_PASSWORD=$NEW|" .env
docker compose up -d --no-deps --wait api  # tạo lại CHỈ api với chuỗi kết nối mới
curl -fsS http://127.0.0.1:8080/health/ready
unset NEW
```

Giữa lệnh `ALTER ROLE` và lúc API mới chạy (vài giây), kết nối mới của API cũ bị từ chối. Làm vào giờ vắng khách. Có `--no-deps` vì `db` cũng có biến `APP_DB_PASSWORD`: thiếu nó thì Compose tạo lại cả `db` (vô hại với dữ liệu nhưng database tắt vài giây). Lần `docker compose up` đầy đủ sau đó (deploy kế tiếp) cũng sẽ tạo lại `db` một lần vì lý do này.

> [!tip] Đường quay lại nếu lỡ mất mật khẩu mới
> `NEW` chỉ sống trong phiên shell. Lỡ `sed` không ghi được hay phiên đứt trước khi `.env` có giá trị mới: chạy lại khối trên với một `NEW` khác. `docker compose exec db psql -U postgres` **không cần** mật khẩu, vì image `postgres:17` tin mọi kết nối qua socket bên trong container (`local all all trust`) [Đã chạy 17/12/2026, đổi mật khẩu `postgres` thành giá trị không ai biết rồi vẫn vào lại được]. Vì vậy đổi mật khẩu cả `postgres` cũng không tự khóa mình ngoài database, miễn còn quyền chạy `docker` trên VPS.

### Mật khẩu quản trị PostgreSQL (`POSTGRES_PASSWORD`)

Như trên, thay `ondo_app` bằng `postgres` và `APP_DB_PASSWORD` bằng `POSTGRES_PASSWORD`. Không cần tạo lại `api` (API không dùng nó); lần migrate sau sẽ đọc giá trị mới. Kiểm tra: `docker compose run --rm migrate` thoát `0`.

### Mật khẩu admin của website

Dự án mẫu chưa có trang "đổi mật khẩu". Cách làm: xóa tài khoản admin rồi tạo lại bằng lệnh bootstrap.

```bash
docker compose exec -T db psql -U postgres -d ondo_shop -c "DELETE FROM \"Users\" WHERE \"Email\" = 'admin@example.com';"
nano .env                                   # đặt ADMIN_PASSWORD mới (>= 16 ký tự)
docker compose run --rm admin; echo "exit $?"
nano .env                                   # xóa giá trị ADMIN_PASSWORD
```

### Khóa SSH của CI

**Máy cá nhân · PowerShell**: tạo cặp mới `ssh-keygen -t ed25519 -f ondo-ci-new -N "" -C ondo-ci` (đúng `-N ""`; kiểm bằng `ssh-keygen -y -P "" -f ondo-ci-new`: phải in ra khóa công khai, không báo `incorrect passphrase`). Trên VPS, **thêm** dòng mới vào `~deploy/.ssh/authorized_keys` với đúng tiền tố `restrict,command="/usr/local/sbin/ondo-deploy-wrapper" ` như dòng cũ. Trên GitHub, cập nhật secret `VPS_SSH_KEY` của environment `production`. Chạy lại một deploy, thấy xanh → **xóa dòng cũ** trong `authorized_keys` → xóa hai file khóa trên máy cá nhân.

### Token đọc GHCR trên VPS

Tạo token mới (GitHub → Settings → Developer settings → Personal access tokens (classic), chỉ quyền `read:packages`). Trên VPS: `docker login ghcr.io -u TEN_GITHUB` và dán token mới. Thử `docker compose pull`. Được rồi mới **Revoke** token cũ trên GitHub.

### Groq API key

Tạo key mới trên Groq → sửa `GROQ_API_KEY` trong `.env` → `docker compose up -d --wait api` → hỏi trợ lý một câu → xóa key cũ trên Groq.

### Khóa mã hóa backup (age)

Tạo cặp mới `age-keygen -o age-ondo-2027.key` (**máy cá nhân**), đổi `AGE_RECIPIENT` trong `/etc/ondo-backup/backup.env` sang public key mới, chạy `sudo systemctl start ondo-backup.service` và thử giải mã bản mới. **Giữ private key cũ** cho tới khi mọi bản backup mã hóa bằng nó đã hết hạn và bị xóa.

### Key object storage, URL Healthchecks

Tạo key/URL mới, sửa `/etc/ondo-backup/rclone.conf` hoặc `backup.env`, chạy backup thử, rồi xóa cái cũ.

### Khóa mã hóa cookie (Data Protection)

Không cần xoay tay: .NET tự tạo khóa mới mỗi 90 ngày và giữ khóa cũ để đọc cookie cũ. Nghi lộ volume `dpkeys` thì xóa volume đó: mọi người bị đăng xuất, đăng nhập lại là xong.

## 2. Nâng cấp

| Thành phần | Bản vá nhỏ (an toàn) | Bản lớn (cần chuẩn bị) |
|---|---|---|
| **Ubuntu** | `unattended-upgrades` tự cài bản vá bảo mật (Bài 6). Thỉnh thoảng `sudo apt update && sudo apt upgrade`, xem `/var/run/reboot-required` có tồn tại không thì khởi động lại vào giờ vắng | 24.04 → 26.04: dựng VPS mới theo [[Dựng lại VPS từ đầu]] thay vì nâng tại chỗ |
| **Docker Engine** | `sudo apt upgrade` (gói `docker-ce`). Container tự bật lại nhờ `restart: unless-stopped`. Kiểm tra `docker compose ps` sau đó | Đọc release notes trước |
| **Nginx (host)** | `sudo apt upgrade`, rồi `sudo nginx -t` | |
| **.NET runtime, Nginx trong image, Node** | Không sửa trên VPS. Workflow có lịch **build lại hằng tháng** (`schedule`), kéo image nền mới nhất của cùng bản (aspnet:10.0, nginx:1.30-alpine), rồi deploy như bình thường | Đổi bản lớn (.NET 10 → 11): Dependabot mở PR, đọc ghi chú phá vỡ tương thích, chạy CI, thử trên lab |
| **PostgreSQL** | `postgres:17` tự lấy bản vá mới nhất của 17 khi `docker compose pull db && docker compose up -d --wait db` (vài giây ngừng) | 17 → 18: **không** đổi tag rồi bật lên (dữ liệu bản 17 không mở được bằng 18). Làm: backup → tạo volume mới với `postgres:18` → khôi phục như [[Dựng lại VPS từ đầu#Khôi phục database (bước 6)\|bước 6]] → kiểm tra → mới xóa volume cũ. Lưu ý `postgres:18` đổi đường dẫn dữ liệu mặc định thành `/var/lib/postgresql/18/docker`: đọc trang image trên Docker Hub trước |
| **Ollama** | Đổi `OLLAMA_VERSION` trong `.env` → `docker compose up -d ollama` | Đổi model embedding: phải reindex toàn bộ ([[Embedding và vector]]) |
| **Action trong workflow** | Dependabot mở PR. CI xanh thì merge | |

## Liên quan
- [[Sổ vận hành mẫu]] · [[Bản đồ tra nhanh]] · [[Biến môi trường và secret]] · [[PostgreSQL role và quyền]]
