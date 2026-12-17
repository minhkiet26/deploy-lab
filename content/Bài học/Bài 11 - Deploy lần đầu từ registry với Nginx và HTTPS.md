---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 11: Deploy lần đầu từ registry với Nginx và HTTPS

> [!abstract] Mục tiêu bài
> Đưa Ondo-Shop lên VPS mà **không chép file nào**: VPS đăng nhập GHCR, kéo đúng hai image `api` và `web` theo digest mà CI đã tạo ở [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]], chạy DB → migration → API → web, cấu hình Nginx trên host, xin chứng chỉ HTTPS, rồi **kiểm tra theo luồng nghiệp vụ**. Bạn tự gõ các lệnh này **một lần** để thấy từng pha; từ [[Bài 12 - CD tự động qua SSH|Bài 12]] pipeline làm thay.
> **Thời gian:** khoảng 90 phút đọc · **Cần:** [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]], VPS đã chuẩn bị theo [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]] (có user `deploy` trong nhóm `docker`, đã `docker login ghcr.io`), hai digest từ Lab 2, một tên miền trỏ về VPS
>
> **Làm thật ở đâu:** đọc bài này trước, rồi làm [[Dự án khởi động - Tự deploy chính trang học này|Dự án khởi động]] (deploy một trang tĩnh, không có database) để quen đường ống, sau đó mới [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]].

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Vì sao VPS chạy image theo digest chứ không theo tag?
> 2. Job `publish` chỉ chạy khi nào? Vì sao?
> 3. Image `web` chứa gì, và ai lo SPA fallback?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Mọi file trong bài là file thật trong `ondo-shop-mau/deploy/vps/`, chép nguyên văn. Đã kiểm: `docker compose config` của `compose.yaml` hợp lệ; cấu hình Nginx qua `nginx -t` trên `nginx:1.30` [Đã chạy]; chuỗi lệnh migrate → admin → api/web → kiểm tra đã chạy y hệt trên lab Docker Desktop. Lệnh Certbot và phần còn lại trên một VPS Ubuntu thật theo tài liệu chính thức được dẫn link. Gặp chỗ khác bài: ghi lại vào sổ vận hành.

## Vấn đề mở đầu

Deploy lần đầu thường hỏng không phải vì thiếu lệnh mà vì **sai thứ tự**: xin chứng chỉ khi DNS chưa trỏ, bật API khi migration chưa chạy, khai báo "xong" chỉ vì `docker compose ps` thấy `Up`. Bài này sắp các bước thành một chuỗi mà **mỗi bước có bằng chứng** trước khi sang bước sau. Và vì image đã nằm trên GHCR, **không có bước nào** là chép file từ máy bạn lên VPS.

---

## Phần 1. Bức tranh sau khi deploy

```mermaid
flowchart LR
    G["GHCR<br/>api@sha256 · web@sha256"] -.->|"docker compose pull"| VPS
    U["Trình duyệt"] -->|"HTTPS 443"| N["Nginx (host)"]
    subgraph VPS["VPS"]
      N -->|"/ → 127.0.0.1:8081"| W["web (container)"]
      N -->|"/api · /health → 127.0.0.1:8080"| A["api (container)"]
      A -->|"db:5432"| D["db (container)"]
      D --> V[("volume pgdata")]
    end
```

| Thành phần | Chạy ở đâu | Đến từ đâu | Ai khởi động lại khi reboot |
|---|---|---|---|
| Nginx host | systemd | `apt` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu\|Bài 6]]) | `systemctl enable nginx` |
| `web` | Container | GHCR, theo digest | Docker + `restart: unless-stopped` |
| `api`, `migrate`, `admin` | Container (cùng image) | GHCR, theo digest | `api`: Docker. Hai cái kia chạy một lần rồi thoát |
| `db` | Container | `postgres:17` | Docker |
| Chứng chỉ | `/etc/letsencrypt` | Certbot | Timer của Certbot gia hạn |

Nginx chạy trên **host** chứ không trong container: Certbot sửa được cấu hình trực tiếp, và lỗi của Compose không làm mất cổng 443.

## Phần 2. Thư mục chạy trên VPS

Trên VPS **không có source**, chỉ có thư mục chạy `/opt/ondo-shop/run/` (tạo ở [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 6. Thư mục ứng dụng và giờ hệ thống|Bài 6]]):

| File | Đến từ đâu | Đưa lên bằng |
|---|---|---|
| `compose.yaml` | `ondo-shop-mau/deploy/vps/compose.yaml` | `scp` từ máy bạn |
| `init-db.sh` | `ondo-shop-mau/deploy/init-db.sh` | `scp` từ máy bạn |
| `.env` | Mẫu `deploy/vps/.env.example`, **điền trên VPS** | Tạo trực tiếp trên VPS, quyền 600, không qua Git |

```powershell
# Máy cá nhân · PowerShell, thư mục ondo-shop-mau
$k = "$env:USERPROFILE\.ssh\ondo_vps"
scp -i $k deploy/vps/compose.yaml deploy/init-db.sh deploy@IP_VPS:/opt/ondo-shop/run/
scp -i $k deploy/vps/nginx-ondo-shop.conf deploy@IP_VPS:/tmp/
```

Hai file này **không** có bí mật; sau này đổi thì `scp` lại bản mới. Pipeline ở [[Bài 12 - CD tự động qua SSH|Bài 12]] **không** đụng tới chúng, chỉ đổi ba dòng image trong `.env`.

### `compose.yaml` đầy đủ trên VPS

```yaml
# compose.yaml TRÊN VPS — đặt ở /opt/ondo-shop/run/compose.yaml (chủ sở hữu deploy).
# Khác bản lab ở máy: KHÔNG build, chỉ kéo image theo digest từ GHCR; subnet riêng 172.30.70.0/24;
# mọi giá trị riêng của máy nằm trong /opt/ondo-shop/run/.env (quyền 600).
# Mỗi dòng "Tên__Khóa: ${BIEN}" dưới đây là cách DUY NHẤT để một giá trị trong .env đi vào container:
# Compose đọc .env để thay ${...} trong file này, còn bản thân .env KHÔNG tự vào container.

name: ondo-shop

x-api-env: &api-env
  ASPNETCORE_ENVIRONMENT: Production
  Deployment__Release: ${RELEASE_ID:-manual}
  AllowedHosts: ${ALLOWED_HOSTS:?Chưa đặt ALLOWED_HOSTS}
  ReverseProxy__KnownProxy: ${KNOWN_PROXY:-172.30.70.1}
  Ai__Enabled: ${AI_ENABLED:-false}
  Ollama__BaseUrl: http://ollama:11434
  Ollama__ChatModel: ${OLLAMA_CHAT_MODEL:-}
  Ollama__EmbedModel: ${OLLAMA_EMBED_MODEL:-nomic-embed-text}
  Ai__EmbeddingDimensions: ${AI_EMBEDDING_DIMENSIONS:-768}
  Ai__RequestsPerMinute: ${AI_REQUESTS_PER_MINUTE:-10}
  Ollama__TimeoutSeconds: ${OLLAMA_TIMEOUT_SECONDS:-60}
  Groq__ApiKey: ${GROQ_API_KEY:-}
  Groq__Model: ${GROQ_MODEL:-llama-3.1-8b-instant}

x-logging: &logs
  driver: json-file
  options: { max-size: "10m", max-file: "3" }

services:
  db:
    image: postgres:17
    restart: unless-stopped
    environment:
      POSTGRES_DB: ondo_shop
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Chưa đặt POSTGRES_PASSWORD}
      APP_DB_PASSWORD: ${APP_DB_PASSWORD:?Chưa đặt APP_DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro
    healthcheck:
      test: [CMD-SHELL, "pg_isready -h 127.0.0.1 -U postgres -d ondo_shop"]
      interval: 5s
      timeout: 3s
      retries: 30
    networks: [appnet]
    logging: *logs
    # không có "ports": database không ra khỏi mạng Docker

  api:
    image: ${API_IMAGE:?Chưa đặt API_IMAGE}
    restart: unless-stopped
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD}
    volumes:
      - dpkeys:/keys
    ports: ["127.0.0.1:8080:8080"]
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  migrate:
    image: ${API_IMAGE:?Chưa đặt API_IMAGE}
    profiles: [tools]
    command: [--migrate]
    restart: "no"
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=postgres;Password=${POSTGRES_PASSWORD}
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  admin:
    image: ${API_IMAGE:?Chưa đặt API_IMAGE}
    profiles: [tools]
    command: [--bootstrap-admin]
    restart: "no"
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD}
      Bootstrap__AdminEmail: ${ADMIN_EMAIL:-}
      Bootstrap__AdminPassword: ${ADMIN_PASSWORD:-}
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  web:
    image: ${WEB_IMAGE:?Chưa đặt WEB_IMAGE}
    restart: unless-stopped
    ports: ["127.0.0.1:8081:80"]
    networks: [appnet]
    logging: *logs

  # Bật bằng COMPOSE_PROFILES=ai trong .env (Bài 14). Không có "ports": chỉ api gọi được.
  ollama:
    image: ollama/ollama:${OLLAMA_VERSION:-0.40.22}
    profiles: [ai]
    restart: unless-stopped
    volumes:
      - ollama:/root/.ollama
    mem_limit: ${OLLAMA_MEM_LIMIT:-1g}
    networks: [appnet]
    logging: *logs

volumes:
  pgdata:
  dpkeys:
  ollama:

networks:
  appnet:
    ipam:
      config:
        - subnet: 172.30.70.0/24   # cố định → gateway luôn là 172.30.70.1 (IP mà API thấy Nginx host gọi tới)
```

So với bản lab ở [[Bài 3 - Docker Compose và vòng đời container#Phần 3. Đọc compose.yaml của dự án mẫu|Bài 3]]: không có `build:` (chỉ `image:` theo digest), không có `seed` và `proxy` (Nginx nằm trên host), subnet `172.30.70.0/24` thay vì `.71`, và mọi giá trị riêng của máy đi qua `${...}`.

> [!info] Một biến trong `.env` vào được container bằng cách nào?
> [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]] đã nói: `.env` **không** tự vào container. Compose chỉ dùng nó để thay các chỗ `${TEN}` trong `compose.yaml`. Ví dụ `KNOWN_PROXY`:
> 1. `.env` có dòng `KNOWN_PROXY=172.30.70.1`.
> 2. `compose.yaml` có dòng `ReverseProxy__KnownProxy: ${KNOWN_PROXY:-172.30.70.1}` trong khối `x-api-env`; `api`, `migrate`, `admin` dùng khối đó qua `<<: *api-env`.
> 3. Trong container có biến `ReverseProxy__KnownProxy=172.30.70.1`; ASP.NET Core đọc thành khóa `ReverseProxy:KnownProxy` ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật#Phần 5. Tin đúng proxy|Bài 7]]).
>
> Thêm một biến mới vào `.env` mà quên thêm dòng tương ứng vào `compose.yaml` thì app **không** thấy nó, và không có lỗi nào báo. Kiểm: `docker compose exec api printenv | grep -i knownproxy`.

### `.env` trên VPS

```bash
# VPS · deploy
sudo install -o deploy -g deploy -m 600 /dev/null /opt/ondo-shop/run/.env
nano /opt/ondo-shop/run/.env          # dán nội dung dưới, điền giá trị
ls -l /opt/ondo-shop/run/.env         # -rw------- 1 deploy deploy
openssl rand -hex 32                  # chạy hai lần, cho POSTGRES_PASSWORD và APP_DB_PASSWORD
```

```bash
# /opt/ondo-shop/run/.env TRÊN VPS. Chủ sở hữu deploy, quyền 600:
#   sudo install -o deploy -g deploy -m 600 /dev/null /opt/ondo-shop/run/.env && nano /opt/ondo-shop/run/.env
# Tạo mật khẩu ngẫu nhiên:  openssl rand -hex 32
# Mỗi biến ở đây chỉ vào container nếu compose.yaml có dòng ${TEN_BIEN} tương ứng.

# --- Image đang chạy (script deploy tự cập nhật 3 dòng này sau khi kiểm tra xong) ---
API_IMAGE=ghcr.io/OWNER/ondo-shop/api@sha256:THAY_BANG_DIGEST
WEB_IMAGE=ghcr.io/OWNER/ondo-shop/web@sha256:THAY_BANG_DIGEST
RELEASE_ID=manual

# --- Tên miền: tên thật + localhost/127.0.0.1 để curl kiểm tra trên VPS không bị 400 ---
ALLOWED_HOSTS=shop.example.com;localhost;127.0.0.1
# Gateway của mạng Docker (subnet cố định trong compose.yaml). Kiểm tra:
#   docker network inspect ondo-shop_appnet --format '{{(index .IPAM.Config 0).Gateway}}'
KNOWN_PROXY=172.30.70.1

# --- Database: chỉ có tác dụng LẦN ĐẦU tạo volume. Đổi sau đó: xem trang "Xoay vòng bí mật" ---
POSTGRES_PASSWORD=
APP_DB_PASSWORD=

# --- Quản trị viên đầu tiên: chạy "docker compose run --rm admin" một lần, rồi XÓA ADMIN_PASSWORD ---
ADMIN_EMAIL=
ADMIN_PASSWORD=

# --- AI (Bài 14). Để trống = tắt ---
COMPOSE_PROFILES=
AI_ENABLED=false
OLLAMA_VERSION=0.40.22
OLLAMA_MEM_LIMIT=1g
OLLAMA_CHAT_MODEL=
# Đổi model embedding thì đổi cả số chiều, rồi bấm "Cập nhật chỉ mục AI" (Bài 14)
OLLAMA_EMBED_MODEL=nomic-embed-text
AI_EMBEDDING_DIMENSIONS=768
AI_REQUESTS_PER_MINUTE=10
OLLAMA_TIMEOUT_SECONDS=60
GROQ_API_KEY=
GROQ_MODEL=llama-3.1-8b-instant
```

| Biến | Điền gì |
|---|---|
| `API_IMAGE`, `WEB_IMAGE` | `OWNER` = tên GitHub viết thường; digest chép từ trang tóm tắt của lượt CI ở Lab 2 |
| `ALLOWED_HOSTS` | Tên miền thật, **giữ** `;localhost;127.0.0.1` để `curl` kiểm tra trên VPS không bị 400 ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật#`AllowedHosts`: vì sao `curl` trên VPS có thể nhận 400\|Bài 7]]) |
| `POSTGRES_PASSWORD`, `APP_DB_PASSWORD` | Hai chuỗi `openssl rand -hex 32` **khác nhau**. Chỉ có tác dụng lần đầu tạo volume |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Email của bạn; mật khẩu ≥ 16 ký tự. Xóa `ADMIN_PASSWORD` ngay sau Phần 3 |
| Phần AI | Để nguyên (tắt) tới [[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]] |

Dự án mẫu dùng cookie + Data Protection (khóa lưu ở volume `dpkeys`), nên **không** có biến JWT nào. Dự án của bạn dùng JWT thì thêm `JWT_KEY` vào `.env` **và** một dòng `JwtOption__AccessTokenKey: ${JWT_KEY}` vào `compose.yaml`; key phải giữ nguyên qua mọi lần deploy.

## Phần 3. Kéo image và khởi động đúng thứ tự

```bash
# VPS · deploy, KHÔNG sudo (token GHCR nằm trong ~deploy/.docker/config.json)
cd /opt/ondo-shop/run
docker compose config --quiet && echo "compose OK"
docker compose pull api web                       # kéo đúng digest trong .env
docker compose up -d --wait db
docker compose run --rm migrate && echo "MIGRATE OK"
docker compose run --rm admin   && echo "ADMIN OK"
nano .env                                         # XÓA giá trị ADMIN_PASSWORD (để ADMIN_PASSWORD=)
docker compose up -d --no-deps api web
docker network inspect ondo-shop_appnet --format '{{(index .IPAM.Config 0).Gateway}}'   # phải là 172.30.70.1
for i in $(seq 1 30); do curl -fsS http://127.0.0.1:8080/health/ready && break; sleep 2; done; echo
curl -fsSI http://127.0.0.1:8081/ | head -n 1
docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$(docker compose ps -q api)"
```

| Dòng | Thấy gì là đúng | Sai thì |
|---|---|---|
| `config --quiet` | `compose OK` | Đọc thông báo: thường là `Chưa đặt ...` (thiếu biến trong `.env`) hoặc thụt lề YAML |
| `pull` | Hai image `Pulled` | `denied`: chưa `docker login ghcr.io` bằng user `deploy`, hoặc chạy bằng `sudo` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR\|Bài 6]]) |
| `migrate` | `Database migrations completed.` rồi `MIGRATE OK` | Không có `OK` = mã thoát khác 0: dừng, đọc log |
| `admin` | `Admin ... created...` rồi `ADMIN OK` | Mã 2: mật khẩu < 16 ký tự hoặc email sai; mã 3: email đã có ([[Bài 8 - Database, migration và seed#Phần 5. Seed và quản trị viên đầu tiên\|Bài 8]]) |
| Vòng `for` | `{"status":"ready"}` | API .NET cần vài giây để khởi động, vòng lặp chờ tối đa 60 giây. Hết vòng không có dòng nào: `docker compose logs api --tail 30`, tìm `Readiness failed` |
| `8081` | `HTTP/1.1 200 OK` | `docker compose ps web` |
| Label | Đúng SHA commit đã sinh image ở Lab 2 | Sai digest trong `.env` |

- Đây chính là chuỗi của [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]], chỉ thay `build` bằng `pull` và bỏ `seed`: production **không** có sản phẩm demo. `/api/v1/product` trả `"items":[]` là đúng; thêm sản phẩm bằng tài khoản admin.
- Kiểm tra **từ trong VPS** trước. Nếu `127.0.0.1:8080` và `8081` chưa trả đúng thì Nginx, DNS hay HTTPS đều chưa liên quan.
- Đổi image bằng tay ở bài này (ví dụ Quiz 5): sửa `API_IMAGE`/`WEB_IMAGE` trong `.env` thành digest mới, rồi `docker compose pull api web`, `run --rm migrate`, `up -d --no-deps api web`. Từ Bài 12, script làm thay.

## Phần 4. Cấu hình Nginx trên host

`ondo-shop-mau/deploy/vps/nginx-ondo-shop.conf` (đã `scp` lên `/tmp` ở Phần 2). Sửa duy nhất dòng `server_name`:

```nginx
# /etc/nginx/sites-available/ondo-shop  — Nginx chạy TRÊN HOST (cài bằng apt ở Bài 6).
# Việc của nó: nhận cổng 80/443 từ Internet, chia đường /api → API (127.0.0.1:8080), còn lại → web (127.0.0.1:8081).
# Đây là bản TRƯỚC khi chạy Certbot. "certbot --nginx" sẽ tự thêm khối HTTPS vào file này.
# Sau đó, nếu sửa cấu hình: sửa bản trên VPS, rồi chép bản mới về repo / sổ vận hành.
#
# Bật:  sudo ln -s /etc/nginx/sites-available/ondo-shop /etc/nginx/sites-enabled/ondo-shop
#       sudo nginx -t && sudo systemctl reload nginx

# Ghi request id vào log để nối với log API (API ghi cùng id: "rid=...")
log_format ondo '$remote_addr [$time_local] "$request" $status $body_bytes_sent '
                'rt=$request_time rid=$request_id';

upstream ondo_api {
    server 127.0.0.1:8080;
    keepalive 16;            # giữ sẵn vài kết nối tới API, đỡ mở mới mỗi request
}

upstream ondo_web {
    server 127.0.0.1:8081;
    keepalive 16;
}

server {
    listen 80;
    listen [::]:80;          # VPS không có IPv6 mà "nginx -t" báo lỗi dòng này thì xóa dòng này
    server_name shop.example.com;   # SỬA: tên miền của bạn

    access_log /var/log/nginx/ondo-shop.access.log ondo;
    client_max_body_size 5m;

    # Các header Nginx ghi thêm cho API biết khách thật là ai và đã vào bằng http hay https
    proxy_http_version 1.1;
    proxy_set_header Connection "";              # cần cho keepalive tới upstream
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;

    # Trả mã request về trình duyệt ở MỌI phản hồi, kể cả 502/504 do chính Nginx sinh ra khi API
    # không trả lời: khách đọc được mã trong DevTools để báo lỗi (Bài 15). "always" = cả mã lỗi.
    # proxy_hide_header bỏ bản API gửi về (cùng giá trị) để trình duyệt không thấy hai header.
    proxy_hide_header X-Request-ID;
    add_header X-Request-ID $request_id always;

    # Chat AI dạng stream (SSE): tắt buffering để khách thấy từng phần ngay
    location /api/v1/ai/ask-stream {
        proxy_pass http://ondo_api;
        proxy_buffering off;
        proxy_read_timeout 300s;
    }

    location /api/ {
        proxy_pass http://ondo_api;
    }

    location /health/ {
        proxy_pass http://ondo_api;
    }

    # Ondo-Shop thật có SignalR ở /hubs/ (WebSocket). Bản mẫu không có; giữ để tham khảo.
    # Lưu ý: location nào tự khai báo proxy_set_header thì KHÔNG thừa hưởng các dòng ở trên nữa,
    # nên phải ghi lại đủ.
    # location /hubs/ {
    #     proxy_pass http://ondo_api;
    #     proxy_set_header Upgrade $http_upgrade;
    #     proxy_set_header Connection "upgrade";
    #     proxy_set_header Host $host;
    #     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    #     proxy_set_header X-Forwarded-Proto $scheme;
    #     proxy_set_header X-Request-ID $request_id;
    #     proxy_read_timeout 3600s;
    # }

    location / {
        proxy_pass http://ondo_web;
    }
}
```

| Khối | Nói bằng lời thường |
|---|---|
| `log_format ondo ... rid=$request_id` | Mỗi dòng log Nginx có thêm thời gian xử lý (`rt=`) và mã request; API ghi cùng mã đó (`rid=`), để nối hai log ở [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]] |
| `upstream ondo_api { server 127.0.0.1:8080; keepalive 16; }` | Đặt tên cho "nơi chuyển tới". `keepalive` giữ sẵn tối đa 16 kết nối rảnh tới API để dùng lại, đỡ phải mở kết nối mới cho mỗi request |
| `proxy_http_version 1.1` + `Connection ""` | Hai dòng **bắt buộc đi cùng** `keepalive`: kết nối tới API dùng HTTP/1.1 và không gửi `Connection: close` (mặc định Nginx gửi `close` thì kết nối bị đóng ngay, keepalive vô dụng) **[Chính thức]** ([upstream keepalive](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#keepalive)) |
| `Host`, `X-Forwarded-For`, `X-Forwarded-Proto` | Cho API biết tên miền khách gõ, IP thật, và khách vào bằng `https` ([[Forwarded headers]]) |
| `proxy_set_header X-Request-ID` + `add_header X-Request-ID ... always` | Dòng đầu **gửi** mã request vào API (API ghi vào log của nó). Dòng sau **trả** mã đó về trình duyệt ở mọi phản hồi; thiếu `always` thì Nginx chỉ thêm header cho mã 2xx/3xx, đúng những lúc lỗi khách lại không có mã **[Chính thức]** ([add_header](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header)). [Đã chạy] trên `nginx:1.30` với API không chạy: `502 Bad Gateway` kèm `X-Request-ID: c27fad62...`, và log Nginx có cùng `rid=c27fad62...`. Lưu ý: khối `location` nào tự có `add_header` thì không thừa hưởng dòng này nữa, giống `proxy_set_header` |
| `location /api/v1/ai/ask-stream` | Chat AI trả từng phần (SSE): tắt gom dữ liệu (`proxy_buffering off`) và cho chờ 300 giây |
| `location /api/`, `/health/` | Chuyển vào API, **giữ nguyên** đường dẫn vì `proxy_pass` không có phần đường dẫn phía sau **[Chính thức]** ([proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass)). `/health/` công khai chỉ trả `{"status":"ready"}`, không lộ chi tiết, nên dịch vụ giám sát bên ngoài gọi được ([[Lab 6 - Bật chat AI trên VPS\|Lab 6]]) |
| `location /` | Mọi thứ khác vào container `web`. SPA fallback và cache nằm trong `web.conf` của image `web` ([[Bài 10 - CI với GitHub Actions và GHCR#Phần 2. Frontend cũng thành một image\|Bài 10]]) |
| `listen [::]:80` | Nghe cả IPv6. VPS tắt hẳn IPv6 mà `nginx -t` báo lỗi dòng này thì xóa dòng |
| Khối `/hubs/` bị chú thích | Ondo-Shop thật có WebSocket (SignalR) ở `/hubs/`. Dự án mẫu không có. Lưu ý trong đó: một `location` tự khai `proxy_set_header` thì **mất** mọi dòng `proxy_set_header` khai ở mức `server`, nên phải ghi lại đủ |

```bash
# VPS · deploy (có sudo)
sudo install -m 644 /tmp/nginx-ondo-shop.conf /etc/nginx/sites-available/ondo-shop
sudo nano /etc/nginx/sites-available/ondo-shop      # sửa server_name
sudo ln -s /etc/nginx/sites-available/ondo-shop /etc/nginx/sites-enabled/ondo-shop
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
curl -fsS -H "Host: shop.example.com" http://127.0.0.1/api/v1/product; echo
```

`nginx -t` lỗi thì **không** reload: Nginx tiếp tục chạy cấu hình cũ. Dòng `curl` cuối gọi qua Nginx ngay trên VPS, giả làm tên miền: thấy `"success":true` là Nginx đã chia đường đúng, trước khi đụng tới DNS.

## Phần 5. HTTPS bằng Certbot

Điều kiện trước: bản ghi A trỏ đúng (`dig +short shop.example.com`), cổng 80 mở, Nginx đang phục vụ `server_name` đó.

Certbot cài bằng **snap** (một kiểu gói khác `apt`, tự cập nhật) vì đó là cách nhóm phát triển Certbot khuyên dùng: bản trong `apt` của Ubuntu thường cũ hơn.

```bash
sudo snap install --classic certbot
sudo ln -s /snap/bin/certbot /usr/bin/certbot
sudo certbot --nginx -d shop.example.com
sudo certbot renew --dry-run
```

**[Chính thức]** ([Certbot: Nginx on Ubuntu](https://certbot.eff.org/instructions?ws=nginx&os=snap)). Certbot thêm khối `listen 443 ssl`, đường dẫn chứng chỉ và chuyển hướng 80 → 443 **vào chính file** `/etc/nginx/sites-available/ondo-shop`. Gia hạn chạy tự động bằng timer; `--dry-run` chứng minh nó sẽ chạy được.

> [!tip] Sau Certbot, bản nào là bản đúng?
> Bản **trên VPS** (đã có phần HTTPS). Từ nay sửa cấu hình thì sửa bản trên VPS, `sudo nginx -t`, reload, rồi chép bản mới về máy (`scp deploy@IP_VPS:/etc/nginx/sites-available/ondo-shop .`) và lưu vào repo hoặc [[Sổ vận hành mẫu|sổ vận hành]]. Đừng `scp` lại bản trong `ondo-shop-mau` lên đè: mất phần HTTPS. Mất VPS thì làm lại theo [[Dựng lại VPS từ đầu]].

> [!warning] Đừng thử đi thử lại khi lỗi
> Let's Encrypt có **giới hạn số lần** xin. Lỗi thì đọc thông báo, sửa DNS/cổng 80, thử bằng `--dry-run` hoặc `--staging` trước khi xin thật lần nữa **[Chính thức]** ([Rate limits](https://letsencrypt.org/docs/rate-limits/)).

## Phần 6. Kiểm tra theo luồng nghiệp vụ

`docker compose ps` thấy `Up` **không** phải bằng chứng deploy thành công. Kiểm tra từ ngoài vào, mỗi dòng một tầng:

```powershell
# Máy cá nhân · PowerShell
Resolve-DnsName shop.example.com -Type A
curl.exe -sI http://shop.example.com | Select-String "HTTP/|Location"     # 301 sang https
curl.exe -sI https://shop.example.com | Select-String "HTTP/"              # 200, index.html từ web
curl.exe -s "https://shop.example.com/api/v1/product?pageSize=1"            # "success":true
curl.exe -s https://shop.example.com/health/ready                           # {"status":"ready"}
```

Rồi trên trình duyệt: tải trang chủ → **Đăng nhập** bằng `ADMIN_EMAIL` và mật khẩu đã đặt → thêm một sản phẩm → F5 vẫn còn đăng nhập (cookie `Secure` giờ lưu được vì đã có HTTPS, [[Bài 5 - DNS, HTTPS và reverse proxy#Phần 6. Vì sao đăng nhập chỉ chạy sau khi có HTTPS|Bài 5]]) → mở thẳng một đường dẫn lạ (`/abc`): vẫn ra trang chủ, không 404.

Cuối cùng xem IP thật của bạn trong log API:

```bash
docker compose logs api --tail 5 | grep rid=
```

Thấy `from <IP nhà bạn> (https)`: `KnownProxy` đúng. Thấy `from 172.30.70.1 (http)`: biến chưa vào được container, xem lại hộp "Một biến trong `.env` vào được container bằng cách nào?".

### Một chỗ hỏng mà không biết chặng nào: so hai lần gọi

Gọi **cùng một đường dẫn** hai lần: một lần thẳng vào API trong VPS (bỏ qua DNS, TLS, Nginx), một lần qua tên miền như khách. Chỗ hai kết quả bắt đầu khác nhau là chặng hỏng.

```bash
# VPS · deploy
curl -s -D - -o /dev/null "http://127.0.0.1:8080/api/v1/product?pageSize=1" | grep -iE '^HTTP|content-type|x-app-version|x-request-id'
```
```powershell
# Máy cá nhân · PowerShell
curl.exe -s -D - -o NUL "https://shop.example.com/api/v1/product?pageSize=1" | Select-String -Pattern '^HTTP|content-type|x-app-version|x-request-id'
```

`-D - -o ...` gửi `GET` thật, chỉ in phần header. **Đừng** dùng `curl -I` cho API: `-I` gửi `HEAD`, mà endpoint chỉ khai báo `GET` thì trả `405 Method Not Allowed` [Đã chạy], dễ tưởng nhầm là lỗi.

| Thẳng vào API | Qua tên miền | Chặng hỏng |
|---|---|---|
| `200`, `application/json` | `200`, `application/json`, có `X-App-Version` | Không phải server. Xem trình duyệt: cookie ([[Bài 5 - DNS, HTTPS và reverse proxy#Phần 6. Vì sao đăng nhập chỉ chạy sau khi có HTTPS\|Bài 5]]), cache, frontend gọi sai địa chỉ |
| `200`, `application/json` | `200`, **`text/html`**, **không** có `X-App-Version` | Nginx đưa `/api` vào `web`, và `web` trả `index.html` (SPA fallback). Thiếu hoặc sai `location /api/`, hoặc Nginx đang dùng một file cấu hình khác: `sudo nginx -T \| grep -nE 'server_name\|location'` |
| `200` | `404` **có** `X-App-Version` | API nhận nhưng sai đường dẫn: `proxy_pass` có `/` ở cuối (Quiz 3) |
| `200` | `404` hoặc trang lạ, **không** có `X-App-Version` | Nginx tự trả lời: một `server` khác nhận request (`server_name` sai) |
| `200` | `502` | Nginx không tới được API: sai cổng trong `upstream` hoặc `proxy_pass` |
| `200` | Lỗi TLS, không kết nối được | DNS, chứng chỉ, firewall: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố#Phần 2. Chẩn đoán theo tầng\|Bài 15 Phần 2]] |
| `500` hoặc `503` | Cùng mã | Lỗi trong API hoặc DB: tìm `rid` trong log API |
| Không trả lời | `502` | Container `api` không chạy: `docker compose ps -a` |

[Đã chạy 16/12/2026] trên bản sao lab: gọi thẳng API ra `200`, `application/json; charset=utf-8`, có `X-App-Version`. Gửi cùng đường dẫn vào container `web` (giống thiếu `location /api/`) ra `200`, `Content-Type: text/html`, thân bắt đầu bằng `<!doctype html>`, **không** có `X-App-Version`. Đường `/api/v1/khongco` qua Nginx ra `404` **có** `X-App-Version`: API đã trả lời.

Thêm một dấu hiệu: `X-Request-ID` dạng `0HNQR711V7I3Q:00000001` là mã ASP.NET tự đặt, nghĩa là request **không** đi qua Nginx. Dạng 32 ký tự hex (`cee7986a...`) là mã của Nginx.

## Tóm tắt nhớ nhanh

- VPS không có source: chỉ `compose.yaml`, `init-db.sh` (`scp` một lần), `.env` (tạo trên VPS) và image kéo từ GHCR theo digest.
- `.env` tạo trên VPS, quyền 600, chứa digest + bí mật. Biến chỉ vào container khi `compose.yaml` có dòng `${TEN}` tương ứng.
- `pull` → DB healthy → migrate mã 0 → admin một lần → api + web → chờ ready → label khớp SHA → mới tới Nginx.
- Nginx host: TLS + chia `/api`, `/health` → 8080 và `/` → 8081. SPA fallback nằm trong image `web`.
- Sau Certbot, bản cấu hình Nginx đúng là bản trên VPS; chép về để lưu.
- Certbot sau khi DNS + cổng 80 đúng; luôn `renew --dry-run`.
- Bằng chứng thật là luồng nghiệp vụ, không phải `Up`.

## Nguồn chính nên đọc
- [Nginx: proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass): đọc kỹ đoạn "with URI / without URI".
- [Certbot instructions](https://certbot.eff.org/instructions?ws=nginx&os=snap): chọn đúng hệ điều hành của VPS.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra từ trong ra ngoài: `curl -fsS http://127.0.0.1:8080/health/ready` trên VPS → `sudo nginx -t` → `curl -H "Host: TEN_MIEN" http://127.0.0.1/api/v1/product` trên VPS → `curl.exe -I https://TEN_MIEN` từ máy bạn. Dừng ở bước đầu tiên sai; lỗi Nginx xem `sudo tail -n 30 /var/log/nginx/error.log`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. `curl http://127.0.0.1:8080/health/ready` trên VPS trả 503. Bước nào nên làm **tiếp**?
> - A. Cấu hình Nginx và xin chứng chỉ HTTPS
> - B. Xem log migrate và quyền của `ondo_app`
> - C. Sửa bản ghi DNS trỏ sang IP khác
> - D. Mở cổng 8080 trên UFW cho Internet
>
> > [!success]- Đáp án: B
> > Ready lỗi là vấn đề phụ thuộc DB. Các tầng ngoài (Nginx, DNS) chưa liên quan khi kiểm tra nội bộ còn đỏ.

> [!question] 2. `docker compose pull` trên VPS báo `denied` hoặc `unauthorized`. Nghi đầu tiên?
> - A. Image chưa được build bằng Dockerfile đúng
> - B. PostgreSQL chưa chạy nên Compose từ chối pull
> - C. Cổng 443 của VPS đang bị firewall chặn lại
> - D. VPS chưa đăng nhập GHCR hoặc token thiếu quyền
>
> > [!success]- Đáp án: D
> > Image GHCR mới tạo là riêng tư. Cần `docker login ghcr.io` bằng token có `read:packages`.

> [!question] 3. Bạn viết `proxy_pass http://ondo_api/;` (có `/` cuối) trong `location /api/`. Request `/api/v1/product` tới API thành gì?
> - A. `/api/v1/product`, không đổi gì
> - B. `/api/api/v1/product`, bị lặp
> - C. `/v1/product`, mất tiền tố `/api/`
> - D. `/`, mất toàn bộ đường dẫn
>
> > [!success]- Đáp án: C
> > Có URI trong `proxy_pass` thì phần khớp `location` bị thay bằng URI đó. Bỏ `/` cuối để giữ nguyên đường dẫn.

> [!question] 4. Certbot báo lỗi xác minh HTTP-01. DNS đúng. Nghi đầu tiên?
> - A. API chưa trả 200 cho `/api/v1/product`
> - B. Image `web` chưa kéo về đúng digest
> - C. Mật khẩu admin trong `.env` chưa đủ dài
> - D. Cổng 80 bị chặn ở firewall nhà cung cấp
>
> > [!success]- Đáp án: D
> > HTTP-01 cần cổng 80 tới được Nginx. Ba đáp án còn lại không nằm trên đường xác minh.

> [!question] 5. Mở thẳng `https://shop.example.com/san-pham/12` trả 404 nhưng bấm từ trang chủ thì được. Sửa ở đâu?
> - A. `web.conf` trong image `web`, rồi build image mới
> - B. Thêm bản ghi DNS riêng cho đường dẫn `/san-pham/12`
> - C. Thêm một controller `/san-pham` vào trong API
> - D. Xin thêm chứng chỉ riêng cho đường dẫn đó
>
> > [!success]- Đáp án: A
> > SPA fallback (`try_files ... /index.html`) nằm trong image `web`. Sửa `web.conf`, merge, CI đẩy image mới. Ở bài này bạn deploy tay: đổi `WEB_IMAGE` trong `.env` thành digest mới, `docker compose pull web`, `docker compose up -d --no-deps web`. Từ Bài 12 pipeline làm việc đó.

> [!question] 6. Bạn thêm `MY_FLAG=on` vào `.env` trên VPS rồi `docker compose up -d api`. App không thấy giá trị. Vì sao?
> - A. Phải khởi động lại cả VPS mới có tác dụng
> - B. `compose.yaml` không có dòng nào dùng `${MY_FLAG}`
> - C. `.env` phải có quyền 644 thì Compose mới đọc
> - D. Biến môi trường chỉ đọc được lúc build image
>
> > [!success]- Đáp án: B
> > `.env` chỉ dùng để thay `${...}` trong `compose.yaml`. Thêm `My__Flag: ${MY_FLAG}` vào `environment` của `api` (hoặc khối `x-api-env`).

## Thực hành

Phần thực hành chính là [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]].

### Bài tập 1: Đọc cấu hình bằng mắt
Không nhìn bài, giải thích từng `location` trong Phần 4 cho một người chưa biết Nginx. Ghi lại thứ sẽ hỏng nếu xóa mỗi khối.

### Bài tập 2: So Nginx của lab với Nginx của VPS
Mở `ondo-shop-mau/deploy/lab-proxy.conf` (Nginx của service `proxy` ở Lab 1) cạnh `deploy/vps/nginx-ondo-shop.conf`. Ghi ra mọi chỗ khác nhau và giải thích vì sao.

> [!success]- Đối chiếu
> - Lab chuyển tới `api:8080` và `web:80`: Nginx lab nằm **trong** mạng Docker, gọi container bằng tên service và **cổng bên trong** container. `web` nghe cổng 80 bên trong; 8081 chỉ là cổng publish ra host. Ghi `web:8081` sẽ nhận 502.
> - VPS chuyển tới `127.0.0.1:8080` và `127.0.0.1:8081`: Nginx nằm **trên host**, chỉ thấy các cổng đã publish ra `127.0.0.1`.
> - Vì vậy `KnownProxy` khác nhau: lab là IP container `proxy` (`172.30.71.10`), VPS là gateway `172.30.70.1`.
> - Lab không có `server_name` thật, không HTTPS, không `upstream`/`keepalive` (lab không cần tối ưu).

> [!example]- Tự thử trên lab: ghi sai cổng của `web`
> Muốn thấy 502 tận mắt: chép `lab-proxy.conf` ra một file khác, đổi `web:80` thành `web:8081`, chạy thêm một Nginx dùng file đó trong mạng lab:
> ```powershell
> docker run --rm -d --name thu-502 --network ondo-lab_appnet -p 127.0.0.1:8099:80 -v "${PWD}/thu.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.30-alpine
> curl.exe -s -o NUL -w "%{http_code}`n" http://localhost:8099/
> docker rm -f thu-502
> ```
> Tạo `thu.conf` ở thư mục đang đứng trước khi chạy. Kết quả [Đã chạy]: `502`. Đổi lại `web:80` thì `200`.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Kể đúng thứ tự deploy từ `docker login ghcr.io` đến kiểm tra trình duyệt, kể cả bước `admin`.
> - [ ] Giải thích đường đi của một biến từ `.env` vào app.
> - [ ] Giải thích được `proxy_pass` có và không có URI.
> - [ ] Biết điều kiện trước khi chạy Certbot, và sau Certbot thì lưu bản cấu hình nào.
> - [ ] Khi API qua tên miền lỗi, dùng "so hai lần gọi" để chỉ ra chặng hỏng, và nhận ra `/api` trả `text/html` là dấu hiệu Nginx đưa nhầm vào `web`.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** VPS không có mã nguồn; `.env` tạo trên VPS; thứ tự deploy; Nginx trên host chia `/api` và `/`; Certbot; kiểm bằng luồng nghiệp vụ.
> - **Giải thích được:** `proxy_pass` có và không có URI khác nhau thế nào.
> - **Làm được:** kể thứ tự deploy từ `docker login ghcr.io` tới kiểm tra trình duyệt, kể cả bước `admin`, không nhìn bài.
> - **Sửa được:** `/api` trả `text/html` (Nginx đưa nhầm vào `web`) bằng cách so hai lần gọi; hai ca nghiệm thu và HTTPS không gia hạn được (ca 13) ở [[Diễn tập sự cố và tự đánh giá - Chặng 4|Diễn tập Chặng 4]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** biết điều kiện trước khi chạy Certbot, và sau Certbot thì lưu bản cấu hình nào.

## Liên quan
- Bài trước: [[Bài 10 - CI với GitHub Actions và GHCR]] · Thực hành: [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]] · Tiếp theo: [[Bài 12 - CD tự động qua SSH]]
- Khái niệm: [[Reverse proxy]] · [[TLS và HTTPS]] · [[Registry]] · [[Tag và digest]] · [[Liveness và readiness]]
- [[00 - Mục lục]]
