---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 12: CD tự động qua SSH

> [!abstract] Mục tiêu bài
> Giao cho pipeline đúng chuỗi lệnh bạn đã gõ tay ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]: sau khi merge, job deploy SSH vào VPS bằng một khóa **chỉ được chạy đúng một lệnh**, script trên VPS kéo đúng hai digest, backup, migrate, thay container, kiểm tra, rồi ghi lại "production đang chạy cái gì". Dùng **GitHub Environments** để production cần người duyệt và chặn hai lần deploy chồng nhau.
> **Thời gian:** khoảng 90 phút · **Cần:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]], VPS đã chạy từ [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Kể thứ tự lệnh deploy bạn đã gõ ở Bài 11, từ `pull` tới kiểm tra label.
> 2. Vì sao token GHCR trên VPS chỉ có `read:packages`?
> 3. Nginx host chia đường thế nào giữa `api` và `web`?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Các file trong bài là file thật trong `ondo-shop-mau/deploy/vps/` và `.github/workflows/ci.yml`, chép nguyên văn. Đã kiểm [Đã chạy]: cả 5 script qua `bash -n` trên Ubuntu 24.04; wrapper nhận đúng dòng hợp lệ và từ chối `rm -rf /`, tên người dùng có `;`, tham số thừa (mã 2). Chuỗi lệnh Compose trong script giống hệt chuỗi đã chạy trên lab. Toàn bộ script chưa chạy trên một VPS thật; hành vi Environments và `concurrency` theo GitHub Docs được dẫn link.

## Vấn đề mở đầu

Cách nhanh nhất để "có CD": bỏ khóa SSH quyền `sudo` vào GitHub Secrets, workflow SSH vào chạy một loạt lệnh tùy ý. Chạy được. Nhưng: ai lấy được secret đó là có **toàn quyền VPS**; hai lần push liên tiếp làm hai lần deploy chồng nhau; và không ai trả lời được "production đang chạy commit nào". Image theo digest bạn đã có từ [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]; bài này lo phần **ai được ra lệnh cho VPS, và ra lệnh gì**.

---

## Phần 1. Hai khóa SSH, hai mục đích

| Khóa | Ai giữ khóa riêng | Được làm gì trên VPS |
|---|---|---|
| Khóa quản trị của bạn (`ondo_vps`) | Laptop (có passphrase) | Mọi thứ qua `sudo` |
| **Khóa CI** (`ondo_ci`) | Secret `VPS_SSH_KEY` của GitHub Environment | **Chỉ** gọi lệnh deploy |

> [!danger] Vì sao giới hạn khóa CI là bắt buộc
> Ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Cho user `deploy` dùng Docker|Bài 6]], `deploy` vào nhóm `docker`, tức **gần như root**. Một khóa mở được shell của `deploy` = quyền root trên VPS. Khóa CI nằm trên GitHub, chạy trên máy của người khác: nó **phải** bị ép chạy đúng một chương trình.

Tạo khóa CI trên máy bạn, **không** đặt passphrase (CI không gõ được):

```powershell
# Máy cá nhân · PowerShell
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\ondo_ci" -C "ondo-ci" -N ""
ssh-keygen -y -P "" -f "$env:USERPROFILE\.ssh\ondo_ci"   # in ra dòng ssh-ed25519 ... là đúng; báo "incorrect passphrase" là khóa bị đặt passphrase, tạo lại
Get-Content "$env:USERPROFILE\.ssh\ondo_ci.pub"
```

> [!warning] `-N ""`, không phải `-N '""'`
> Trên PowerShell 7, `-N '""'` đặt passphrase là **hai ký tự** `""` **[Đã chạy]** (PowerShell 7.7). Job deploy sau đó báo `Permission denied` rất khó đoán. Dòng `ssh-keygen -y -P ""` ở trên bắt lỗi này ngay.

Dán dòng `.pub` vào `/home/deploy/.ssh/authorized_keys` trên VPS, **thêm phần đầu** như sau (một dòng):

```text
restrict,command="/usr/local/sbin/ondo-deploy-wrapper" ssh-ed25519 AAAA...phần còn lại... ondo-ci
```

- `restrict` tắt mọi thứ phụ (chuyển cổng, PTY...). `command=` buộc mọi kết nối bằng khóa này chạy **đúng** wrapper, bất kể client gửi lệnh gì. Dòng client gửi nằm trong biến `SSH_ORIGINAL_COMMAND` **[Chính thức]** ([sshd: AUTHORIZED_KEYS FILE FORMAT](https://manpages.ubuntu.com/manpages/noble/man8/sshd.8.html)).
- Khóa quản trị `ondo_vps` nằm ở dòng khác, không có `command=`, nên bạn vẫn vào shell bình thường.

### Wrapper: kiểm tra trước, gọi sau

`deploy/vps/ondo-deploy-wrapper`:

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-deploy-wrapper   (root:root, 0755)
# Khóa SSH của CI bị ép chạy file này (authorized_keys: restrict,command="/usr/local/sbin/ondo-deploy-wrapper").
# CI gửi đúng một dòng:  SHA API_DIGEST WEB_DIGEST [ACTOR]
# OpenSSH đặt dòng đó vào biến SSH_ORIGINAL_COMMAND. File này KHÔNG chạy dòng đó như lệnh,
# chỉ kiểm tra từng phần rồi gọi script deploy với đúng các tham số đó.
#
# Vì sao bắt buộc: user deploy ở trong nhóm docker, tức gần như có quyền root.
# Nếu khóa CI mở được shell thường thì lộ khóa CI = lộ quyền root của VPS.
set -euo pipefail

usage() { echo "Usage: SHA API_DIGEST WEB_DIGEST [ACTOR]  (sai: $1)" >&2; exit 2; }

read -r sha api web actor extra <<< "${SSH_ORIGINAL_COMMAND:-}" || true
[[ -z ${extra:-} ]] || usage "thừa tham số"
[[ ${sha:-} =~ ^[0-9a-f]{40}$ ]] || usage "SHA"
[[ ${api:-} =~ ^sha256:[0-9a-f]{64}$ ]] || usage "API_DIGEST"
[[ ${web:-} =~ ^sha256:[0-9a-f]{64}$ ]] || usage "WEB_DIGEST"
# Tên GitHub: chữ, số, gạch ngang (tối đa 39 ký tự); bot có thêm đuôi [bot], ví dụ dependabot[bot]
[[ -z ${actor:-} || $actor =~ ^[A-Za-z0-9-]{1,39}(\[bot\])?$ ]] || usage "ACTOR"

exec sudo -n /usr/local/sbin/ondo-deploy-release "$sha" "$api" "$web" "${actor:-ci}"
```

Wrapper **không bao giờ** chạy dòng nhận được như một lệnh: nó tách thành 4 phần, kiểm từng phần bằng biểu thức (SHA đúng 40 ký tự hex, digest đúng `sha256:` + 64 hex, tên người deploy chỉ chữ, số, gạch ngang, có thể kèm đuôi `[bot]`), rồi gọi **một** script cố định. `actor` là tên GitHub của người kích hoạt lượt chạy, để biết **ai** deploy. Thường là người bấm merge; lượt build lại hằng tháng (`schedule`) ghi tên người sửa workflow lần cuối. Actor có thể là bot (ví dụ `dependabot[bot]` nếu sau này bạn cho Dependabot tự merge), nên wrapper chấp nhận đuôi `[bot]`. Dòng nào sai, wrapper in `Usage: ... (sai: TÊN_PHẦN)` và thoát mã 2: đọc log job deploy là biết phần nào sai **[Đã chạy]**.

### Sudoers: `deploy` chỉ được chạy một script bằng root

`deploy/vps/sudoers-ondo-deploy`:

```text
# /etc/sudoers.d/ondo-deploy   (root:root, 0440) — LUÔN tạo bằng:  sudo visudo -f /etc/sudoers.d/ondo-deploy
# User deploy chỉ được chạy ĐÚNG MỘT script bằng root, không hỏi mật khẩu (CI không gõ mật khẩu được).
deploy ALL=(root) NOPASSWD: /usr/local/sbin/ondo-deploy-release
```

Script deploy cần root (ghi `/var/backups`, `/var/lock`). Dòng sudoers cho `deploy` chạy **đúng đường dẫn đó**, không hỏi mật khẩu. Không có `ondo-rollback` trong đây: rollback là việc của người, gõ `sudo` có mật khẩu ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

### Cài lên VPS

```powershell
# Máy cá nhân · PowerShell, thư mục ondo-shop-mau
scp -i "$env:USERPROFILE\.ssh\ondo_vps" deploy/vps/ondo-deploy-wrapper deploy/vps/ondo-deploy-release deploy/vps/ondo-rollback deploy/vps/sudoers-ondo-deploy deploy@IP_VPS:/tmp/
```

```bash
# VPS · deploy (có sudo)
sudo nano /tmp/ondo-deploy-release          # sửa dòng PREFIX=ghcr.io/OWNER/ondo-shop (OWNER viết thường)
sudo install -o root -g root -m 755 /tmp/ondo-deploy-wrapper /tmp/ondo-deploy-release /tmp/ondo-rollback /usr/local/sbin/
sudo visudo -cf /tmp/sudoers-ondo-deploy    # phải in "parsed OK"
sudo install -o root -g root -m 440 /tmp/sudoers-ondo-deploy /etc/sudoers.d/ondo-deploy
sudo -l -U deploy | tail -n 2               # thấy dòng NOPASSWD: /usr/local/sbin/ondo-deploy-release
```

Script nằm ở `/usr/local/sbin`, chủ `root`, quyền 755: `deploy` chạy được nhưng **không sửa được**. Nếu `deploy` sửa được script thì dòng sudoers thành "chạy mọi thứ bằng root".

> [!warning] File sudoers sai cú pháp có thể khóa luôn `sudo`
> Luôn kiểm bằng `visudo -cf` trước khi đặt vào `/etc/sudoers.d/`. Lỡ hỏng: vào bằng console cứu hộ của nhà cung cấp ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]).

Lộ khóa CI thì kẻ xấu chỉ deploy được **một image có digest hợp lệ từ registry của bạn**, không mở được shell.

## Phần 2. Script deploy trên VPS: bảy pha

Chính là chuỗi lệnh của [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 3. Kéo image và khởi động đúng thứ tự|Bài 11 Phần 3]] (bỏ bước `admin` chỉ làm một lần), thêm backup, khóa chống chạy chồng, và ghi lịch sử. `deploy/vps/ondo-deploy-release`:

```bash
#!/usr/bin/env bash
# /usr/local/sbin/ondo-deploy-release   (root:root, 0755) — chạy bằng root qua sudo.
# Dùng:  sudo ondo-deploy-release SHA API_DIGEST WEB_DIGEST [ACTOR]
# Các pha: prepare → backup → pull → migrate → rollout → verify → record.
# Lỗi ở pha nào thì dừng ngay và in "DEPLOY FAILED in phase: <tên pha>".
set -Eeuo pipefail

# ======= SỬA CHO MÁY CỦA BẠN =======
PREFIX=ghcr.io/OWNER/ondo-shop      # OWNER = tên user/org GitHub, VIẾT THƯỜNG
# ===================================
RUN_DIR=/opt/ondo-shop/run
BACKUP_DIR=/var/backups/ondo-shop
LOCK=/var/lock/ondo-deploy.lock
KEEP_PREDEPLOY_BACKUPS=10

phase=init
trap 'echo "DEPLOY FAILED in phase: $phase (line $LINENO)" >&2' ERR
log() { echo "[$(date -u +%H:%M:%S)] [$phase] $*"; }

sha=${1:?SHA}; api_digest=${2:?API_DIGEST}; web_digest=${3:?WEB_DIGEST}; actor=${4:-${SUDO_USER:-unknown}}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || { echo "Bad SHA" >&2; exit 2; }
[[ $api_digest =~ ^sha256:[0-9a-f]{64}$ && $web_digest =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "Bad digest" >&2; exit 2; }
api_image="$PREFIX/api@$api_digest"
web_image="$PREFIX/web@$web_digest"
release_id=${sha:0:12}

# Chống hai lần deploy chạy chồng lên nhau trên VPS (kể cả khi một người chạy tay).
exec 9>"$LOCK"
flock -n 9 || { echo "Another deploy is running. Try again later." >&2; exit 75; }

cd "$RUN_DIR"

# docker compose chạy bằng user deploy, vì token GHCR nằm trong ~deploy/.docker/config.json.
# QUAN TRỌNG: sudo xóa biến môi trường của root (env_reset), nên phải truyền digest MỚI bằng "env" ngay
# trong lệnh. Biến môi trường được ưu tiên hơn giá trị cùng tên trong .env.
dc() {
  sudo -u deploy env API_IMAGE="$api_image" WEB_IMAGE="$web_image" RELEASE_ID="$release_id" \
    docker compose --project-directory "$RUN_DIR" "$@"
}

phase=prepare
log "release $release_id by $actor"
dc config --quiet
resolved=$(dc config --images)                  # in tên image đã phân giải, không in bí mật
log "images: $(echo "$resolved" | tr '\n' ' ')"
grep -qF "$api_image" <<< "$resolved" || { echo "Compose did not pick the new API image" >&2; false; }

phase=backup
install -d -m 700 -o deploy -g deploy "$BACKUP_DIR"
dump="$BACKUP_DIR/pre-deploy-$(date -u +%Y%m%dT%H%M%SZ)-$release_id.dump"
dc up -d --wait db
dc exec -T db pg_dump -U postgres -d ondo_shop -Fc > "$dump"
# Đọc được mục lục: file không cụt. Đây CHƯA phải bằng chứng khôi phục được (xem Bài 13).
dc exec -T db pg_restore --list < "$dump" > /dev/null
log "backup $(du -h "$dump" | cut -f1) $dump"
ls -1t "$BACKUP_DIR"/pre-deploy-*.dump | tail -n +$((KEEP_PREDEPLOY_BACKUPS + 1)) | xargs -r rm --

phase=pull
dc pull api web

phase=migrate
dc run --rm migrate                               # exit khác 0 → dừng ở đây, API cũ vẫn chạy

phase=rollout
previous_api=$(grep '^API_IMAGE=' .env | cut -d= -f2-)
previous_web=$(grep '^WEB_IMAGE=' .env | cut -d= -f2-)
dc up -d --no-deps api web

phase=verify
ready=0
for _ in $(seq 1 30); do                          # API .NET cần vài giây để khởi động
  if curl -fsS -m 3 http://127.0.0.1:8080/health/ready > /dev/null 2>&1; then ready=1; break; fi
  sleep 3
done
if (( ready == 0 )); then
  echo "API not ready after 90s. Containers now run the NEW (broken) version." >&2
  echo "To go back: sudo ondo-rollback 0   (last good: $previous_api / $previous_web)" >&2
  false
fi
running_rev=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$(dc ps -q api)")
[[ $running_rev == "$sha" ]] || { echo "Running revision '$running_rev' != $sha" >&2; false; }
curl -fsS -m 5 http://127.0.0.1:8081/ > /dev/null

phase=record
# Chỉ SAU KHI verify qua mới ghi bản mới vào .env (giữ chủ sở hữu deploy, quyền 600).
tmp=$(mktemp)
sed -e "s|^API_IMAGE=.*|API_IMAGE=$api_image|" \
    -e "s|^WEB_IMAGE=.*|WEB_IMAGE=$web_image|" \
    -e "s|^RELEASE_ID=.*|RELEASE_ID=$release_id|" .env > "$tmp"
install -o deploy -g deploy -m 600 "$tmp" .env
rm -f "$tmp"
[[ -f release.json ]] && cp release.json previous-release.json
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"sha":"%s","api":"%s","web":"%s","deployed_at":"%s","by":"%s"}\n' \
  "$sha" "$api_image" "$web_image" "$now" "$actor" > release.json
echo "$now success $sha api=$api_digest web=$web_digest by=$actor" >> deploy-history.log
chown deploy:deploy release.json deploy-history.log
[[ -f previous-release.json ]] && chown deploy:deploy previous-release.json
log "done: $release_id is live"
```

| Pha | Làm gì | Lỗi ở đây nghĩa là |
|---|---|---|
| `prepare` | Kiểm `compose.yaml` và chắc Compose dùng **đúng** image mới | Cấu hình sai; production **chưa bị đụng** |
| `backup` | `pg_dump` trước khi đụng schema; giữ 10 bản gần nhất | Không có điểm khôi phục → **dừng**, không migrate |
| `pull` | Kéo hai image mới | Token GHCR hết hạn, sai `PREFIX`; production chưa bị đụng |
| `migrate` | Áp migration bằng image mới | Schema có thể đã đổi một phần → xem DB **trước khi** thử lại (hộp ngay dưới bảng); API cũ vẫn chạy |
| `rollout` | Thay container `api`, `web` | Vài giây 502 như [[Bài 9 - CI-CD là gì và vì sao cần#Phần 4. Bốn chiến lược deploy\|Bài 9]] |
| `verify` | Chờ ready tối đa 90 giây, so nhãn `revision` với SHA, gọi `web` | **Bản mới đang chạy nhưng hỏng**: script in sẵn lệnh `sudo ondo-rollback 0` |
| `record` | Ghi image mới vào `.env`, `release.json`, lịch sử | Chỉ chạy khi mọi thứ đã đúng |

> [!info] Pha `migrate` lỗi: xem gì trước khi thử lại?
> - **Migration nào đã vào:** `docker compose exec -T db psql -U postgres -d ondo_shop -c 'SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY 1;'` (chạy trong `/opt/ondo-shop/run`). So với thư mục `Migrations/` của commit đang deploy.
> - **Có cần restore không:** thường là không. PostgreSQL cho phép lùi cả lệnh đổi bảng (`CREATE`, `ALTER`, `DROP`) trong transaction. Dự án mẫu dùng EF Core 10: **mỗi** migration chạy trong transaction riêng, nên migration **bị lỗi** tự lùi về như trước, còn những migration **trước nó** trong cùng lần chạy đã xong thì vẫn ở lại (EF Core 9 thì khác: mọi migration của một lần chạy chung một transaction, lỗi là lùi hết) **[Chính thức]** ([EF Core 9 breaking changes: single transaction, đã đổi lại ở EF Core 10](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-9.0/breaking-changes)). Ngoại lệ: migration có SQL tự viết không chạy được trong transaction (ví dụ `CREATE INDEX CONCURRENTLY`), có thể dừng giữa chừng và để lại index `INVALID`: cách tìm và dọn ở [[Migration an toàn trên bảng lớn#Khi `CONCURRENTLY` lỗi giữa chừng: index `INVALID`|Migration an toàn trên bảng lớn]].
> - **Khi nào restore `pre-deploy-*.dump`:** dữ liệu đã sai (một migration "thành công" nhưng xóa hoặc đổi nhầm dữ liệu), hoặc bảng ở trạng thái lạ mà bạn không giải thích được. Theo [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] Phần 5.

Lỗi ở bất kỳ pha nào: script in `DEPLOY FAILED in phase: <tên pha>` và thoát mã khác 0, job GitHub đỏ.

> [!warning] Cái bẫy `sudo` + biến môi trường (hàm `dc`)
> Script chạy bằng root, nhưng `docker compose` phải chạy bằng `deploy` (token GHCR nằm ở `~deploy`). Cách tự nhiên là `export API_IMAGE=...` rồi `sudo -u deploy docker compose ...`. **Không chạy**: `sudo` mặc định **xóa** biến môi trường (`env_reset`), nên Compose không thấy `API_IMAGE` mới, lặng lẽ dùng giá trị **cũ** trong `.env`, và "deploy thành công" bản cũ. Hàm `dc` truyền biến **bên trong** lệnh: `sudo -u deploy env API_IMAGE=... docker compose ...`. Biến môi trường được Compose ưu tiên hơn `.env` **[Chính thức]** ([Compose: environment variables precedence](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/)). Pha `prepare` còn kiểm lại bằng `dc config --images` để chắc chắn.

### Ba file trả lời "production đang chạy gì, ai deploy"

| File trong `/opt/ondo-shop/run` | Chứa | Dùng để |
|---|---|---|
| `release.json` | Bản **đang chạy**: SHA, hai image, giờ, người deploy | Trả lời nhanh "đang chạy gì" |
| `previous-release.json` | Bản **ngay trước** đó | Xem nhanh bản trước; chỉ nhớ **một** bản |
| `deploy-history.log` | **Mọi** lần deploy thành công, mỗi dòng một lần, có `by=` | `ondo-rollback` đọc file này để quay về bản bất kỳ ([[Bài 13 - Rollback, backup và khôi phục\|Bài 13]]) |

Trên GitHub, tab **Deployments** của repo (cột bên phải trang chính → *Environments* → `production`) cũng ghi mỗi lần job `deploy-production` chạy: commit nào, ai kích hoạt, ai duyệt. Hai nguồn bổ sung nhau: GitHub biết ai bấm, VPS biết thứ gì thật sự đang chạy.

- Digest mới chỉ được ghi vào `.env` **sau khi** verify qua. Lỗi ở `migrate` hay trước đó thì container cũ vẫn chạy và `.env` vẫn trỏ bản cũ. Lỗi ở `verify` thì container **mới** đang chạy: dùng `sudo ondo-rollback 0` (triển khai lại bản thành công gần nhất, chính là bản `.env` đang trỏ), đừng chỉ `docker compose up -d`. Không dùng `1`: bản hỏng chưa được ghi vào lịch sử, nên `1` là bản **trước** bản tốt.
- `flock` chặn hai lần deploy chạy cùng lúc trên VPS, kể cả khi bạn chạy tay lúc CI đang chạy (mã 75). `exec 9>FILE` mở file khóa với số hiệu 9; `flock -n 9` giữ khóa trên số hiệu đó tới khi script thoát.
- `set -Eeuo pipefail` ở đầu script: dừng ngay khi một lệnh lỗi (`-e`), coi biến chưa đặt là lỗi (`-u`), lỗi ở giữa một chuỗi `|` cũng tính (`pipefail`), và `trap ... ERR` vẫn chạy trong hàm (`-E`).
- Lỗi ở pha nào xem ở đâu: dòng `DEPLOY FAILED in phase: ...` nằm trong log của bước "Gửi lệnh deploy cho wrapper" trên GitHub Actions (SSH chuyển nguyên output về). Bản pre-deploy dump giữ 10 bản gần nhất, tự xóa bản cũ hơn.

### Job đỏ: lỗi ở đâu thì làm gì

Câu hỏi đầu tiên khi job deploy đỏ **không** phải "rollback không?" mà là "**khách đang dùng bản nào, và lỗi nằm ở app hay ở đường vào?**". Vị trí lỗi trả lời gần hết:

| Job đỏ ở đâu | Dấu hiệu trong log Actions | Khách đang dùng | Làm gì |
|---|---|---|---|
| Pha `prepare`, `backup`, `pull`, `migrate` | `DEPLOY FAILED in phase: prepare` (hoặc `backup`, `pull`, `migrate`) | Bản **cũ**, chưa bị đụng | **Không** rollback: không có gì để quay lại. Sửa nguyên nhân (ổ đầy, token, migration), rồi chạy lại. Riêng `migrate`: xem hộp "Pha `migrate` lỗi" ở trên |
| Pha `rollout`, `verify` | `API not ready after 90s. Containers now run the NEW (broken) version.` rồi `DEPLOY FAILED in phase: verify` | Bản **mới**, đang hỏng; `.env` và lịch sử vẫn ghi bản cũ | `sudo ondo-rollback 0` (bản thành công gần nhất = bản tốt) |
| Bước "Smoke test từ Internet", **sau** khi bước deploy đã xanh | Bước deploy kết thúc bằng `[record] done: <sha12> is live`; bước smoke in lỗi của `curl` rồi `Website không trả danh sách sản phẩm từ Internet` | Bản **mới**, đã ghi vào `release.json` và lịch sử (là dòng `0`) | Tách **app** với **đường vào** trước, bằng hai lệnh dưới. App lỗi: `sudo ondo-rollback 1` (dòng `1` = bản trước bản mới). Đường vào lỗi: sửa DNS, TLS, Nginx, firewall; rollback **không** giúp |

Phân biệt app với đường vào khi smoke test đỏ:

```bash
# VPS · deploy, /opt/ondo-shop/run: gọi thẳng API, bỏ qua DNS, TLS, Nginx
cat release.json                                                          # bản đang chạy theo VPS
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/api/v1/product
curl -s -D - -o /dev/null http://127.0.0.1:8080/api/v1/product | grep -i '^x-app-version'  # 12 ký tự đầu SHA vừa deploy?
```

```powershell
# Máy cá nhân · PowerShell: đi đúng đường khách đi
curl.exe -sS -o NUL -w "%{http_code}`n" https://shop.TEN_MIEN/api/v1/product
```

| Trong VPS | Từ Internet | Lỗi nằm ở | Rollback? |
|---|---|---|---|
| `500` (hoặc lỗi), `x-app-version` = bản mới | Lỗi | Code bản mới | **Có**: `sudo ondo-rollback 1`, rồi đọc log API theo `rid` |
| `200` | Lỗi TLS (`SSL certificate problem`), không phân giải được tên, hết giờ kết nối | Đường vào: chứng chỉ, DNS, firewall | **Không**: bản cũ cũng đi qua đúng đường đó. Sửa theo [[Bài 15 - Quan sát, bảo mật và xử lý sự cố#Phần 2. Chẩn đoán theo tầng\|Bài 15 Phần 2]] |
| `200` | `502`/`504` | Nginx không tới được API (cấu hình, cổng) | Không; xem `sudo tail /var/log/nginx/error.log` |

Smoke test đỏ vì lý do tạm thời (mạng của runner GitHub chập chờn) thì gọi lại từ máy bạn: xanh là xong, ghi vào sổ vận hành.

### Khi bạn đổi `compose.yaml` hoặc thêm biến

Pipeline **chỉ** đổi ba dòng image trong `.env`. Thêm một biến môi trường mới hay sửa `compose.yaml` là việc **bằng tay**, theo thứ tự:

1. **Trước khi merge** code cần biến mới: `scp` `compose.yaml` mới lên VPS, thêm biến vào `.env`, chạy `docker compose config --quiet`. Code cũ đang chạy bỏ qua biến lạ, nên làm trước an toàn.
2. Merge. Pipeline deploy image mới; container được tạo lại nên đọc `compose.yaml` và `.env` mới.
3. Ghi thay đổi vào sổ vận hành.

Làm ngược (merge trước, sửa VPS sau) thì bản mới khởi động thiếu biến và hỏng ở pha `verify`.

## Phần 3. Job deploy và Environments

Job cuối trong `.github/workflows/ci.yml` của dự án mẫu ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] đã đọc phần trước nó):

```yaml
  deploy-production:
    needs: publish
    if: vars.DEPLOY_ENABLED == 'true'
    runs-on: ubuntu-24.04
    environment: production          # có người duyệt nếu bạn bật Required reviewers (Lab 4)
    concurrency:
      group: deploy-production
      cancel-in-progress: false      # lần sau CHỜ lần trước xong, không hủy giữa chừng
    steps:
      - name: Chuẩn bị khóa SSH của CI
        env:
          KEY: ${{ secrets.VPS_SSH_KEY }}          # bí mật: khóa riêng
          KNOWN_HOSTS: ${{ vars.VPS_KNOWN_HOSTS }} # công khai: host key của VPS (ssh-keyscan)
        run: |
          install -m 700 -d ~/.ssh
          printf '%s\n' "$KEY" > ~/.ssh/id_ci
          chmod 600 ~/.ssh/id_ci
          printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
      - name: Gửi lệnh deploy cho wrapper trên VPS
        run: >
          ssh -i ~/.ssh/id_ci -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
          deploy@${{ vars.VPS_HOST }}
          "${{ github.sha }} ${{ needs.publish.outputs.api_digest }} ${{ needs.publish.outputs.web_digest }} ${{ github.actor }}"
      - name: Smoke test từ Internet
        run: |
          for i in $(seq 1 10); do
            if curl -fsS -m 10 "https://${{ vars.SITE_HOST }}/api/v1/product" | grep -q '"success":true'; then exit 0; fi
            sleep 3
          done
          echo "Website không trả danh sách sản phẩm từ Internet" >&2
          exit 1
```

| Dòng | Vì sao |
|---|---|
| `if: vars.DEPLOY_ENABLED == 'true'` | Job chỉ chạy khi bạn bật biến repo này ([[Lab 4 - CD tự động và diễn tập rollback\|Lab 4]]); trước đó merge chỉ tạo image |
| `environment: production` | Secret `VPS_SSH_KEY` chỉ job này đọc được; nếu Environment có **required reviewers** thì job dừng chờ người duyệt bấm nút **[Chính thức]** ([Managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)). Với gói Free, required reviewers chỉ có cho **repo công khai**. Bỏ reviewer thì thành Continuous Deployment |
| `concurrency` riêng, `cancel-in-progress: false` | Tối đa **một** đang chạy và **một** đang chờ; lần mới hơn **thay** lần đang chờ cũ (không phải hàng đợi) **[Chính thức]** ([Control concurrency](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs)). Không bao giờ hủy giữa pha migration |
| `VPS_KNOWN_HOSTS` + `StrictHostKeyChecking=yes` | Runner kiểm host key của VPS thay vì tin mù; giá trị lấy bằng `ssh-keyscan` và **đối chiếu** fingerprint như [[Bài 6 - SSH và chuẩn bị VPS Ubuntu\|Bài 6]] |
| Dòng gửi lên: `SHA API WEB actor` | Đúng 4 phần wrapper chờ. `github.actor` là tên GitHub người kích hoạt |
| Smoke test từ Internet | Kiểm cả DNS, TLS, Nginx, không chỉ trên VPS. Thử 10 lần cách 3 giây |

> [!warning] Đang chờ duyệt thì cả lượt chạy sau trên `main` cũng chờ
> `ci.yml` còn một `concurrency` ở **cấp workflow** (`ci-refs/heads/main`, không hủy trên `main`). Lượt 1 đang chờ bạn duyệt job deploy vẫn tính là **đang chạy**. Vì vậy lần merge thứ hai hiện **Pending** ở cả lượt chạy, kể cả `backend` cũng chưa chạy; lần merge thứ ba **thay** lượt thứ hai đang chờ. Lượt build lại hằng tháng (`schedule`, cũng chạy trên `main`) cũng đứng chờ.
>
> Cố ý như vậy: các lượt trên `main` đi **đúng thứ tự merge**, nên không bao giờ có chuyện bản cũ deploy đè lên bản mới. Hệ quả cho bạn: **đừng để một lượt chờ duyệt qua đêm**. Không muốn deploy bản đó thì vào lượt chạy, bấm **Review deployments → Reject**: job deploy kết thúc, hàng chờ được giải phóng.

Nơi đặt từng giá trị (Settings của repo):

| Tên | Loại | Ở đâu | Giá trị |
|---|---|---|---|
| `DEPLOY_ENABLED` | Variable | Settings → Secrets and variables → Actions → **Variables** (mức repo) | `true` |
| `VPS_SSH_KEY` | **Secret** | Settings → Environments → `production` → Environment secrets | Toàn bộ file `ondo_ci` (khóa riêng) |
| `VPS_KNOWN_HOSTS` | Variable | Environment `production` | Kết quả `ssh-keyscan -t ed25519 GIA_TRI_VPS_HOST`: quét **đúng cái tên** bạn đặt trong `VPS_HOST` |
| `VPS_HOST` | Variable | Environment `production` | Nên dùng **IP** VPS. Dùng tên miền thì `VPS_KNOWN_HOSTS` cũng phải quét bằng tên miền đó: dòng `known_hosts` ghi theo IP không khớp khi SSH tới tên miền, job báo `Host key verification failed` |
| `SITE_HOST` | Variable | Environment `production` | `shop.example.com` |

**Variable** khác **Secret**: variable hiện rõ trong log và trang cài đặt, dùng cho giá trị công khai (IP, tên miền, host key). Secret bị che trong log và không đọc lại được sau khi lưu, dùng cho khóa riêng, mật khẩu.

### Staging: có cần không?

Phần này để hiểu, không có lab riêng. **Staging** là bản sao của production, nhận **đúng digest** sẽ lên production, để bạn thử trước khi khách thấy. Pipeline: `publish` → `deploy-staging` (tự động) → kiểm tra → `deploy-production` (có người duyệt). Job staging giống hệt job production, chỉ khác environment `staging`, host và secret.

| Cách | Chi phí | Rủi ro |
|---|---|---|
| Không có staging | 0 | Lỗi chỉ lộ ra trên production; bù lại bằng rollback nhanh và backup trước migration |
| Staging **cùng VPS** (thư mục, project Compose, subnet, cổng và tên miền con khác) | Thêm RAM cho một bộ api/web/db | Staging ăn RAM hoặc ổ đầy là production ảnh hưởng; nhầm `.env` là trỏ vào DB thật |
| Staging **VPS riêng** | Thêm một VPS | Cách ly thật; tốn tiền và công cập nhật hai máy |

Những điều bắt buộc nếu làm staging **[Đề xuất]**:

- **Database riêng**, không bao giờ trỏ vào DB production. Dữ liệu thử là dữ liệu giả hoặc bản sao **đã xóa thông tin cá nhân**.
- **Secret riêng**: mật khẩu DB, khóa cookie, key Groq, key gửi email, khóa CI khác production. Lộ staging không được lộ production.
- **Không gửi email thật cho khách**: dùng hộp thư thử của dịch vụ gửi email, hoặc chỉ cho phép gửi tới địa chỉ của bạn.
- Chặn công cụ tìm kiếm và người lạ: basic auth trên Nginx hoặc chỉ mở cho IP của bạn.

Khi nào đáng làm: khi migration bắt đầu phức tạp, khi có nhiều người cùng merge, hoặc khi một lần lỗi trên production đắt hơn tiền một VPS. Với Ondo-Shop lúc mới lên, **chưa cần**: rollback ở [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] và backup ở [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] là lưới an toàn đủ dùng. Khi cần làm thật: [[Thêm môi trường staging]] (VPS riêng, hai environment, một digest đi qua cả hai).

## Tóm tắt nhớ nhanh

- Pipeline chạy đúng chuỗi lệnh Bài 11; bạn không còn SSH để deploy.
- `deploy` ở nhóm `docker` nên khóa CI **bắt buộc** bị ép chạy wrapper.
- Khóa CI: `restrict,command=` → wrapper kiểm tra 4 tham số → sudoers đúng một script, script do root sở hữu.
- `sudo` xóa biến môi trường: truyền digest mới bằng `sudo -u deploy env API_IMAGE=... docker compose`.
- Script chia pha; backup lỗi thì không migrate; migrate lỗi thì không rollout.
- Digest mới chỉ vào `.env` sau khi kiểm tra xong.
- `flock` trên VPS + `concurrency` không hủy giữa chừng trên GitHub.
- Environment production có reviewer; smoke test từ Internet; `release.json` = đang chạy, `deploy-history.log` = mọi lần, kèm người deploy.

## Nguồn chính nên đọc
- [Managing environments for deployment](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)
- [Control the concurrency of workflows and jobs](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs)

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: job deploy đỏ thì tìm dòng `DEPLOY FAILED in phase: ...` trong log. Kết nối SSH bị từ chối thì trên VPS chạy `sudo journalctl -u ssh --since "10 min ago"`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Job deploy gửi `SHA DIGEST_API DIGEST_WEB` qua SSH. Ai quyết định lệnh thật sự chạy trên VPS?
> - A. Chuỗi lệnh mà job deploy gửi lên VPS
> - B. Wrapper khai báo trong `command=` của khóa
> - C. Shell mặc định của tài khoản `deploy`
> - D. File workflow `ci.yml` nằm trong repo
>
> > [!success]- Đáp án: B
> > Chuỗi gửi lên chỉ là dữ liệu trong `SSH_ORIGINAL_COMMAND`; wrapper kiểm tra rồi mới gọi script.

> [!question] 2. Khóa CI có `command="/usr/local/sbin/ondo-deploy-wrapper"`. Kẻ lấy được khóa chạy `ssh deploy@vps "rm -rf /"`. Chuyện gì xảy ra?
> - A. Lệnh `rm -rf /` chạy với quyền của `deploy`
> - B. Lệnh chạy với quyền root nhờ cấu hình sudoers
> - C. SSH từ chối kết nối vì lệnh có ký tự nguy hiểm
> - D. Wrapper chạy, thấy tham số sai định dạng và từ chối
>
> > [!success]- Đáp án: D
> > `command=` buộc chạy wrapper; chuỗi `rm -rf /` không khớp định dạng SHA/digest.

> [!question] 3. Pha `backup` của script deploy thất bại. Script nên làm gì?
> - A. Bỏ qua backup và chạy migration tiếp
> - B. Dừng hẳn, không migrate, không rollout
> - C. Xóa volume và khởi tạo lại database
> - D. Rollback image về bản trước rồi thử lại
>
> > [!success]- Đáp án: B
> > Không có điểm khôi phục thì không được đụng schema. Production lúc này chưa thay đổi.

> [!question] 4. Ba lần push vào `main` liên tiếp; deploy production dùng `concurrency` với `cancel-in-progress: false`. Lần thứ hai đang chờ khi lần thứ ba tới. Kết quả?
> - A. Cả ba chạy tuần tự theo thứ tự push
> - B. Lần một bị hủy để lần ba chạy ngay
> - C. Lần ba thay lần hai trong trạng thái chờ
> - D. Lần ba bị từ chối vì đã có lần chờ
>
> > [!success]- Đáp án: C
> > Mặc định mỗi nhóm có tối đa một đang chạy và một đang chờ; lần chờ mới hơn thay lần cũ.

> [!question] 5. Deploy lỗi ở pha `verify`. Vì sao `.env` trên VPS vẫn trỏ digest cũ?
> - A. Vì digest mới chỉ được ghi ở pha `record`
> - B. Vì Docker tự hoàn tác `.env` khi container lỗi
> - C. Vì GitHub gửi lại digest cũ khi job thất bại
> - D. Vì `.env` chỉ đọc được, script không sửa được
>
> > [!success]- Đáp án: A
> > Ghi sau cùng nên "bản tốt" không bị quên. Nhưng lúc này container **mới** (hỏng) đang chạy: quay về bằng `sudo ondo-rollback 0`.

> [!question] 6. Bạn viết script `export API_IMAGE=...mới...; sudo -u deploy docker compose up -d api`. Job xanh nhưng nhãn `revision` là commit cũ. Vì sao?
> - A. GHCR trả về image cũ vì cache
> - B. `sudo` xóa biến, Compose đọc digest cũ trong `.env`
> - C. `up -d` không bao giờ đổi image đang chạy
> - D. User `deploy` không có quyền đọc biến môi trường
>
> > [!success]- Đáp án: B
> > `env_reset` của sudo bỏ `API_IMAGE` vừa export. Truyền bằng `sudo -u deploy env API_IMAGE=... docker compose ...`, và kiểm bằng `docker compose config --images`.

> [!question] 7. Bước deploy xanh, kết thúc bằng `done: 4f2c9a1b7d3e is live`; bước smoke test đỏ với `SSL certificate problem: certificate has expired`. Trên VPS, `curl 127.0.0.1:8080/api/v1/product` trả `200`. Việc đúng?
> - A. `sudo ondo-rollback 0` để dựng lại bản đang chạy
> - B. `sudo ondo-rollback 1` để về bản trước bản mới
> - C. Gia hạn chứng chỉ, không rollback bản mới
> - D. Revert commit trên `main` rồi deploy lại
>
> > [!success]- Đáp án: C
> > App bản mới trả lời đúng trong VPS; lỗi nằm ở chứng chỉ trên đường vào. Bản cũ cũng đi qua đúng chứng chỉ đó, nên rollback (B, D) mất công mà khách vẫn lỗi. A dựng lại chính bản mới. Xem bảng "Job đỏ: lỗi ở đâu thì làm gì".

## Thực hành

Phần thực hành chính là [[Lab 4 - CD tự động và diễn tập rollback]].

### Bài tập 1: Thử wrapper trên máy, không cần VPS
**Máy cá nhân · PowerShell**, thư mục `ondo-shop-mau/deploy/vps`. Lệnh dưới chạy wrapper trong một container Ubuntu, thay `sudo` bằng một lệnh giả chỉ in ra nó được gọi với gì:

```powershell
docker run --rm -v "${PWD}:/s:ro" ubuntu:24.04 bash -c '
  mkdir -p /tmp/b; printf "#!/bin/sh\necho SUDO-CALLED: \"\$@\"\n" > /tmp/b/sudo; chmod +x /tmp/b/sudo; export PATH=/tmp/b:$PATH
  S=$(printf "a%.0s" {1..40}); D=sha256:$(printf "b%.0s" {1..64})
  for c in "$S $D $D octocat" "rm -rf /" "$S $D $D bad;name" "$S $D $D a b"; do
    SSH_ORIGINAL_COMMAND="$c" bash /s/ondo-deploy-wrapper; echo "  -> exit $?"
  done'
```

> [!success]- Kết quả [Đã chạy]
> Dòng hợp lệ: `SUDO-CALLED: -n /usr/local/sbin/ondo-deploy-release aaaa... sha256:bbbb... sha256:bbbb... octocat` rồi `exit 0`. Ba dòng còn lại: `Usage: SHA API_DIGEST WEB_DIGEST [ACTOR]` và `exit 2`, không gọi gì. Đây chính là điều xảy ra khi kẻ xấu cầm khóa CI gửi lệnh lạ.

### Bài tập 2: Đối chiếu với Bài 11
Đặt lệnh bạn gõ ở Bài 11 Phần 3 cạnh `ondo-deploy-release`. Đánh dấu dòng nào giống hệt, dòng nào được thêm, và vì sao thêm. Tìm các dòng trong Bài 11 **không** có trong script (có ba), và giải thích vì sao.

> [!success]- Gợi ý
> - `docker compose run --rm admin`: tạo admin là việc một lần lúc dựng hệ thống, không phải mỗi lần deploy.
> - `nano .env`: bước tay để xóa `ADMIN_PASSWORD` sau khi tạo admin; script không mở trình soạn thảo, nó tự ghi `.env` mới (pha `record`).
> - `docker network inspect`: kiểm một lần rằng gateway là `172.30.70.1` cho `KnownProxy`; subnet đã cố định trong `compose.yaml` nên không cần kiểm mỗi lần deploy.

### Bài tập 3: Ba log gần giống nhau, ba quyết định khác nhau
Ba lần deploy cùng commit `4f2c9a1b7d3e…`, bản tốt trước đó là `9a1e07c4b2d8…`. Với mỗi log, trả lời: (1) khách **đang** dùng bản nào, (2) có rollback không, lệnh nào, (3) còn cần kiểm gì trước khi quyết. Không mở đáp án trước khi viết xong cả ba.

**Log A**: bước "Gửi lệnh deploy cho wrapper" đỏ, bước smoke test **bị bỏ qua**:
```text
[02:10:03] [prepare] release 4f2c9a1b7d3e by minh
[02:10:09] [backup] backup 52K /var/backups/ondo-shop/pre-deploy-20261216T021003Z-4f2c9a1b7d3e.dump
[02:10:31] [migrate] ... Database migrations completed.
API not ready after 90s. Containers now run the NEW (broken) version.
To go back: sudo ondo-rollback 0   (last good: ghcr.io/.../api@sha256:7d1f... / ghcr.io/.../web@sha256:c03a...)
DEPLOY FAILED in phase: verify (line 78)
```

**Log B**: bước deploy **xanh**, bước smoke test đỏ:
```text
[02:12:20] [prepare] release 4f2c9a1b7d3e by minh
...
[02:12:41] [record] done: 4f2c9a1b7d3e is live
--- Smoke test từ Internet
curl: (22) The requested URL returned error: 500
(lặp 10 lần)
Website không trả danh sách sản phẩm từ Internet
```
Trên VPS: `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/api/v1/product` in `500`.

**Log C**: bước deploy xanh, smoke test đỏ:
```text
[02:15:02] [record] done: 4f2c9a1b7d3e is live
--- Smoke test từ Internet
curl: (60) SSL certificate problem: certificate has expired
(lặp 10 lần)
Website không trả danh sách sản phẩm từ Internet
```
Trên VPS cùng lệnh đó in `200`.

> [!success]- Đáp án
> | | Khách đang dùng | Quyết định | Kiểm thêm |
> |---|---|---|---|
> | A | Bản **mới** hỏng (rollout đã chạy, verify lỗi) | `sudo ondo-rollback 0`: dòng `0` là `9a1e07c4b2d8`, bản tốt, vì bản mới **chưa** được ghi | Sau rollback: `curl .../health/ready`, `cat release.json` vẫn là `9a1e07c4b2d8`. Đọc log API để tìm vì sao bản mới không ready. Migration của bản mới **đã chạy**: bản cũ chạy được với schema mới không? (Bài 8, expand–contract) |
> | B | Bản **mới**, đã ghi; lỗi ở **app** (trong VPS cũng `500`) | `sudo ondo-rollback 1`: dòng `0` giờ là chính bản mới, dòng `1` mới là `9a1e07c4b2d8` | Trước khi gõ: `sudo ondo-rollback` (không số) để **nhìn** danh sách, chắc dòng `1` là bản tốt. Sau đó tìm `-> 500` trong log API để có `rid` và nguyên nhân |
> | C | Bản **mới**, app chạy đúng (trong VPS `200`); lỗi ở **chứng chỉ** | **Không** rollback. Gia hạn chứng chỉ (`sudo certbot renew`, xem vì sao tự gia hạn không chạy) | `sudo certbot certificates` xem ngày hết hạn; sau khi sửa, gọi lại `https://` từ máy bạn. Rollback ở đây chỉ làm mất bản mới mà khách vẫn lỗi |
>
> Ba log chỉ khác vài dòng; điều quyết định là **dòng `[record] done` có hay không**, và **lỗi có xuất hiện khi gọi thẳng trong VPS** hay không.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Vẽ được đường đi: merge → CI → GHCR → (duyệt) → SSH wrapper → sudo → script → `release.json`.
> - [ ] Giải thích được cái bẫy `sudo` xóa biến môi trường.
> - [ ] Nói được pha nào lỗi thì production còn nguyên, pha nào thì không.
> - [ ] Với ba log ở Bài tập 3, chọn đúng `ondo-rollback 0`, `ondo-rollback 1` hay không rollback, và nói được vì sao.
> - [ ] Giải thích vì sao khóa CI lộ ra vẫn không mở được shell.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** pipeline chạy chuỗi lệnh Bài 11; khóa CI bị ép chạy wrapper; `sudo` xóa biến môi trường; script chia pha; `flock`; Environment có người duyệt.
> - **Giải thích được:** vì sao khóa CI lộ ra vẫn không mở được shell.
> - **Làm được:** với ba log ở Bài tập 3, chọn đúng `ondo-rollback 0`, `ondo-rollback 1` hay không rollback.
> - **Sửa được:** lỗi SSH và hai deploy chồng nhau (ca 14), digest mới không tới được script vì `sudo` (ca 15) ở [[Diễn tập sự cố và tự đánh giá - Chặng 4|Diễn tập Chặng 4]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** nói được pha nào lỗi thì production còn nguyên, pha nào thì không.

## Liên quan
- Bài trước: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · Thực hành: [[Lab 4 - CD tự động và diễn tập rollback]] · Tiếp theo: [[Bài 13 - Rollback, backup và khôi phục]]
- Khái niệm: [[Release]] · [[Continuous Delivery]] · [[SSH key]] · [[Tag và digest]]
- [[00 - Mục lục]]
