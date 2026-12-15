---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 11: Deploy lần đầu từ registry với Nginx và HTTPS

> [!abstract] Mục tiêu bài
> Đưa Ondo-Shop lên VPS mà **không chép file nào**: VPS đăng nhập GHCR, kéo đúng hai image `api` và `web` theo digest mà CI đã tạo ở [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]], chạy DB → migration → API → web, cấu hình Nginx trên host, xin chứng chỉ HTTPS, rồi **kiểm tra theo luồng nghiệp vụ**. Bạn tự gõ các lệnh này **một lần** để thấy từng pha; từ [[Bài 12 - CD tự động qua SSH|Bài 12]] pipeline làm thay.
> **Thời gian:** khoảng 90 phút đọc · **Cần:** [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]], VPS đã chuẩn bị theo [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Vì sao VPS chạy image theo digest chứ không theo tag?
> 2. Job `publish` chỉ chạy khi nào? Vì sao?
> 3. Image `web` chứa gì, và ai lo SPA fallback?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Cấu hình Nginx và lệnh Certbot theo tài liệu chính thức được dẫn link; **chưa chạy trên VPS thật** lúc soạn. Làm cùng [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]], ghi lại mọi chỗ khác.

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
      N -->|"/api · /hubs → 127.0.0.1:8080"| A["api (container)"]
      A -->|"db:5432"| D["db (container)"]
      D --> V[("volume pgdata")]
    end
```

| Thành phần | Chạy ở đâu | Đến từ đâu | Ai khởi động lại khi reboot |
|---|---|---|---|
| Nginx host | systemd | `apt` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu\|Bài 6]]) | `systemctl enable nginx` |
| `web` | Container | GHCR, theo digest | Docker + `restart: unless-stopped` |
| `api`, `migrate` | Container (cùng image) | GHCR, theo digest | Docker |
| `db` | Container | `pgvector/pgvector:pg17` | Docker |
| Chứng chỉ | `/etc/letsencrypt` | Certbot | Timer của Certbot gia hạn |

Nginx chạy trên **host** chứ không trong container: Certbot plugin Nginx sửa được cấu hình trực tiếp, và lỗi của Compose không làm mất cổng 443.

## Phần 2. Thư mục chạy trên VPS

Trên VPS **không có source**, chỉ có thư mục chạy `/opt/ondo-shop/run/`:

| File | Đến từ đâu | Ghi chú |
|---|---|---|
| `compose.yaml` | Bạn tạo (nội dung bên dưới) | Không bí mật |
| `init-db.sh` | [[Bài 8 - Database, migration và seed#Phần 1. Hai tài khoản database\|Bài 8]] | Không bí mật |
| `.env` | **Tạo trực tiếp trên VPS** | Quyền 600, không qua Git |

Hai file đầu ngắn, tạo bằng `nano` trên VPS (dán nội dung). [[Bài 12 - CD tự động qua SSH|Bài 12]] sẽ để pipeline cập nhật chúng.

`compose.yaml`, phần khác so với [[Bài 3 - Docker Compose và vòng đời container#Phần 3. Đọc `compose.yaml` của Ondo-Shop|Bài 3]]:

```yaml
services:
  api:
    image: ${API_IMAGE:?Set API_IMAGE}      # không còn khối build:
    # ... environment, depends_on như Bài 3
    ports: ["127.0.0.1:8080:8080"]

  migrate:
    image: ${API_IMAGE:?Set API_IMAGE}
    # ... như Bài 3

  web:
    image: ${WEB_IMAGE:?Set WEB_IMAGE}
    restart: unless-stopped
    ports: ["127.0.0.1:8081:80"]
    logging: *logs

networks:
  appnet:
    ipam:
      config:
        - subnet: 172.30.70.0/24            # gateway 172.30.70.1 cho KnownProxy (Bài 7)
```

`.env` trên VPS:

```bash
# VPS · deploy
cd /opt/ondo-shop/run
umask 077
nano .env
ls -l .env           # -rw------- deploy deploy
```

```text
API_IMAGE=ghcr.io/owner/ondo-shop-api@sha256:DIGEST_API_TU_LAB_2
WEB_IMAGE=ghcr.io/owner/ondo-shop-web@sha256:DIGEST_WEB_TU_LAB_2
POSTGRES_PASSWORD=...
APP_DB_PASSWORD=...
JWT_KEY=...
ALLOWED_HOSTS=shop.example.com
```

Sinh mật khẩu: `openssl rand -hex 32`. JWT key ổn định qua mọi lần deploy.

## Phần 3. Kéo image và khởi động đúng thứ tự

VPS đăng nhập GHCR một lần bằng token **chỉ `read:packages`** ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 7. VPS kéo image riêng tư từ GHCR|Bài 6]]). Sau đó:

```bash
docker compose config --quiet
docker compose pull api web               # kéo đúng digest trong .env
docker compose up -d --wait db
docker compose run --rm migrate           # exit 0 mới đi tiếp
docker compose up -d --no-deps api web
docker compose ps
curl -fsS http://127.0.0.1:8080/health/ready
curl -fsSI http://127.0.0.1:8081/ | head -n 1
docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$(docker compose ps -q api)"
```

- Đây chính là chuỗi của [[Bài 3 - Docker Compose và vòng đời container|Bài 3]], chỉ thay `build` bằng `pull`.
- Dòng cuối phải in **đúng SHA commit** đã sinh ra image ở Lab 2.
- Kiểm tra **từ trong VPS** trước. Nếu `127.0.0.1:8080` và `8081` chưa trả đúng thì Nginx, DNS hay HTTPS đều chưa liên quan.

## Phần 4. Cấu hình Nginx trên host

`/etc/nginx/sites-available/ondo-shop`:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

upstream ondo_api { server 127.0.0.1:8080; keepalive 16; }
upstream ondo_web { server 127.0.0.1:8081; keepalive 8; }

server {
    listen 80;
    listen [::]:80;
    server_name shop.example.com;
    client_max_body_size 10m;

    location /api/ {
        proxy_pass http://ondo_api;              # không có URI → giữ nguyên /api/...
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
        proxy_buffering off;                     # cho SSE AskStream
        proxy_read_timeout 300s;
    }

    location /hubs/ {
        proxy_pass http://ondo_api;
        proxy_http_version 1.1;                  # bắt buộc cho WebSocket
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;
    }

    location / {
        proxy_pass http://ondo_web;              # web tự lo SPA fallback và cache
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
    }
}
```

| Khối | Vì sao |
|---|---|
| `proxy_pass` **không** có URI | Nginx chuyển nguyên `/api/v1/product`; thêm `/` cuối sẽ đổi cách ghép đường dẫn **[Chính thức]** ([proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass)) |
| `Upgrade` + `Connection` | WebSocket cho SignalR **[Chính thức]** ([Nginx WebSocket proxying](https://nginx.org/en/docs/http/websocket.html)) |
| `proxy_http_version 1.1` | Bản Nginx trên Ubuntu 24.04 mặc định HTTP/1.0 tới upstream; chỉ từ 1.29.7 mới mặc định 1.1 |
| `proxy_buffering off` | Luồng SSE trả từng phần, không đợi gom đủ |
| `location /` → `ondo_web` | `try_files ... /index.html` và cache `/assets/` nằm trong `web.conf` của image `web` ([[Bài 10 - CI với GitHub Actions và GHCR#Phần 2. Frontend cũng thành một image\|Bài 10]]) |

Nginx host chỉ làm ba việc: kết thúc TLS, chọn website theo `server_name`, chia đường giữa `api` và `web`.

```bash
sudo ln -s /etc/nginx/sites-available/ondo-shop /etc/nginx/sites-enabled/ondo-shop
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

`nginx -t` lỗi thì **không** reload: Nginx tiếp tục chạy cấu hình cũ.

## Phần 5. HTTPS bằng Certbot

Điều kiện trước: bản ghi A trỏ đúng (`dig +short shop.example.com`), cổng 80 mở, Nginx đang phục vụ `server_name` đó.

```bash
sudo snap install --classic certbot
sudo ln -s /snap/bin/certbot /usr/bin/certbot
sudo certbot --nginx -d shop.example.com
sudo certbot renew --dry-run
```

**[Chính thức]** ([Certbot: Nginx on Ubuntu](https://certbot.eff.org/instructions?ws=nginx&os=snap)). Certbot thêm khối `listen 443 ssl`, đường dẫn chứng chỉ và chuyển hướng 80 → 443. Gia hạn chạy tự động bằng timer; `--dry-run` chứng minh nó sẽ chạy được.

> [!warning] Đừng thử đi thử lại khi lỗi
> Let's Encrypt có **giới hạn số lần** xin. Lỗi thì đọc thông báo, sửa DNS/cổng 80, thử bằng `--dry-run` hoặc `--staging` trước khi xin thật lần nữa **[Chính thức]** ([Rate limits](https://letsencrypt.org/docs/rate-limits/)).

## Phần 6. Kiểm tra theo luồng nghiệp vụ

`docker compose ps` thấy `Up` **không** phải bằng chứng deploy thành công. Kiểm tra từ ngoài vào, mỗi dòng một tầng:

```powershell
# Máy cá nhân · PowerShell
Resolve-DnsName shop.example.com -Type A
curl.exe -I http://shop.example.com                    # 301 sang https
curl.exe -I https://shop.example.com                   # 200, index.html từ web
curl.exe -s "https://shop.example.com/api/v1/product?Paginator.PageSize=1"
```

Rồi trên trình duyệt: tải trang chủ → danh sách sản phẩm → đăng nhập admin bootstrap → mở chat (DevTools: request `/hubs/chat` trả `101 Switching Protocols`) → F5 ở một route con.

> [!tip] Có nên công khai `/health/ready`?
> Cấu hình mẫu chỉ chuyển `/api/` và `/hubs/` tới API, nên `/health/*` gọi từ ngoài sẽ rơi vào `web` và nhận `index.html`, không phải JSON health. Giám sát bên ngoài gọi `/api/...` thật, hoặc bạn thêm một `location` riêng giới hạn IP.

## Tóm tắt nhớ nhanh

- VPS không có source, không nhận file chép tay: chỉ `compose.yaml`, `init-db.sh`, `.env` và image kéo từ GHCR theo digest.
- `.env` tạo trên VPS, quyền 600, chứa digest + bí mật.
- `pull` → DB healthy → migrate exit 0 → api + web → curl loopback → label khớp SHA → mới tới Nginx.
- Nginx host: TLS + chia `/api`, `/hubs` → 8080 và `/` → 8081. SPA fallback nằm trong image `web`.
- Certbot sau khi DNS + cổng 80 đúng; luôn `renew --dry-run`.
- Bằng chứng thật là luồng nghiệp vụ, không phải `Up`.

## Nguồn chính nên đọc
- [Nginx: proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass): đọc kỹ đoạn "with URI / without URI".
- [Certbot instructions](https://certbot.eff.org/instructions?ws=nginx&os=snap): chọn đúng hệ điều hành của VPS.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra theo thứ tự: `sudo nginx -t`; `curl.exe -I https://TEN_MIEN` từ máy bạn; `curl -fsS http://127.0.0.1:8080/health/ready` trên VPS; 30 dòng cuối `sudo tail -n 30 /var/log/nginx/error.log`. Dừng ở bước đầu tiên sai.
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
> - C. JWT key trong `.env` chưa đủ dài
> - D. Cổng 80 bị chặn ở firewall nhà cung cấp
>
> > [!success]- Đáp án: D
> > HTTP-01 cần cổng 80 tới được Nginx. Ba đáp án còn lại không nằm trên đường xác minh.

> [!question] 5. Mở thẳng `https://shop.example.com/orders/12` trả 404 nhưng bấm từ trang chủ thì được. Sửa ở đâu?
> - A. `web.conf` trong image `web`, rồi build image mới
> - B. Thêm bản ghi DNS riêng cho đường dẫn `/orders`
> - C. Thêm một controller `/orders` vào trong API
> - D. Xin thêm chứng chỉ riêng cho đường dẫn đó
>
> > [!success]- Đáp án: A
> > SPA fallback (`try_files ... /index.html`) nằm trong image `web`. Sửa, merge, CI đẩy image mới, rồi deploy digest mới.

## Thực hành

Phần thực hành chính là [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]].

### Bài tập 1: Đọc cấu hình bằng mắt
Không nhìn bài, giải thích từng `location` trong Phần 4 cho một người chưa biết Nginx. Ghi lại thứ sẽ hỏng nếu xóa mỗi khối.

### Bài tập 2: Diễn tập trên máy
Dùng compose của [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2 Mốc 5]], chạy thêm một container Nginx trên máy với cấu hình Phần 4 (đổi `127.0.0.1` thành tên service `api`/`web`, `listen 8088`). Mở `http://127.0.0.1:8088`.

> [!success]- Kết quả mong đợi
> Giao diện tải được **và** danh sách sản phẩm hiện ra, vì giờ `/` và `/api` cùng một origin.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Kể đúng thứ tự deploy từ `docker login ghcr.io` đến kiểm tra trình duyệt.
> - [ ] Giải thích được `proxy_pass` có và không có URI.
> - [ ] Biết điều kiện trước khi chạy Certbot.

## Liên quan
- Bài trước: [[Bài 10 - CI với GitHub Actions và GHCR]] · Thực hành: [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]] · Tiếp theo: [[Bài 12 - CD tự động qua SSH]]
- Khái niệm: [[Reverse proxy]] · [[TLS và HTTPS]] · [[Registry]] · [[Tag và digest]] · [[Liveness và readiness]]
- [[00 - Mục lục]]
