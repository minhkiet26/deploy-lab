---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 3: Deploy Ondo-Shop lên VPS từ GHCR

> [!abstract] Bạn sẽ làm gì
> Đưa dự án lên một VPS Ubuntu thật, chạy qua `https://shop.<tên-miền-của-bạn>`, bằng **đúng hai image CI đã đẩy lên GHCR** ở [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]]. Không build trên VPS, không có source trên VPS. DB không ra Internet, API và web chỉ nghe loopback, migration là bước riêng, có admin đầu tiên, và một **sổ vận hành** đủ để người khác (hoặc bạn 3 tháng sau) làm lại được.
>
> **Học sau:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] · **Cần:** VPS đã chuẩn bị và đăng nhập GHCR theo [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], một tên miền, hai digest từ Lab 2 · **Thời gian:** 2 buổi · **Chi phí:** VPS 4 GB khoảng 5–12 USD/tháng; tên miền miễn phí (DuckDNS) hoặc khoảng 10–15 USD/năm (xem [[Trước khi bắt đầu#5. Tài khoản và chi phí|Trước khi bắt đầu]])

> [!warning] Mức kiểm chứng
> Mọi file dùng ở đây là file thật trong `ondo-shop-mau/deploy/vps/`. Trên lab đã chạy: `nginx -t` với cấu hình VPS, chuỗi migrate → admin → api/web, kiểm tra `AllowedHosts` (Bài 7, 8, 11). Các bước DNS, Certbot và reboot cần VPS thật nên làm theo tài liệu chính thức được dẫn trong Bài 5 và Bài 11. Làm trên VPS **mới**, dữ liệu rỗng.

## Mốc 0: Sổ vận hành

Chép [[Sổ vận hành mẫu]] thành `SO-VAN-HANH.md` **ngoài repo** (không chứa mật khẩu). Điền **khi làm**, không điền sau: IP VPS, tên miền, nơi giữ nameserver, đường vào console cứu hộ của nhà cung cấp, vị trí `.env`, tên volume, ngày hết hạn token GHCR, digest đang chạy.

## Mốc 1: DNS

Tạo bản ghi A `shop` → IP VPS ở nhà cung cấp **đang giữ nameserver** (DuckDNS: điền IP vào ô của tên phụ). Không tạo AAAA nếu chưa cấu hình IPv6.

```powershell
# Máy cá nhân · PowerShell
Resolve-DnsName shop.TEN_MIEN -Type A
```

> [!success]- Xong khi
> Trả đúng IP VPS, và `http://shop.TEN_MIEN` hiện trang chào Nginx (Nginx đã cài ở Bài 6, chưa có site Ondo).

## Mốc 2: Thư mục chạy

Làm đúng [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 2. Thư mục chạy trên VPS|Bài 11 Phần 2]]:

1. Từ máy cá nhân, `scp` ba file: `deploy/vps/compose.yaml`, `deploy/init-db.sh` lên `/opt/ondo-shop/run/`, `deploy/vps/nginx-ondo-shop.conf` lên `/tmp/`.
2. Trên VPS, tạo `.env` quyền 600 từ mẫu `deploy/vps/.env.example` (lệnh `install` ở dòng đầu mẫu). Điền:

| Biến | Giá trị |
|---|---|
| `API_IMAGE`, `WEB_IMAGE` | Hai digest đầy đủ từ Lab 2 (`ghcr.io/ten_github/ondo-shop/api@sha256:...`) |
| `ALLOWED_HOSTS` | `shop.TEN_MIEN;localhost;127.0.0.1` (thiếu `localhost;127.0.0.1` thì `curl` kiểm tra trên VPS bị **400**) |
| `KNOWN_PROXY` | `172.30.70.1` (để nguyên) |
| `POSTGRES_PASSWORD`, `APP_DB_PASSWORD` | Hai chuỗi **khác nhau** từ `openssl rand -hex 32` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Email của bạn, mật khẩu ≥ 16 ký tự (xóa sau Mốc 3) |
| Phần AI | Để nguyên (tắt), bật ở [[Lab 6 - Bật chat AI trên VPS\|Lab 6]] |

```bash
# VPS · deploy
cd /opt/ondo-shop/run && chmod 755 init-db.sh
docker compose config --quiet && echo "compose OK"
ls -l .env
```

> [!success]- Xong khi
> `compose OK`, `ls -l .env` là `-rw-------`, và trên VPS **không có** thư mục source nào.

## Mốc 3: Kéo image, migrate, admin, khởi động

Chạy **từng dòng** chuỗi ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 3. Kéo image và khởi động đúng thứ tự|Bài 11 Phần 3]], đọc kết quả theo bảng ngay dưới chuỗi đó. Ba dòng quan trọng nhất (`config`, `migrate`, `admin`) có `&& echo "... OK"`: **không thấy chữ OK thì dừng**, đừng dán dòng tiếp theo. Các dòng còn lại, so với cột "Thấy gì là đúng" trong bảng. Rồi kiểm tra role database:

```bash
docker compose exec db psql -U postgres -d ondo_shop -c '\du'
grep '^ADMIN_PASSWORD=' .env      # phải là ADMIN_PASSWORD= (trống)
```

> [!success]- Xong khi
> `MIGRATE OK`, `ADMIN OK`, ready trả `{"status":"ready"}`, web trả `200`, label khớp SHA commit của Lab 2, `\du` có role `ondo_app` **không** có `Superuser`, và `ADMIN_PASSWORD` đã trống.

> [!tip]- Nếu `pull` báo `denied`
> Chạy lại phần đăng nhập GHCR ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR|Bài 6]] bằng đúng user `deploy`, không `sudo`; kiểm tra token còn hạn và có `read:packages`.

## Mốc 4: Nginx trên host

Cài file `/tmp/nginx-ondo-shop.conf` theo [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 4. Cấu hình Nginx trên host|Bài 11 Phần 4]] (sửa `server_name`), `sudo nginx -t`, `sudo systemctl reload nginx`.

> [!success]- Xong khi
> `http://shop.TEN_MIEN` hiện giao diện; tab Network chỉ có **một** request đỏ là `/api/v1/auth/me` trả `401` (trang hỏi "đã đăng nhập chưa?", chưa đăng nhập thì 401 là đúng), ngoài ra không có request đỏ nào; `/api/v1/product` trả `"items":[]` (production không có dữ liệu demo). Đăng nhập **chưa** chạy được: cookie bắt buộc HTTPS ([[Bài 5 - DNS, HTTPS và reverse proxy#Phần 6. Vì sao đăng nhập chỉ chạy sau khi có HTTPS|Bài 5 Phần 6]]).

## Mốc 5: HTTPS

```bash
# VPS · có sudo
sudo certbot --nginx -d shop.TEN_MIEN
sudo certbot renew --dry-run
```

> [!success]- Xong khi
> `http://` chuyển 301 sang `https://`; trình duyệt hiện ổ khóa; `--dry-run` báo `Congratulations, all simulated renewals succeeded`.

## Mốc 6: Kiểm tra từ ngoài và từ "kẻ lạ"

```powershell
# Máy cá nhân · PowerShell
Test-NetConnection IP_VPS -Port 5432     # phải THẤT BẠI
Test-NetConnection IP_VPS -Port 8080     # phải THẤT BẠI
Test-NetConnection IP_VPS -Port 8081     # phải THẤT BẠI
curl.exe -s "https://shop.TEN_MIEN/api/v1/product?pageSize=1"
curl.exe -s https://shop.TEN_MIEN/swagger/index.html | Select-String swagger-ui   # không in gì
```

> [!info] `Test-NetConnection` chạy khoảng 20 giây
> Khi cổng bị chặn, lệnh chờ rồi in cảnh báo màu vàng. Máy không treo. Dòng cần đọc là `TcpTestSucceeded : False`: đó là kết quả **đúng**.

Trên trình duyệt: đăng nhập admin, thêm một sản phẩm, mở trang khách thấy sản phẩm đó, bấm F5 vẫn còn đăng nhập.

> [!success]- Xong khi
> Ba cổng `False`; API trả `"success":true`; lệnh swagger **không in gì**. Đường dẫn lạ trả `200` kèm trang HTML của frontend (SPA fallback, [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]), không phải trang Swagger: đó là đúng. [Đã chạy] trên lab: `/swagger/index.html` và `/openapi/v1.json` đều trả `<!doctype html>` của frontend; đăng nhập và thêm sản phẩm được.

## Mốc 7: Khởi động lại toàn máy

```bash
sudo reboot
```

Đợi 1–2 phút, **không làm gì trên VPS**, rồi chạy lại Mốc 6.

> [!success]- Xong khi
> Mọi thứ tự lên lại: Nginx, DB, API, web, chứng chỉ. Sản phẩm đã tạo vẫn còn, vẫn đăng nhập được (khóa cookie nằm trong volume `dpkeys`).

> [!todo] Tiêu chí hoàn thành
> - [ ] `https://shop.TEN_MIEN` chạy đủ luồng: xem, đăng nhập, thêm sản phẩm.
> - [ ] VPS chạy đúng digest từ CI, không có source.
> - [ ] 5432, 8080, 8081 không ra Internet. Không lộ Swagger/OpenAPI.
> - [ ] API dùng `ondo_app`; có đúng một admin; `ADMIN_PASSWORD` đã xóa khỏi `.env`.
> - [ ] Sống sót sau `reboot` mà không cần thao tác tay.
> - [ ] Sổ vận hành đủ để làm lại từ VPS trống ([[Dựng lại VPS từ đầu]]).

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** shop chạy trên tên miền thật, có HTTPS, VPS chỉ kéo image theo digest.
> - **Giải thích được:** vì sao sau Certbot, bản cấu hình Nginx đúng là bản trên VPS, và phải chép về lưu.
> - **Làm được:** `sudo reboot` rồi shop tự lên lại mà không cần thao tác tay; kiểm từ "kẻ lạ" như Mốc 6.
> - **Sửa được:** chạy danh sách nghiệm thu của [[Diễn tập sự cố và tự đánh giá - Chặng 4|Diễn tập Chặng 4]] trên chính VPS của bạn: mọi dòng đạt, kể cả đăng nhập và thêm sản phẩm.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** sổ vận hành đủ để dựng lại từ VPS trống ([[Dựng lại VPS từ đầu]]).

## Liên quan
- Bài học: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] · [[Bài 8 - Database, migration và seed]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- Tiếp theo: [[Bài 12 - CD tự động qua SSH]]
- [[00 - Mục lục]]
