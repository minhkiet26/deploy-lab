---
tags: [devops]
loai: lab
status: chưa học
---

# Phụ lục: Bộ file deploy của dự án mẫu

> [!abstract] Đây là gì
> **Bản đồ** mọi file dùng để build, kiểm tra, deploy và vận hành trong dự án mẫu `ondo-shop-mau` (cách lấy: [[Trước khi bắt đầu#2. Ondo-Shop là gì, lấy ở đâu|Trước khi bắt đầu]]). Mỗi dòng ghi file nằm ở đâu, chạy ở đâu, và bài nào giải thích. Áp cho dự án của bạn: chép file, sửa những chỗ trong bảng cuối.
>
> **Dùng sau:** [[Bài 12 - CD tự động qua SSH|Bài 12]] · Đọc cùng [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]

> [!warning] Trước khi chép
> Shell script phải dùng xuống dòng **LF** (`.gitattributes` của dự án mẫu đã ép điều này; mở bằng VS Code, góc dưới phải ghi `LF`). Bí mật để ngoài Git. Mọi lệnh deploy đầu tiên do **bạn** chạy và đọc kết quả.

## Bản đồ file

| File (trong `ondo-shop-mau/`) | Chạy ở đâu | Vai trò | Bài |
|---|---|---|---|
| `deploy/Dockerfile`, `.dockerignore` | Máy bạn, CI | Image `api` nhiều giai đoạn, có label `revision` | [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core\|1]] |
| `frontend/Dockerfile`, `frontend/web.conf` | Máy bạn, CI | Image `web`: Nginx phục vụ file tĩnh, SPA fallback | [[Bài 10 - CI với GitHub Actions và GHCR\|10]] |
| `compose.yaml`, `.env.example`, `deploy/lab-proxy.conf` | Máy bạn | Lab đầy đủ: db, api, web, proxy đóng vai Nginx của VPS, các tác vụ `migrate`/`admin`/`seed` | [[Bài 3 - Docker Compose và vòng đời container\|3]], [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy\|Lab 1]] |
| `deploy/init-db.sh` | Container `db`, lần đầu | Tạo role `ondo_app` không phải superuser | [[Bài 8 - Database, migration và seed\|8]] |
| `global.json`, `dotnet-tools.json`, `packages.lock.json`, `frontend/.nvmrc`, `frontend/package-lock.json` | CI | Ghim phiên bản SDK, công cụ, thư viện | 10 |
| `.github/workflows/ci.yml` | GitHub Actions | `backend`, `frontend`, `secrets` → `publish` (GHCR, digest) → `deploy-production` | 10, 12 |
| `.github/dependabot.yml` | GitHub | PR cập nhật hằng tuần | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|15]] |
| `deploy/vps/compose.yaml`, `deploy/vps/.env.example` | VPS, `/opt/ondo-shop/run` | Kéo image theo digest; `ollama` ở profile `ai` | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|11]], [[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|14]] |
| `deploy/vps/nginx-ondo-shop.conf` | VPS, `/etc/nginx/sites-available` | Nginx host: `/api` → 8080, `/` → 8081, log có `rid=` | 11, 15 |
| `deploy/vps/ondo-deploy-wrapper` | VPS, `/usr/local/sbin` | Lệnh bị ép của khóa CI: kiểm `SHA API WEB [ACTOR]`, gọi `sudo -n` | 12 |
| `deploy/vps/sudoers-ondo-deploy` | VPS, `/etc/sudoers.d` | `deploy` chỉ được chạy đúng `ondo-deploy-release` bằng root | 12 |
| `deploy/vps/ondo-deploy-release` | VPS, `/usr/local/sbin` | Bảy pha prepare → backup → pull → migrate → rollout → verify → record | 12 |
| `deploy/vps/ondo-rollback` | VPS, `/usr/local/sbin` | Liệt kê và deploy lại một bản trong `deploy-history.log` | [[Bài 13 - Rollback, backup và khôi phục\|13]] |
| `deploy/vps/ondo-backup`, `systemd/ondo-backup.*` | VPS, mỗi đêm | Dump → `age` → `rclone` → Healthchecks | 13, [[Lab 5 - Backup tự động và diễn tập khôi phục\|Lab 5]] |
| `deploy/vps/ondo-disk-check`, `systemd/ondo-disk-check.*` | VPS, mỗi giờ | Cảnh báo ổ từ 80% | 15 |

Danh sách đầy đủ "file nào, chủ sở hữu, quyền" trên VPS: [[Bản đồ tra nhanh]].

## Áp vào dự án của bạn: những chỗ phải đổi

| Chỗ | Trong dự án mẫu | Đổi thành |
|---|---|---|
| `PREFIX=` trong `ondo-deploy-release` | `ghcr.io/owner/ondo-shop` | `ghcr.io/<tên GitHub, chữ thường>/<tên repo>` |
| `server_name` trong `nginx-ondo-shop.conf`, `ALLOWED_HOSTS` trong `.env` | `shop.example.com` | Tên miền của bạn |
| Đường dẫn project | `System/MySystem.slnx`, `System/src/MySystem.API` | Solution và project API của bạn (trong `ci.yml`, `deploy/Dockerfile`) |
| Cờ khởi động | `--migrate`, `--bootstrap-admin`, `--seed-demo` | Cờ bạn viết theo [[Bài 8 - Database, migration và seed\|Bài 8]] |
| Health | `/health/live`, `/health/ready` | Đường của bạn ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]]); sửa cả `ondo-deploy-release` |
| Tên database, role | `ondo_shop`, `ondo_app` | Tên của bạn: sửa `init-db.sh`, hai file compose, `ondo-backup`, `ondo-deploy-release` |
| Smoke test trong `ci.yml` | `/api/v1/product` có `"success":true` | Một request nghiệp vụ của bạn |
| Tên file, lock | `ondo-*`, `/var/lock/ondo-deploy.lock` | Giữ nguyên được; đổi thì đổi **đồng loạt** (backup và deploy phải dùng chung một lock) |

## Ý tưởng từ các bộ mẫu lớn hơn, nên biết

Các bộ mẫu CI/CD lớn hơn thường có thêm vài bước. Dự án mẫu bỏ đi để dễ đọc; khi dự án của bạn lớn lên thì cân nhắc:

| Bước | Làm gì | Vì sao dự án mẫu chưa có |
|---|---|---|
| `nginx -t` trong pha prepare | Kiểm cấu hình Nginx trước khi đổi gì | Dự án mẫu không đổi Nginx khi deploy |
| Smoke test so **phiên bản** từ Internet | Gọi URL công khai, so SHA trả về với SHA vừa deploy | Dự án mẫu so label trên VPS (pha verify), còn smoke test từ Internet chỉ kiểm "trả được sản phẩm". Muốn thêm: so header `X-App-Version` với `RELEASE_ID` |
| Smoke test **container** trong CI | Chạy image vừa build với một DB tạm, gọi `/health/ready` trước khi push | Integration test đã chạy API thật với PostgreSQL thật |
| Ngưỡng coverage, SAST (Semgrep) | Fail CI nếu test bao phủ thấp hoặc có mẫu code nguy hiểm | Ngoài phạm vi khóa |
| Composite action `deploy-vps` | Gói bước SSH thành action dùng lại cho staging và production | Chỉ có một môi trường |

> [!danger] Composite action kiểu `sudo -n ... $SHA ...` **không** dùng chung được với `command=`
> Nhiều bộ mẫu gửi qua SSH nguyên chuỗi `"sudo -n /usr/local/sbin/<lệnh> $SHA $API $WEB"`. Với khóa CI có `restrict,command="/usr/local/sbin/ondo-deploy-wrapper"` ([[Bài 12 - CD tự động qua SSH#Phần 1. Hai khóa SSH, hai mục đích|Bài 12]]), wrapper nhận chuỗi đó làm `SSH_ORIGINAL_COMMAND` và đọc `sha=sudo`, `api=-n`… → **từ chối** (mã 2). Muốn dùng action như vậy thì sửa nó chỉ gửi `"$SHA $API $WEB $ACTOR"`, giống bước "Gửi lệnh deploy cho wrapper" trong `ci.yml`.

Các thói quen tốt đáng chép từ những action như vậy: ghi khóa vào thư mục tạm và **xóa khi thoát** (`trap 'rm -rf "$dir"' EXIT`), thêm `-o BatchMode=yes` để SSH không bao giờ treo chờ nhập mật khẩu, `-o ConnectTimeout=15` để lỗi mạng báo nhanh.

> [!todo] Dùng phụ lục này
> - [ ] Mở `ci.yml`, đánh dấu từng job ứng với bước nào của [[Bài 9 - CI-CD là gì và vì sao cần|Bài 9]].
> - [ ] Điền bảng "phải đổi" cho dự án của bạn.
> - [ ] Chỉ chép file sang repo của bạn sau khi đã sửa hết, rồi chạy `bash -n` cho từng script.

## Liên quan
- [[Bài 12 - CD tự động qua SSH]] · [[Lab 4 - CD tự động và diễn tập rollback]] · [[Bản đồ tra nhanh]] · [[Nguồn đã kiểm chứng]]
- [[00 - Mục lục]]
