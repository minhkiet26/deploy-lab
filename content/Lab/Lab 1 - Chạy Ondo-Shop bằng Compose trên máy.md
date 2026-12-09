---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 1: Chạy Ondo-Shop bằng Compose trên máy

> [!abstract] Bạn sẽ làm gì
> Đóng gói backend Ondo-Shop thành image, chạy cùng PostgreSQL (pgvector) bằng **một lệnh Compose** trên Docker Desktop, gọi được API sản phẩm, và chứng minh dữ liệu **còn** sau khi tạo lại container nhưng **mất** sau `down -v`.
>
> **Học sau:** [[Bài 3 - Docker Compose và vòng đời container|Bài 3]] · **Cần:** Docker Desktop, source `D:\Documents\VNZ\Ondo-Shop` · **Thời gian:** 1–2 buổi

> [!warning] Mức kiểm chứng
> Lab này **chưa được chạy** lúc soạn. Source Ondo-Shop lúc đọc (12/10/2026) còn dùng `EnsureCreated` + seed khi khởi động, nên ở Lab 1 API **tự tạo schema**. [[Bài 8 - Database, migration và seed|Bài 8]] sẽ thay bằng bước migration riêng. Kết quả khác bài thì giữ log lại để đối chiếu.

## Sơ đồ mục tiêu

```mermaid
flowchart LR
    PS["PowerShell trên máy"] -->|"curl 127.0.0.1:8080"| API["container api<br/>MySystem.API"]
    API -->|"db:5432 · mạng ondo-lab_default"| DB["container db<br/>pgvector:pg17"]
    DB --> V[("volume pgdata")]
```

## Mốc 1: Image backend

1. Ở gốc Ondo-Shop, tạo `deploy/Dockerfile` và `.dockerignore` như [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core#Phần 6. Dockerfile cho Ondo-Shop|Bài 1, Phần 6]].
2. Tạo `deploy/appsettings.production-template.json` không chứa bí mật:

```json
{
  "Logging": { "LogLevel": { "Default": "Information", "Microsoft.AspNetCore": "Warning" } },
  "AllowedHosts": "*"
}
```

3. **Máy cá nhân · PowerShell**, ở gốc Ondo-Shop:

```powershell
docker build -f deploy/Dockerfile -t ondo-shop-api:lab1 .
```

> [!success]- Xong mốc 1 khi
> `docker image ls ondo-shop-api` có tag `lab1`, và `docker run --rm --entrypoint ls ondo-shop-api:lab1 /app` **không** có `appsettings.Development.json`.

## Mốc 2: Thư mục chạy riêng, ngoài source

Tạo `C:\lab\ondo-run\` (ngoài vault và ngoài repo). Trong đó:

**`.env`** (chỉ dùng cho lab, không commit):

```text
POSTGRES_PASSWORD=lab_only_pg_2026
JWT_KEY=lab_only_jwt_key_at_least_64_chars_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

**`compose.yaml`**:

```yaml
name: ondo-lab

services:
  db:
    image: pgvector/pgvector:pg17
    environment:
      POSTGRES_DB: ondo_shop
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: [CMD-SHELL, "pg_isready -U postgres -d ondo_shop"]
      interval: 5s
      timeout: 3s
      retries: 30

  api:
    image: ondo-shop-api:lab1
    environment:
      ASPNETCORE_ENVIRONMENT: Development
      ASPNETCORE_HTTP_PORTS: "8080"
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=postgres;Password=${POSTGRES_PASSWORD}
      JwtOption__AccessTokenKey: ${JWT_KEY:?Set JWT_KEY}
      JwtOption__Issuer: ondo-shop
      JwtOption__Audience: ondo-shop-web
    ports: ["127.0.0.1:8080:8080"]
    depends_on:
      db: { condition: service_healthy }

volumes:
  pgdata:
```

> [!info] Vì sao lab dùng `postgres` cho API và môi trường Development?
> Để Lab 1 chỉ tập trung vào Compose. Đây là **lối tắt của lab**, không dùng cho VPS: [[Bài 8 - Database, migration và seed|Bài 8]] tách tài khoản `ondo_app` quyền hẹp và chạy Production. Nếu API đòi thêm cấu hình lúc khởi động (`MailOption__*`...), đọc log lỗi và thêm biến giả tương ứng vào `environment`.

## Mốc 3: Chạy và kiểm tra

```powershell
cd C:\lab\ondo-run
docker compose config --quiet
docker compose up -d --wait db
docker compose up -d api
docker compose ps
docker compose logs --tail=80 api
curl.exe -i "http://127.0.0.1:8080/api/v1/product?Paginator.PageSize=1"
```

> [!success]- Xong mốc 3 khi
> `db` ở trạng thái `healthy`, `api` `Up`. `curl` trả `HTTP/1.1 200` và JSON có `"success":true` cùng `data.items` (có thể là sản phẩm demo do seeder tạo, hoặc mảng rỗng).

> [!tip]- Nếu API thoát ngay
> `docker compose logs api` thường nói rõ: thiếu biến cấu hình, sai tên connection string (phải là `PostgresSql`), hoặc không kết nối được `db`. Sửa `.env`/`compose.yaml` rồi `docker compose up -d api` (không phải `restart`).

## Mốc 4: Chứng minh vòng đời dữ liệu

**Ghi dự đoán trước mỗi bước**, rồi chạy:

```powershell
docker compose exec db psql -U postgres -d ondo_shop -c 'SELECT count(*) FROM "Products";'
docker compose down
docker compose up -d --wait db; docker compose up -d api
docker compose exec db psql -U postgres -d ondo_shop -c 'SELECT count(*) FROM "Products";'
docker volume ls --filter name=ondo-lab
```

Sau đó thử đổi `POSTGRES_PASSWORD` trong `.env`, `docker compose up -d`, xem log API. Giải thích lỗi bằng [[Bài 2 - Cổng, mạng, dữ liệu và bí mật#Lần khởi tạo đầu tiên của PostgreSQL|Bài 2]]. Trả `.env` về giá trị cũ, `up -d` lại.

Cuối cùng, **chỉ khi đã chắc đây là dữ liệu lab**: `docker compose down -v`, rồi `up` lại và đếm `Products`.

> [!success]- Kết quả mong đợi
> Số sản phẩm giữ nguyên sau `down`/`up`. Đổi mật khẩu trong `.env` làm API báo `password authentication failed`. Sau `down -v`, database khởi tạo lại từ đầu.

## Mốc 5: Ghi chép

Tạo `C:\lab\ondo-run\GHI-CHEP.md` trả lời:
1. Image `lab1` nặng bao nhiêu? Chứa những thư mục nào trong `/app`?
2. Lệnh nào tạo lại container API, lệnh nào chỉ khởi động lại?
3. Dữ liệu PostgreSQL nằm ở đâu trên máy? Lệnh nào xóa nó?

> [!todo] Tiêu chí hoàn thành
> - [ ] Một người khác có Docker Desktop chạy được bằng `docker compose up` với `.env` mẫu.
> - [ ] API trả `200` cho `/api/v1/product`.
> - [ ] DB **không** có `ports:`; API chỉ bind `127.0.0.1`.
> - [ ] Không có mật khẩu nào trong Git hay trong image.
> - [ ] Dự đoán đúng kết quả Mốc 4 trước khi chạy.

## Liên quan
- Bài học: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]] · [[Bài 3 - Docker Compose và vòng đời container]]
- Tiếp theo: [[Bài 4 - Từ Render đến VPS]]
- [[00 - Mục lục]]
