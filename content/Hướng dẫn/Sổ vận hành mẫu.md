---
tags: [devops]
loai: hướng dẫn
---

# Sổ vận hành mẫu

> [!abstract] Đây là gì
> Một trang bạn **chép về và điền** cho website của mình: ai làm gì, kiểm tra gì mỗi tuần, và khi có sự cố thì làm theo thứ tự nào. Lúc website sập lúc 2 giờ sáng, bạn không muốn phải nhớ lại cả khóa học.

## 1. Thông tin hệ thống (điền vào)

| Mục | Giá trị |
|---|---|
| Tên miền | `shop.example.com` |
| IP VPS, nhà cung cấp, cách mở console cứu hộ | |
| Repo GitHub | |
| Image | `ghcr.io/OWNER/ondo-shop/api`, `.../web` |
| Thư mục chạy trên VPS | `/opt/ondo-shop/run` |
| Nơi cất backup ngoài | |
| Nơi cất `.env`, age private key, key đọc backup | (tên mục trong trình quản lý mật khẩu, **không** ghi giá trị ở đây) |
| Healthchecks: check `backup`, `disk` | |
| Uptime monitor | |
| RPO / RTO đã cam kết | 24 giờ / 2 giờ (ví dụ) |
| RTO đo được ở lần diễn tập gần nhất | |

## 2. Việc định kỳ

| Khi nào | Việc | Lệnh / nơi xem |
|---|---|---|
| Mỗi tuần | Xem email từ Healthchecks và uptime monitor: có cảnh báo nào bị bỏ qua không | Hộp thư |
| Mỗi tuần | Merge PR của Dependabot (CI xanh) | GitHub |
| Mỗi tuần | Ổ đĩa, RAM | `df -h /`, `free -h`, `docker system df` |
| Mỗi tháng | Kiểm tra lần build lại hằng tháng đã deploy xanh | Tab Actions |
| Mỗi tháng | **Khôi phục thử** bản backup mới nhất vào một database tạm (Lab 5, bài tập 3) | |
| Mỗi tháng | Dọn image cũ trên VPS | `docker image prune -a --filter "until=720h"` |
| Mỗi quý | Diễn tập [[Dựng lại VPS từ đầu]], ghi RTO đo được | |
| Mỗi 6 tháng | [[Xoay vòng bí mật và nâng cấp]] | |

## 3. Khi có sự cố

Luôn làm theo thứ tự: **khoanh vùng → giảm thiệt hại (thường là rollback) → sửa gốc → ghi lại**.

### Website không vào được

```mermaid
flowchart TD
  A["Khách báo không vào được"] --> B{"curl.exe -sI https://shop.example.com/health/ready<br/>(máy cá nhân)"}
  B -- "Không kết nối được / timeout" --> C["DNS, firewall, VPS chết?<br/>nslookup · ping · console cứu hộ"]
  B -- "Lỗi chứng chỉ" --> D["Certbot hết hạn?<br/>sudo certbot renew --dry-run"]
  B -- "502" --> E["Nginx chạy, app chết<br/>docker compose ps · logs api"]
  B -- "503" --> F["API sống, database không<br/>docker compose ps db · logs db · df -h"]
  B -- "200" --> G["Server ổn: lỗi ở trình duyệt khách?<br/>F12 → Console, Network"]
```

### Deploy thất bại

1. Mở log job `deploy-production` trên GitHub, tìm dòng `DEPLOY FAILED in phase: ...`.
2. Theo pha:

| Pha | Trạng thái khi dừng | Làm gì |
|---|---|---|
| prepare, backup, pull | **Bản cũ vẫn chạy**, chưa đụng gì | Sửa nguyên nhân (ổ đầy, token GHCR hết hạn), chạy lại job |
| migrate | Bản cũ vẫn chạy. Migration có thể đã chạy **một phần** | Đọc log migrate. Xem [[Bài 13 - Rollback, backup và khôi phục]] |
| verify | Container đang chạy **bản mới bị lỗi** | `sudo ondo-rollback 0` ngay (dựng lại bản tốt gần nhất), rồi mới điều tra |
| record | App mới chạy tốt nhưng chưa ghi lịch sử | Hiếm. Chạy lại job |

### Cần quay về bản trước

```bash
sudo ondo-rollback          # liệt kê; 0 = bản thành công gần nhất, 1 = bản trước đó
sudo ondo-rollback 0        # deploy vừa hỏng ở verify; gõ yes khi được hỏi
sudo ondo-rollback 1        # bản mới chạy được nhưng sai nghiệp vụ
```

Rồi **revert** commit lỗi trên GitHub ([[Git tối thiểu cho khóa này#5. Hoàn tác một thay đổi đã merge: revert|cách làm]]) để lần merge sau không đưa lỗi trở lại.

### Healthchecks báo backup không chạy

```bash
systemctl list-timers ondo-backup.timer
journalctl -u ondo-backup --since "2 days ago" --no-pager | tail -n 30
sudo systemctl start ondo-backup.service      # chạy lại ngay
```

### Ổ đĩa sắp đầy

```bash
df -h /
sudo du -xh --max-depth=1 /var | sort -h | tail
docker system df
docker image prune -a --filter "until=168h"   # image không dùng, cũ hơn 7 ngày
sudo journalctl --vacuum-size=200M
```

Không xóa trong `/var/lib/docker/volumes` bằng tay.

## 4. Ghi lại sau sự cố

Chép khung này cho mỗi sự cố:

```text
Ngày giờ phát hiện:        Ai/cái gì phát hiện:
Ảnh hưởng (ai, bao lâu):
Dòng thời gian (giờ: việc):
Nguyên nhân gốc:
Đã làm để khôi phục:
Việc làm thêm để không lặp lại (ai, hạn):
```

## Liên quan
- [[Bản đồ tra nhanh]] · [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] · [[Dựng lại VPS từ đầu]]
