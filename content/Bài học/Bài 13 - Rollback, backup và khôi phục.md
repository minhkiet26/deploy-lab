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
# Việc làm: pg_dump → mã hóa bằng age (public key) → chép ra object storage bằng rclone → báo Healthchecks.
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
trap 'rm -f "$plain"' EXIT

dc() { docker compose --project-directory /opt/ondo-shop/run "$@"; }   # root gọi docker trực tiếp
dc exec -T db pg_dump -U postgres -d ondo_shop -Fc > "$plain"
# "Đọc được mục lục": pg_restore liệt kê được các bảng trong file → file không cụt, đúng định dạng.
# Đây CHƯA phải bằng chứng khôi phục được; bằng chứng là restore thử (Bài 13 Phần 5, Lab 5).
dc exec -T db pg_restore --list < "$plain" > /dev/null
age -r "$AGE_RECIPIENT" -o "$out" "$plain"
[[ -s $out ]]                                   # file rỗng = lỗi
rm -f "$plain"

# Chỉ CHÉP lên object storage, không xóa gì ở đó: key trên VPS chỉ cần quyền ghi.
# Bản cũ ngoài VPS do lifecycle rule của bucket tự xóa (Bài 13).
rclone --config /etc/ondo-backup/rclone.conf copy "$out" "$RCLONE_REMOTE/"
find "$out_dir" -name 'nightly-*.dump.age' -mtime +"${KEEP_LOCAL_DAYS:-7}" -delete

echo "backup ok: $out ($(du -h "$out" | cut -f1))"
ping_hc ""
```

| Dòng | Vì sao |
|---|---|
| `source /etc/ondo-backup/backup.env` | Cấu hình riêng của máy nằm ngoài script: URL Healthchecks, public key, đích rclone. File quyền 600, chủ root |
| `trap 'ping_hc /fail' ERR` + `set -e` | Bất kỳ lệnh nào lỗi: báo `/fail` rồi dừng, không chạy tiếp với file hỏng |
| Ping `/start` rồi ping thành công | Dịch vụ giám sát đo được thời gian chạy và biết khi script **treo** **[Chính thức]** ([Healthchecks HTTP API](https://healthchecks.io/docs/http_api/)) |
| `flock -w 900` trên **cùng** file khóa với deploy | Không dump giữa lúc migration đang đổi schema. Ngược lại, deploy chạy đúng lúc backup sẽ nhận `Another deploy is running` (mã 75): chạy lại job sau vài phút |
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
| Mỗi tháng | Tải một bản từ object storage về máy **khác**, giải mã, restore vào DB tạm (Phần 5), so số liệu, ghi thời gian |
| Mỗi quý | Diễn tập mất VPS: dựng máy mới theo sổ vận hành, restore, trỏ DNS, đo RTO thật |
| Mỗi lần đổi nhà cung cấp, khóa hay script | Chạy lại diễn tập hằng tháng ngay |

## Phần 5. Restore thử: bằng chứng duy nhất

### Restore thử vào database tạm (không đụng production)

Dùng một bản `pre-deploy-*.dump` (chưa mã hóa) trên VPS, hoặc một bản `nightly-*.dump.age` đã giải mã trên máy bạn (Lab 5):

```bash
# VPS · deploy, trong /opt/ondo-shop/run
f=$(ls -1t /var/backups/ondo-shop/pre-deploy-*.dump | head -n 1)
docker compose exec -T db createdb -U postgres ondo_restore_test
docker compose exec -T db pg_restore -U postgres -d ondo_restore_test --no-owner < "$f"; echo "pg_restore exit $?"
docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'SELECT count(*), max("CreatedAt") FROM "Products";'
docker compose exec -T db psql -U postgres -d ondo_shop         -c 'SELECT count(*), max("CreatedAt") FROM "Products";'
docker compose exec -T db dropdb -U postgres ondo_restore_test
```

Đạt khi: `pg_restore exit 0` **không** có dòng cảnh báo nào, và số dòng, thời điểm mới nhất khớp với production tại lúc dump. **Bấm giờ** cả quá trình: đó là một phần RTO.

**Đủ số dòng chưa chắc đúng dữ liệu.** Một lỗi đổi giá mọi sản phẩm vẫn giữ nguyên `count(*)`. So **nội dung** bằng một dấu vân tay (checksum) của cả bảng: nối mọi dòng thành chuỗi theo thứ tự khóa, rồi băm `md5`. Hai bảng giống nhau từng giá trị thì ra cùng một chuỗi.

```bash
# VPS · deploy, chạy cùng một câu trên hai database rồi so
q='SELECT count(*), md5(string_agg(t::text, '"'|'"' ORDER BY "Id")) FROM "Products" t;'
docker compose exec -T db psql -U postgres -d ondo_restore_test -tAc "$q"
docker compose exec -T db psql -U postgres -d ondo_shop         -tAc "$q"
```

[Đã chạy 16/12/2026] trên lab: sau khi một lỗi nhân mọi giá lên 100 lần, hai bên đều `6` dòng nhưng `d3e7bb89...` khác `354e4eaf...`. Production còn ghi tiếp sau lúc dump thì checksum **phải** khác; khi đó so trên đúng tập dòng có trong backup (thêm `WHERE "Id" <= ...`) hoặc so từng cột như hộp dưới.

> [!question]- "Mất dữ liệu lúc 10:00, có đơn mới lúc 10:05. Khôi phục bản 9:00 có mất đơn mới không?"
> **Có, nếu restore đè cả database**: mọi thứ sau 9:00 biến mất, kể cả phần đúng. Khi lỗi chỉ hỏng **một phần** (một cột, một nhóm dòng), làm **khôi phục một phần**: restore bản backup vào database tạm, rồi chỉ chép lại phần hỏng theo khóa, không đụng dữ liệu mới.
>
> Ví dụ [Đã chạy 16/12/2026] trên lab (dự án mẫu không có bảng đơn hàng, nên dùng giá sản phẩm): 9:00 backup; 10:00 một lỗi nhân mọi giá lên 100; 10:05 admin thêm sản phẩm mới. Sau khi restore bản 9:00 vào `ondo_restore_test` như trên:
> ```bash
> # VPS · deploy. 1) Chép giá lúc 9:00 sang một bảng tạm trong production
> docker compose exec -T db psql -U postgres -d ondo_restore_test -c 'COPY (SELECT "Id","Price" FROM "Products") TO STDOUT' \
>   | docker compose exec -T db psql -U postgres -d ondo_shop -c 'CREATE TABLE gia_backup("Id" int PRIMARY KEY, "Price" numeric(12,2));' -c 'COPY gia_backup FROM STDIN'
> # 2) XEM khác biệt, chưa sửa gì
> docker compose exec -T db psql -U postgres -d ondo_shop -c 'SELECT p."Id", p."Name", b."Price" AS gia_luc_backup, p."Price" AS gia_bay_gio FROM "Products" p JOIN gia_backup b USING ("Id") WHERE p."Price" <> b."Price" ORDER BY 1;'
> # 3) Chỉ sau khi người có thẩm quyền đồng ý danh sách ở bước 2
> docker compose exec -T db psql -U postgres -d ondo_shop -c 'BEGIN;' \
>   -c 'UPDATE "Products" p SET "Price" = b."Price" FROM gia_backup b WHERE p."Id" = b."Id" AND p."Price" <> b."Price";' \
>   -c 'COMMIT;' -c 'DROP TABLE gia_backup;'
> ```
> Kết quả: `COPY 6`; bước 2 liệt kê 6 dòng (`159000.00` thành `15900000.00`...); bước 3 `UPDATE 6`. Checksum của 6 sản phẩm cũ khớp lại bản 9:00, sản phẩm thêm lúc 10:05 vẫn còn nguyên giá `350000.00`.
>
> Bước 2 là bước quan trọng nhất: bảng khác biệt có thể chứa cả thay đổi **đúng** (admin sửa giá lúc 10:03). Máy không phân biệt được; con người quyết định dòng nào chép lại. Làm trước giờ cao điểm, có backup **ngay trước** bước 3.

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
- Restore thử vào DB tạm, so số liệu, bấm giờ. Khôi phục thật: DB trống → restore → migrate → app.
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
> - C. `journalctl` báo service chạy xong
> - D. Mở file dump bằng trình soạn thảo
>
> > [!success]- Đáp án: B
> > Chỉ restore thật mới chứng minh được. Các cách khác (kể cả `pg_restore --list`) chỉ là dấu hiệu.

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

> [!success]- Kết quả [Đã chạy]
> `pg_restore exit 0`, không cảnh báo; `count` bằng số sản phẩm của lab (6 nếu bạn đã seed và chưa thêm gì), `max` là giờ bạn chạy seed.

### Bài tập 4 (tự làm, có tiêu chí): Sự cố giá sai, không được mất sản phẩm mới
Trên lab (không phải VPS), dựng lại tình huống trong hộp "Mất dữ liệu lúc 10:00, có đơn mới lúc 10:05" rồi tự cứu, **không** nhìn lời giải trong hộp:
1. Dump lab vào `/tmp/b0900.dump` (như Bài tập 3, chưa `dropdb`).
2. Gây sự cố: `UPDATE "Products" SET "Price" = "Price" * 100;`
3. Thêm một sản phẩm "sau sự cố" bằng `INSERT`, hoặc qua trang admin.
4. Ghi giấy trước khi gõ: restore đè thì mất gì? Khôi phục một phần thì chép bảng nào, cột nào, theo khóa nào?
5. Làm khôi phục một phần.

**Đạt khi:** chạy câu checksum trên `ondo_restore_test` và trên `ondo_shop` (thêm `WHERE "Id" <= 6`, hoặc số sản phẩm có lúc dump) ra **cùng** chuỗi md5; sản phẩm thêm ở bước 3 vẫn còn; bạn đã **xem** danh sách khác biệt trước khi `UPDATE`. Dọn: `dropdb ondo_restore_test`, xóa `/tmp/b0900.dump` trong container.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Lab 5 xong: backup tự động, có cảnh báo, đã restore một bản lấy từ ngoài VPS.
> - [ ] Ghi RPO và RTO của Ondo-Shop bằng con số, kèm lý do.
> - [ ] Kể đúng thứ tự khôi phục lên VPS mới và giải thích vì sao.
> - [ ] Dùng được `ondo-rollback` và nói được khi nào nó **không** cứu được.
> - [ ] Chứng minh một bản restore đúng **nội dung** (checksum), không chỉ đúng số dòng; làm được khôi phục một phần mà không mất dữ liệu mới.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** rollback app khác khôi phục dữ liệu; `pg_dump -Fc`; 3-2-1; mã hóa bằng public key; timer; dead man's switch; restore thử; RPO, RTO.
> - **Giải thích được:** thứ tự khôi phục lên VPS mới, và vì sao migrate đứng **sau** restore.
> - **Làm được:** restore thử vào database tạm, so checksum, bấm giờ.
> - **Sửa được:** rollback code mà database đã đổi (ca 18) và restore sai thứ tự (ca 19) ở [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** ghi được RPO và RTO của Ondo-Shop bằng con số, kèm lý do.

## Liên quan
- Bài trước: [[Bài 12 - CD tự động qua SSH]] · Thực hành: [[Lab 5 - Backup tự động và diễn tập khôi phục]] · Tiếp theo: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- Khái niệm: [[Rollback]] · [[Backup và restore]] · [[RPO và RTO]] · [[systemd timer]] · [[Dead man's switch]] · [[Object storage]] · [[Release]]
- [[00 - Mục lục]]
