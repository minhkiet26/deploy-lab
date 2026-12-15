---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 13: Rollback, backup và khôi phục

> [!abstract] Mục tiêu bài
> Phân biệt **[[Rollback]] app** (đổi image), **rollback frontend** (đổi digest image `web`) và **khôi phục dữ liệu** (restore backup). Backup PostgreSQL bằng `pg_dump` đúng cách, **tự động hóa** mỗi đêm (mã hóa, đưa **ra khỏi VPS**, cảnh báo khi không chạy), và **chứng minh** backup dùng được bằng cách restore thử. Đặt [[RPO và RTO]] cho Ondo-Shop bằng con số.
> **Thời gian:** khoảng 100 phút · **Cần:** [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Pha nào trong script deploy mà lỗi thì production chưa bị đụng?
> 2. `current-release.json` và `previous-release.json` dùng để làm gì?
> 3. Rollback ở Lab 4 mất bao nhiêu phút? Vì sao nhanh (hoặc chậm)?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

"Có backup" là câu nói phổ biến nhất trước một sự cố mất dữ liệu. Các dạng hay gặp: file backup nằm **trên chính VPS** vừa hỏng ổ; backup chạy mỗi đêm nhưng 3 tháng nay đều ra file 0 byte; restore được nhưng không ai biết mật khẩu role; hoặc rollback image rồi mới nhận ra migration đã xóa cột.

Backup chỉ có giá trị khi **đã restore thử thành công**.

---

## Phần 1. Ba loại "quay lại"

| Loại | Làm gì | Nhanh? | Mất gì? |
|---|---|---|---|
| **Rollback app** | Chạy lại digest API cũ | Vài phút | Không mất dữ liệu, **nếu schema tương thích** |
| **Rollback frontend** | Chạy lại digest `web` cũ (cùng lần deploy với API, hoặc riêng) | Vài giây | Không |
| **Khôi phục dữ liệu** | Restore từ backup | Lâu hơn | **Mọi dữ liệu sau thời điểm backup** |

Bản lỗi chỉ ở code → rollback app. Migration làm hỏng dữ liệu → **phải** khôi phục, và chấp nhận mất phần dữ liệu từ lúc backup tới giờ. Vì vậy script deploy backup **ngay trước** migration ([[Bài 12 - CD tự động qua SSH#Phần 2. Script deploy trên VPS: các pha|Bài 12]]).

> [!warning] Rollback app khi schema đã đổi
> Script mẫu chỉ cho phép rollback app tự động khi người vận hành bật cờ `ALLOW_APP_ROLLBACK` và **xác nhận schema tương thích**. Đó là lý do expand–contract ([[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]]).

## Phần 2. Backup PostgreSQL bằng `pg_dump`

```bash
# VPS · deploy, trong /opt/ondo-shop/run
f="/var/backups/ondo-shop/$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T db pg_dump -U postgres -d ondo_shop -Fc > "$f"
docker compose exec -T db pg_restore --list < "$f" > /dev/null && echo "dump đọc được"
ls -lh "$f"
```

- `pg_dump` tạo bản chụp **nhất quán** của **một** database, kể cả khi app đang ghi **[Chính thức]** ([pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html)).
- `-Fc` (custom format) nén sẵn và cho `pg_restore` chọn lọc.
- `pg_dump` **không** chứa role (`ondo_app`) và đối tượng toàn cụm. Sao lưu thêm bằng `pg_dumpall --globals-only` hoặc giữ `init-db.sh` + mật khẩu trong kho bí mật **[Chính thức]** ([pg_dumpall](https://www.postgresql.org/docs/17/app-pg-dumpall.html)).
- `-T` tắt TTY để luồng nhị phân không bị hỏng.

> [!info] Vì sao không chép thẳng thư mục volume?
> Chép file dữ liệu khi PostgreSQL đang chạy có thể cho bản **không nhất quán**. `pg_dump` đi qua chính PostgreSQL nên an toàn khi đang chạy. Snapshot ổ đĩa của nhà cung cấp là lớp **bổ sung**, không thay `pg_dump`.

## Phần 3. Quy tắc 3-2-1 và đưa backup ra ngoài

**3** bản sao, trên **2** loại lưu trữ, **1** bản ở **nơi khác** **[Đề xuất]**. Với Ondo-Shop tối thiểu:

1. Bản trên VPS (`/var/backups/ondo-shop`, quyền 700): để restore nhanh.
2. Bản ở **object storage** khác nhà cung cấp VPS hoặc tài khoản khác: sống sót khi mất VPS.
3. (Tùy chọn) Snapshot VPS của nhà cung cấp.

- **Mã hóa** trước khi đưa ra ngoài (ví dụ `age` hoặc `gpg`); khóa giải mã **không** để trên VPS.
- Đặt **thời gian lưu** (ví dụ 7 bản hằng ngày, 4 bản hằng tuần) và tự xóa bản cũ.
- Chạy tự động, ghi log, và **cảnh báo khi không chạy**: Phần 4.

### Backup những gì?

| Thứ | Nằm ở đâu | Cách giữ |
|---|---|---|
| Dữ liệu PostgreSQL (đơn hàng, user, **vector embedding** sản phẩm) | Volume `db` | `pg_dump` tự động, Phần 4 |
| Role `ondo_app`, mật khẩu, JWT key, token GHCR, key Groq | `.env`, `init-db.sh` | Trình quản lý mật khẩu, **không** chép theo lịch |
| Ảnh sản phẩm | **Cloudinary**: Ondo-Shop upload thẳng lên đó, không ghi xuống đĩa VPS | Nằm ngoài VPS sẵn. Rủi ro còn lại là mất tài khoản Cloudinary hoặc lỡ tay xóa |
| Image `api`, `web` | GHCR | Đã có theo digest, không cần backup |
| Model Ollama | Volume `ollama-models` ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]]) | Không backup; tải lại bằng `ollama pull` |
| Cấu hình Nginx, `compose.yaml` | VPS | Ghi trong sổ vận hành; chứng chỉ xin lại được |

> [!info] Khi nào ảnh phải backup cùng DB?
> Nếu một dự án lưu file upload **trên đĩa VPS** (ví dụ thư mục `uploads`), thư mục đó phải nằm trên một volume riêng và được backup **cùng lúc** với database: DB trỏ tới file, thiếu một trong hai là hỏng. Đó là lý do nhiều dự án đẩy file sang object storage ngay từ đầu, như Ondo-Shop với Cloudinary.

## Phần 4. Tự động hóa backup

Backup bằng tay là backup sẽ bị quên. Mục tiêu của phần này: **mỗi đêm** có một bản dump **đã mã hóa** nằm **ngoài VPS**, bản cũ tự xóa, và **bạn nhận cảnh báo khi đêm nào đó backup không chạy**.

```mermaid
flowchart LR
    T["systemd timer<br/>mỗi đêm"] --> S["ondo-backup"]
    S --> D["pg_dump -Fc<br/>+ pg_restore --list"]
    D --> E["age<br/>mã hóa bằng public key"]
    E --> R["rclone<br/>object storage"]
    S -->|"start / thành công / lỗi"| H["dịch vụ giám sát<br/>(dead man's switch)"]
    H -->|"không nhận được ping"| M["Email / Telegram cho bạn"]
```

### Khóa mã hóa: public key trên VPS, private key ở chỗ khác

Trên **máy cá nhân** (không phải VPS):

```bash
age-keygen -o ondo-backup-key.txt      # in ra public key dạng age1...
```

- Chỉ **public key** (`age1...`) được đưa lên VPS, vào `/etc/ondo-backup/recipients.txt`. Có thể ghi nhiều dòng (ví dụ thêm khóa của người thứ hai); ai có một trong các private key tương ứng đều giải mã được **[Chính thức]** ([age README](https://github.com/FiloSottile/age/blob/main/README.md)).
- **Private key** (`ondo-backup-key.txt`) cất ở **hai** nơi: máy bạn và trình quản lý mật khẩu. Kẻ chiếm được VPS lấy được file backup cũng không đọc được.

> [!danger] Mất private key = mất backup
> Bản mã hóa mà không ai giải mã được thì vô dụng. Diễn tập giải mã ở [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] là để chứng minh bạn **còn** khóa.

### Script `ondo-backup`

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-backup  (root:root 755)
set -Eeuo pipefail
conf=/etc/ondo-backup                       # thư mục root:root 700
hc=$(cat "$conf/hc-url")                    # URL ping của dịch vụ giám sát
trap 'curl -fsS -m 10 --retry 3 "$hc/fail" >/dev/null || true' ERR
curl -fsS -m 10 --retry 3 "$hc/start" >/dev/null || true

cd /opt/ondo-shop/run
exec 9>/var/lock/ondo-deploy.lock           # cùng khóa với script deploy
flock -w 900 9                              # đang deploy thì chờ tối đa 15 phút

name="$(date -u +%Y%m%dT%H%M%SZ)-nightly.dump"
f="/var/backups/ondo-shop/$name"
dc() { sudo -u deploy docker compose --env-file .env -f compose.yaml "$@"; }
dc exec -T db pg_dump -U postgres -d ondo_shop -Fc > "$f"
dc exec -T db pg_restore --list < "$f" > /dev/null    # đọc được mục lục
[[ $(stat -c %s "$f") -gt 10240 ]]                    # không phải file gần rỗng

age -R "$conf/recipients.txt" -o "$f.age" "$f"
rclone --config "$conf/rclone.conf" copyto "$f.age" "offsite:ondo-backups/daily/$name.age"
rm -f "$f.age"

find /var/backups/ondo-shop -name '*.dump' -mtime +7 -delete              # trên VPS: 7 ngày
rclone --config "$conf/rclone.conf" delete --min-age 30d offsite:ondo-backups/daily   # ngoài: 30 ngày

curl -fsS -m 10 --retry 3 "$hc" >/dev/null                 # báo thành công
```

| Dòng | Vì sao |
|---|---|
| `trap ... ERR` + `set -e` | Bất kỳ lệnh nào lỗi: báo `/fail` rồi dừng, không chạy tiếp với file hỏng |
| Ping `/start` rồi ping thành công | Dịch vụ giám sát đo được thời gian chạy và biết khi script **treo** **[Chính thức]** ([Healthchecks HTTP API](https://healthchecks.io/docs/http_api/)) |
| `flock` trên **cùng** file khóa với deploy | Không dump giữa lúc migration đang đổi schema |
| `pg_restore --list` + kiểm tra kích thước | Bắt lỗi "file 0 byte" kể ở đầu bài |
| `-Fc` không gzip thêm | Custom format đã nén sẵn **[Chính thức]** ([pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html)) |
| `age -R` | Mã hóa cho mọi public key trong file |
| `rclone copyto` | Chép **một file** sang đúng tên đích **[Chính thức]** ([rclone copyto](https://rclone.org/commands/rclone_copyto/)) |
| `rclone delete --min-age 30d` | Chỉ xóa file từ 30 ngày tuổi trở lên. Thử bằng `--dry-run` trước **[Chính thức]** ([rclone delete](https://rclone.org/commands/rclone_delete/), [filtering](https://rclone.org/filtering/)) |

`rclone.conf` khai báo remote `offsite` kiểu S3-compatible (`type = s3`, `provider`, `access_key_id`, `secret_access_key`, `endpoint`) **[Chính thức]** ([rclone S3](https://rclone.org/s3/)). Dùng nhà cung cấp object storage **khác** nhà cung cấp VPS, hoặc ít nhất tài khoản khác.

> [!warning] Khóa trên VPS xóa được backup?
> Với cấu hình trên, ai chiếm được VPS cũng có `rclone.conf`, tức là **xóa được** cả backup ngoài. Cách chặt hơn **[Đề xuất]**: tạo access key **chỉ được ghi**, bỏ dòng `rclone delete`, và để **lifecycle rule** của bucket tự xóa bản cũ (nếu nhà cung cấp hỗ trợ, bật thêm object lock/versioning). Bắt đầu bằng bản đơn giản, nâng cấp khi đã chạy ổn.

### Chạy theo lịch bằng systemd timer

```ini
# /etc/systemd/system/ondo-backup.service
[Unit]
Description=Ondo-Shop nightly PostgreSQL backup
Wants=network-online.target
After=network-online.target docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/ondo-backup
```

```ini
# /etc/systemd/system/ondo-backup.timer
[Unit]
Description=Run ondo-backup every night

[Timer]
# Giờ theo múi giờ của VPS (thường UTC): 19:30 UTC = 02:30 giờ Việt Nam
OnCalendar=*-*-* 19:30:00
RandomizedDelaySec=15m
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ondo-backup.timer
systemctl list-timers ondo-backup.timer          # cột NEXT: lần chạy kế tiếp
sudo systemctl start ondo-backup.service         # chạy thử ngay, không chờ đêm
journalctl -u ondo-backup.service -n 50          # log của lần chạy
```

- `foo.timer` tự kích hoạt `foo.service` cùng tên **[Chính thức]** ([systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html)).
- `Persistent=true`: VPS tắt đúng giờ backup thì **chạy bù** ngay khi bật lại. Chỉ có tác dụng với `OnCalendar=` **[Chính thức]**.
- `RandomizedDelaySec`: lệch ngẫu nhiên tối đa 15 phút, tránh mọi máy cùng đổ dữ liệu vào một lúc **[Chính thức]**.
- Vì sao timer chứ không `cron` **[Đề xuất]**: có `Persistent`, log nằm sẵn trong `journalctl`, `list-timers` cho thấy lần chạy trước và kế tiếp.

### Cảnh báo khi backup **không** chạy

Script báo "lỗi" chỉ khi nó **được chạy**. Timer bị tắt, VPS chết, ổ đầy làm script không khởi động được thì không ai báo gì. Vì vậy dùng **dead man's switch**: dịch vụ giám sát (ví dụ Healthchecks.io) chờ ping mỗi ngày; **quá hạn mà không có ping** thì nó gửi cảnh báo cho bạn.

- **Period** = khoảng cách giữa hai lần ping (1 ngày); **Grace time** = chờ thêm bao lâu trước khi báo (ví dụ 1 giờ) **[Chính thức]** ([Configuring checks](https://healthchecks.io/docs/configuring_checks/)).
- URL ping là bí mật nhẹ: ai có nó gửi được ping giả. Cất trong `/etc/ondo-backup/hc-url`, quyền 600.

### Lịch diễn tập khôi phục

Tự động hóa **backup** chưa phải tự động hóa **khôi phục**. Đặt lịch cố định **[Đề xuất]**:

| Bao lâu | Làm gì |
|---|---|
| Mỗi tháng | Tải một bản từ object storage về máy **khác**, giải mã, restore vào DB tạm (Phần 5), so số liệu, ghi thời gian |
| Mỗi quý | Diễn tập mất VPS: dựng máy mới theo sổ vận hành, restore, trỏ DNS, đo RTO thật |
| Mỗi lần đổi nhà cung cấp, khóa hay script | Chạy lại diễn tập hằng tháng ngay |

## Phần 5. Restore thử: bằng chứng duy nhất

Restore vào **database tạm**, không đè production:

```bash
docker compose exec -T db createdb -U postgres ondo_restore_test
docker compose exec -T db pg_restore -U postgres -d ondo_restore_test --no-owner < "$f"
docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'SELECT count(*) FROM "Products";'
docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'SELECT max("CreatedAt") FROM "Orders";'
docker compose exec -T db dropdb -U postgres ondo_restore_test
```

So số dòng và thời điểm bản ghi mới nhất với production. **Bấm giờ** cả quá trình: đó là một phần RTO.

> [!tip] Tên cột
> `CreatedAt` là ví dụ; dùng cột thời gian thật trong schema của bạn.

## Phần 6. RPO và RTO

| | Câu hỏi | Ondo-Shop [Đề xuất] |
|---|---|---|
| **RPO** (Recovery Point Objective) | Chấp nhận mất **tối đa bao nhiêu dữ liệu** (tính bằng thời gian)? | 24 giờ (backup hằng đêm) + backup trước mỗi migration |
| **RTO** (Recovery Time Objective) | Chấp nhận **ngừng dịch vụ bao lâu**? | 2 giờ cho mất VPS hoàn toàn |

RPO 24 giờ nghĩa là có thể mất đơn hàng của cả một ngày. Nếu không chấp nhận được, cần backup dày hơn hoặc **WAL archiving / point-in-time recovery**, hoặc database dịch vụ quản lý ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

RTO chỉ là con số trên giấy cho đến khi bạn **diễn tập**: dựng VPS mới từ sổ vận hành, restore backup, trỏ DNS, đo thời gian.

## Tóm tắt nhớ nhanh

- Rollback app ≠ khôi phục dữ liệu. Schema đổi thì rollback app có thể vỡ.
- `pg_dump -Fc` nhất quán khi DB đang chạy; không chứa role.
- 3-2-1; mã hóa bằng public key, private key không nằm trên VPS; tự xóa bản cũ.
- systemd timer (`Persistent=true`) chạy hằng đêm; dead man's switch báo khi backup **không** chạy.
- Restore thử vào DB tạm, so số liệu, bấm giờ.
- RPO = mất bao nhiêu dữ liệu; RTO = ngừng bao lâu. Diễn tập mới có số thật.

## Nguồn chính nên đọc
- [PostgreSQL: Backup and Restore (SQL Dump)](https://www.postgresql.org/docs/17/backup-dump.html): ngắn, đọc hết.
- [systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html): đọc mục `OnCalendar=`, `Persistent=`.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: `pg_restore --list` đọc được mục lục chưa chứng minh khôi phục được. Bằng chứng thật là `pg_restore` thoát `0` không cảnh báo và số dòng khớp. Backup không chạy thì `journalctl -u ondo-backup --since today`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Migration v5 xóa nhầm dữ liệu cột `Address`. Rollback image API về v4 có lấy lại dữ liệu không?
> - A. Có, image v4 chứa bản sao dữ liệu cũ
> - B. Có, Docker lưu lịch sử volume theo image
> - C. Không, phải restore từ backup trước migration
> - D. Không, nhưng EF tự hoàn tác khi v4 khởi động
>
> > [!success]- Đáp án: C
> > Image không chứa dữ liệu. Chỉ backup mới khôi phục được, và sẽ mất dữ liệu sau thời điểm backup.

> [!question] 2. Bạn restore `ondo_shop.dump` lên VPS mới, API báo `role "ondo_app" does not exist`. Vì sao?
> - A. File dump đã bị hỏng khi tải về máy
> - B. `pg_dump` không chứa role toàn cụm
> - C. PostgreSQL 17 không hỗ trợ tạo role mới
> - D. Restore phải chạy bằng chính `ondo_app`
>
> > [!success]- Đáp án: B
> > Role thuộc cụm, không thuộc database. Tạo lại bằng `init-db.sh` hoặc từ `pg_dumpall --globals-only`.

> [!question] 3. Backup hằng đêm đều đặn, lưu ở `/var/backups` trên chính VPS. Rủi ro lớn nhất?
> - A. File backup chiếm quá nhiều RAM khi lưu
> - B. PostgreSQL bị chậm đi khi có file backup
> - C. Backup không nén được khi nằm trên VPS
> - D. Mất VPS là mất luôn cả dữ liệu lẫn backup
>
> > [!success]- Đáp án: D
> > Cần ít nhất một bản ở nơi khác (3-2-1).

> [!question] 4. RPO 24 giờ có nghĩa là gì?
> - A. Có thể mất tối đa một ngày dữ liệu
> - B. Phải khôi phục xong trong vòng 24 giờ
> - C. Backup được giữ lại đúng 24 giờ rồi xóa
> - D. Website được phép ngừng 24 giờ mỗi tháng
>
> > [!success]- Đáp án: A
> > RPO đo lượng dữ liệu được phép mất. B là định nghĩa của RTO.

> [!question] 5. Cách nào **chứng minh** backup đêm qua dùng được?
> - A. Kiểm tra kích thước file lớn hơn 0
> - B. Restore vào DB tạm và so số liệu
> - C. Kiểm tra log cron báo chạy xong
> - D. Mở file dump bằng trình soạn thảo
>
> > [!success]- Đáp án: B
> > Chỉ restore thật mới chứng minh được. Các cách khác chỉ là dấu hiệu.

> [!question] 6. Timer backup bị ai đó tắt từ 3 tuần trước. Cơ chế nào phát hiện?
> - A. `trap ... ERR` trong script gửi ping `/fail`
> - B. `Persistent=true` tự bật lại timer khi khởi động
> - C. `pg_restore --list` báo lỗi ở lần chạy kế tiếp
> - D. Dịch vụ giám sát quá hạn không nhận được ping
>
> > [!success]- Đáp án: D
> > Script không chạy thì không có lệnh nào để báo lỗi. Chỉ cơ chế "chờ ping, quá hạn thì báo" (dead man's switch) phát hiện được sự **vắng mặt**.

## Thực hành

Phần thực hành chính là [[Lab 5 - Backup tự động và diễn tập khôi phục]]: backup tự động, cảnh báo, và restore từ bản ngoài VPS.

### Bài tập 1: Ghi RPO và RTO
Điền bảng Phần 6 cho Ondo-Shop bằng con số của bạn, kèm lý do. Sau Lab 5, sửa RTO bằng thời gian đo thật.

### Bài tập 2: Rollback frontend
Merge hai thay đổi giao diện liên tiếp (đổi một dòng chữ), để pipeline deploy cả hai. Lấy digest `web` cũ từ `previous-release.json` và chạy lại deploy với digest đó. Đo thời gian.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Lab 5 xong: backup tự động, có cảnh báo, đã restore một bản lấy từ ngoài VPS.
> - [ ] Ghi RPO và RTO của Ondo-Shop bằng con số, kèm lý do.

## Liên quan
- Bài trước: [[Bài 12 - CD tự động qua SSH]] · Thực hành: [[Lab 5 - Backup tự động và diễn tập khôi phục]] · Tiếp theo: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- Khái niệm: [[Rollback]] · [[Backup và restore]] · [[RPO và RTO]] · [[Release]]
- [[00 - Mục lục]]
