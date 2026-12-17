---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 5: Backup tự động và diễn tập khôi phục

> [!abstract] Bạn sẽ làm gì
> Cài backup chạy **mỗi đêm**: `pg_dump` → mã hóa bằng `age` → chép lên object storage ngoài VPS → ping dịch vụ giám sát. Rồi **cố tình làm hỏng** để nhận cảnh báo, và kết thúc bằng việc restore một bản **lấy từ ngoài VPS** trên máy cá nhân.
>
> **Học sau:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] · **Cần:** VPS đang chạy từ [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], tài khoản object storage (ví dụ dưới đây dùng Cloudflare R2, gói miễn phí 10 GB), tài khoản Healthchecks.io (miễn phí) · **Thời gian:** 2 buổi (cách nhau ít nhất một đêm)

> [!warning] Mức kiểm chứng
> `ondo-backup` là file thật trong `ondo-shop-mau/deploy/vps/`, đã chạy trọn trên DB của lab ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]). Mốc 6 đã chạy trên Windows, PowerShell 7: bản dump của lab → mã hóa `age` → giải mã → restore vào PostgreSQL 17 tạm → `pg_restore exit 0`, `count` = 6. Giao diện Cloudflare và Healthchecks làm theo tài liệu chính thức được dẫn link; có thể đổi chữ theo thời gian.

## Mốc 1: Khóa mã hóa (máy cá nhân)

Làm đúng [[Bài 13 - Rollback, backup và khôi phục#Khóa mã hóa: public key trên VPS, private key ở chỗ khác|Bài 13 "Khóa mã hóa"]]: `winget install FiloSottile.age`, mở lại PowerShell, `age-keygen -o ondo-backup-key.txt`.

1. Cất `ondo-backup-key.txt` vào trình quản lý mật khẩu (đính kèm file hoặc dán nội dung). Giữ thêm một bản trên máy.
2. Chép **dòng public key** (`age1...`) để dùng ở Mốc 3.

> [!success]- Xong khi
> Private key có **hai** bản, cả hai **không** nằm trên VPS.

## Mốc 2: Bucket và hai access key (ví dụ Cloudflare R2)

Nhà cung cấp khác thì tên nút khác, nhưng cùng ba việc: tạo bucket, tạo key **ghi** cho VPS, tạo key **chỉ đọc** cho máy bạn.

1. Cloudflare dashboard → **R2** → **Create bucket**, tên `ondo-backups`.
2. Trong bucket → **Settings** → **Object lifecycle rules** → thêm luật xóa object sau **30 ngày**. Script trên VPS chỉ chép lên, không xóa: bản cũ do luật này dọn ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).
3. **R2** → **Manage API tokens** → **Create API token**:
   - Token cho VPS: quyền **Object Read & Write**, **chỉ** bucket `ondo-backups`.
   - Token cho máy bạn: quyền **Object Read only**, **chỉ** bucket `ondo-backups`.

   Mỗi token cho **Access Key ID**, **Secret Access Key** và **endpoint** dạng `https://ACCOUNT_ID.r2.cloudflarestorage.com`. Secret chỉ hiện một lần: cất vào trình quản lý mật khẩu **[Chính thức]** ([R2 API tokens](https://developers.cloudflare.com/r2/api/tokens/)).

> [!info] "S3-compatible" nghĩa là gì?
> Amazon S3 đặt ra cách gọi để cất và lấy file qua mạng. Nhiều nhà cung cấp khác (Cloudflare R2, Backblaze B2, Wasabi...) nói **cùng cách gọi** đó, nên một công cụ như `rclone` dùng chung được cho tất cả, chỉ đổi `provider` và `endpoint`.

## Mốc 3: Cấu hình trên VPS

```bash
# VPS · có sudo
sudo apt update && sudo apt install -y age rclone
sudo install -d -m 700 -o root -g root /etc/ondo-backup
sudo rclone config --config /etc/ondo-backup/rclone.conf
```

Trong `rclone config`: `n` (remote mới), tên **`offsite`**, kiểu `s3`, provider `Cloudflare`, dán Access Key ID và Secret của **token VPS**, endpoint như trên; các câu khác để mặc định **[Chính thức]** ([rclone: Cloudflare R2](https://rclone.org/s3/#cloudflare-r2)). Rồi thêm một dòng cấu hình:

```bash
sudo rclone config update offsite no_check_bucket true --config /etc/ondo-backup/rclone.conf
```

Mặc định rclone kiểm tra (và nếu cần thì tạo) bucket trước khi chép. Token VPS chỉ có quyền **ghi object** trong một bucket, không có quyền với chính bucket, nên bước kiểm đó có thể báo `403 AccessDenied` dù token đúng. `no_check_bucket` bỏ bước đó **[Chính thức]** ([rclone S3: no_check_bucket](https://rclone.org/s3/#s3-no-check-bucket), [Cloudflare R2: rclone](https://developers.cloudflare.com/r2/examples/rclone/)). Phần R2 này làm theo tài liệu, **chưa** chạy với tài khoản R2 thật trong khóa.

Trên Healthchecks.io tạo check tên `backup`: Period **1 day**, Grace **1 hour**, cảnh báo qua email. Rồi tạo `backup.env`:

```bash
sudo install -o root -g root -m 600 /dev/null /etc/ondo-backup/backup.env
sudo nano /etc/ondo-backup/backup.env
```

```bash
HC_URL=https://hc-ping.com/UUID_CHECK_BACKUP
AGE_RECIPIENT=age1...PUBLIC_KEY_CUA_BAN
RCLONE_REMOTE=offsite:ondo-backups/daily
KEEP_LOCAL_DAYS=7
# Bài 15 thêm hai dòng DISK_HC_URL, DISK_LIMIT cho ondo-disk-check
```

```bash
sudo rclone --config /etc/ondo-backup/rclone.conf lsf offsite:ondo-backups   # không lỗi là kết nối được
```

> [!tip] `rclone` từ `apt` cũ hơn bản mới nhất
> Đủ dùng cho S3/R2. Nếu `provider` của bạn không có trong danh sách, cài theo [trang chính thức](https://rclone.org/install/).

## Mốc 4: Script, service và timer

Cài `ondo-backup`, `ondo-backup.service`, `ondo-backup.timer` bằng đúng khối lệnh ở [[Bài 13 - Rollback, backup và khôi phục#Chạy theo lịch bằng systemd timer|Bài 13 "Chạy theo lịch"]] (gồm cả lệnh `scp` ba file `ondo-backup`, `systemd/ondo-backup.service`, `systemd/ondo-backup.timer` từ máy cá nhân; Bài 12 chỉ `scp` các file deploy, không có ba file này). Sau đó:

```bash
sudo rclone --config /etc/ondo-backup/rclone.conf lsf offsite:ondo-backups/daily
```

> [!success]- Kết quả mong đợi
> `journalctl` có dòng `backup ok: /var/backups/ondo-shop/nightly-...dump.age (..K)`; `lsf` liệt kê file đó **và** file `nightly-...doi-chung.txt` cùng giờ; trang Healthchecks hiện check **xanh**; `list-timers` cho thấy lần chạy kế tiếp đêm nay.

## Mốc 5: Qua một đêm

Ngày hôm sau, không chạy tay gì cả:

```bash
systemctl list-timers ondo-backup.timer      # cột LAST là đêm qua
journalctl -u ondo-backup.service --since yesterday | grep "backup ok"
```

Ghi vào sổ vận hành: kích thước bản dump, giờ chạy thật (lệch bao nhiêu do `RandomizedDelaySec`).

## Mốc 6: Cố tình làm hỏng, nhận cảnh báo

| Thử | Cách gây lỗi | Mong đợi | Trả lại |
|---|---|---|---|
| A. Script lỗi | Trong `backup.env`, sửa `AGE_RECIPIENT` thành `age1sai`; `sudo systemctl start ondo-backup.service` | Service `failed`; Healthchecks báo **down** gần như ngay (script gửi ping `/fail`) | Sửa lại `AGE_RECIPIENT`, `start` lại, check xanh |
| B. Script **không chạy** | Tạm đổi check sang Period **5 minutes**, Grace **5 minutes**; `sudo systemctl disable --now ondo-backup.timer`; chờ khoảng 10 phút | Healthchecks báo **down** vì **không** có ping nào | `enable --now` timer, `start` service một lần, trả Period 1 day / Grace 1 hour |
| C. Đang deploy | Merge một PR; trong lúc job deploy chạy, `start` backup | `journalctl` cho thấy backup **chờ** khóa, chạy sau khi deploy xong | |

> [!success]- Xong khi
> Bạn đã **nhận** email thật cho A và B, và nói được vì sao chỉ B mới cần dead man's switch. `list-timers` lại có lần chạy kế tiếp.

## Mốc 7: Restore bản ngoài VPS trên máy cá nhân

Giả định VPS đã mất. Làm trên **máy cá nhân · PowerShell 7**, trong một thư mục trống.

1. Cài và cấu hình rclone **bằng token chỉ đọc**:

```powershell
winget install Rclone.Rclone            # mở lại PowerShell sau khi cài
rclone config                           # remote "offsite", s3, Cloudflare, token CHỈ ĐỌC
rclone lsf offsite:ondo-backups/daily   # chọn file mới nhất
```

2. **Bấm giờ**, rồi:

```powershell
rclone copy offsite:ondo-backups/daily/nightly-XXXX.dump.age .
rclone copy offsite:ondo-backups/daily/nightly-XXXX.doi-chung.txt .     # số đối chứng ghi cùng lúc backup
age -d -i C:\duong-dan\ondo-backup-key.txt -o ondo.dump nightly-XXXX.dump.age

docker run -d --name restore-test -e POSTGRES_PASSWORD=test postgres:17
do { Start-Sleep 1; docker exec restore-test pg_isready -h 127.0.0.1 -U postgres *> $null } until ($LASTEXITCODE -eq 0)
docker cp ondo.dump restore-test:/tmp/ondo.dump
docker exec restore-test createdb -U postgres ondo_restore_test
docker exec restore-test pg_restore -U postgres -d ondo_restore_test --no-owner --no-privileges /tmp/ondo.dump
"pg_restore exit $LASTEXITCODE"
$q = 'SELECT ''Products'', count(*), md5(coalesce(string_agg(t::text, ''|'' ORDER BY "Id"), '''')) FROM "Products" t UNION ALL SELECT ''Users'', count(*), md5(coalesce(string_agg(t::text, ''|'' ORDER BY "Id"), '''')) FROM "Users" t;'
$restore = docker exec restore-test psql -X -tA -U postgres -d ondo_restore_test -c $q
$doiChung = Get-Content nightly-XXXX.doi-chung.txt
$restore; $doiChung
if (-not (Compare-Object $doiChung $restore)) { 'KHỚP: bản restore đúng từng giá trị lúc backup' } else { 'KHÁC: dừng, không dùng bản này' }
docker rm -f restore-test
```

Câu `$q` giống hệt câu mà `ondo-backup` chạy lúc backup. Ở đó, câu ấy và `pg_dump` đọc **cùng một** ảnh chụp database, nên số đối chứng đúng bằng dữ liệu trong file dump, không bị ảnh hưởng bởi những gì shop ghi sau đó ([[Bài 13 - Rollback, backup và khôi phục#Số đối chứng: chụp cùng lúc với bản backup|Bài 13 Phần 5]]). Vì vậy **không** so với database đang chạy trên VPS, và **không** lọc `"CreatedAt"` trước giờ backup: bộ lọc đó chỉ loại được dòng thêm sau mốc, không bắt được dòng bị sửa hay bị xóa.

**Khớp**: bản restore đúng từng giá trị. **Khác**: file hỏng, giải mã sai file, hoặc restore thiếu; thử bản đêm trước và ghi lại sự cố. Bản backup cũ chưa có file `doi-chung.txt` thì dùng cách liệt kê thêm, sửa, xóa sau mốc ở [[Bài 13 - Rollback, backup và khôi phục#Chỉ có database đang chạy để so: liệt kê thêm, sửa, xóa sau mốc|Bài 13 Phần 5]].
3. Dừng giờ. Xóa `ondo.dump` (bản **chưa mã hóa**) khỏi máy: `Remove-Item ondo.dump`.

- `docker cp` đưa file vào container rồi `pg_restore` đọc trong đó: PowerShell không có `<` để chuyển file vào lệnh, và `>`/`|` của Windows PowerShell 5.1 làm hỏng dữ liệu nhị phân.
- `--no-owner --no-privileges`: DB tạm không có role `ondo_app`, nên bỏ qua chủ sở hữu và quyền. [Đã chạy]: có hai cờ này thì `pg_restore exit 0`; thiếu `--no-privileges` thì báo `errors ignored on restore: 8` và thoát `1` dù dữ liệu đã vào, rất dễ tưởng nhầm là hỏng. Trên VPS mới thì **không** dùng hai cờ này: role đã có sẵn ([[Bài 13 - Rollback, backup và khôi phục#Khôi phục thật lên một VPS mới: đúng thứ tự|Bài 13]]).
- Dự án mẫu dùng `postgres:17` thường (vector lưu bằng `real[]`), không cần extension.

> [!success]- Kết quả mong đợi
> `pg_restore exit 0`; dòng cuối in `KHỚP`.
>
> [Đã chạy 17/12/2026] mọi lệnh từ `docker run` tới `docker rm`, với một bản dump và file đối chứng do khối SQL của `ondo-backup` tạo trên database Ondo-Shop (môi trường diễn tập): `pg_restore exit 0`, hai dòng `Products|7|f31b1d29…`, `Users|1|aad6aa75…` trùng nhau, in `KHỚP`. Sửa giá một sản phẩm trong bản restore rồi so lại: `Products|7|e0943a11…`, in `KHÁC`. Hai lệnh `rclone` và `age` cần object storage và khóa thật, chưa chạy lại trong lần này. Thời gian đo được là phần "lấy lại dữ liệu" của **RTO**; cộng thời gian dựng VPS theo [[Dựng lại VPS từ đầu]] là ra RTO đầy đủ.

> [!todo] Tiêu chí hoàn thành
> - [ ] Backup tự chạy qua ít nhất một đêm, file `.age` nằm ngoài VPS, bản cũ có luật tự xóa.
> - [ ] Private key không có trên VPS; có hai bản ở nơi khác. Máy bạn chỉ có key **đọc** bucket.
> - [ ] Đã nhận cảnh báo thật khi script lỗi **và** khi script không chạy.
> - [ ] Đã restore một bản tải từ object storage, `pg_restore exit 0`, có số liệu và thời gian.
> - [ ] Số dòng và checksum từng bảng của bản restore **khớp** file `doi-chung.txt` đi kèm bản backup. Giải thích được vì sao không so với database đang chạy.
> - [ ] Đặt lịch diễn tập hằng tháng vào lịch cá nhân.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** backup mã hóa mỗi đêm ra ngoài VPS, có cảnh báo khi lỗi và khi không chạy, đã restore thử.
> - **Giải thích được:** vì sao private key giải mã không được nằm trên VPS, và vì sao máy bạn chỉ giữ key **đọc** bucket.
> - **Làm được:** restore một bản tải từ object storage trên máy cá nhân: `pg_restore` thoát 0, có số liệu và thời gian.
> - **Sửa được:** script backup thiếu `pipefail` và báo thành công ở đầu (phần C tự đánh giá [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]]).
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** đã đặt lịch diễn tập khôi phục hằng tháng vào lịch cá nhân.

## Liên quan
- Bài học: [[Bài 13 - Rollback, backup và khôi phục]]
- Khái niệm: [[Backup và restore]] · [[RPO và RTO]] · [[Dead man's switch]] · [[Object storage]]
- Tiếp theo: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- [[00 - Mục lục]]
