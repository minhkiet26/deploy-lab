---
tags: [devops]
loai: hướng dẫn
---

# Dựng lại VPS từ đầu

> [!abstract] Khi nào dùng
> - VPS cũ hỏng, bị xâm nhập, hoặc nhà cung cấp mất dữ liệu.
> - Đổi nhà cung cấp, đổi VPS mạnh hơn.
> - Diễn tập định kỳ (mỗi quý một lần) để biết RTO thật của bạn.
>
> Trang này gom các bước rải rác ở Bài 6, 11, 12, 13 thành **một danh sách theo đúng thứ tự**. Bấm giờ từ bước 1 tới bước 9: đó là RTO thật.

## Cần có trong tay trước khi bắt đầu

Những thứ này **không** nằm trên VPS cũ, hoặc bạn phải giả định VPS cũ đã mất:

- [ ] Repo GitHub (chứa `deploy/vps/` và workflow).
- [ ] Bản backup mới nhất trên object storage + **key chỉ đọc** + **age private key** (trong trình quản lý mật khẩu).
- [ ] Nội dung `.env` trên VPS (cất trong trình quản lý mật khẩu khi dựng lần đầu). Không có thì tạo mật khẩu mới, nhưng `APP_DB_PASSWORD` mới phải đặt **trước** khi tạo database (bước 5).
- [ ] Tài khoản nhà cung cấp VPS, quản lý DNS, GitHub, Healthchecks.

## Các bước

| # | Việc | Chi tiết ở | Kiểm tra trước khi đi tiếp |
|---|---|---|---|
| 1 | Tạo VPS Ubuntu 24.04, thêm SSH key của bạn | [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] | `ssh root@IP_MOI` vào được |
| 2 | Tạo user `deploy`, tắt đăng nhập mật khẩu và root, UFW (22, 80, 443), cài Docker, Nginx, thêm `deploy` vào nhóm `docker` | Bài 6 | `ssh deploy@IP_MOI` rồi `docker ps` không lỗi; `sudo ufw status` |
| 3 | `docker login ghcr.io` bằng user `deploy` | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] | `docker pull` được một image của bạn |
| 4 | Chép `compose.yaml`, `init-db.sh`, `.env` vào `/opt/ondo-shop/run`; `.env` quyền 600. `API_IMAGE`/`WEB_IMAGE` = digest **của bản đang chạy trên VPS cũ**. VPS cũ đã mất thì lấy ở: **sổ vận hành** (nếu bạn chép sau mỗi lần deploy), hoặc trên GitHub: tab **Deployments** → lần deploy `production` thành công gần nhất → mở lượt chạy đó → trang tóm tắt của job `publish` có hai digest | Bài 11 | `docker compose config --images` in đúng hai digest |
| 5 | **Chỉ** bật database: `docker compose up -d --wait db` | | Log `db` có dòng `init-db.sh: role ondo_app created.` |
| 6 | **Khôi phục** bản backup vào database còn trống (xem bên dưới). **Không** chạy migrate trước | [[Bài 13 - Rollback, backup và khôi phục]] | `pg_restore` thoát `0` và **không** có dòng `warning: errors ignored` |
| 7 | Chạy migrate (đề phòng backup cũ hơn bản app), rồi bật app: `run --rm migrate` → `up -d --wait api web` | | Trên VPS, `curl` tới `127.0.0.1:8080/health/ready` trả `{"status":"ready"}`; số sản phẩm đúng như trước |
| 8 | Nginx + Certbot, rồi đổi bản ghi DNS sang IP mới | [[Bài 5 - DNS, HTTPS và reverse proxy]], Bài 11 | Từ máy cá nhân: `https://shop.example.com/health/ready` trả 200, đăng nhập admin được |
| 9 | Cài lại wrapper, sudoers, khóa CI (`authorized_keys`), backup, timer; cập nhật `VPS_HOST` và `VPS_KNOWN_HOSTS` trên GitHub | [[Bài 12 - CD tự động qua SSH]], Bài 13, [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] | Merge một thay đổi nhỏ → job deploy xanh; `systemctl list-timers ondo-*` có 2 dòng |
| 10 | (Nếu bật AI) `COMPOSE_PROFILES=ai` trong `.env`, `docker compose up -d ollama`, `ollama pull` đúng tag model cũ, đăng nhập admin bấm **Cập nhật chỉ mục AI** | [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]] | `/api/v1/ai/status` có `"enabled":true`; hỏi thử trả đúng sản phẩm |

> [!warning] Người dùng bị đăng xuất
> Khóa mã hóa cookie (Data Protection keys) nằm trong volume `dpkeys` trên VPS cũ, không nằm trong backup database. VPS mới tạo khóa mới nên mọi người phải **đăng nhập lại**. Chấp nhận được với khóa học. Muốn tránh thì backup thêm volume `dpkeys` (`docker run --rm -v ondo-shop_dpkeys:/k alpine tar -C /k -czf - .`).

## Khôi phục database (bước 6)

**VPS mới · Bash (deploy)**, ở `/opt/ondo-shop/run`. Máy cá nhân đã tải file backup về và giải mã:

**Máy cá nhân · PowerShell**
```powershell
rclone --config .\rclone-readonly.conf copy offsite:ten-bucket/ondo-shop/nightly-20261214T023000Z.dump.age .
rclone --config .\rclone-readonly.conf copy offsite:ten-bucket/ondo-shop/nightly-20261214T023000Z.doi-chung.txt .
age -d -i $HOME\age-ondo.key -o ondo.dump nightly-20261214T023000Z.dump.age
scp ondo.dump nightly-20261214T023000Z.doi-chung.txt deploy@IP_MOI:/tmp/
Remove-Item ondo.dump        # đừng để bản giải mã nằm lại trên máy
```

**VPS mới · Bash (deploy)**
```bash
cd /opt/ondo-shop/run
docker compose exec -T db pg_restore -U postgres -d ondo_shop < /tmp/ondo.dump
echo "pg_restore exit: $?"
rm /tmp/ondo.dump
# Số dòng + checksum từng bảng, cùng câu với ondo-backup, so với số đối chứng ghi lúc backup
docker compose exec -T db psql -X -tA -U postgres -d ondo_shop > /tmp/sau-restore.txt <<'SQL'
SELECT 'Products', count(*), md5(coalesce(string_agg(t::text, '|' ORDER BY "Id"), '')) FROM "Products" t
UNION ALL
SELECT 'Users', count(*), md5(coalesce(string_agg(t::text, '|' ORDER BY "Id"), '')) FROM "Users" t;
SQL
diff /tmp/nightly-20261214T023000Z.doi-chung.txt /tmp/sau-restore.txt && echo "KHỚP số đối chứng"
```

> [!success]- Kết quả mong đợi [Đã chạy]
> `pg_restore exit: 0`, không in gì khác; `diff` không in gì và dòng cuối là `KHỚP số đối chứng`. Đừng so với "số sản phẩm nhớ được trước khi mất VPS": con số đó thường là của một thời điểm khác bản backup ([[Bài 13 - Rollback, backup và khôi phục#Bản backup và database đang chạy là hai thời điểm khác nhau|Bài 13 Phần 5]]). Câu SQL giống [[Lab 5 - Backup tự động và diễn tập khôi phục#Mốc 7: Restore bản ngoài VPS trên máy cá nhân|Lab 5 Mốc 7]] [Đã chạy 17/12/2026 trên máy]; phần `diff` trên VPS mới chưa chạy trên VPS thật. Đã chạy thử với dự án mẫu: database mới tạo bằng `init-db.sh`, khôi phục bản dump → exit 0, `ondo_app` đọc được bảng.

> [!failure]- Nếu thấy `relation "Products" already exists` và `errors ignored on restore: 12`
> Bạn đã chạy `migrate` (hoặc khởi động API) **trước** khi restore, nên bảng đã có. [Đã chạy] đúng thông báo này. Dữ liệu **không** được nạp đủ dù lệnh vẫn chạy xong. Làm lại sạch:
> ```bash
> docker compose down            # dừng app, giữ volume
> docker volume rm ondo-shop_pgdata
> docker compose up -d --wait db # init-db.sh chạy lại, tạo ondo_app
> ```
> rồi khôi phục lại từ đầu.

## Vì sao thứ tự là "db trống → restore → migrate → app"

- `init-db.sh` chỉ chạy khi volume **trống**: nó tạo role `ondo_app` mà bản dump cần để cấp quyền. Thiếu role → lỗi `role "ondo_app" does not exist` ở các dòng `GRANT`.
- Bản dump chứa cả bảng `__EFMigrationsHistory`. Migrate **sau** restore chỉ chạy những migration mà bản backup chưa có. Migrate **trước** thì tạo bảng rỗng và restore va vào đó.
- API bật trước khi restore xong có thể nhận request và ghi dữ liệu vào database đang dở.

## Sau khi dựng lại: lịch sử deploy bắt đầu từ trống

`deploy-history.log` và `release.json` nằm trên VPS cũ nên mất theo. Trên VPS mới, `sudo ondo-rollback` báo `No /opt/ondo-shop/run/deploy-history.log yet.` cho tới khi pipeline deploy xong lần đầu. Hai việc nên làm:
- **Từ giờ:** sau mỗi lần deploy thành công, chép dòng cuối của `deploy-history.log` (SHA, hai digest, `by=`) vào [[Sổ vận hành mẫu|sổ vận hành]]. Sổ nằm ngoài VPS nên còn khi VPS mất.
- **Cần quay về một bản cũ hơn** khi chưa có lịch sử: lấy SHA và hai digest của bản đó (sổ vận hành, hoặc trang tóm tắt job `publish` trên GitHub), rồi chạy thẳng script mà `ondo-rollback` vẫn gọi: `sudo /usr/local/sbin/ondo-deploy-release SHA sha256:API sha256:WEB rebuild`. Chữ `rebuild` cuối lệnh là tham số **ACTOR**: tên ghi vào lịch sử (`by=rebuild`), để sau này đọc `deploy-history.log` biết bản này do bạn chạy tay lúc dựng lại. Chạy thành công thì script ghi dòng `success` như mọi lần deploy, nên `sudo ondo-rollback` thấy bản này ở vị trí `0` và từ đó lịch sử bắt đầu lại.

## Liên quan
- [[Sổ vận hành mẫu]] · [[Bản đồ tra nhanh]] · [[RPO và RTO]] · [[Lab 5 - Backup tự động và diễn tập khôi phục]]
