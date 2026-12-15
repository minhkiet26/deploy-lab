# Ondo-Shop mẫu

Dự án nhỏ đi kèm khóa học "Từ laptop đến VPS có CI/CD". Nó có **đúng hình dạng deploy** của Ondo-Shop
(API ASP.NET Core .NET 10 + PostgreSQL + frontend tách riêng + AI tùy chọn) nhưng ít tính năng hơn nhiều,
để bạn làm được mọi Lab mà không cần source Ondo-Shop thật.

| Có | Không có (Ondo-Shop thật có) |
|---|---|
| Xem sản phẩm, admin đăng nhập và thêm/sửa/xóa sản phẩm | Đăng ký khách hàng, OTP email, giỏ hàng, đặt hàng |
| Tìm hàng bằng AI (Ollama + Groq, tùy chọn), dạng thường và dạng stream (SSE) | Chat realtime SignalR (`/hubs/chat`) |
| `--migrate`, `--bootstrap-admin`, `--seed-demo`, `/health/live`, `/health/ready` | Upload ảnh lên Cloudinary (ở đây chỉ lưu link ảnh) |
| Test đơn vị + test tích hợp với PostgreSQL thật, CI/CD hoàn chỉnh, script deploy/backup | |

## Cây thư mục

```text
ondo-shop-mau/
├── compose.yaml              ← chạy cả hệ thống trên MÁY CÁ NHÂN (Lab 1–2)
├── .env.example              ← chép thành .env rồi sửa
├── global.json, dotnet-tools.json   ← phiên bản .NET SDK và công cụ dotnet-ef
├── System/
│   ├── MySystem.slnx
│   ├── src/MySystem.API/     ← API: Program.cs, Features/, Data/ (DbContext, Migrations)
│   └── tests/MySystem.Tests/ ← test
├── frontend/                 ← Vite + TypeScript; Dockerfile + web.conf (image "web")
├── deploy/
│   ├── Dockerfile            ← image "api" (build từ GỐC repo)
│   ├── init-db.sh            ← tạo role ondo_app khi database còn trống
│   ├── lab-proxy.conf        ← Nginx đóng vai "Nginx trên VPS" khi chạy lab
│   └── vps/                  ← mọi file dùng TRÊN VPS (Bài 11–15)
└── .github/                  ← workflow CI/CD, Dependabot
```

## Cần cài trên máy

- Docker Desktop (Windows/Mac) hoặc Docker Engine (Linux).
- Chỉ khi muốn sửa code và chạy test ngoài Docker: .NET SDK 10, Node.js 22.
- Windows: nên dùng **PowerShell 7** (`winget install Microsoft.PowerShell`). Mọi lệnh dưới đây chạy được trên PowerShell 7, Bash và zsh.

## Chạy lần đầu (Máy cá nhân, đứng ở thư mục gốc của dự án)

```powershell
Copy-Item .env.example .env       # Bash/zsh: cp .env.example .env
# Mở .env, đặt POSTGRES_PASSWORD, APP_DB_PASSWORD (khác nhau) và ADMIN_PASSWORD (>= 16 ký tự)

docker compose build                      # 1. build image api và web (lần đầu vài phút)
docker compose up -d --wait db            # 2. bật database, chờ tới khi healthy
docker compose run --rm migrate           # 3. tạo bảng. Phải kết thúc với "Database migrations completed."
docker compose run --rm admin             # 4. tạo admin đầu tiên. Xong thì xóa giá trị ADMIN_PASSWORD trong .env
docker compose run --rm seed              # 5. (tùy chọn) thêm 6 sản phẩm demo để có cái mà xem
docker compose up -d --wait api web proxy # 6. bật API, web và proxy
```

Sau mỗi bước 3, 4, 5, kiểm tra mã thoát trước khi đi tiếp:

```powershell
$LASTEXITCODE     # PowerShell. Bash/zsh: echo $?
```

`0` là thành công. Khác `0` thì **dừng**, đọc log ngay phía trên rồi sửa, đừng chạy bước sau.

Mở http://localhost:8000. Đăng nhập bằng `ADMIN_EMAIL` và mật khẩu bạn đã đặt.

> Lần `migrate` đầu tiên có một dòng `fail: ... Failed executing DbCommand ... "__EFMigrationsHistory"`.
> Dòng đó **bình thường**: EF thử đọc bảng lịch sử migration trước khi bảng được tạo. Bằng chứng thật là
> dòng cuối `Database migrations completed.` và mã thoát `0`.

## Kiểm tra nhanh

```powershell
curl.exe -s http://127.0.0.1:8080/health/ready      # {"status":"ready"}
curl.exe -s http://localhost:8000/api/v1/product     # {"success":true,"data":{"items":[...]
docker compose ps
docker compose logs api --tail 20
```

Trên Windows PowerShell, gõ `curl.exe` (không phải `curl`): ở Windows PowerShell 5.1, `curl` là tên khác của `Invoke-WebRequest`, không nhận các cờ của curl thật.

## Cổng trên máy của bạn

| Địa chỉ | Là gì |
|---|---|
| http://localhost:8000 | **Trang đầy đủ**: proxy chia `/api`, `/health` vào API, còn lại vào web |
| http://127.0.0.1:8080 | API trực tiếp (để `curl` kiểm tra) |
| http://127.0.0.1:8081 | Chỉ file tĩnh của frontend (không gọi được API: khác origin) |
| (không có) | PostgreSQL không publish cổng nào: chỉ các container trong mạng `appnet` gọi được `db:5432` |

## Dọn dẹp

```powershell
docker compose down        # xóa container, GIỮ dữ liệu
docker compose down -v     # xóa container VÀ volume: mất database, mất khóa đăng nhập
```

## Bật AI (Lab 6)

Trong `.env`: `COMPOSE_PROFILES=ai`, `AI_ENABLED=true`, rồi:

```powershell
docker compose up -d --wait ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose up -d api          # tạo lại api để nhận AI_ENABLED mới
```

Đăng nhập admin, bấm "Cập nhật chỉ mục AI". Không có `GROQ_API_KEY` và `OLLAMA_CHAT_MODEL` thì trợ lý chỉ
tìm sản phẩm gần nhất mà không viết câu trả lời.

## Chạy test

```powershell
dotnet tool restore
dotnet test --solution System/MySystem.slnx
```

Test tích hợp cần PostgreSQL thật qua biến `TEST_DB_CONNECTION`; thiếu biến thì chúng hiện **skipped**
(không phải passed). CI đặt sẵn biến này.
