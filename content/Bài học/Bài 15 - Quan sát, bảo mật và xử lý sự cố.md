---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 15: Quan sát, bảo mật và xử lý sự cố

> [!abstract] Mục tiêu bài
> Biết production đang khỏe hay không **trước** khi khách báo: log, chỉ số tài nguyên, kiểm tra từ bên ngoài. Có một **quy trình chẩn đoán theo tầng** khi website lỗi. Duy trì bảo mật tối thiểu theo thời gian: cập nhật, xoay vòng secret, quét lỗ hổng.
> **Thời gian:** khoảng 90 phút · **Cần:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] (Bài 14 không bắt buộc)

> [!info] Mức kiểm chứng
> [Đã chạy] trên lab: cặp log nối bằng request id, quét image bằng Trivy, `bash -n` cho `ondo-disk-check`. Dịch vụ giám sát bên ngoài và systemd timer theo tài liệu chính thức được dẫn link.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. `pg_dump` không sao lưu thứ gì, và bù lại bằng cách nào?
> 2. Dead man's switch phát hiện được điều gì mà `trap ... ERR` không phát hiện được?
> 3. Khi nào rollback app là **không đủ**?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Sáng thứ Hai, bạn bè nhắn: "Shop của bạn không vào được từ tối qua." Bạn SSH vào: ổ đĩa đầy 100% vì log, PostgreSQL không ghi được, API trả 500. Mọi thứ đều **có thể biết trước**: log không giới hạn, không ai theo dõi dung lượng, không có kiểm tra từ bên ngoài.

---

## Phần 1. Ba nguồn tín hiệu

| Nguồn | Xem bằng (trên VPS) | Trả lời |
|---|---|---|
| **Log** | `docker compose logs --since 1h api`, `/var/log/nginx/ondo-shop.access.log`, `journalctl -u ssh` | Chuyện gì đã xảy ra, lỗi cụ thể |
| **Chỉ số** | `df -h`, `free -h`, `docker stats --no-stream`, `uptime` | Tài nguyên có sắp cạn không |
| **Kiểm tra từ ngoài** | Dịch vụ giám sát gọi `https://shop.../api/v1/product` mỗi vài phút | Khách có dùng được không |

Kiểm tra từ ngoài là quan trọng nhất ở quy mô nhỏ: nó trả lời đúng câu hỏi của khách và **báo cho bạn** qua email. Kiểm tra **request nghiệp vụ**, không chỉ trang chủ (trang chủ là file tĩnh của `web`, vẫn lên khi API chết).

### Hai loại giám sát, hai dịch vụ

| Loại | Ai gọi ai | Bắt được | Ví dụ dịch vụ có gói miễn phí |
|---|---|---|---|
| **Kiểm tra từ ngoài** (uptime) | Dịch vụ **gọi vào** website của bạn mỗi 5 phút | Website không trả lời, trả lỗi, chứng chỉ hết hạn | UptimeRobot, Better Stack |
| **Chờ ping** ([[Dead man's switch]]) | Script trên VPS **gọi ra** dịch vụ khi xong việc | Việc định kỳ **không chạy** (backup, kiểm tra ổ) | Healthchecks.io (đã dùng ở Bài 13) |

Gói miễn phí lúc soạn bài đủ cho một shop nhỏ; điều khoản có thể đổi, xem trang giá của từng dịch vụ. Cấu hình kiểm tra từ ngoài: URL `https://shop.TEN_MIEN/api/v1/product?pageSize=1`, mỗi 5 phút, **từ khóa** phải có `"success":true` (không chỉ mã 200), cảnh báo qua email.

### Log tốt cho vận hành

- Có **thời gian** (UTC), **mức độ**, **request id**.
- **Không** chứa mật khẩu, token, connection string, toàn bộ body request (dữ liệu cá nhân).
- Có **giới hạn**: `logging` json-file `max-size: 10m`, `max-file: 3` trong `compose.yaml` (mỗi container tối đa 30 MB); log Nginx thì Ubuntu đã cài sẵn **logrotate** (xoay vòng hằng ngày, giữ 14 bản, nén bản cũ: `cat /etc/logrotate.d/nginx`).

**Request id: nối log Nginx với log API.** Nginx tạo một mã ngẫu nhiên cho mỗi request (`$request_id`), gửi vào API qua header `X-Request-ID` và ghi vào log của nó (`log_format ondo` ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 4. Cấu hình Nginx trên host|Bài 11]]). API dùng đúng mã đó trong log và trả lại trong header. [Đã chạy] trên lab:

```text
Header trả về:  X-Request-ID: a37bb5d080701b9b15ea2a8809fe760c
Log API:        rid=a37bb5d080701b9b15ea2a8809fe760c GET /api/v1/product -> 200 in 5 ms from 172.30.71.1 (http)
```

Trên VPS, log Nginx có cùng mã ở cuối dòng (`rid=a37bb5...`), kèm `rt=` là tổng thời gian Nginx thấy. Khách báo lỗi kèm mã trong DevTools (tab Network → Response Headers) thì bạn tìm thẳng:

```bash
# VPS
sudo grep a37bb5d0 /var/log/nginx/ondo-shop.access.log
docker compose logs api | grep a37bb5d0
```

So `rt=` của Nginx với `in N ms` của API: chênh lớn nghĩa là thời gian mất **giữa** Nginx và API (mạng, API quá tải hàng đợi), không phải trong code. Đây là cách đo từng chặng ở [[Bài 4 - Từ Render đến VPS|Bài 4 Bài tập 4]].

**Request lỗi cũng có mã.** Đây chính là những request bạn cần tra nhất. Dự án mẫu lo cả hai phía. [Đã chạy 16/12/2026]:

| Tình huống | Khách nhận | Bạn tìm thấy |
|---|---|---|
| API lỗi không ai bắt (ví dụ mất database giữa chừng) | `500`, header `X-Request-ID: 1b051571...`, thân `{"success":false,...,"requestId":"1b051571..."}` | Log API: `rid=1b051571... unhandled ...` và `rid=1b051571... GET /api/v1/product -> 500` |
| API không trả lời, Nginx tự trả `502` | `502 Bad Gateway`, header `X-Request-ID: c27fad62...` (Nginx tự thêm nhờ `add_header ... always`, [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 4. Cấu hình Nginx trên host\|Bài 11]]) | Log Nginx: `"GET /api/v1/product HTTP/1.1" 502 ... rid=c27fad62...`; log API **không** có gì (request không tới được API), kèm `connect() failed` trong `/var/log/nginx/error.log` |

Mã có trong log Nginx mà không có trong log API: request **không tới** API, hướng điều tra là Nginx → API (container chết, cổng sai), không phải code.

> [!question]- "Trang chủ vẫn 200, khách báo lỗi. Hỏi khách những gì?"
> Bốn câu, theo thứ tự hữu ích:
> 1. **Lúc mấy giờ**, càng sát càng tốt, và ở **múi giờ** nào. Log ghi giờ UTC (`2026-12-16T05:24:14Z`); 12 giờ 24 trưa ở Việt Nam là `05:24Z`.
> 2. **Đang làm gì**: bấm nút nào, trên trang nào (đường dẫn trên thanh địa chỉ).
> 3. **Thấy gì**: câu báo lỗi nguyên văn, hoặc ảnh chụp màn hình.
> 4. **Mã request** nếu khách làm được: DevTools (F12) → Network → bấm vào request đỏ → Headers → `X-Request-ID`. Phần lớn khách không làm được bước này; khi đó giờ + đường dẫn ở câu 1–2 là đủ để lọc log: `docker compose logs api --since 2026-12-16T05:20:00Z --until 2026-12-16T05:30:00Z | grep -E ' -> 5'`.

## Phần 2. Chẩn đoán theo tầng

Khi "website không vào được", đi **từ ngoài vào**, mỗi bước một bằng chứng. Ba bước đầu chạy ở **máy cá nhân · PowerShell**, từ bước 4 chạy **trên VPS**:

```mermaid
flowchart TD
    A["1 · Máy bạn: Resolve-DnsName đúng IP?"] -->|Không| A1["DNS: bản ghi, nameserver, TTL"]
    A -->|Có| B["2 · Máy bạn: Test-NetConnection IP -Port 443?"]
    B -->|Không| B1["Firewall nhà cung cấp / UFW / Nginx chết / VPS tắt"]
    B -->|Có| C["3 · Máy bạn: curl.exe -I https:// có mã HTTP?"]
    C -->|Lỗi TLS| C1["Chứng chỉ hết hạn / sai tên"]
    C -->|502/504| D["4 · VPS: curl 127.0.0.1:8080/health/ready"]
    C -->|200 trang chủ, API lỗi| D
    D -->|Không trả lời| D1["VPS: docker compose ps -a / logs api"]
    D -->|ready 503| E["VPS: logs api tìm Readiness failed, logs db, df -h"]
```

| Lệnh trên VPS | Tìm gì |
|---|---|
| `df -h` và `docker system df` | Ổ đầy (log, image cũ, backup) |
| `free -h`, `docker stats --no-stream` | Hết RAM, container nào ăn nhiều |
| `docker compose ps -a` | Container thoát, mã thoát (137 = có thể hết RAM, [[Exit code và OOM]]) |
| `docker compose logs --tail=100 api` | Exception, `Readiness failed: ...` |
| `sudo tail -n 50 /var/log/nginx/error.log` | `connect() failed` (API không nghe), `upstream timed out` (API chậm) |
| `sudo certbot certificates` | Ngày hết hạn chứng chỉ |
| `cat release.json`, `tail deploy-history.log` | Vừa deploy gì? Lỗi bắt đầu từ lần deploy nào? |

> [!tip] Câu hỏi đầu tiên luôn là "vừa thay đổi gì?"
> Phần lớn sự cố đến sau một thay đổi: deploy, sửa cấu hình, cập nhật hệ điều hành, gia hạn chứng chỉ. `deploy-history.log` và `git log` trả lời nhanh nhất.

> [!info] `Test-NetConnection` chậm là bình thường
> Khi cổng bị chặn, lệnh chờ khoảng 20 giây và in cảnh báo màu vàng. Dòng cần đọc là `TcpTestSucceeded : False` (bị chặn) hoặc `True` (mở).

### Dọn ổ an toàn

| Lệnh | Xóa gì | Dùng trên production? |
|---|---|---|
| `docker image prune` | Image "lơ lửng" (không tên, không tag, sinh ra khi build/pull đè) | Có, an toàn |
| `docker image prune -a --filter "until=720h"` | **Mọi** image không có container nào đang dùng, cũ hơn 30 ngày, **kể cả bản trước** | Được, nếu image cũ vẫn còn trên GHCR: rollback sẽ `pull` lại (chậm hơn vài chục giây) |
| `docker builder prune` | Bộ nhớ đệm build | Có (VPS không build) |
| `docker system prune --volumes` | Cả **volume** không gắn container | **Không bao giờ**: có thể xóa volume database |

## Phần 3. Cảnh báo ổ đầy (nguyên nhân của sự cố đầu bài)

Dự án mẫu có sẵn `deploy/vps/ondo-disk-check`, chạy **mỗi giờ** bằng systemd timer:

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-disk-check   (root:root, 0755) — chạy mỗi giờ bởi ondo-disk-check.timer (Bài 15).
# Ổ / dùng từ DISK_LIMIT% trở lên → báo /fail cho check "disk" trên Healthchecks.io → bạn nhận email.
# Cấu hình trong /etc/ondo-backup/backup.env:
#   DISK_HC_URL=https://hc-ping.com/yyyyyyyy
#   DISK_LIMIT=80
set -Eeuo pipefail
source /etc/ondo-backup/backup.env

used=$(df --output=pcent / | tail -n 1 | tr -dc '0-9')
msg="disk / ${used}% used"
if (( used >= ${DISK_LIMIT:-80} )); then
  curl -fsS -m 10 --retry 3 -o /dev/null --data-raw "$msg" "$DISK_HC_URL/fail" || true
  echo "ALERT $msg"
else
  curl -fsS -m 10 --retry 3 -o /dev/null --data-raw "$msg" "$DISK_HC_URL" || true
  echo "ok $msg"
fi
```

```ini
# /etc/systemd/system/ondo-disk-check.timer   (cùng thư mục có ondo-disk-check.service)
[Unit]
Description=Check disk usage every hour

[Timer]
OnCalendar=hourly
Persistent=true

[Install]
WantedBy=timers.target
```

Mỗi giờ script **luôn** ping Healthchecks: `/fail` nếu ổ `/` dùng từ 80% trở lên, ping thường nếu ổn. Trên Healthchecks.io tạo một check thứ hai tên `disk`, **Period 1 giờ, Grace 30 phút**; như vậy bạn nhận email cả khi ổ sắp đầy **lẫn** khi timer ngừng chạy. Thêm `DISK_HC_URL` và `DISK_LIMIT=80` vào `/etc/ondo-backup/backup.env`, rồi cài giống `ondo-backup` ([[Bài 13 - Rollback, backup và khôi phục#Chạy theo lịch bằng systemd timer|Bài 13]]):

```powershell
# Máy cá nhân · PowerShell, đứng trong ondo-shop-mau
scp -i "$env:USERPROFILE\.ssh\ondo_vps" deploy/vps/ondo-disk-check deploy/vps/systemd/ondo-disk-check.service deploy/vps/systemd/ondo-disk-check.timer deploy@IP_VPS:/tmp/
```

```bash
# VPS · có sudo
sudo install -o root -g root -m 755 /tmp/ondo-disk-check /usr/local/sbin/
sudo install -o root -g root -m 644 /tmp/ondo-disk-check.service /tmp/ondo-disk-check.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now ondo-disk-check.timer
sudo systemctl start ondo-disk-check.service && journalctl -u ondo-disk-check -n 3   # "ok disk / 23% used"
systemctl list-timers 'ondo-*'                                                      # 2 dòng: backup và disk-check
```

Muốn thấy cảnh báo thật mà không làm đầy ổ: tạm đặt `DISK_LIMIT=1`, chạy `start` một lần, kiểm email, rồi trả lại 80.

## Phần 4. Bảo mật theo thời gian

Bảo mật không xong sau [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]. Lịch tối thiểu, mỗi dòng có cách làm cụ thể **[Đề xuất]**:

| Tần suất | Việc | Làm bằng | Kiểm tra |
|---|---|---|---|
| Tự động hằng ngày | Bản vá bảo mật Ubuntu | `unattended-upgrades` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Bản vá bảo mật tự động\|Bài 6]]) **[Chính thức]** ([Ubuntu: Automatic updates](https://ubuntu.com/server/docs/package-management#automatic-updates)) | `systemctl status unattended-upgrades`; `ls /var/run/reboot-required` |
| Tự động hằng tuần | PR cập nhật NuGet, npm, base image, action | Dependabot (file bên dưới) | Tab **Pull requests** có PR của `dependabot[bot]` |
| Tự động hằng tháng | Build lại image để nhận bản vá của base image dù code không đổi | `schedule` trong `ci.yml` ([[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]]) | Tab **Actions** có lượt chạy ngày 1 hằng tháng |
| Khi nghi ngờ / hằng tháng | Quét lỗ hổng image | Trivy (bên dưới) | Không còn `HIGH`/`CRITICAL` có bản vá |
| Hằng tháng | Ai đã đăng nhập VPS | `last -n 20`; `journalctl -u ssh --since "30 days ago" \| grep Accepted` | Chỉ thấy IP và khóa của bạn |
| Khi người rời nhóm / nghi lộ | Xoay vòng: khóa SSH, token GHCR, mật khẩu DB, key Groq | [[Xoay vòng bí mật và nâng cấp]] | |

### Dependabot

`.github/dependabot.yml` của dự án mẫu:

```yaml
# Dependabot: mỗi tuần GitHub tự mở PR khi thư viện / base image / action có bản mới (Bài 15).
# PR đó đi qua CI như mọi PR khác: xanh thì bạn đọc changelog rồi merge.
version: 2
updates:
  - package-ecosystem: nuget
    directory: /System
    schedule: { interval: weekly }
  - package-ecosystem: npm
    directory: /frontend
    schedule: { interval: weekly }
  - package-ecosystem: docker
    directories: [/deploy, /frontend]
    schedule: { interval: weekly }
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
```

GitHub đọc file này ngay khi nó nằm trên `main`; không cần bật gì thêm cho repo công khai **[Chính thức]** ([Dependabot version updates](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates)). Mỗi PR của Dependabot đi qua CI như mọi PR: xanh thì đọc ghi chú phát hành rồi merge, pipeline deploy như thường.

> [!info] Ba bốn PR của Dependabot cùng lúc, mà `main` bắt "up to date"
> Merge **từng cái một**. Mỗi lần merge xong, các PR còn lại thành out-of-date. Với PR bạn định merge tiếp, bấm **Update branch**, hoặc comment `@dependabot rebase` để Dependabot tự cập nhật nhánh, rồi chờ CI xanh **[Chính thức]** ([Dependabot comment commands](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-pull-request-comment-commands)). Dependabot chỉ tự rebase khi có **xung đột**, nên PR chỉ out-of-date thì phải bạn ra lệnh.
>
> Mỗi PR tốn thêm vài phút CI là cái giá của "up to date", như [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] đã nói: với nhóm nhỏ, chấp nhận được. Muốn ít PR hơn thì đọc về tùy chọn `groups` trong [Dependabot options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference) (gom nhiều thư viện của cùng một hệ thành một PR). Dự án mẫu chưa bật tùy chọn này.

### Build lại hằng tháng: vì sao và chuyện gì xảy ra

Dockerfile dùng `FROM mcr.microsoft.com/dotnet/aspnet:10.0`. Tag `10.0` được Microsoft **đẩy đè** mỗi lần có bản vá. Image của bạn chỉ nhận bản vá khi được **build lại** với `pull: true`. Lượt `schedule` chạy y hệt một lần merge: kiểm tra → `publish` image mới → nếu `DEPLOY_ENABLED` bật thì job `deploy-production` chờ bạn duyệt rồi deploy. Không có code nào đổi, chỉ có lớp hệ điều hành và runtime mới.

### Quét image bằng Trivy

```powershell
# Máy cá nhân · PowerShell (hoặc trên VPS, bỏ .exe)
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.69.3 image --severity HIGH,CRITICAL --ignore-unfixed ondo-shop-api:lab
```

[Đã chạy] trên image lab build từ base image cũ trong cache: `Total: 5 (HIGH: 5, CRITICAL: 0)`, tất cả ở `Microsoft.NETCore.App.Runtime` **10.0.14**, cột *Fixed Version* ghi **10.0.16**. Quét base image mới nhất (`docker pull mcr.microsoft.com/dotnet/aspnet:10.0`, runtime 10.0.16): `Clean (no security findings detected)`. Nghĩa là: lỗ hổng không nằm trong code của bạn, và cách sửa là **build lại** (`docker compose build --pull` trên lab, hoặc lượt CI hằng tháng). `--ignore-unfixed` ẩn những lỗ hổng chưa có bản vá, vì bạn chưa làm gì được với chúng.

> [!warning] Lộ secret trên GitHub
> Xóa commit **không** đủ: coi như secret đã lộ. **Thu hồi và tạo mới** trước, rồi mới dọn lịch sử. GitHub secret scanning có thể đã báo cho nhà cung cấp **[Chính thức]** ([About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)).

## Phần 5. Sau sự cố: viết lại cho lần sau

Mỗi sự cố xong, viết vào sổ vận hành 5 dòng, **không đổ lỗi cho người**:
1. Triệu chứng và thời điểm phát hiện (ai/cái gì phát hiện?).
2. Nguyên nhân gốc.
3. Cách khắc phục và thời gian khôi phục.
4. Vì sao không phát hiện sớm hơn?
5. **Một kiểm tra tự động** sẽ bắt được lần sau (bước CI, cảnh báo, giới hạn).

Mục 5 là thứ biến kinh nghiệm thành hệ thống, giống cách lỗi "quên tạo migration" thành bước `has-pending-model-changes` trong CI ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]), hay sự cố ổ đầy đầu bài thành `ondo-disk-check`.

## Tóm tắt nhớ nhanh

- Log + chỉ số + kiểm tra từ ngoài. Kiểm tra request nghiệp vụ, có cảnh báo.
- Uptime (dịch vụ gọi vào) khác dead man's switch (VPS gọi ra); cần cả hai.
- Request id nối log Nginx với log API; khách đưa mã là tìm ra ngay.
- Log có giới hạn, không chứa bí mật.
- Chẩn đoán từ ngoài vào: DNS → TCP → TLS → mã HTTP → loopback → container → DB.
- "Vừa thay đổi gì?" là câu hỏi đầu tiên.
- Không `prune --volumes` trên production. Ổ: cảnh báo mỗi giờ bằng `ondo-disk-check`.
- `unattended-upgrades`, Dependabot, build lại hằng tháng, Trivy; xoay vòng secret khi cần.
- Mỗi sự cố sinh ra một kiểm tra tự động mới.

## Nguồn chính nên đọc
- [Google SRE Book: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/): đọc phần *The Four Golden Signals*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: chạy các lệnh ở Phần 2 theo đúng thứ tự từ ngoài vào trong và dừng ở tầng đầu tiên sai. Khi chép log cho người khác xem, che IP, tên miền và token.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Trang chủ Ondo-Shop tải bình thường nhưng danh sách sản phẩm báo lỗi. Kiểm tra uptime chỉ gọi trang chủ. Vấn đề của kiểm tra đó?
> - A. Trang chủ là file tĩnh, vẫn lên khi API chết
> - B. Kiểm tra uptime gọi quá nhiều lần mỗi phút
> - C. Trang chủ cần đăng nhập mới tải được
> - D. Trang chủ không đi qua kết nối HTTPS
>
> > [!success]- Đáp án: A
> > Kiểm tra phải chạm tới API và DB, ví dụ `GET /api/v1/product`.

> [!question] 2. API trả 500, log báo `could not extend file ... No space left on device`. Lệnh nào kiểm tra **trước**?
> - A. `docker compose restart api`
> - B. `sudo certbot renew`
> - C. `df -h` và `docker system df`
> - D. `docker system prune --volumes`
>
> > [!success]- Đáp án: C
> > Xác định cái gì làm đầy ổ trước. D có thể xóa volume database.

> [!question] 3. `docker compose ps -a` thấy API `Exited (137)`. Giả thuyết hợp lý nhất?
> - A. Sai mật khẩu kết nối PostgreSQL
> - B. Container bị kill, có thể do hết RAM
> - C. Chứng chỉ HTTPS vừa hết hạn sử dụng
> - D. Nginx chặn request tới cổng 8080
>
> > [!success]- Đáp án: B
> > 137 = 128 + 9 (SIGKILL). Kiểm tra `docker inspect` trường `OOMKilled` và `free -h`.

> [!question] 4. Bạn lỡ commit key Groq lên GitHub public rồi xóa commit sau 5 phút. Việc đúng?
> - A. Không cần làm gì vì đã xóa commit
> - B. Chỉ cần đổi repo sang chế độ riêng tư
> - C. Đợi xem có ai dùng key đó rồi mới đổi
> - D. Coi như đã lộ: tạo key mới và thu hồi key cũ
>
> > [!success]- Đáp án: D
> > Repo public bị quét trong vài giây. Thu hồi trước, dọn lịch sử sau.

> [!question] 5. Sau sự cố ổ đầy vì log, mục nào là "kiểm tra tự động cho lần sau" tốt nhất?
> - A. Nhắc mọi người nhớ xóa log hằng tuần
> - B. Giới hạn log và cảnh báo khi ổ quá 80%
> - C. Nâng VPS lên gói có ổ lớn gấp đôi
> - D. Tắt hẳn log của API trên production
>
> > [!success]- Đáp án: B
> > Phòng ngừa bằng giới hạn và phát hiện sớm bằng cảnh báo, không dựa vào trí nhớ.

> [!question] 6. Trivy báo 5 lỗ hổng HIGH trong `Microsoft.NETCore.App.Runtime` 10.0.14, *Fixed Version* 10.0.16. Code của bạn không đổi. Sửa thế nào?
> - A. Sửa code C# để tránh các hàm bị lỗi
> - B. Build lại image với base image mới nhất
> - C. Tắt Trivy vì lỗi không nằm trong code
> - D. Đổi sang image `postgres:17` cho an toàn
>
> > [!success]- Đáp án: B
> > Lỗ hổng nằm trong runtime của base image. Build lại với `pull: true` (hoặc chờ lượt CI hằng tháng) là nhận runtime đã vá.

## Thực hành

### Bài tập 1: Kiểm tra từ bên ngoài
Đăng ký một dịch vụ uptime (ví dụ UptimeRobot), theo dõi `https://shop.TEN_MIEN/api/v1/product?pageSize=1` mỗi 5 phút, từ khóa `"success":true`, cảnh báo qua email. Trên VPS: `docker compose stop api`. Đo bao lâu bạn nhận email. Rồi `docker compose start api` và đo bao lâu nhận email "đã lên lại".

> [!success]- Đạt khi
> Nhận email "down" trong khoảng 5–10 phút (một hoặc hai chu kỳ kiểm tra) và email "up" sau khi bật lại. Ghi hai con số vào sổ vận hành: đó là thời gian phát hiện sự cố của bạn.

### Bài tập 2: Diễn tập chẩn đoán
Nhờ một người (hoặc tự làm, ghi ra giấy rồi để một ngày) gây **một** trong các lỗi sau trên VPS, rồi dùng sơ đồ Phần 2 tìm ra:

| Lỗi | Cách gây | Cách trả lại |
|---|---|---|
| Nginx chết | `sudo systemctl stop nginx` | `sudo systemctl start nginx` |
| API sai mật khẩu DB | Trong `.env`, sửa một ký tự của `APP_DB_PASSWORD`, rồi `docker compose up -d --no-deps api`. (Biến này đi vào `ConnectionStrings__PostgresSql` qua `compose.yaml`; mật khẩu thật của role không đổi nên API bị từ chối. Thiếu `--no-deps` thì Compose tạo lại cả `db`, vì `db` cũng có biến này) | Sửa lại `.env`, `docker compose up -d --no-deps api` |
| Chặn cổng 443 | `sudo ufw delete allow 443/tcp` | `sudo ufw allow 443/tcp` |

Ghi số bước và thời gian tìm ra.

> [!success]- Dấu hiệu từng lỗi
> Nginx chết: bước 2 `TcpTestSucceeded : False` trên 443 nhưng bước 4 trên VPS `ready`. Sai mật khẩu: bước 3 trang chủ 200 nhưng sản phẩm lỗi; bước 4 `{"status":"not ready"}`; log `Readiness failed: 28P01: password authentication failed for user "ondo_app"` (giống Lab 1). Chặn 443: giống Nginx chết ở bước 2, nhưng `systemctl status nginx` vẫn `active` và `sudo ufw status` thiếu 443.

### Bài tập 3: Báo cáo sự cố
Viết báo cáo 5 dòng (Phần 5) cho bài tập 2.

### Bài tập 4: Quét image của bạn
Chạy Trivy (Phần 4) với image `api` đang chạy trên VPS (`docker compose images api` cho biết tên). Có lỗ hổng có bản vá thì chạy lại workflow bằng tay (tab **Actions** → `ci` → **Run workflow**) để build lại, deploy, rồi quét lại.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Có cảnh báo tự động khi API không phục vụ được.
> - [ ] Tìm ra lỗi diễn tập bằng chẩn đoán theo tầng, không đoán mò.
> - [ ] Có cảnh báo ổ đầy (`ondo-disk-check`) và đã thấy email thử với `DISK_LIMIT=1`.
> - [ ] `systemctl status unattended-upgrades` là `active`; tab Pull requests đã có ít nhất một PR của Dependabot.
> - [ ] Tìm được một request trong cả log Nginx lẫn log API bằng request id.

## Liên quan
- Bài trước: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]] · Tiếp theo: [[Bài 16 - Khi một VPS không còn đủ]]
- Khái niệm: [[Liveness và readiness]] · [[Dead man's switch]] · [[systemd timer]] · [[Exit code và OOM]] · [[Firewall]] · [[Biến môi trường và secret]]
- [[00 - Mục lục]]
