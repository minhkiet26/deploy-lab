---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 3: Deploy Ondo-Shop lên VPS từ GHCR

> [!abstract] Bạn sẽ làm gì
> Đưa Ondo-Shop lên một VPS Ubuntu thật, chạy qua `https://shop.<tên-miền-của-bạn>`, bằng **đúng hai image CI đã đẩy lên GHCR** ở [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]]. Không build trên VPS, không chép file từ máy lên. DB không ra Internet, API và web chỉ nghe loopback, migration là bước riêng, và một **sổ vận hành** ghi đủ để người khác (hoặc bạn 3 tháng sau) làm lại được.
>
> **Học sau:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] · **Cần:** VPS đã chuẩn bị và đăng nhập GHCR theo [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], một tên miền, hai digest từ Lab 2 · **Thời gian:** 2 buổi · **Chi phí:** VPS + tên miền

> [!warning] Mức kiểm chứng
> Lab **chưa được chạy** lúc soạn. Làm trên VPS **mới**, dữ liệu rỗng cho lần đầu. Trên VPS có dữ liệu thật thì **backup trước** mọi bước đụng tới DB.

## Mốc 0: Sổ vận hành

Tạo `SO-VAN-HANH.md` (ngoài repo, không chứa mật khẩu) với các mục: IP VPS, tên miền, nhà cung cấp DNS, đường vào console cứu hộ, vị trí `.env`, tên volume, ngày hết hạn token GHCR, digest đang chạy, lệnh khởi động, lệnh kiểm tra. Ghi **khi làm**, không ghi sau.

## Mốc 1: DNS

Tạo bản ghi A `shop` → IP VPS ở nhà cung cấp **đang giữ nameserver**. Không tạo AAAA nếu chưa cấu hình IPv6.

> [!success]- Xong khi
> `Resolve-DnsName shop.TEN_MIEN -Type A` trả đúng IP, và `http://shop.TEN_MIEN` hiện trang chào Nginx.

## Mốc 2: Thư mục chạy

Trong `/opt/ondo-shop/run/` trên VPS, tạo bằng `nano`:
1. `compose.yaml` theo [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 2. Thư mục chạy trên VPS|Bài 11 Phần 2]] (có `web`, `api`, `migrate`, `db`, subnet cố định).
2. `init-db.sh` theo [[Bài 8 - Database, migration và seed#Phần 1. Hai tài khoản database|Bài 8]], `chmod 755`.
3. `.env` quyền 600: `API_IMAGE` và `WEB_IMAGE` là hai digest từ Lab 2, cùng mật khẩu, JWT key, `ALLOWED_HOSTS`, `ReverseProxy__KnownProxy` (gateway `172.30.70.1`).

> [!success]- Xong khi
> `docker compose config --quiet` không báo lỗi, `ls -l .env` là `-rw-------`, và **không có** thư mục source nào trên VPS.

## Mốc 3: Kéo image và khởi động

```bash
docker compose pull api web
docker compose up -d --wait db
docker compose run --rm migrate; echo "exit=$?"
docker compose up -d --no-deps api web
curl -fsS http://127.0.0.1:8080/health/ready
curl -fsSI http://127.0.0.1:8081/ | head -n 1
docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$(docker compose ps -q api)"
docker compose exec db psql -U postgres -d ondo_shop -c '\du'
```

Sau đó bootstrap admin một lần (`--bootstrap-admin`, nếu bạn đã viết nhánh này), rồi **xóa** `ADMIN_PASSWORD` khỏi `.env`.

> [!success]- Xong khi
> `exit=0`, ready trả `{"status":"ready"}`, web trả `200`, label khớp SHA commit của Lab 2, `\du` có role `ondo_app` **không** phải superuser.

> [!tip]- Nếu `pull` báo `denied`
> Chạy lại phần đăng nhập GHCR ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR|Bài 6]] bằng đúng user `deploy`; kiểm tra token còn hạn và có `read:packages`.

## Mốc 4: Nginx trên host

Tạo site theo [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 4. Cấu hình Nginx trên host|Bài 11 Phần 4]], `nginx -t`, reload.

> [!success]- Xong khi
> `http://shop.TEN_MIEN` hiện Ondo-Shop và danh sách sản phẩm (có thể rỗng) tải không lỗi trong tab Network.

## Mốc 5: HTTPS

```bash
sudo certbot --nginx -d shop.TEN_MIEN
sudo certbot renew --dry-run
```

> [!success]- Xong khi
> `http://` chuyển 301 sang `https://`; trình duyệt hiện ổ khóa; `--dry-run` thành công.

## Mốc 6: Kiểm tra từ ngoài và từ "kẻ lạ"

```powershell
Test-NetConnection IP_VPS -Port 5432     # phải THẤT BẠI
Test-NetConnection IP_VPS -Port 8080     # phải THẤT BẠI
Test-NetConnection IP_VPS -Port 8081     # phải THẤT BẠI
curl.exe -s "https://shop.TEN_MIEN/api/v1/product?Paginator.PageSize=1"
curl.exe -s https://shop.TEN_MIEN/swagger/index.html | Select-String swagger   # không có kết quả
```

Trên trình duyệt: đăng nhập admin, tạo một sản phẩm, xem ở trang khách, F5 ở route con, mở chat (WebSocket 101).

## Mốc 7: Khởi động lại toàn máy

```bash
sudo reboot
```

Đợi 1–2 phút, **không làm gì trên VPS**, rồi chạy lại Mốc 6.

> [!success]- Xong khi
> Mọi thứ tự lên lại: Nginx, DB, API, web, chứng chỉ. Sản phẩm đã tạo vẫn còn.

> [!todo] Tiêu chí hoàn thành
> - [ ] `https://shop.TEN_MIEN` chạy đủ luồng: xem, đăng nhập, quản trị, chat.
> - [ ] VPS chạy đúng digest từ CI, không có source, không có file chép tay.
> - [ ] 5432, 8080, 8081 không ra Internet. Swagger tắt.
> - [ ] API dùng `ondo_app`; không còn tài khoản demo.
> - [ ] Sống sót sau `reboot` mà không cần thao tác tay.
> - [ ] Sổ vận hành đủ để làm lại từ VPS trống.

## Liên quan
- Bài học: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] · [[Bài 8 - Database, migration và seed]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- Tiếp theo: [[Bài 12 - CD tự động qua SSH]]
- [[00 - Mục lục]]
