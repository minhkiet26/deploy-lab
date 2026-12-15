---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 8: Database, migration và seed

> [!abstract] Mục tiêu bài
> Tách ba việc hay bị trộn vào lúc khởi động app: **tạo schema** ([[Migration]]), **tạo dữ liệu mẫu** (seed), **tạo quản trị viên đầu tiên** (bootstrap). Chia hai tài khoản PostgreSQL theo quyền. Hiểu vì sao `EnsureCreated` không dùng cho production và vì sao rollback code **không** tự rollback schema.
> **Thời gian:** khoảng 70 phút · **Cần:** [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. `/health/live` và `/health/ready` khác nhau thế nào?
> 2. Vì sao phải khai báo `KnownProxies` cho API sau Nginx?
> 3. Biến môi trường nào chứa connection string của Ondo-Shop?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Ondo-Shop khởi động bằng `EnsureCreated()` rồi chạy seeder: tạo bảng nếu chưa có, thêm tài khoản admin `admin/123456` và vài sản phẩm demo. Trên laptop rất tiện. Lên production thì: không có lịch sử migration để nâng cấp schema sau này, tài khoản demo mật khẩu yếu nằm trên Internet, và API phục vụ HTTP đang cầm tài khoản có quyền `DROP TABLE`.

---

## Phần 1. Hai tài khoản database

| Tài khoản | Dùng cho | Quyền |
|---|---|---|
| `postgres` | Khởi tạo, extension, **migration**, backup | Quản trị |
| `ondo_app` | API phục vụ HTTP | `CONNECT`, `USAGE` schema public, `SELECT/INSERT/UPDATE/DELETE` trên bảng ứng dụng, dùng sequence |

API bị khai thác SQL injection thì kẻ tấn công chỉ có quyền của `ondo_app`, không xóa được bảng. Ondo-Shop có đăng ký, OTP, đơn hàng nên `ondo_app` **cần quyền ghi**; quyền chỉ SELECT là không đủ.

Script `init-db.sh` (bind mount vào `/docker-entrypoint-initdb.d/`) tạo role `ondo_app` và cấp **default privileges** cho bảng mà `postgres` tạo **sau đó**. Nhớ [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]: script này chỉ chạy **khi volume trống**.

```bash
#!/bin/bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
     -v app_pw="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE ondo_app LOGIN PASSWORD :'app_pw';
GRANT CONNECT ON DATABASE ondo_shop TO ondo_app;
GRANT USAGE ON SCHEMA public TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO ondo_app;
SQL
```

> [!tip]- Vì sao `-v app_pw=` thay vì ghép chuỗi?
> `:'app_pw'` để psql tự đặt dấu nháy đúng cho giá trị, tránh lỗi khi mật khẩu có ký tự đặc biệt và tránh SQL injection từ chính biến môi trường **[Chính thức]** ([psql: SQL interpolation](https://www.postgresql.org/docs/17/app-psql.html#APP-PSQL-INTERPOLATION)). Dùng mật khẩu dạng hex (`openssl rand -hex 32`) càng ít rắc rối.

## Phần 2. `EnsureCreated` khác migration

| | `EnsureCreated()` | Migrations |
|---|---|---|
| Tạo schema | Theo model hiện tại, một lần | Theo từng bước có tên, có thứ tự |
| Lịch sử | **Không** ghi `__EFMigrationsHistory` | Ghi lại bước nào đã áp dụng |
| Nâng cấp schema sau này | Không làm được | Áp các migration còn thiếu |

Microsoft nói việc chuyển từ `EnsureCreated` sang migrations "không liền mạch", và cách đơn giản nhất là **xóa database rồi tạo lại** bằng migrations **[Chính thức]** ([Create and Drop APIs](https://learn.microsoft.com/en-us/ef/core/managing-schemas/ensure-created)). Đừng thêm `MigrateAsync()` phía sau `EnsureCreated()` rồi coi như đã chuyển xong.

**Đường chính của bộ này:** database VPS **mới**, chưa có dữ liệu cần giữ → chạy migration từ đầu. Nếu bạn có DB cũ tạo bằng `EnsureCreated` và đã có đơn hàng thật: backup, thử restore, so schema thực tế rồi mới thiết kế bước chuyển (baseline). **Không** tự `INSERT` mọi ID migration vào lịch sử cho lệnh chạy xanh.

## Phần 3. Migration là một bước deploy riêng

Microsoft liệt kê các cách áp dụng migration ở production **[Chính thức]** ([Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying)):

| Cách | Khi nào dùng |
|---|---|
| **SQL script** (`--idempotent`) | Cần người duyệt SQL trước khi chạy |
| **Migration bundle** (`dotnet ef migrations bundle`) | Deploy tự động; được khuyến nghị cho pipeline |
| `Migrate()` **khi app khởi động** | "Có thể chấp nhận" cho triển khai đơn giản, nhưng phải cân nhắc kỹ ở production |

Từ EF Core 9, `Migrate()` giữ khóa toàn database nên nhiều bản chạy cùng lúc không còn làm hỏng schema. Dù vậy, gọi lúc khởi động vẫn có hai nhược điểm: migration lỗi thì app không lên, và **app phục vụ HTTP phải giữ quyền DDL**.

Bộ này chọn **một tiến trình migration riêng, cùng image API [Đề xuất]**. Nó giống bundle ở chỗ là một bước tách khỏi API và dùng tài khoản quản trị riêng, nhưng không cần đóng gói thêm một file thực thi. Khi đã quen, bạn có thể chuyển sang bundle. Cách làm: thêm cờ `--migrate` vào `Program.cs`, đặt ngay sau `builder.Build()`:

```csharp
var app = builder.Build();

if (args.Contains("--migrate", StringComparer.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    app.Logger.LogInformation("Database migrations completed.");
    return;   // thoát trước app.Run()
}
```

- **Không** `try/catch` nuốt lỗi rồi trả exit code 0: pipeline sẽ tưởng migration thành công.
- Service `migrate` trong Compose dùng tài khoản `postgres`; service `api` dùng `ondo_app`.
- Thứ tự luôn là: **DB sẵn sàng → migrate (exit 0) → API mới**. Migration lỗi → dừng, không thay API.

## Phần 4. Drift: build xanh chưa chắc schema khớp

Khi đọc source Ondo-Shop (12/10/2026), EF báo **model đã thay đổi so với migration cuối** (cột thừa `UserId1` trong `Orders` và `ProductReviews`). Code compile được, nhưng lịch sử schema lệch model. Kiểm tra trước mỗi lần phát hành:

```powershell
dotnet ef migrations has-pending-model-changes --project System/src/MySystem.Repository --startup-project System/src/MySystem.API
dotnet ef migrations script --idempotent --project System/src/MySystem.Repository --startup-project System/src/MySystem.API --output migration-review.sql
```

Đọc `migration-review.sql`, đặc biệt mọi `DROP COLUMN`. Với DB đã có dữ liệu, cột sắp bỏ có thể chứa quan hệ cần chuyển trước (backfill).

> [!info] Vì sao vẫn dùng image pgvector
> Lịch sử migration của Ondo-Shop từng tạo extension `vector` và cột `vector(768)`, sau đó mới đổi sang JSONB. Chạy migration từ đầu sẽ đi qua bước tạo extension, nên image phải có pgvector **[Chính thức]** ([pgvector](https://github.com/pgvector/pgvector)). Không nâng PostgreSQL major (17 → 18) chỉ bằng đổi tag mà giữ volume cũ: cần dump/restore hoặc `pg_upgrade`.

## Phần 5. Seed và quản trị viên đầu tiên

| Loại | Ví dụ | Production? |
|---|---|---|
| **Dữ liệu tham chiếu** hệ thống cần | Danh mục trạng thái đơn | Có, qua migration hoặc lệnh riêng, chạy lặp không trùng |
| **Dữ liệu demo** | 2 sản phẩm mẫu, `admin/123456` | **Không** |
| **Quản trị viên đầu tiên** | Tài khoản vận hành thật | Một lần, bằng `--bootstrap-admin`, mật khẩu ngẫu nhiên ≥ 16 ký tự |

Sau khi bootstrap thành công, **xóa** `ADMIN_PASSWORD` khỏi `.env`. Lệnh bootstrap không ghi đè hay nâng quyền tài khoản đã có. Database mới trả `data.items: []` là **đúng**, chưa phải lỗi deploy.

## Phần 6. Code, schema, dữ liệu: ba vòng đời

Rollback image API **không** hoàn tác cột đã xóa hay dữ liệu đã đổi. Vì vậy thay đổi schema theo kiểu **mở rộng rồi thu gọn** (expand–contract) **[Đề xuất]**:

1. **Mở rộng:** thêm cột mới nullable; app mới ghi cả hai, app cũ vẫn chạy.
2. **Chuyển dữ liệu:** backfill có kiểm chứng.
3. **Thu gọn:** chỉ xóa cột cũ ở một release **sau**, khi không còn bản nào cần nó.

Như vậy trong khoảng giữa, rollback về bản trước vẫn an toàn với schema hiện tại ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

## Tóm tắt nhớ nhanh

- `postgres` cho migration/backup; `ondo_app` cho API, quyền đọc ghi bảng.
- `EnsureCreated` không có lịch sử, không nâng cấp được. Production dùng migration.
- Migration là bước riêng, thoát với exit code đúng, chạy trước API mới.
- `has-pending-model-changes` + đọc SQL script trước khi phát hành.
- Không seed demo ở production. Bootstrap admin một lần rồi xóa mật khẩu khỏi `.env`.
- Expand–contract để rollback code không vỡ vì schema.

## Nguồn chính nên đọc
- [EF Core: Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying): so sánh SQL script, bundle và runtime migrate.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: chạy `docker compose run --rm migrate` hai lần liền và giải thích vì sao lần hai không làm gì. Đọc file `migration-review.sql` sinh ra và đếm số lệnh `CREATE TABLE`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. DB production tạo bằng `EnsureCreated()`. Giờ bạn thêm migration `AddMaterial` và gọi `MigrateAsync()`. Điều gì dễ xảy ra?
> - A. Chỉ cột `Material` được thêm, mọi thứ ổn
> - B. EF tự đánh dấu các migration cũ là đã chạy
> - C. Lỗi vì EF thử tạo lại bảng đã tồn tại
> - D. PostgreSQL tự bỏ qua lệnh tạo bảng trùng
>
> > [!success]- Đáp án: C
> > Không có `__EFMigrationsHistory`, EF coi như chưa migration nào chạy và thử tạo bảng từ đầu. Cần kế hoạch baseline riêng.

> [!question] 2. Vì sao API phục vụ HTTP không nên dùng tài khoản `postgres`?
> - A. Vì `postgres` không có quyền đọc dữ liệu
> - B. Vì bị khai thác thì kẻ tấn công có quyền DDL
> - C. Vì PostgreSQL giới hạn một kết nối cho `postgres`
> - D. Vì EF Core không kết nối được bằng `postgres`
>
> > [!success]- Đáp án: B
> > Nguyên tắc quyền tối thiểu: tài khoản runtime chỉ đọc ghi dữ liệu, không xóa được bảng.

> [!question] 3. Tiến trình `--migrate` gặp lỗi nhưng code bắt exception, log lỗi và thoát với mã 0. Hậu quả?
> - A. Pipeline vẫn đi tiếp và thay API mới
> - B. Docker tự chạy lại migration lần nữa
> - C. PostgreSQL tự hoàn tác toàn bộ schema
> - D. API mới tự chạy lại migration khi lên
>
> > [!success]- Đáp án: A
> > Mã thoát 0 nghĩa là "thành công" với mọi script và CI. Lỗi phải trả mã khác 0 để dừng pipeline.

> [!question] 4. Release v2 xóa cột `Price`. Bạn rollback API về v1. Chuyện gì xảy ra?
> - A. Cột `Price` tự được tạo lại khi v1 lên
> - B. v1 chạy bình thường vì EF bỏ qua cột thiếu
> - C. Docker khôi phục schema cũ cùng với image
> - D. v1 lỗi khi truy vấn vì cột không còn tồn tại
>
> > [!success]- Đáp án: D
> > Rollback image không đụng schema. Dùng expand–contract để không xóa cột trong cùng release đổi code.

> [!question] 5. `init-db.sh` tạo `ondo_app`. Volume đã có dữ liệu, bạn sửa script để cấp thêm quyền rồi tạo lại container `db`. Quyền mới có được áp dụng?
> - A. Có, vì script chạy mỗi lần container khởi động
> - B. Không, script chỉ chạy khi thư mục dữ liệu trống
> - C. Có, nhưng chỉ với các bảng được tạo sau đó
> - D. Không, vì `ondo_app` bị xóa khi tạo lại container
>
> > [!success]- Đáp án: B
> > Phải cấp quyền bằng tay qua psql (hoặc bằng migration), không dựa vào script init.

## Thực hành

### Bài tập 1: Kiểm tra drift trên source hiện tại
Chạy hai lệnh ở Phần 4 (cần `dotnet tool restore` hoặc cài `dotnet-ef` đúng phiên bản EF của dự án). Ghi kết quả và đếm số lệnh `DROP` trong file SQL.

### Bài tập 2: Migration trên DB thử
Thay `EnsureCreated` + seeder trong startup bằng nhánh `--migrate` (Phần 3). Chạy một PostgreSQL thử:

```powershell
docker run -d --name mig-check -e POSTGRES_PASSWORD=lab_only -p 127.0.0.1:15432:5432 pgvector/pgvector:pg17
$env:ConnectionStrings__PostgresSql = 'Host=127.0.0.1;Port=15432;Database=postgres;Username=postgres;Password=lab_only'
dotnet run --project System/src/MySystem.API -- --migrate
docker exec mig-check psql -U postgres -c 'SELECT "MigrationId" FROM "__EFMigrationsHistory";'
dotnet run --project System/src/MySystem.API -- --migrate
docker rm -f mig-check
Remove-Item Env:ConnectionStrings__PostgresSql
```

Nếu app đòi thêm cấu hình khi khởi động (JWT, Mail), cấp giá trị thử trong phiên này.

> [!success]- Kết quả mong đợi
> Lần chạy đầu áp dụng mọi migration và thoát mã 0. Bảng lịch sử liệt kê đủ migration. Lần chạy thứ hai không làm gì (không còn migration thiếu) và vẫn thoát 0.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Startup không còn `EnsureCreated` hay seed demo ở Production.
> - [ ] `--migrate` chạy hai lần liên tiếp đều thành công.
> - [ ] Giải thích được expand–contract bằng ví dụ thêm cột `Material`.

## Liên quan
- Bài trước: [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]] · Tiếp theo: [[Bài 9 - CI-CD là gì và vì sao cần]]
- Khái niệm: [[Migration]] · [[Rollback]] · [[Liveness và readiness]]
- [[00 - Mục lục]]
