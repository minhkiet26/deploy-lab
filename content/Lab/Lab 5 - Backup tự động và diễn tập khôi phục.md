---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 5: Backup tự động và diễn tập khôi phục

> [!abstract] Bạn sẽ làm gì
> Cài backup chạy **mỗi đêm**: `pg_dump` → mã hóa bằng `age` → đẩy lên object storage ngoài VPS → tự xóa bản cũ → ping dịch vụ giám sát. Rồi **cố tình làm hỏng** để nhận cảnh báo, và kết thúc bằng việc restore một bản **lấy từ ngoài VPS** trên một máy khác.
>
> **Học sau:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] · **Cần:** VPS đang chạy từ [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], một tài khoản object storage S3-compatible (khác nhà cung cấp VPS), một tài khoản dịch vụ giám sát kiểu ping (ví dụ Healthchecks.io) · **Thời gian:** 2 buổi (cách nhau ít nhất một đêm)

> [!warning] Mức kiểm chứng
> Lab **chưa được chạy** lúc soạn. Lệnh theo tài liệu chính thức của `age`, `rclone`, systemd và PostgreSQL. Tên gói, giao diện object storage và dịch vụ giám sát có thể khác; đọc thông báo lỗi trước khi sửa.

## Mốc 1: Khóa mã hóa

1. Trên **máy cá nhân**, cài `age` rồi tạo khóa:

```bash
age-keygen -o ondo-backup-key.txt
```

2. Cất `ondo-backup-key.txt` vào trình quản lý mật khẩu (đính kèm file hoặc dán nội dung). Giữ thêm một bản trên máy.
3. Chép **dòng public key** (`age1...`) để dùng ở Mốc 2.

> [!success]- Xong khi
> Private key có **hai** bản, cả hai **không** nằm trên VPS. Bạn có dòng `age1...` trong clipboard.

## Mốc 2: Cài công cụ và cấu hình trên VPS

```bash
sudo apt update && sudo apt install -y age rclone
sudo install -d -m 700 -o root -g root /etc/ondo-backup
echo 'age1...PUBLIC_KEY...' | sudo tee /etc/ondo-backup/recipients.txt
```

1. Tạo bucket (ví dụ `ondo-backups`) và một access key **chỉ cho bucket đó** trên object storage.
2. `sudo rclone config --config /etc/ondo-backup/rclone.conf`: tạo remote tên **`offsite`**, kiểu `s3`, chọn đúng `provider`, nhập key và `endpoint`.
3. Tạo một check trên dịch vụ giám sát: Period **1 ngày**, Grace **1 giờ**, cảnh báo về email của bạn. Lưu URL ping:

```bash
echo 'https://hc-ping.com/UUID_CUA_BAN' | sudo tee /etc/ondo-backup/hc-url
sudo chmod 600 /etc/ondo-backup/*
sudo rclone --config /etc/ondo-backup/rclone.conf lsf offsite:ondo-backups   # không lỗi là kết nối được
```

> [!tip] Phiên bản `rclone` từ `apt`
> Gói của Ubuntu thường cũ hơn bản mới nhất. Đủ dùng cho S3; nếu provider của bạn không có trong danh sách, cài theo trang chính thức của rclone.

## Mốc 3: Script, service và timer

1. Tạo `/usr/local/sbin/ondo-backup` theo [[Bài 13 - Rollback, backup và khôi phục#Phần 4. Tự động hóa backup|Bài 13 Phần 4]], `sudo chmod 755`.
2. Tạo `ondo-backup.service` và `ondo-backup.timer`, rồi:

```bash
sudo systemctl daemon-reload
sudo systemctl start ondo-backup.service          # chạy thử ngay
journalctl -u ondo-backup.service -n 30
sudo rclone --config /etc/ondo-backup/rclone.conf lsf offsite:ondo-backups/daily
sudo systemctl enable --now ondo-backup.timer
systemctl list-timers ondo-backup.timer
```

> [!success]- Kết quả mong đợi
> `journalctl` không có lỗi; `lsf` liệt kê một file `...-nightly.dump.age`; trang giám sát hiện check **xanh** kèm thời gian chạy; `list-timers` cho thấy lần chạy kế tiếp đêm nay.

## Mốc 4: Qua một đêm

Ngày hôm sau, không chạy tay gì cả:

```bash
systemctl list-timers ondo-backup.timer      # cột LAST là đêm qua
journalctl -u ondo-backup.service --since yesterday
```

Ghi vào sổ vận hành: kích thước bản dump, thời gian chạy (trang giám sát hiện sẵn), giờ chạy thật (lệch bao nhiêu do `RandomizedDelaySec`).

## Mốc 5: Cố tình làm hỏng, nhận cảnh báo

Làm lần lượt, khôi phục sau mỗi lần:

| Thử | Cách gây lỗi | Mong đợi |
|---|---|---|
| A. Script lỗi | Sửa tạm `recipients.txt` thành chuỗi sai, `systemctl start ondo-backup.service` | Service `failed`, giám sát báo **down** gần như ngay (ping `/fail`) |
| B. Script **không chạy** | `sudo systemctl disable --now ondo-backup.timer`, chờ quá Period + Grace | Giám sát báo **down** vì **không** có ping |
| C. Đang deploy | Merge một PR, trong lúc job deploy chạy thì `start` backup | Backup **chờ** khóa `flock`, chạy sau khi deploy xong |

> [!success]- Xong khi
> Bạn đã **nhận** cảnh báo thật (email) cho A và B, và hiểu vì sao chỉ B mới cần dead man's switch. Timer đã bật lại: `list-timers` có lần chạy kế tiếp.

## Mốc 6: Restore từ bản ngoài VPS, trên máy khác

Làm trên **máy cá nhân** (có Docker), giả định VPS đã mất:

```bash
rclone copy offsite:ondo-backups/daily/TEN_FILE.dump.age .      # dùng key đọc của bạn
age -d -i ondo-backup-key.txt -o ondo.dump TEN_FILE.dump.age
docker run -d --name restore-test -e POSTGRES_PASSWORD=test pgvector/pgvector:pg17
sleep 5
docker exec -i restore-test createdb -U postgres ondo_restore_test
docker exec -i restore-test psql -U postgres -d ondo_restore_test -c 'CREATE EXTENSION IF NOT EXISTS vector;'
docker exec -i restore-test pg_restore -U postgres -d ondo_restore_test --no-owner < ondo.dump
docker exec -i restore-test psql -U postgres -d ondo_restore_test -c 'SELECT count(*) FROM "Products";'
docker rm -f restore-test
```

**Bấm giờ** từ lúc tải file tới lúc có số dòng.

> [!success]- Kết quả mong đợi
> Số sản phẩm khớp production lúc backup. Thời gian đo được là phần "lấy lại dữ liệu" của **RTO**. Thêm thời gian dựng VPS mới theo sổ vận hành là ra RTO đầy đủ.

> [!tip] `CREATE EXTENSION` báo đã có?
> Bản dump có thể đã chứa lệnh tạo extension `vector`. Lệnh trên dùng `IF NOT EXISTS` nên chạy hai lần không sao. Lỗi về role `ondo_app` khi restore là bình thường với `--no-owner` ở DB tạm ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]] Quiz 2).

> [!todo] Tiêu chí hoàn thành
> - [ ] Backup tự chạy qua ít nhất một đêm, file `.age` nằm ngoài VPS.
> - [ ] Private key không có trên VPS; có hai bản ở nơi khác.
> - [ ] Đã nhận cảnh báo thật khi script lỗi **và** khi script không chạy.
> - [ ] Đã restore một bản tải từ object storage trên máy khác, có số liệu và thời gian.
> - [ ] Đặt lịch diễn tập hằng tháng vào lịch cá nhân.

## Liên quan
- Bài học: [[Bài 13 - Rollback, backup và khôi phục]]
- Khái niệm: [[Backup và restore]] · [[RPO và RTO]]
- Tiếp theo: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- [[00 - Mục lục]]
