---
tags: [devops]
loai: lab
status: chưa học
---

# Phụ lục: Bộ mẫu `deploy-playbook`

> [!abstract] Đây là gì
> Bạn đã soạn bộ mẫu triển khai tái sử dụng ở `D:\Documents\Obsidian\Note\Docker, VPS\deploy-playbook\` (dành cho một app mẫu tên `MyApp`, có cả API lẫn web image). Phụ lục này là **bản đồ** của bộ mẫu: file nào làm gì, ứng với bài nào, và chỗ nào phải đổi khi áp vào Ondo-Shop.
>
> **Dùng sau:** [[Bài 12 - CD tự động qua SSH|Bài 12]] · Đọc cùng [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]

> [!warning] Không chép nguyên
> Bộ mẫu ghi rõ: không chép nguyên phiên bản image, tên miền/IP ví dụ hay tên cấu hình nếu khác source. Shell script dùng xuống dòng **LF**. Bí mật để ngoài Git. Mọi lệnh deploy do **bạn** chạy.

## Bản đồ file

| File | Vai trò | Bài liên quan |
|---|---|---|
| `.github/workflows/ci-cd.yml` | Pipeline đầy đủ: `security` → `backend` + `frontend` → `integration` → `package` (push GHCR, lấy digest) → `staging` → `production` → `summary` | [[Bài 10 - CI với GitHub Actions và GHCR\|10]], [[Bài 12 - CD tự động qua SSH\|12]] |
| `.github/actions/deploy-vps/action.yml` | Composite action: kiểm tra tham số, SSH bằng khóa CI với `StrictHostKeyChecking=yes`, gọi wrapper qua `sudo -n`, rồi smoke test qua HTTPS | 12 |
| `.github/dependabot.yml` | Tự mở PR cập nhật dependency | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|15]] |
| `.semgrep.yml` | Luật SAST tự viết | 10 |
| `backend/src/App.Api/Dockerfile`, `backend/.dockerignore` | Image API nhiều giai đoạn | [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core\|1]] |
| `frontend/Dockerfile`, `frontend/nginx.deploy.conf` | Frontend đóng gói thành image Nginx, giống image `web` của Ondo-Shop | [[Bài 10 - CI với GitHub Actions và GHCR\|10]] |
| `ci/check_reports.py` | Đọc báo cáo test/coverage, fail nếu dưới ngưỡng | 10 |
| `ci/container-smoke.sh` | Chạy thử image vừa build trong CI | 10 |
| `ci/public_smoke.py` | Sau deploy: gọi URL công khai, so `release.json` với SHA | 12 |
| `ci/unit.runsettings`, `Directory.Build.props.example` | Cấu hình test, bật lockfile NuGet | 10 |
| `deploy/compose.yaml` | Compose trên VPS: db, api, web; image theo `@digest` | [[Bài 3 - Docker Compose và vòng đời container\|3]] |
| `deploy/deploy-release.sh` | Script deploy theo pha (bên dưới) | 12, [[Bài 13 - Rollback, backup và khôi phục\|13]] |
| `deploy/host-nginx.conf` | Nginx trên host trỏ vào container web | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|11]] |
| `deploy/production.conf.example`, `staging.conf.example` | Biến không bí mật cho từng môi trường (`IMAGE_PREFIX`, subnet, cờ backup/rollback) | 12 |
| `deploy/backup-copy.sh.example` | Chép backup ra ngoài VPS | 13 |
| `examples/*.cs`, `*.ts` | Ví dụ unit test, integration test với `WebApplicationFactory` | 10 |

## `deploy-release.sh`: đọc theo pha

| Dòng | Làm gì | Vì sao |
|---|---|---|
| `[[ $EUID -eq 0 ]]` | Phải chạy bằng `sudo` | Wrapper cài ở `/usr/local/sbin`, chủ `root` |
| `case "${0##*/}"` | Tên file quyết định môi trường (`myapp-staging-deploy` / `myapp-production-deploy`) | Một script, hai bản cài, không truyền môi trường qua tham số |
| Regex SHA và digest | Từ chối mọi tham số lạ | Khóa CI lộ cũng không chèn được lệnh |
| `flock -n 9` | Chỉ một deploy mỗi lúc | Chặn hai lần chồng nhau |
| `source /etc/myapp-$target.conf` | Đọc biến không bí mật từ file `root` sở hữu | Workflow không đổi được cấu hình máy |
| `phase=prepare` | `config --quiet`, `pull`, `up --wait db`, `nginx -t` trong container web | Lỗi ở đây chưa đụng production |
| `phase=backup` | `pg_dump -Fc` → `pg_restore --list` → chép ra ngoài | Có điểm khôi phục **trước** migration |
| `phase=migration` | `run --rm api --migrate-db` | Bước riêng, exit code quyết định |
| `verify()` | Lặp 30 lần: `/api/health/ready` = `ready`, `release.json` khớp SHA, label `org.opencontainers.image.revision` của container khớp SHA | Chứng minh **đúng bản** đang chạy, không chỉ "có gì đó đang chạy" |
| Ghi `current-release.json`, `previous-release.json`, `deploy-history.log` | Trả lời "đang chạy gì, trước đó là gì" | Rollback biết quay về đâu |
| Nhánh lỗi + `ALLOW_APP_ROLLBACK` | Chỉ rollback app khi người vận hành bật cờ | Rollback app chỉ an toàn khi schema tương thích |

## Áp vào Ondo-Shop: những chỗ phải đổi

| Trong bộ mẫu | Ondo-Shop |
|---|---|
| `--migrate-db` | `--migrate` (cờ bạn tự viết ở [[Bài 8 - Database, migration và seed\|Bài 8]]) |
| `pg_dump -U app -d app` | `-U postgres -d ondo_shop` |
| Nginx trong `web` chuyển `/api` tới API; host chỉ trỏ vào `web` | Nginx **host** chia đường: `/api`, `/hubs` → `127.0.0.1:8080`, `/` → `web` ở `127.0.0.1:8081`; `web` chỉ phục vụ file tĩnh. `KnownProxy` vì thế là gateway mạng Docker |
| `/api/health/ready` qua cổng web | `http://127.0.0.1:8080/health/ready` |
| `release.json` do web phục vụ | Header `X-App-Version` hoặc label image |
| `myapp-*` | `ondo-*` |

> [!tip] Hai cách giới hạn khóa CI
> Bộ mẫu dùng **sudoers** chỉ cho phép đúng hai wrapper, khóa CI vẫn mở được phiên SSH bình thường của user deploy. [[Bài 12 - CD tự động qua SSH#Phần 1. Hai khóa SSH, hai mục đích|Bài 12]] thêm `restrict,command=` vào `authorized_keys` để khóa CI **không** mở được shell. Kết hợp cả hai là chặt nhất.

## Composite action `deploy-vps`

```yaml
runs:
  using: composite
  steps:
    - shell: bash
      run: |
        set -Eeuo pipefail
        [[ $SHA =~ ^[0-9a-f]{40}$ ]]
        [[ $API_DIGEST =~ ^sha256:[0-9a-f]{64}$ && $WEB_DIGEST =~ ^sha256:[0-9a-f]{64}$ ]]
        key_dir=$(mktemp -d); trap 'rm -rf -- "$key_dir"' EXIT; chmod 700 "$key_dir"
        printf '%s\n' "$VPS_KEY" > "$key_dir/key"
        printf '%s\n' "$KNOWN_HOSTS" > "$key_dir/known_hosts"
        chmod 600 "$key_dir/key" "$key_dir/known_hosts"
        ssh -i "$key_dir/key" -p "$VPS_PORT" -o IdentitiesOnly=yes \
          -o BatchMode=yes -o StrictHostKeyChecking=yes \
          -o UserKnownHostsFile="$key_dir/known_hosts" -o ConnectTimeout=15 \
          "$VPS_USER@$VPS_HOST" \
          "sudo -n /usr/local/sbin/$DEPLOY_COMMAND $SHA $API_DIGEST $WEB_DIGEST"
        python3 ci/public_smoke.py "$PUBLIC_URL" "$SHA"
```

Điểm đáng học: khóa ghi vào thư mục tạm **xóa khi thoát** (`trap`), `BatchMode=yes` để không bao giờ treo chờ nhập mật khẩu, và bước cuối kiểm tra **từ Internet** chứ không chỉ trên VPS.

> [!todo] Dùng phụ lục này
> - [ ] Đọc `ci-cd.yml` gốc, đánh dấu từng job ứng với bước nào của [[Bài 9 - CI-CD là gì và vì sao cần|Bài 9]].
> - [ ] Điền bảng "phải đổi" cho source Ondo-Shop hiện tại.
> - [ ] Chỉ chép file sang repo Ondo-Shop sau khi đã sửa hết placeholder.

## Liên quan
- [[Bài 12 - CD tự động qua SSH]] · [[Lab 4 - CD tự động và diễn tập rollback]] · [[Nguồn đã kiểm chứng#Tài liệu gốc]]
- [[00 - Mục lục]]
