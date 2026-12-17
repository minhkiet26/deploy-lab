---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-17
---

# Bài 13: Rollback, backup và khôi phục

> [!abstract] Mục tiêu bài
> Phân biệt **[[Rollback]] app** (đổi image), **rollback frontend** (đổi digest image `web`) và **khôi phục dữ liệu** (restore backup). Backup PostgreSQL bằng `pg_dump` đúng cách, **tự động hóa** mỗi đêm (mã hóa, đưa **ra khỏi VPS**, cảnh báo khi không chạy), và **chứng minh** backup dùng được bằng cách restore thử. Đặt [[RPO và RTO]] cho Ondo-Shop bằng con số.
> **Thời gian:** khoảng 100 phút · **Cần:** [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]

> [!info] Mức kiểm chứng
> Script và file systemd là file thật trong `ondo-shop-mau/deploy/vps/`. [Đã chạy]: `ondo-backup` chạy trọn trên DB của lab (dump, đọc mục lục, mã hóa bằng `age`, bản giải mã ra đúng định dạng PostgreSQL; `rclone` và Healthchecks được thay bằng bản giả). Thứ tự khôi phục ở Phần 5 đã chạy thật trên PostgreSQL 17. `ondo-rollback` đã chạy trong container Ubuntu với lịch sử giả (liệt kê, chọn 0, 1, `--web-only`, số ngoài khoảng → mã 2); cấu hình `rclone`, Healthchecks, systemd theo tài liệu chính thức được dẫn link.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Pha nào trong script deploy mà lỗi thì production chưa bị đụng?
> 2. `release.json`, `previous-release.json` và `deploy-history.log` khác nhau thế nào?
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

Bản lỗi chỉ ở code → rollback app. Migration làm hỏng dữ liệu → **phải** khôi phục, và chấp nhận mất phần dữ liệu từ lúc backup tới giờ. Vì vậy script deploy backup **ngay trước** migration ([[Bài 12 - CD tự động qua SSH#Phần 2. Script deploy trên VPS: bảy pha|Bài 12]]).

### Rollback app bằng `ondo-rollback`

`/usr/local/sbin/ondo-rollback` (cài ở Bài 12) đọc `deploy-history.log`, cho bạn chọn một bản đã từng deploy thành công, rồi gọi **chính** `ondo-deploy-release` với SHA và digest của bản đó. Tức là rollback đi qua đủ 7 pha: có backup, có migrate, có verify. Ở pha migrate, image **cũ** chỉ biết các migration cũ; database có thêm migration mới hơn thì EF **không** báo lỗi và **không** lùi chúng: nó chỉ áp những migration có trong code mà database chưa có (ở đây không có cái nào), in `Pending migrations: 0`. Schema mới vẫn nằm nguyên, nên bản cũ phải chạy được với schema đó: lý do của expand–contract ở Phần 1.

```bash
# VPS · user của bạn, có sudo (KHÔNG phải khóa CI)
sudo ondo-rollback                  # liệt kê: 0 = bản thành công gần nhất, 1 = bản trước đó, 2 = trước nữa...
sudo ondo-rollback 0                # deploy vừa HỎNG ở pha verify: dựng lại bản tốt gần nhất
sudo ondo-rollback 1                # bản mới deploy THÀNH CÔNG nhưng có lỗi nghiệp vụ: quay về bản trước nó
sudo ondo-rollback 1 --web-only     # chỉ đổi web về bản số 1, giữ API đang chạy
```

| Cách quay lại | Ưu | Giới hạn |
|---|---|---|
| `sudo ondo-rollback N` | Bản bất kỳ trong lịch sử (chỉ bản **thành công** mới được ghi); không cần GitHub; có hỏi xác nhận | Image cũ phải **còn trên GHCR**: đừng xóa package version cũ |
| Nút **Re-run** một lượt CI cũ trên GitHub | Không cần SSH | Chỉ chạy lại được lượt trong **30 ngày**; chạy lại **cả** workflow; có thể kẹt sau người duyệt |
| `git revert` rồi merge | Lịch sử Git sạch, bản mới qua đủ CI | Chậm nhất (build lại), không dùng khi đang cháy |

Khi đang có sự cố: `ondo-rollback` trước cho khách dùng được, rồi `git revert` để `main` không còn chứa lỗi (nếu không, lần merge sau đưa lỗi trở lại).

> [!warning] Rollback app khi schema đã đổi
> Rollback **không** hoàn tác migration. `ondo-rollback` nhắc điều đó trước khi hỏi `yes`: bản cũ phải chạy được với schema hiện tại. Đó là lý do expand–contract ([[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]]). Không chắc thì thử bản cũ trên lab với một bản dump mới nhất trước.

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

**"Đọc được mục lục" nghĩa là gì?** File dump dạng `-Fc` có một phần mục lục (danh sách bảng, index, dữ liệu nằm ở đâu trong file). `pg_restore --list` chỉ đọc phần đó và in ra; đọc được nghĩa là file **không cụt**, đúng định dạng PostgreSQL. Nó **chưa** chứng minh dữ liệu bên trong khôi phục được (khối dữ liệu có thể hỏng, thiếu role, sai thứ tự). Bằng chứng thật chỉ có ở Phần 5: restore thử.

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
| Dữ liệu PostgreSQL (sản phẩm, user, **vector** của trợ lý AI) | Volume `pgdata` | `pg_dump` tự động, Phần 4. Vector mất thì tạo lại được bằng `reindex` ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]]) |
| Mật khẩu DB, `ADMIN_EMAIL`, key Groq, token GHCR | `.env` trên VPS | Trình quản lý mật khẩu, **không** chép theo lịch |
| Role `ondo_app` | Cụm PostgreSQL, tạo bởi `init-db.sh` | `init-db.sh` có trong repo; mật khẩu trong trình quản lý mật khẩu |
| Khóa cookie đăng nhập | Volume `dpkeys` | Không backup. Mất thì mọi người phải đăng nhập lại, không mất dữ liệu |
| Ảnh sản phẩm | Dự án mẫu chỉ lưu **đường link** (`ImageUrl`). Ondo-Shop thật upload thẳng lên **Cloudinary** (dịch vụ lưu ảnh) | Nằm ngoài VPS sẵn. Rủi ro còn lại là mất tài khoản dịch vụ ảnh hoặc lỡ tay xóa |
| Image `api`, `web` | GHCR | Đã có theo digest; **giữ** các bản cũ để rollback |
| Model Ollama | Volume `ollama` | Không backup; tải lại bằng `ollama pull` |
| `compose.yaml`, `init-db.sh`, script | Repo (`ondo-shop-mau/deploy`) | Đã có trong Git |
| Cấu hình Nginx sau Certbot, `backup.env`, `rclone.conf` | VPS | Chép về [[Sổ vận hành mẫu\|sổ vận hành]] (bỏ bí mật); chứng chỉ xin lại được |

Danh sách này cũng là danh sách việc khi dựng lại VPS: [[Dựng lại VPS từ đầu]].

> [!info] Khi nào ảnh phải backup cùng DB?
> Nếu một dự án lưu file upload **trên đĩa VPS** (ví dụ thư mục `uploads`), thư mục đó phải nằm trên một volume riêng và được backup **cùng lúc** với database: DB trỏ tới file, thiếu một trong hai là hỏng. Đó là lý do nhiều dự án đẩy file sang [[Object storage|object storage]] ngay từ đầu.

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

`age` là công cụ mã hóa file đơn giản: mã hóa bằng **public key** (công khai được), chỉ **private key** giải mã được. Tạo cặp khóa trên **máy cá nhân** (không phải VPS):

```powershell
# Máy cá nhân · PowerShell
winget install FiloSottile.age          # cài age (mở lại PowerShell sau khi cài)
age-keygen -o ondo-backup-key.txt       # dòng "Public key: age1..." in ra màn hình
```

- Chỉ **public key** (`age1...`) được đưa lên VPS, vào biến `AGE_RECIPIENT` **[Chính thức]** ([age README](https://github.com/FiloSottile/age/blob/main/README.md)).
- **Private key** (`ondo-backup-key.txt`) cất ở **hai** nơi: máy bạn và trình quản lý mật khẩu. Kẻ chiếm được VPS lấy được file backup cũng không đọc được.

> [!danger] Mất private key = mất backup
> Bản mã hóa mà không ai giải mã được thì vô dụng. Diễn tập giải mã ở [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] là để chứng minh bạn **còn** khóa.

### Script `ondo-backup`

`deploy/vps/ondo-backup`:

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-backup   (root:root, 0755) — chạy mỗi đêm bởi ondo-backup.timer (Bài 13, Lab 5).
# Việc làm: pg_dump + số đối chứng (cùng snapshot) → mã hóa bằng age (public key) → chép ra object storage bằng rclone → báo Healthchecks.
# Cấu hình nằm ở /etc/ondo-backup/backup.env (root, 600):
#   HC_URL=https://hc-ping.com/xxxxxxxx            # check "backup" trên Healthchecks.io
#   AGE_RECIPIENT=age1...                           # PUBLIC key; private key KHÔNG nằm trên VPS
#   RCLONE_REMOTE=offsite:ten-bucket/ondo-shop      # remote trong /etc/ondo-backup/rclone.conf
#   KEEP_LOCAL_DAYS=7
set -Eeuo pipefail
source /etc/ondo-backup/backup.env

ping_hc() { curl -fsS -m 10 --retry 3 -o /dev/null "${HC_URL}$1" || true; }
trap 'ping_hc /fail' ERR
ping_hc /start

# Dùng CHUNG khóa với ondo-deploy-release: không dump giữa lúc migration đang đổi schema.
# Đang deploy thì chờ tối đa 15 phút.
exec 9>/var/lock/ondo-deploy.lock
flock -w 900 9

out_dir=/var/backups/ondo-shop
install -d -m 700 -o deploy -g deploy "$out_dir"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
plain="$out_dir/.nightly-$stamp.dump"          # bản chưa mã hóa, chỉ tồn tại vài giây
out="$out_dir/nightly-$stamp.dump.age"
ref="$out_dir/nightly-$stamp.doi-chung.txt"    # số đối chứng: số dòng + checksum từng bảng, lúc backup
trap 'rm -f "$plain"' EXIT

dc() { docker compose --project-directory /opt/ondo-shop/run "$@"; }   # root gọi docker trực tiếp
# pg_dump và câu tính số đối chứng dùng CHUNG một snapshot (pg_export_snapshot + --snapshot):
# số đối chứng đúng bằng dữ liệu trong file dump, dù shop vẫn ghi trong lúc backup chạy.
# Restore thử (Lab 5) so với file này, KHÔNG so với DB đang chạy (DB đó đã đổi sau mốc backup).
dc exec -T db psql -X -q -tA -v ON_ERROR_STOP=1 -U postgres -d ondo_shop > "$plain" <<'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_export_snapshot() AS snap \gset
\setenv SNAP :snap
\o /tmp/doi-chung.txt
SELECT 'Products', count(*), md5(coalesce(string_agg(t::text, '|' ORDER BY "Id"), '')) FROM "Products" t
UNION ALL
SELECT 'Users', count(*), md5(coalesce(string_agg(t::text, '|' ORDER BY "Id"), '')) FROM "Users" t;
\o
\! pg_dump -U postgres -d ondo_shop -Fc --snapshot="$SNAP"
\if :SHELL_ERROR
\warn pg_dump failed, exit :SHELL_EXIT_CODE
DO $$ BEGIN RAISE EXCEPTION 'pg_dump failed'; END $$;
\endif
COMMIT;
SQL
dc exec -T db sh -c 'cat /tmp/doi-chung.txt && rm -f /tmp/doi-chung.txt' > "$ref"
[[ -s $ref ]]                                   # không có số đối chứng = lỗi
# "Đọc được mục lục": pg_restore liệt kê được các bảng trong file → file không cụt, đúng định dạng.
# Đây CHƯA phải bằng chứng khôi phục được; bằng chứng là restore thử (Bài 13 Phần 5, Lab 5).
dc exec -T db pg_restore --list < "$plain" > /dev/null
age -r "$AGE_RECIPIENT" -o "$out" "$plain"
[[ -s $out ]]                                   # file rỗng = lỗi
rm -f "$plain"

# Chỉ CHÉP lên object storage, không xóa gì ở đó: key trên VPS chỉ cần quyền ghi.
# Bản cũ ngoài VPS do lifecycle rule của bucket tự xóa (Bài 13).
rclone --config /etc/ondo-backup/rclone.conf copy "$out" "$RCLONE_REMOTE/"
rclone --config /etc/ondo-backup/rclone.conf copy "$ref" "$RCLONE_REMOTE/"   # số đối chứng đi cùng bản backup
find "$out_dir" \( -name 'nightly-*.dump.age' -o -name 'nightly-*.doi-chung.txt' \) -mtime +"${KEEP_LOCAL_DAYS:-7}" -delete

echo "backup ok: $out ($(du -h "$out" | cut -f1))"
ping_hc ""
```

| Dòng | Vì sao |
|---|---|
| `source /etc/ondo-backup/backup.env` | Cấu hình riêng của máy nằm ngoài script: URL Healthchecks, public key, đích rclone. File quyền 600, chủ root |
| `trap 'ping_hc /fail' ERR` + `set -e` | Bất kỳ lệnh nào lỗi: báo `/fail` rồi dừng, không chạy tiếp với file hỏng |
| Ping `/start` rồi ping thành công | Dịch vụ giám sát đo được thời gian chạy và biết khi script **treo** **[Chính thức]** ([Healthchecks HTTP API](https://healthchecks.io/docs/http_api/)) |
| `flock -w 900` trên **cùng** file khóa với deploy | Không dump giữa lúc migration đang đổi schema. Ngược lại, deploy chạy đúng lúc backup sẽ nhận `Another deploy is running` (mã 75): chạy lại job sau vài phút |
| `pg_export_snapshot()` + `pg_dump --snapshot` | Số đối chứng (số dòng, checksum từng bảng) và bản dump đọc **cùng một** ảnh chụp database, nên khớp nhau từng giá trị dù shop vẫn ghi trong lúc backup **[Chính thức]** ([pg_dump `--snapshot`](https://www.postgresql.org/docs/17/app-pgdump.html), [Snapshot Synchronization](https://www.postgresql.org/docs/17/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION)). Transaction xuất snapshot phải còn mở tới khi `pg_dump` xong, nên `pg_dump` chạy bằng `\!` **bên trong** phiên `psql` đó |
| `\if :SHELL_ERROR` | `ON_ERROR_STOP` không áp cho lệnh shell `\!`. Không có dòng này thì `pg_dump` lỗi mà `psql` vẫn thoát 0. [Đã chạy]: snapshot sai → `pg_dump failed, exit 1`, `psql` thoát 3, `trap ERR` báo `/fail` |
| File `nightly-*.doi-chung.txt` chép ra cùng chỗ | Mất VPS thì vẫn có số để so. File chỉ có tên bảng, số dòng và chuỗi md5, không có dữ liệu khách |
| `pg_restore --list` trước khi mã hóa | Bắt file cụt, file 0 byte kể ở đầu bài. Sau khi mã hóa thì không đọc được nữa (VPS không có private key) |
| `trap 'rm -f "$plain"' EXIT` | Bản chưa mã hóa luôn bị xóa, kể cả khi lỗi giữa chừng |
| `rclone copy`, **không** `delete` | Chỉ chép lên. Key trên VPS chỉ cần quyền **ghi**: kẻ chiếm VPS không xóa được backup ngoài |
| `find ... -mtime +7 -delete` | Trên VPS chỉ giữ 7 ngày |

> [!info] Bản cũ ngoài VPS tự xóa bằng cách nào?
> Bằng **lifecycle rule** (luật vòng đời) của bucket: cấu hình trên trang quản trị object storage, ví dụ "xóa object cũ hơn 30 ngày". Nhờ vậy key trên VPS không cần quyền xóa. Nếu nhà cung cấp có, bật thêm **object lock/versioning** để ngay cả ghi đè cũng không mất bản cũ.

`/etc/ondo-backup/rclone.conf` khai báo remote `offsite` kiểu S3-compatible (`type = s3`, `provider`, `access_key_id`, `secret_access_key`, `endpoint`) **[Chính thức]** ([rclone S3](https://rclone.org/s3/)). Dùng nhà cung cấp object storage **khác** nhà cung cấp VPS, hoặc ít nhất tài khoản khác. Từng bước tạo bucket, key, file cấu hình: [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]].

> [!note] Hai loại dump trên VPS
> `pre-deploy-*.dump` (do `ondo-deploy-release` tạo, giữ 10 bản) **không** mã hóa, chỉ nằm trên VPS trong thư mục quyền 700: để khôi phục nhanh khi một migration hỏng. `nightly-*.dump.age` (do `ondo-backup` tạo) **mã hóa**, có bản ngoài VPS: để sống sót khi mất VPS.

### Chạy theo lịch bằng systemd timer

Một **[[systemd timer]]** là "đồng hồ hẹn giờ" của Linux: đến giờ thì chạy một service. Cặp file trong `deploy/vps/systemd/`:

```ini
# /etc/systemd/system/ondo-backup.service
[Unit]
Description=Ondo-Shop nightly encrypted backup
Wants=network-online.target
After=network-online.target docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/ondo-backup
```

```ini
# /etc/systemd/system/ondo-backup.timer
[Unit]
Description=Run Ondo-Shop backup every night

[Timer]
# 02:30 giờ của VPS (xem bằng: timedatectl). Persistent: máy tắt lúc 02:30 thì chạy bù khi bật lại.
OnCalendar=*-*-* 02:30:00
RandomizedDelaySec=10m
Persistent=true

[Install]
WantedBy=timers.target
```

```powershell
# Máy cá nhân · PowerShell, đứng trong ondo-shop-mau
scp -i "$env:USERPROFILE\.ssh\ondo_vps" deploy/vps/ondo-backup deploy/vps/systemd/ondo-backup.service deploy/vps/systemd/ondo-backup.timer deploy@IP_VPS:/tmp/
```

```bash
# VPS · có sudo
timedatectl | grep "Time zone"                  # VPS thường để UTC: 02:30 UTC = 09:30 giờ Việt Nam
sudo install -o root -g root -m 755 /tmp/ondo-backup /usr/local/sbin/
sudo install -o root -g root -m 644 /tmp/ondo-backup.service /tmp/ondo-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ondo-backup.timer
systemctl list-timers ondo-backup.timer          # cột NEXT: lần chạy kế tiếp
sudo systemctl start ondo-backup.service         # chạy thử ngay, không chờ đêm
journalctl -u ondo-backup.service -n 50          # log của lần chạy: tìm "backup ok"
```

- Muốn chạy lúc 02:30 giờ Việt Nam trên VPS để UTC: đổi thành `OnCalendar=*-*-* 19:30:00`, hoặc đặt múi giờ VPS bằng `sudo timedatectl set-timezone Asia/Ho_Chi_Minh`.
- `foo.timer` tự kích hoạt `foo.service` cùng tên **[Chính thức]** ([systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html)).
- `Persistent=true`: VPS tắt đúng giờ backup thì **chạy bù** ngay khi bật lại. Chỉ có tác dụng với `OnCalendar=` **[Chính thức]**.
- `RandomizedDelaySec`: lệch ngẫu nhiên tối đa 10 phút, tránh mọi máy cùng đổ dữ liệu vào một lúc **[Chính thức]**.
- Vì sao timer chứ không `cron` **[Đề xuất]**: có `Persistent`, log nằm sẵn trong `journalctl`, `list-timers` cho thấy lần chạy trước và kế tiếp.

### Cảnh báo khi backup **không** chạy

Script báo "lỗi" chỉ khi nó **được chạy**. Timer bị tắt, VPS chết, ổ đầy làm script không khởi động được thì không ai báo gì. Vì vậy dùng **dead man's switch**: dịch vụ giám sát (ví dụ Healthchecks.io) chờ ping mỗi ngày; **quá hạn mà không có ping** thì nó gửi cảnh báo cho bạn.

- **Period** = khoảng cách giữa hai lần ping (1 ngày); **Grace time** = chờ thêm bao lâu trước khi báo (ví dụ 1 giờ) **[Chính thức]** ([Configuring checks](https://healthchecks.io/docs/configuring_checks/)).
- URL ping là bí mật nhẹ: ai có nó gửi được ping giả. Nó nằm trong `/etc/ondo-backup/backup.env`, quyền 600. Trang [[Dead man's switch]] giải thích bằng lời thường.

### Lịch diễn tập khôi phục

Tự động hóa **backup** chưa phải tự động hóa **khôi phục**. Đặt lịch cố định **[Đề xuất]**:

| Bao lâu | Làm gì |
|---|---|
| Mỗi tháng | Tải một bản và file số đối chứng đi kèm từ object storage về máy **khác**, giải mã, restore vào DB tạm, so với số đối chứng (Phần 5), ghi thời gian |
| Mỗi quý | Diễn tập mất VPS: dựng máy mới theo sổ vận hành, restore, trỏ DNS, đo RTO thật |
| Mỗi lần đổi nhà cung cấp, khóa hay script | Chạy lại diễn tập hằng tháng ngay |

## Phần 5. Restore thử: bằng chứng duy nhất

### Restore thử vào database tạm (không đụng production)

Dùng một bản `pre-deploy-*.dump` (chưa mã hóa) ngay trên VPS để tập thao tác và bấm giờ:

```bash
# VPS · deploy, trong /opt/ondo-shop/run
f=$(ls -1t /var/backups/ondo-shop/pre-deploy-*.dump | head -n 1)
docker compose exec -T db createdb -U postgres ondo_restore_test
docker compose exec -T db pg_restore -U postgres -d ondo_restore_test --no-owner < "$f"; echo "pg_restore exit $?"
docker compose exec -T db psql -U postgres -d ondo_restore_test -c '\dt' -c 'SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY 1;'
docker compose exec -T db dropdb -U postgres ondo_restore_test
```

Đạt khi: `pg_restore exit 0` **không** có dòng cảnh báo nào, đủ các bảng, và lịch sử migration giống bản đang chạy. **Bấm giờ** cả quá trình: đó là một phần RTO. Như vậy mới chứng minh "restore **được**". Còn "restore **đúng dữ liệu**" thì cần thêm một thứ để so, ở dưới.

### Bản backup và database đang chạy là hai thời điểm khác nhau

| | Chứa gì |
|---|---|
| Bản backup `nightly-20261216T030012Z` | Dữ liệu đúng tại khoảnh khắc `pg_dump` chụp. Không có gì xảy ra sau đó |
| Database đang chạy | Bản đó **cộng** mọi lần thêm, sửa, xóa sau mốc chụp |

So bản restore với database đang chạy là so **hai thời điểm**. Khác nhau là chuyện thường, chưa nói lên bản backup hỏng. Giống nhau cũng chưa chứng minh gì nếu bạn không biết có ai ghi hay không. Đếm `count(*)` còn yếu hơn nữa: một lỗi đổi giá mọi sản phẩm vẫn giữ nguyên số dòng.

> [!warning] Lọc `"CreatedAt"` trước giờ backup **không** cho ra "phần dữ liệu không đổi"
> [Đã chạy 17/12/2026, `postgres:17` tạm] 5 sản phẩm tạo từ hôm trước. Backup. Sau đó: thêm 1, sửa giá 1, xóa 1. Checksum của các dòng có `"CreatedAt"` trước mốc backup:
>
> | Lúc tính | Kết quả |
> |---|---|
> | Ngay sau backup | `5 \| 53798f16…` |
> | Sau ba lần ghi | `4 \| 03430fd7…` |
>
> Bộ lọc chỉ loại được dòng **thêm**. Dòng **sửa** vẫn mang ngày tạo cũ nên vẫn lọt vào; dòng **xóa** thì biến mất. `"CreatedAt"` cho biết dòng được **tạo** lúc nào, không cho biết dòng có bị **đổi** sau đó không. Lọc `WHERE "Id" <= N` cũng hỏng y như vậy. Dự án mẫu không có cột `UpdatedAt`; mà có thì cũng không bắt được dòng đã xóa.

### Số đối chứng: chụp cùng lúc với bản backup

Thứ đáng tin để so là con số lấy **từ cùng khoảnh khắc** với bản backup. `ondo-backup` (Phần 4) làm đúng việc đó: nó mở một transaction, xuất snapshot của transaction ấy, tính số dòng và checksum từng bảng **trong** snapshot đó, rồi cho `pg_dump --snapshot` đọc **cùng** snapshot. Kết quả nằm trong `nightly-<giờ>.doi-chung.txt`, đi cùng file `.dump.age`:

```text
Products|7|f31b1d293d24f0e41cf49685ef7c31a0
Users|1|aad6aa7562f995135975e31e1b7a2df8
```
(Output thật [Đã chạy 17/12/2026] của khối SQL trong `ondo-backup`, chạy trên database Ondo-Shop của môi trường diễn tập `-Sach`: 7 sản phẩm, 1 tài khoản.)

Checksum (dấu vân tay) của một bảng: nối mọi dòng thành chuỗi theo thứ tự khóa, rồi băm `md5`. Hai bảng giống nhau từng giá trị thì ra cùng một chuỗi.

> [!success]- Bằng chứng [Đã chạy 17/12/2026]: shop vẫn ghi trong lúc backup
> `postgres:17` tạm, bảng 300 000 sản phẩm (dump khoảng 10 MB). Một tiến trình liên tục sửa giá, thêm và xóa sản phẩm trong suốt lúc backup chạy. Sau đó restore từng bản vào database trống và tính lại:
>
> | Cách lấy số đối chứng | Ghi lúc backup | Tính lại trên bản restore | |
> |---|---|---|---|
> | Câu đếm riêng, **rồi mới** `pg_dump` | `300000 \| a835a53e…` | `300000 \| ab932153…` | **Khác**, dù bản backup không hỏng gì |
> | **Cùng snapshot** với `pg_dump` (`ondo-backup`) | `300000 \| 9161b731…` | `300000 \| 9161b731…` | **Khớp** |
> | (Database đang chạy, sau mọi lần ghi) | | `300000 \| 6f40873e…` | Khác cả hai: thời điểm khác |
>
> Ba lần số dòng đều là 300 000: đếm dòng không phân biệt được gì.

Cách so trên máy khác, từ bản tải ngoài VPS về: [[Lab 5 - Backup tự động và diễn tập khôi phục#Mốc 7: Restore bản ngoài VPS trên máy cá nhân|Lab 5 Mốc 7]]. **Khớp** từng dòng: bản restore đúng từng giá trị lúc backup. **Khác**: file hỏng hoặc restore thiếu; dừng, đừng dùng bản này, thử bản khác.

### Chỉ có database đang chạy để so: liệt kê thêm, sửa, xóa sau mốc

Bản `pre-deploy-*.dump` không có số đối chứng; bản cũ tạo trước khi có `ondo-backup` mới cũng không. Khi đó đừng kết luận từ một chuỗi md5 khác nhau. Hãy **liệt kê** từng dòng khác, rồi giải thích được từng dòng. Chép bảng đang chạy **sang** database tạm để so, nên production chỉ bị **đọc**:

```bash
# VPS · deploy, /opt/ondo-shop/run. ondo_restore_test đã restore như trên.
docker compose exec -T db psql -U postgres -d ondo_shop -c 'COPY "Products" TO STDOUT' \
  | docker compose exec -T db psql -U postgres -d ondo_restore_test \
      -c 'CREATE TABLE products_hien_tai (LIKE "Products")' -c 'COPY products_hien_tai FROM STDIN'
docker compose exec -T db psql -U postgres -d ondo_restore_test <<'SQL'
SELECT coalesce(b."Id", h."Id") AS "Id",
       CASE WHEN b."Id" IS NULL THEN 'thêm sau backup'
            WHEN h."Id" IS NULL THEN 'xóa sau backup'
            ELSE 'sửa sau backup' END AS loai,
       b."Name" AS ten_luc_backup, b."Price" AS gia_luc_backup,
       h."Name" AS ten_bay_gio,    h."Price" AS gia_bay_gio
FROM "Products" b FULL JOIN products_hien_tai h ON h."Id" = b."Id"
WHERE ROW(b.*) IS DISTINCT FROM ROW(h.*)
ORDER BY 1;
SQL
```

[Đã chạy 17/12/2026 trên `postgres:17` tạm, cùng tình huống trong hộp cảnh báo trên; câu SQL giống hệt]:

```text
 Id |      loai       | ten_luc_backup | gia_luc_backup | ten_bay_gio | gia_bay_gio
----+-----------------+----------------+----------------+-------------+-------------
  1 | sửa sau backup  | Ao thun        |      159000.00 | Ao thun     | 15900000.00
  4 | xóa sau backup  | Ba lo          |      420000.00 |             |
  6 | thêm sau backup |                |                | Ca phe      |   350000.00
```

Mỗi dòng phải có lời giải thích **trước** khi kết luận: ai làm, lúc nào, vì sao (log API ở [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]], hỏi người quản trị). Giải thích được hết thì bản backup không có lỗi gì. Còn dòng nào không ai giải thích được: đó mới là dấu hiệu bản backup, hoặc chính database đang chạy, có vấn đề.

> [!question]- "Mất dữ liệu lúc 10:00, có đơn mới lúc 10:05. Khôi phục bản 9:00 có mất đơn mới không?"
> **Có, nếu restore đè cả database**: mọi thứ sau 9:00 biến mất, kể cả phần đúng. Khi lỗi chỉ hỏng **một phần**, làm **khôi phục một phần**: dùng danh sách khác biệt ở trên, người có thẩm quyền chọn dòng nào lấy lại bản 9:00, rồi chỉ chép đúng những dòng đó theo khóa.
>
> | Loại khác biệt | Thường là | Làm gì |
> |---|---|---|
> | Thêm sau backup | Khách, admin làm thật (đơn mới, sản phẩm mới) | **Giữ**. Restore đè sẽ mất chúng |
> | Sửa sau backup | Có thể đúng (admin đổi giá lúc 10:03), có thể do lỗi | Người quyết từng dòng; lấy lại giá trị cũ cho dòng **lỗi** |
> | Xóa sau backup | Có thể đúng (ngừng bán), có thể xóa nhầm | Người quyết; `INSERT` lại dòng xóa nhầm từ bản backup, giữ nguyên `Id` |
>
> Ví dụ [Đã chạy 17/12/2026 trên `postgres:17` tạm; các lệnh `psql` giống hệt, chạy thẳng trong container] (dự án mẫu không có bảng đơn hàng, nên dùng sản phẩm): 9:00 backup; 10:00 một lỗi nhân giá sản phẩm 1 lên 100 và xóa nhầm sản phẩm 4; 10:05 admin thêm sản phẩm 6. Người có thẩm quyền duyệt: lấy lại dòng 1 và 4, giữ dòng 6.
> ```bash
> # VPS · deploy. 0) Backup NGAY trước khi sửa, bằng pg_dump như Phần 2
> # 1) Chép đúng các dòng đã duyệt từ bản 9:00 sang một bảng tạm trong production
> docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'COPY (SELECT * FROM "Products" WHERE "Id" IN (1,4)) TO STDOUT' \
>   | docker compose exec -T db psql -U postgres -d ondo_shop -c 'CREATE TABLE khoi_phuc (LIKE "Products")' -c 'COPY khoi_phuc FROM STDIN'
> # 2) Sửa trong MỘT transaction: dòng còn thì lấy lại giá cũ, dòng đã xóa thì thêm lại
> docker compose exec -T db psql -U postgres -d ondo_shop -v ON_ERROR_STOP=1 <<'SQL'
> BEGIN;
> UPDATE "Products" p SET "Price" = k."Price" FROM khoi_phuc k WHERE p."Id" = k."Id";
> INSERT INTO "Products" SELECT k.* FROM khoi_phuc k WHERE NOT EXISTS (SELECT 1 FROM "Products" p WHERE p."Id" = k."Id");
> COMMIT;
> DROP TABLE khoi_phuc;
> SQL
> ```
> Kết quả: dòng 1 về `159000.00`, dòng 4 "Ba lo" trở lại với `Id` cũ, dòng 6 "Ca phe" còn nguyên. Chạy lại câu liệt kê khác biệt: chỉ còn `6 | thêm sau backup`, đúng như mong muốn.
>
> Ở Ondo-Shop thật, dòng sản phẩm có đơn hàng tham chiếu tới. Xóa nhầm một sản phẩm có thể đã xóa theo (hoặc bị chặn bởi) dòng ở bảng khác; phải khôi phục theo đúng thứ tự khóa ngoại. Làm trước giờ cao điểm, có backup **ngay trước** bước 2.
### Khôi phục thật lên một VPS mới: đúng thứ tự

Thứ tự quyết định thành bại. [Đã chạy] trên PostgreSQL 17:

| Bước | Lệnh | Vì sao ở vị trí này |
|---|---|---|
| 1. DB **trống** | `docker compose up -d --wait db` với volume mới | `init-db.sh` tạo role `ondo_app` và quyền mặc định |
| 2. Restore | `docker compose exec -T db pg_restore -U postgres -d ondo_shop < ban.dump` | Tạo lại bảng, dữ liệu, lịch sử migration, quyền cho `ondo_app` |
| 3. Migrate | `docker compose run --rm migrate` | Chỉ áp những migration **mới hơn** bản dump (thường là 0) |
| 4. App | `docker compose up -d --no-deps api web` | Kiểm `/health/ready` và đếm sản phẩm |

Kết quả đã chạy: restore vào DB trống mã 0, không cảnh báo; `ondo_app` đọc được bảng. Làm **sai** thứ tự (chạy migrate trước rồi mới restore) thì `pg_restore` báo `relation "Products" already exists` và `errors ignored on restore: 12`: dữ liệu có thể vào nửa vời. Gặp vậy thì xóa volume, làm lại từ bước 1. Toàn bộ quy trình dựng lại máy: [[Dựng lại VPS từ đầu]].

## Phần 6. RPO và RTO

| | Câu hỏi | Ondo-Shop [Đề xuất] |
|---|---|---|
| **RPO** (Recovery Point Objective) | Chấp nhận mất **tối đa bao nhiêu dữ liệu** (tính bằng thời gian)? | 24 giờ (backup hằng đêm) + backup trước mỗi migration |
| **RTO** (Recovery Time Objective) | Chấp nhận **ngừng dịch vụ bao lâu**? | 2 giờ cho mất VPS hoàn toàn |

RPO 24 giờ nghĩa là có thể mất dữ liệu của cả một ngày: ở dự án mẫu là sản phẩm và tài khoản thêm trong ngày, ở Ondo-Shop thật là cả đơn hàng. Nếu không chấp nhận được, cần backup dày hơn hoặc **WAL archiving / point-in-time recovery**, hoặc database dịch vụ quản lý ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

RTO chỉ là con số trên giấy cho đến khi bạn **diễn tập**: dựng VPS mới từ sổ vận hành, restore backup, trỏ DNS, đo thời gian.

**Ai được quyết định mất dữ liệu?** Không phải người vận hành một mình. RPO là một **quyết định kinh doanh**: chủ shop (hoặc người chịu trách nhiệm sản phẩm) đồng ý "mất tối đa 24 giờ dữ liệu" **trước** khi có sự cố, và ghi vào [[Sổ vận hành mẫu|sổ vận hành]]. Khi sự cố xảy ra, người vận hành trình bày các lựa chọn bằng con số ("restore đè: mất 37 đơn sau 9:00; khôi phục một phần: không mất đơn, thêm 40 phút"), người có thẩm quyền chọn. Nếu RPO đã thống nhất là 24 giờ mà shop vẫn không chấp nhận mất 37 đơn, đó là tín hiệu phải đầu tư backup dày hơn.

## Tóm tắt nhớ nhanh

- Rollback app ≠ khôi phục dữ liệu. Schema đổi thì rollback app có thể vỡ.
- `sudo ondo-rollback N` quay về bất kỳ bản nào trong `deploy-history.log`; image cũ phải còn trên GHCR.
- `pg_dump -Fc` nhất quán khi DB đang chạy; không chứa role. "Đọc được mục lục" ≠ khôi phục được.
- 3-2-1; mã hóa bằng public key, private key không nằm trên VPS; key trên VPS chỉ ghi, bucket tự xóa bản cũ.
- systemd timer (`Persistent=true`) chạy hằng đêm; dead man's switch báo khi backup **không** chạy.
- Restore thử vào DB tạm, so với **số đối chứng ghi cùng snapshot** lúc backup (không so với DB đang chạy, không lọc `CreatedAt`), bấm giờ. Khôi phục thật: DB trống → restore → migrate → app.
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
> - B. Restore vào DB tạm và so với số đối chứng ghi lúc backup
> - C. `journalctl` báo service chạy xong
> - D. Mở file dump bằng trình soạn thảo
>
> > [!success]- Đáp án: B
> > Chỉ restore thật mới chứng minh được. Các cách khác (kể cả `pg_restore --list`) chỉ là dấu hiệu. Và phải so với con số **cùng thời điểm** với bản backup, không so với database đang chạy.

> [!question] 6. VPS mới: bạn chạy `migrate` trước rồi mới `pg_restore` bản dump. Kết quả?
> - A. Mọi thứ ổn, migrate không làm gì với dữ liệu
> - B. Lỗi bảng đã tồn tại, dữ liệu có thể vào nửa vời
> - C. `pg_restore` tự bỏ qua bảng trùng và chạy sạch
> - D. Migration bị hoàn tác để nhường chỗ cho restore
>
> > [!success]- Đáp án: B
> > [Đã chạy]: `relation "Products" already exists`, `errors ignored on restore: 12`. Thứ tự đúng: DB trống → restore → migrate → app.

> [!question] 7. Timer backup bị ai đó tắt từ 3 tuần trước. Cơ chế nào phát hiện?
> - A. `trap ... ERR` trong script gửi ping `/fail`
> - B. `Persistent=true` tự bật lại timer khi khởi động
> - C. `pg_restore --list` báo lỗi ở lần chạy kế tiếp
> - D. Dịch vụ giám sát quá hạn không nhận được ping
>
> > [!success]- Đáp án: D
> > Script không chạy thì không có lệnh nào để báo lỗi. Chỉ cơ chế "chờ ping, quá hạn thì báo" (dead man's switch) phát hiện được sự **vắng mặt**.

> [!question] 8. Restore thử bản 03:00 xong, bạn tính checksum các sản phẩm có `"CreatedAt"` trước 03:00 trên cả bản restore lẫn production. Hai chuỗi **khác** nhau. Kết luận nào đúng?
> - A. Bản backup hỏng, phải bỏ
> - B. Chưa kết luận được: sau 03:00 có thể có người sửa hay xóa dòng cũ
> - C. PostgreSQL ghi sai `"CreatedAt"` khi restore
> - D. Phải lọc thêm `"Id"` nhỏ hơn số lớn nhất lúc backup là khớp
>
> > [!success]- Đáp án: B
> > `"CreatedAt"` chỉ loại được dòng **thêm** sau mốc. Dòng **sửa** vẫn mang ngày tạo cũ, dòng **xóa** thì biến mất; lọc theo `"Id"` (D) hỏng y như vậy. So với số đối chứng ghi cùng snapshot lúc backup, hoặc liệt kê từng dòng khác và giải thích được từng dòng (Phần 5).

## Thực hành
Phần thực hành chính là [[Lab 5 - Backup tự động và diễn tập khôi phục]]: backup tự động, cảnh báo, và restore từ bản ngoài VPS.

### Bài tập 1: Ghi RPO và RTO
Điền bảng Phần 6 cho Ondo-Shop bằng con số của bạn, kèm lý do. Sau Lab 5, sửa RTO bằng thời gian đo thật.

### Bài tập 2: Rollback frontend
Merge hai thay đổi giao diện liên tiếp (đổi một dòng chữ trong `frontend/index.html`), để pipeline deploy cả hai. Trên VPS: `sudo ondo-rollback` để xem danh sách, rồi `sudo ondo-rollback 1 --web-only`. Đo thời gian từ lúc gõ `yes` tới lúc trình duyệt (Ctrl+F5) hiện dòng chữ cũ. Xem lại `deploy-history.log`: dòng mới có `by=rollback-...`.

### Bài tập 3: Restore thử trên lab
Trên máy, lab đang chạy (thư mục `ondo-shop-mau`, PowerShell 7):

```powershell
docker compose exec -T db pg_dump -U postgres -d ondo_shop -Fc -f /tmp/thu.dump
docker compose exec -T db createdb -U postgres ondo_restore_test
docker compose exec -T db pg_restore -U postgres -d ondo_restore_test --no-owner /tmp/thu.dump; "pg_restore exit $LASTEXITCODE"
docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'SELECT count(*), max("CreatedAt") FROM "Products";'
docker compose exec -T db dropdb -U postgres ondo_restore_test
```

(File dump nằm **trong** container để tránh PowerShell làm hỏng dữ liệu nhị phân khi chuyển qua `>`.)

Ở lab chỉ có bạn dùng, không ai ghi giữa lúc dump và lúc restore, nên kết quả nói được "restore được". Trên production thì cần số đối chứng hoặc danh sách khác biệt như Phần 5.

> [!success]- Kết quả [Đã chạy]
> `pg_restore exit 0`, không cảnh báo; `count` bằng số sản phẩm của lab (6 nếu bạn đã seed và chưa thêm gì), `max` là giờ bạn chạy seed.

### Bài tập 4 (tự làm, có tiêu chí): Sự cố giá sai và xóa nhầm, không được mất sản phẩm mới
Trên lab (không phải VPS), dựng lại tình huống trong hộp "Mất dữ liệu lúc 10:00, có đơn mới lúc 10:05" rồi tự cứu, **không** nhìn lời giải trong hộp:
1. Dump lab vào `/tmp/b0900.dump` (như Bài tập 3), restore vào `ondo_restore_test`, chưa `dropdb`.
2. Gây sự cố: nhân giá **một** sản phẩm lên 100 và xóa **một** sản phẩm khác (bằng `psql`, hoặc qua trang admin).
3. Thêm một sản phẩm "sau sự cố" qua trang admin. Rồi sửa giá **đúng** cho một sản phẩm thứ ba (giả làm admin đổi giá thật).
4. Chạy câu liệt kê khác biệt ở Phần 5. Ghi giấy trước khi gõ tiếp: restore đè thì mất gì? Dòng nào lấy lại bản backup, dòng nào giữ, vì sao?
5. Làm khôi phục một phần.

**Đạt khi:** chạy lại câu liệt kê khác biệt, chỉ còn đúng hai dòng: sản phẩm thêm ở bước 3 (`thêm sau backup`) và sản phẩm đổi giá đúng ở bước 3 (`sửa sau backup`); sản phẩm bị xóa đã trở lại với `Id` cũ; bạn đã **xem** danh sách khác biệt trước khi sửa. Dọn: `dropdb ondo_restore_test`, xóa `/tmp/b0900.dump` trong container.
> [!todo] Tiêu chí tự kiểm tra
> - [ ] Lab 5 xong: backup tự động, có cảnh báo, đã restore một bản lấy từ ngoài VPS.
> - [ ] Ghi RPO và RTO của Ondo-Shop bằng con số, kèm lý do.
> - [ ] Kể đúng thứ tự khôi phục lên VPS mới và giải thích vì sao.
> - [ ] Dùng được `ondo-rollback` và nói được khi nào nó **không** cứu được.
> - [ ] Chứng minh một bản restore đúng **nội dung** bằng số đối chứng ghi **cùng lúc** với bản backup, không bằng số dòng hay bộ lọc `CreatedAt`; làm được khôi phục một phần mà không mất dữ liệu mới.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** rollback app khác khôi phục dữ liệu; `pg_dump -Fc`; 3-2-1; mã hóa bằng public key; timer; dead man's switch; restore thử; RPO, RTO.
> - **Giải thích được:** thứ tự khôi phục lên VPS mới, và vì sao migrate đứng **sau** restore; vì sao lọc `CreatedAt` trước giờ backup không chứng minh dữ liệu chưa đổi.
> - **Làm được:** restore thử vào database tạm, so với số đối chứng, bấm giờ; liệt kê được thêm, sửa, xóa sau mốc backup.
> - **Sửa được:** rollback code mà database đã đổi (ca 18) và restore sai thứ tự (ca 19) ở [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** ghi được RPO và RTO của Ondo-Shop bằng con số, kèm lý do.

## Liên quan
- Bài trước: [[Bài 12 - CD tự động qua SSH]] · Thực hành: [[Lab 5 - Backup tự động và diễn tập khôi phục]] · Tiếp theo: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- Khái niệm: [[Rollback]] · [[Backup và restore]] · [[RPO và RTO]] · [[systemd timer]] · [[Dead man's switch]] · [[Object storage]] · [[Release]]
- [[00 - Mục lục]]
