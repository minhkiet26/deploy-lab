---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-17
---

# Bài 8: Database, migration và seed

> [!abstract] Mục tiêu bài
> Tách ba việc hay bị trộn vào lúc khởi động app: **tạo schema** ([[Migration]]), **tạo dữ liệu mẫu** (seed), **tạo quản trị viên đầu tiên** (bootstrap). Chia hai tài khoản PostgreSQL theo quyền. Hiểu vì sao `EnsureCreated` không dùng cho production và vì sao rollback code **không** tự rollback schema.
> **Thời gian:** khoảng 70 phút · **Cần:** [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]], lab của Lab 1 đang chạy, .NET 10 SDK (cho Bài tập 1)

> [!info] Mức kiểm chứng
> Code và lệnh lấy từ dự án mẫu. Các dòng **[Đã chạy]** là kết quả thật trên lab. Phần nói về Ondo-Shop thật (`EnsureCreated`, cột `UserId1`) là ví dụ minh họa lỗi hay gặp.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. `/health/live` và `/health/ready` khác nhau thế nào?
> 2. Vì sao phải khai báo `KnownProxies` cho API sau Nginx?
> 3. `/health/ready` trả 503: bạn tìm nguyên nhân ở đâu?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Ondo-Shop thật từng khởi động bằng `EnsureCreated()` rồi chạy seeder: tạo bảng nếu chưa có, thêm tài khoản admin `admin/123456` và vài sản phẩm demo. Trên laptop rất tiện. Lên production thì: không có lịch sử migration để nâng cấp schema sau này, tài khoản demo mật khẩu yếu nằm trên Internet, và API phục vụ HTTP đang cầm tài khoản có quyền `DROP TABLE`.

Dự án mẫu tách ba việc đó thành ba lệnh chạy một lần (`--migrate`, `--bootstrap-admin`, `--seed-demo`), bạn đã dùng cả ba ở [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]. Bài này giải thích vì sao tách như vậy.

---

## Phần 1. Hai tài khoản database

| Tài khoản | Dùng cho | Quyền |
|---|---|---|
| `postgres` | Khởi tạo, extension, **migration**, backup | Quản trị |
| `ondo_app` | API phục vụ HTTP | `CONNECT`, `USAGE` schema public, `SELECT/INSERT/UPDATE/DELETE` trên bảng ứng dụng, dùng sequence |

API bị khai thác SQL injection thì kẻ tấn công chỉ có quyền của `ondo_app`, không xóa được bảng. Shop có thêm/sửa sản phẩm, tài khoản đăng nhập (Ondo-Shop thật còn có đơn hàng) nên `ondo_app` **cần quyền ghi**; quyền chỉ SELECT là không đủ. Chi tiết: [[PostgreSQL role và quyền]].

Script `deploy/init-db.sh` của dự án mẫu (bind mount vào `/docker-entrypoint-initdb.d/`) tạo role `ondo_app` và cấp **default privileges**: quyền tự động cho những bảng mà `postgres` tạo **sau đó** (tức là các bảng migration sắp tạo). Nhớ [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]: script này chỉ chạy **khi volume trống**, và phải có xuống dòng kiểu Linux (LF).

```bash
#!/bin/bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
     -v app_pw="$APP_DB_PASSWORD" -v db="$POSTGRES_DB" <<'SQL'
CREATE ROLE ondo_app LOGIN PASSWORD :'app_pw';
GRANT CONNECT ON DATABASE :"db" TO ondo_app;
GRANT USAGE ON SCHEMA public TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO ondo_app;
SQL

echo "init-db.sh: role ondo_app created."
```

> [!tip]- Vì sao `-v app_pw=` thay vì ghép chuỗi?
> `:'app_pw'` để psql tự đặt dấu nháy đúng cho giá trị, tránh lỗi khi mật khẩu có ký tự đặc biệt và tránh SQL injection từ chính biến môi trường **[Chính thức]** ([psql: SQL interpolation](https://www.postgresql.org/docs/17/app-psql.html#APP-PSQL-INTERPOLATION)). Dùng mật khẩu chỉ gồm chữ thường và số (`openssl rand -hex 32`) càng ít rắc rối.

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

Bộ này chọn **một tiến trình migration riêng, cùng image API [Đề xuất]**. Nó giống bundle ở chỗ là một bước tách khỏi API và dùng tài khoản quản trị riêng, nhưng không cần đóng gói thêm một file thực thi. Trong `Program.cs` của dự án mẫu, ngay sau `builder.Build()`:

```csharp
if (args.Contains("--migrate", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.MigrateAsync(app);       // thoát, không chạy web server
if (args.Contains("--bootstrap-admin", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.BootstrapAdminAsync(app);
if (args.Contains("--seed-demo", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.SeedDemoAsync(app);
```

Và trong `Infrastructure/StartupCommands.cs`:

```csharp
public static async Task<int> MigrateAsync(WebApplication app)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
    app.Logger.LogInformation("Pending migrations: {Count} {List}", pending.Count, string.Join(", ", pending));
    await db.Database.MigrateAsync();   // KHÔNG try/catch: lỗi phải làm tiến trình thoát mã khác 0
    app.Logger.LogInformation("Database migrations completed.");
    return 0;
}
```

Số trả về từ `Main` thành **mã thoát** (exit code) của tiến trình, cũng là mã thoát của `docker compose run`. Script deploy đọc nó để quyết định đi tiếp hay dừng ([[Exit code và OOM]]).

Trong `compose.yaml`, ba service dùng **cùng image** với `api`, chỉ khác tham số và tài khoản DB:

| Service | `command` | Tài khoản DB | Chạy khi |
|---|---|---|---|
| `migrate` | `--migrate` | `postgres` (có quyền tạo bảng) | Mỗi lần deploy, **trước** khi thay API |
| `admin` | `--bootstrap-admin` | `ondo_app` | Một lần, lúc dựng hệ thống |
| `seed` | `--seed-demo` | `ondo_app` | Chỉ trên lab, **không** ở production |
| `api` | (không có) | `ondo_app` | Luôn chạy |

Ba service đầu có `profiles: [tools]` nên `docker compose up -d` **không** tự chạy chúng; chỉ chạy khi bạn gọi `docker compose run --rm migrate`.

- **Không** `try/catch` nuốt lỗi rồi trả mã 0: pipeline sẽ tưởng migration thành công.
- Thứ tự luôn là: **DB sẵn sàng → migrate (mã 0) → API mới**. Migration lỗi → dừng, không thay API. Script deploy ở [[Bài 12 - CD tự động qua SSH|Bài 12]] làm đúng thứ tự này.

> [!question]- "Migration lỗi giữa chừng thì database còn nguyên không?"
> **Thường là còn, ở mức từng migration.** Hai sự thật cộng lại:
> 1. PostgreSQL cho lệnh đổi schema (`CREATE`, `ALTER`, `DROP`) nằm **trong transaction**: lỗi thì mọi lệnh trước đó trong cùng transaction được hoàn tác. [Đã chạy 16/12/2026] trên `postgres:17`: `BEGIN` → `ADD COLUMN "Sku"` → `CREATE INDEX` trên cột không có (lỗi) → `ROLLBACK`; bảng vẫn chỉ có `Id`, `Name`, không có `Sku`.
> 2. EF Core 10 bọc **mỗi migration** trong một transaction riêng, và chỉ ghi dòng vào `__EFMigrationsHistory` khi migration đó xong **[Chính thức]** ([EF Core 9 breaking changes](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-9.0/breaking-changes), mục "All pending migrations are applied in a single transaction"). [Đã chạy] với lỗi khóa: migration lỗi không có dòng trong lịch sử, lần sau chạy lại từ đầu ([[Migration an toàn trên bảng lớn#1. Vì sao bảng lớn khác|Migration an toàn]]).
>
> Ba trường hợp **không** còn nguyên:
> - **Nhiều migration chờ cùng lúc**: migration 1 xong (đã commit), migration 2 lỗi. Database ở **giữa** hai bản: có thay đổi của 1, không có của 2. Xem `SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY 1;` để biết dừng ở đâu.
> - Migration có câu chạy **ngoài transaction** (`suppressTransaction: true`, `CREATE INDEX CONCURRENTLY`): không có gì để hoàn tác, có thể để lại index `INVALID`.
> - Migration **sửa dữ liệu** rồi commit, và lỗi nằm ở code API mới chứ không ở migration: dữ liệu đã đổi thật. Đây là lúc cần bản backup ngay trước migration ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).
>
> Vì vậy trước khi chạy lại một migration vừa lỗi: đọc log (`Applying migration '...'` cuối cùng là cái nào), xem lịch sử migration, rồi mới thử lại.

## Phần 4. Drift: build xanh chưa chắc schema khớp

**Drift** (lệch) là khi bạn sửa class C# (thêm thuộc tính, đổi kiểu) nhưng **quên** tạo migration tương ứng. Code vẫn build xanh, nhưng database production sẽ không có cột mới, và API lỗi khi truy vấn. Ví dụ thật: khi đọc source Ondo-Shop, EF báo model đã lệch migration cuối vì một cột thừa `UserId1` trong `Orders`.

Hai lệnh kiểm tra trước mỗi lần phát hành. Dự án mẫu khai báo công cụ `dotnet-ef` trong file `dotnet-tools.json` ở gốc repo, nên `dotnet tool restore` cài đúng phiên bản:

```powershell
# Máy cá nhân · PowerShell, thư mục ondo-shop-mau
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project System/src/MySystem.API
dotnet ef migrations script --idempotent --project System/src/MySystem.API --output migration-review.sql
```

| Kết quả `has-pending-model-changes` | Mã thoát | Nghĩa |
|---|---|---|
| `No changes have been made to the model since the last migration.` | 0 | Khớp, an toàn |
| `Changes have been made to the model since the last migration. Add a new migration.` | 1 | Quên tạo migration |

[Đã chạy] Trên dự án mẫu: mã 0, file script có 3 lệnh `CREATE TABLE` (`__EFMigrationsHistory`, `Products`, `Users`). Thêm tạm `public string? Material { get; set; }` vào class `Product` rồi chạy lại: mã **1**. Vì có mã thoát, lệnh này đặt được vào CI ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]) để chặn quên migration.

Đọc `migration-review.sql`, đặc biệt mọi `DROP COLUMN`, `DROP TABLE`, `ALTER COLUMN ... TYPE`. Với DB đã có dữ liệu, cột sắp bỏ có thể chứa dữ liệu cần chuyển trước (backfill).

> [!info] Image PostgreSQL nào: `postgres:17` hay `pgvector`?
> Dự án mẫu lưu vector AI ở cột `real[]` (mảng số thực có sẵn trong PostgreSQL), nên dùng image `postgres:17` chuẩn. Ondo-Shop thật có migration cũ từng tạo extension `vector`; chạy migration từ đầu sẽ đi qua bước đó, nên dự án kiểu này phải dùng image có sẵn extension (`pgvector/pgvector:pg17`) **[Chính thức]** ([pgvector](https://github.com/pgvector/pgvector)). Cách kiểm cho dự án của bạn: tìm `CREATE EXTENSION` hoặc `HasPostgresExtension` trong thư mục Migrations.
>
> Dù image nào: **không** nâng PostgreSQL major (17 → 18) chỉ bằng đổi tag mà giữ volume cũ. Cần dump/restore ([[Xoay vòng bí mật và nâng cấp]]).

## Phần 5. Seed và quản trị viên đầu tiên

| Loại | Ví dụ | Production? |
|---|---|---|
| **Dữ liệu tham chiếu** hệ thống cần | Danh mục trạng thái đơn | Có, qua migration hoặc lệnh riêng, chạy lặp không trùng |
| **Dữ liệu demo** | 6 sản phẩm của `--seed-demo`, `admin/123456` | **Không** |
| **Quản trị viên đầu tiên** | Tài khoản vận hành thật | Một lần, bằng `--bootstrap-admin`, mật khẩu ngẫu nhiên ≥ 16 ký tự |

`--bootstrap-admin` đọc `ADMIN_EMAIL` và `ADMIN_PASSWORD` từ `.env` (qua `Bootstrap__AdminEmail`, `Bootstrap__AdminPassword`), rồi:

| Tình huống | Log | Mã thoát |
|---|---|---|
| Email sai dạng hoặc mật khẩu < 16 ký tự (kể cả **để trống**) | `Bootstrap admin refused: ...` | 2 |
| Đã có một admin | `An admin already exists. Nothing to do.` | 0 |
| Email đã thuộc một tài khoản thường | `User ... already exists and is not an admin. Refusing to promote.` | 3 |
| Tạo mới | `Admin ... created. Now remove ADMIN_PASSWORD from .env.` | 0 |

[Đã chạy] trên lab: lần hai `An admin already exists. Nothing to do.` mã 0; với mật khẩu `short`: `refused` mã 2. Lệnh **không** bao giờ nâng quyền tài khoản đã có, để không biến thành cửa sau.

Sau khi tạo thành công, **xóa** giá trị `ADMIN_PASSWORD` khỏi `.env` (để `ADMIN_PASSWORD=`). Từ đó chạy lại `admin` sẽ báo `refused` mã 2: đúng, vì không còn mật khẩu để dùng. Database production mới trả `data.items: []` là **đúng**, chưa phải lỗi deploy: bạn thêm sản phẩm thật bằng tài khoản admin.

> [!tip]- Quên mật khẩu admin thì sao?
> Dự án mẫu không có chức năng "quên mật khẩu". Cách cứu trên VPS: xóa tài khoản admin bằng `psql` của `postgres`, rồi bootstrap lại với mật khẩu mới.
> ```bash
> docker compose exec db psql -U postgres -d ondo_shop -c "DELETE FROM \"Users\" WHERE \"Role\" = 'Admin';"
> # sửa ADMIN_PASSWORD trong .env, rồi:
> docker compose run --rm admin && echo OK
> # xong lại xóa ADMIN_PASSWORD
> ```
> Ghi lần làm này vào [[Sổ vận hành mẫu|sổ vận hành]]. Dự án thật có đơn hàng gắn với tài khoản thì không xóa được như vậy: cần một lệnh đặt lại mật khẩu riêng.

## Phần 6. Code, schema, dữ liệu: ba vòng đời

Rollback image API **không** hoàn tác cột đã xóa hay dữ liệu đã đổi. Vì vậy thay đổi schema theo kiểu **mở rộng rồi thu gọn** (expand–contract) **[Đề xuất]**:

1. **Mở rộng:** thêm cái mới, không bỏ cái cũ. App mới dùng được cả hai, app cũ vẫn chạy.
2. **Chuyển dữ liệu:** chép dữ liệu cũ sang chỗ mới (backfill), **giữ hai chỗ luôn khớp** suốt thời gian bản cũ còn có thể ghi, rồi kiểm chứng.
3. **Thu gọn:** chỉ xóa cái cũ ở một release **sau**, khi không còn bản nào cần nó.

**Ví dụ:** đổi tên cột `Products.Name` thành `Title`. Làm thẳng trong một release (`RenameColumn`) thì rollback về bản cũ sẽ lỗi ngay, vì bản cũ vẫn `SELECT "Name"`.

### Ai đang ghi, và cột nào là nguồn đúng?

Trong thời gian chuyển, ba bản API có thể lần lượt (hoặc cùng lúc) ghi vào bảng:

- **v1** chỉ biết `Name`. Nó vẫn chạy sau khi migration v2 xong, vì pha `migrate` chạy **trước** pha thay container ([[Bài 12 - CD tự động qua SSH|Bài 12]]). Nó cũng chạy lại sau mỗi lần rollback. v1 không chỉ **thêm** dòng mà còn **sửa** dòng cũ (admin đổi tên sản phẩm).
- **v2** biết cả hai cột.
- **v3** chỉ biết `Title`.

Chưa kể người sửa tay bằng `psql` hay script nhập hàng, không đi qua code app.

**Nguồn đúng** (source of truth) là cột mà **mọi** người ghi đều cập nhật. Nếu chỉ dựa vào code app "ghi cả hai cột" (dual-write), v1 vẫn không biết `Title`: lần v1 đổi tên chỉ đổi `Name`, còn `Title` giữ tên cũ.

> [!danger] Cách hay gặp nhưng sai: chép một lần, rồi "đọc `Title`, null thì đọc `Name`"
> [Đã chạy 17/12/2026, `postgres:17` tạm] Migration v2 thêm `Title` và chép `Title = Name`. v1 vẫn chạy: đổi "Ao thun" thành "Ao thun co tron", thêm "Binh giu nhiet". Migration v3 chép lại `WHERE "Title" IS NULL`.
>
> | Id | Tên đúng | v2 đọc `COALESCE("Title","Name")` | v3 đọc `Title` |
> |---|---|---|---|
> | 1 (cũ, v1 vừa **sửa**) | Ao thun co tron | **Ao thun** | **Ao thun** |
> | 3 (mới, v1 **thêm**) | Binh giu nhiet | Binh giu nhiet | Binh giu nhiet |
>
> `count(*) WHERE "Title" IS NULL` ra **0**, nên trông như đã đủ. Nhưng `count(*) WHERE "Title" IS DISTINCT FROM "Name"` ra **1**. `COALESCE` chỉ thay giá trị NULL; "Ao thun" khác NULL nên tên mới trong `Name` không được chọn **[Chính thức]** ([PostgreSQL: COALESCE](https://www.postgresql.org/docs/17/functions-conditional.html)). Dòng v1 **thêm** thì đúng, dòng v1 **sửa** thì sai, mà mọi kiểm tra "có thiếu dữ liệu không" vẫn xanh.

### Cách làm: để database tự giữ hai cột khớp

**Trigger** là một hàm PostgreSQL chạy **trước** mỗi `INSERT` hay `UPDATE` trên bảng, và được đổi giá trị dòng sắp ghi **[Chính thức]** ([CREATE TRIGGER](https://www.postgresql.org/docs/17/sql-createtrigger.html)). Đặt việc đồng bộ ở đó thì bắt được **mọi** người ghi, kể cả v1 và lệnh `psql` sửa tay. Trong EF Core, migration chèn SQL này bằng `migrationBuilder.Sql(...)` **[Chính thức]** ([Arbitrary changes via raw SQL](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/managing#arbitrary-changes-via-raw-sql)).

| Release | Migration (chạy trước khi thay API) | Code đọc / ghi | Nguồn đúng | Rollback về bản trước |
|---|---|---|---|---|
| v1 (đang chạy) | | `Name` / `Name` | `Name` | |
| v2: mở rộng | **Một transaction:** thêm `Title` (cho phép null) → tạo trigger → backfill mọi dòng lệch → đếm dòng lệch = 0 | `Name` / cả hai | **`Name`**; `Title` là bản sao, trigger giữ khớp | Về v1: an toàn, trigger chép mọi lần v1 thêm, sửa sang `Title` |
| v3: chuyển đọc | Đếm dòng lệch, khác 0 thì **dừng** (mã thoát khác 0); đặt `Title` NOT NULL | `Title` / `Title` (trigger chép sang `Name`) | **`Title`**; `Name` là bản sao | Về v2 hay v1: an toàn, `Name` vẫn khớp |
| v4: thu gọn | Xóa trigger, xóa cột `Name` | `Title` / `Title` | `Title` | Về v3 có; về v2, v1 **không** |

```sql
-- Migration v2 (PostgreSQL). Cả khối trong MỘT transaction: trigger có trước backfill,
-- nên không lần ghi nào của v1 lọt vào giữa hai bước.
BEGIN;
ALTER TABLE "Products" ADD COLUMN "Title" varchar(200) NULL;

CREATE FUNCTION products_dong_bo_ten() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW."Title" := COALESCE(NEW."Title", NEW."Name");   -- v1 thêm dòng: chỉ có Name
    NEW."Name"  := COALESCE(NEW."Name", NEW."Title");   -- v3 thêm dòng: chỉ có Title
  ELSIF NEW."Name" IS DISTINCT FROM OLD."Name" AND NEW."Title" IS NOT DISTINCT FROM OLD."Title" THEN
    NEW."Title" := NEW."Name";                          -- v1 sửa tên
  ELSIF NEW."Title" IS DISTINCT FROM OLD."Title" AND NEW."Name" IS NOT DISTINCT FROM OLD."Name" THEN
    NEW."Name" := NEW."Title";                          -- v3 sửa tên
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER products_dong_bo_ten BEFORE INSERT OR UPDATE ON "Products"
  FOR EACH ROW EXECUTE FUNCTION products_dong_bo_ten();

UPDATE "Products" SET "Title" = "Name" WHERE "Title" IS DISTINCT FROM "Name";   -- backfill
SELECT count(*) AS lech FROM "Products" WHERE "Title" IS DISTINCT FROM "Name";  -- phải là 0
COMMIT;
```

```sql
-- Migration v3: kiểm trước khi chuyển nguồn đúng sang Title
DO $$ DECLARE n int; BEGIN
  SELECT count(*) INTO n FROM "Products" WHERE "Title" IS DISTINCT FROM "Name";
  IF n > 0 THEN RAISE EXCEPTION 'Còn % dòng lệch Name/Title, dừng migration', n; END IF;
END $$;
ALTER TABLE "Products" ALTER COLUMN "Title" SET NOT NULL;
```

Đếm bằng `IS DISTINCT FROM`, không bằng `IS NULL`: câu này bắt cả dòng thiếu lẫn dòng **sai**, và coi hai giá trị NULL là bằng nhau. `Name` vẫn giữ NOT NULL được, vì khi v3 thêm dòng, trigger điền `Name` từ `Title` trước khi PostgreSQL kiểm ràng buộc.

> [!success]- Kết quả [Đã chạy 17/12/2026] trên `postgres:17` tạm: trước, trong và sau migration
> **Trước migration v2** (v1): bảng `"Products"("Id", "Name" NOT NULL)`, hai dòng "Ao thun", "Non la".
> **Sau migration v2:** thêm cột `"Title"`, `UPDATE 2`, `lech = 0`. Rồi lần lượt:
>
> | Bước | Ai ghi | Việc | Đọc ra |
> |---|---|---|---|
> | 2 | v1 (chưa bị thay) | Sửa dòng 1 thành "Ao thun co tron"; thêm "Binh giu nhiet" | `Title` của cả hai dòng tự khớp |
> | 3 | v2 | Thêm "Ba lo"; sửa dòng 2 thành "Non la Hue" (ghi cả hai cột) | v2 đọc `Name`: 4 dòng đúng |
> | 4 | v1 (rollback) | Sửa dòng 4 thành "Ba lo du lich"; thêm "Dep to" | |
> | 5 | Migration v3 | Đếm lệch: 0, qua; `SET NOT NULL` thành công | |
> | 6 | v3 | Sửa dòng 5 thành "Dep to nam" (chỉ `Title`); thêm "Ca phe" (chỉ `Title`) | v3 đọc `Title`: 6 dòng đúng; `Name` cũng khớp |
> | 7 | v1 (rollback lần hai) | Thêm "O du" (chỉ `Name`, `Title` đã NOT NULL); sửa dòng 6 thành "Ca phe sua" | v1 đọc `Name`: 6 dòng đúng |
> | 8 | v3 (deploy lại) | | 7 dòng đúng, `lech = 0` |
> | 9 | Migration v4 | Xóa trigger, hàm, cột `Name`; thêm "Khan quang" | 8 dòng |
>
> Thử ghi sai cố ý (một dòng `Name` = "B", `Title` = "B khac") rồi chạy khối kiểm của v3: `ERROR: Còn 1 dòng lệch Name/Title, dừng migration`, `psql` thoát mã 3. Lệnh `migrate` thoát mã khác 0 thì pipeline dừng, API v3 không lên.

| Rủi ro | Hậu quả | Cách giảm |
|---|---|---|
| Chỉ đồng bộ trong code app (dual-write) | v1, script, `psql` sửa tay làm hai cột lệch | Trigger trong database |
| Backfill trước khi có trigger, hoặc ở transaction khác | Lần ghi lọt vào giữa hai bước bị bỏ sót | Trigger trước, backfill sau, **cùng** transaction |
| Một bản lỗi ghi hai cột **khác nhau** | Trigger không biết bên nào đúng | Migration v3 đếm dòng lệch, khác 0 thì dừng |
| Backfill bảng lớn trong một transaction | `ADD COLUMN` giữ khóa bảng tới `COMMIT`, cửa hàng đứng | [[Migration an toàn trên bảng lớn#5. Lấp dữ liệu theo lô\|Migration an toàn]]: migration chỉ thêm cột và trigger; backfill theo lô sau deploy |
| Xóa `Name` quá sớm | Rollback về v1, v2 lỗi ngay | Chỉ ở v4, khi danh sách bản để rollback ([[Bài 12 - CD tự động qua SSH\|Bài 12]]) không còn v1, v2 |
| Quên xóa trigger | Mỗi lần ghi chạy thêm một hàm; người sau khó hiểu | Xóa ở v4, ghi vào phiếu phát hành ([[Bài 9 - CI-CD là gì và vì sao cần\|Bài 9]]) |

> [!tip]- Không tạo được trigger thì sao?
> Ví dụ database dùng chung, không được tạo hàm. Khi đó `Name` phải làm nguồn đúng lâu hơn. v2 đọc `Name`, ghi cả hai. Trước khi v3 chuyển sang đọc `Title`, chắc chắn không còn v1 nào chạy, chạy lại `UPDATE ... WHERE "Title" IS DISTINCT FROM "Name"`, kiểm bằng 0. v3 đọc `Title` nhưng **vẫn ghi cả hai cột**, và chỉ bản sau nữa mới ngừng ghi `Name`.
> Điểm dễ quên: **mỗi lần** rollback về v1 rồi lên lại, phải tự chạy lại lệnh đồng bộ bằng tay, vì EF không chạy lại một migration đã có trong `__EFMigrationsHistory`. Cách này nhiều bước và dễ quên hơn, nên bài chọn trigger.

Cái giá: ba release thay vì một, cộng một trigger phải nhớ gỡ. Đổi lại, ở mọi thời điểm bạn luôn có ít nhất một bản trước để rollback, và dữ liệu không lệch dù bản nào ghi ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]], [[Expand–contract]]).
> [!tip] Bảng có hàng triệu dòng?
> `Products` chỉ vài dòng nên `UPDATE` một lần là đủ. Bảng lớn thì từng bước trên có thể khóa bảng: thêm cột có mặc định, đặt NOT NULL, tạo index, lấp dữ liệu. Cách làm an toàn (có số đo trên `postgres:17`) ở [[Migration an toàn trên bảng lớn]].

## Tóm tắt nhớ nhanh

- `postgres` cho migration/backup; `ondo_app` cho API, quyền đọc ghi bảng.
- `EnsureCreated` không có lịch sử, không nâng cấp được. Production dùng migration.
- Migration là bước riêng, thoát với exit code đúng, chạy trước API mới.
- `has-pending-model-changes` (mã 1 = quên migration) + đọc SQL script trước khi phát hành.
- Không seed demo ở production. Bootstrap admin một lần, đọc mã thoát (0/2/3), rồi xóa mật khẩu khỏi `.env`.
- Expand–contract để rollback code không vỡ vì schema. Trong lúc chuyển, trigger giữ hai cột khớp; kiểm bằng `IS DISTINCT FROM`, không chỉ `IS NULL`.

## Nguồn chính nên đọc
- [EF Core: Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying): so sánh SQL script, bundle và runtime migrate.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: chạy `docker compose run --rm migrate` hai lần liền và giải thích vì sao lần hai in `Pending migrations: 0`. Đọc file `migration-review.sql` sinh ra và đếm số lệnh `CREATE TABLE`.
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

> [!question] 5. Bạn đã xóa `ADMIN_PASSWORD` khỏi `.env` rồi lỡ chạy lại `docker compose run --rm admin`. Kết quả?
> - A. Mã 0, tạo thêm một admin không mật khẩu
> - B. Mã 2, từ chối vì mật khẩu trống
> - C. Mã 3, vì email đã có trong hệ thống
> - D. Mã 0, xóa admin cũ và tạo lại admin mới
>
> > [!success]- Đáp án: B
> > Kiểm tra email và mật khẩu chạy **trước** mọi thứ khác; mật khẩu trống bị từ chối với mã 2. Không có gì trong database bị đổi.

> [!question] 6. `init-db.sh` tạo `ondo_app`. Volume đã có dữ liệu, bạn sửa script để cấp thêm quyền rồi tạo lại container `db`. Quyền mới có được áp dụng?
> - A. Có, vì script chạy mỗi lần container khởi động
> - B. Không, script chỉ chạy khi thư mục dữ liệu trống
> - C. Có, nhưng chỉ với các bảng được tạo sau đó
> - D. Không, vì `ondo_app` bị xóa khi tạo lại container
>
> > [!success]- Đáp án: B
> > Phải cấp quyền bằng tay qua psql (hoặc bằng migration), không dựa vào script init.

> [!question] 7. Migration v2 đã thêm `Title` và chép `Title = Name`, **không** có trigger. v1 vẫn chạy và đổi tên một sản phẩm cũ. Sau đó `SELECT count(*) FROM "Products" WHERE "Title" IS NULL` ra `0`. Kết luận nào đúng?
> - A. Hai cột đã khớp, có thể chuyển sang đọc `Title`
> - B. `Title` của dòng đó vẫn là tên cũ; phải đếm `IS DISTINCT FROM`
> - C. PostgreSQL tự chép `Name` mới sang `Title` khi có `UPDATE`
> - D. `COALESCE("Title","Name")` sẽ trả tên mới cho dòng đó
>
> > [!success]- Đáp án: B
> > `IS NULL` chỉ bắt dòng **thiếu**, không bắt dòng **sai**. `COALESCE` cũng chỉ dùng `Name` khi `Title` là NULL, nên D sai. Không có trigger thì không gì tự đồng bộ (C sai). Đây là kết quả đã chạy ở hộp đỏ Phần 6.

## Thực hành

Lệnh chạy ở **máy cá nhân · PowerShell**, thư mục `ondo-shop-mau`.

### Bài tập 1: Bắt quả tang drift
```powershell
dotnet tool restore
dotnet ef migrations has-pending-model-changes --project System/src/MySystem.API; "exit $LASTEXITCODE"
```
Mở `System/src/MySystem.API/Data/AppDbContext.cs`, trong class `Product` thêm một dòng `public string? Material { get; set; }`, lưu, chạy lại lệnh trên. Xong thì hoàn tác: `git checkout -- System/src/MySystem.API/Data/AppDbContext.cs` (hoặc xóa dòng vừa thêm).

> [!success]- Kết quả [Đã chạy]
> Trước khi sửa: `No changes have been made...` và `exit 0`. Sau khi thêm `Material`: `Changes have been made to the model since the last migration. Add a new migration.` và `exit 1`. Code vẫn build xanh: chỉ lệnh này phát hiện được.

### Bài tập 2: Chạy lại các lệnh một lần
```powershell
docker compose run --rm migrate; "exit $LASTEXITCODE"
docker compose run --rm admin;   "exit $LASTEXITCODE"
docker compose run --rm seed;    "exit $LASTEXITCODE"
docker compose run --rm -e Bootstrap__AdminPassword=short admin; "exit $LASTEXITCODE"
```
Với mỗi lệnh, ghi dòng log quan trọng và mã thoát. Giải thích vì sao chạy lại không làm hỏng gì.

> [!success]- Kết quả [Đã chạy] (lab đã làm xong Lab 1)
> - `migrate`: `Pending migrations: 0`, `Database migrations completed.`, mã 0. EF đọc `__EFMigrationsHistory`, thấy không còn migration thiếu.
> - `admin`: `An admin already exists. Nothing to do.`, mã 0 (nếu bạn đã xóa `ADMIN_PASSWORD` như Lab 1 dặn thì là `refused`, mã 2).
> - `seed`: `Products table is not empty. Demo seed skipped.`, mã 0.
> - Mật khẩu `short`: `Bootstrap admin refused: ... at least 16 characters.`, mã 2.

### Bài tập 3: Lên kế hoạch expand–contract
Bạn muốn tách `Price` (giá VND) thành hai cột `Price` và `Currency` (mặc định `VND`), và sau này bỏ hẳn kiểu "giá luôn là VND" trong code. Viết bảng release giống Phần 6: mỗi release có migration gì, code đọc ghi gì, rollback về bản trước có an toàn không.

> [!success]- Một lời giải
> v2: thêm cột `Currency` cho phép null, mặc định `'VND'`, code mới ghi `Currency` và coi null là VND; v1 vẫn chạy vì không biết cột mới. v3: `UPDATE ... SET "Currency"='VND' WHERE "Currency" IS NULL`, rồi đặt NOT NULL; code bỏ nhánh "null là VND". Không có bước thu gọn vì không xóa cột nào. Điểm chính: **không** có release nào vừa thêm ràng buộc NOT NULL vừa đổi code cùng lúc.

### Bài tập 4 (tự làm, có tiêu chí): Đổi tên cột khi vẫn có người ghi
Chứng minh bằng SQL rằng kế hoạch đổi `Name` thành `Title` ở Phần 6 giữ đúng dữ liệu **trong lúc** bản cũ vẫn thêm **và sửa** dòng, kể cả sau hai lần rollback. Không cần code C#: mỗi câu `INSERT`/`UPDATE`/`SELECT` đóng vai một bản API (v1 chỉ biết `Name`; v2 ghi cả hai, đọc `Name`; v3 chỉ biết `Title`). Dùng database **tạm**, không đụng lab:

```powershell
# Máy cá nhân · PowerShell 7 (macOS/Linux: pwsh hoặc Terminal đều được, lệnh giống hệt)
docker run -d --name doi-ten -e POSTGRES_PASSWORD=thu postgres:17
docker exec -it doi-ten psql -U postgres          # gõ SQL của bạn ở đây; \q để thoát
# Xong: docker rm -f doi-ten
```

Tự viết, theo đúng thứ tự thời gian:
1. Bảng v1 `"Products"("Id" serial PRIMARY KEY, "Name" varchar(200) NOT NULL)` với 2 dòng.
2. Migration v2 (một transaction).
3. **v1** (chưa bị thay) **sửa** một dòng cũ và thêm một dòng.
4. v2 thêm một dòng, sửa một dòng; câu đọc của v2.
5. Rollback về v1 một lúc: v1 sửa và thêm.
6. Migration v3; v3 sửa và thêm (chỉ `Title`); câu đọc của v3.
7. Rollback v3 về v1: v1 đọc, thêm, sửa. Rồi deploy lại v3 và đọc.

**Đạt khi:** ở mỗi bước, bản đang chạy đọc ra **tên mới nhất** của mọi dòng (không chỉ "không trống"); migration v3 không lỗi; cuối cùng `SELECT count(*) FROM "Products" WHERE "Title" IS DISTINCT FROM "Name";` ra `0`. Thử thêm: bỏ trigger, dùng cách "chép một lần, đọc dự phòng" ở hộp đỏ Phần 6, để thấy dòng v1 sửa bị sai mà `WHERE "Title" IS NULL` vẫn ra 0.

> [!success]- Lời giải mẫu [Đã chạy 17/12/2026, `psql -v ON_ERROR_STOP=1`, mã thoát 0]
> ```sql
> -- 1. v1 đang chạy
> CREATE TABLE "Products"("Id" serial PRIMARY KEY, "Name" varchar(200) NOT NULL);
> INSERT INTO "Products"("Name") VALUES ('Ao thun'), ('Non la');
> -- 2. Migration v2: dán nguyên khối BEGIN ... COMMIT ở Phần 6 (cột, trigger, backfill, đếm lệch)
> -- 3. v1 vẫn chạy: sửa dòng cũ, thêm dòng mới
> UPDATE "Products" SET "Name" = 'Ao thun co tron' WHERE "Id" = 1;
> INSERT INTO "Products"("Name") VALUES ('Binh giu nhiet');
> -- 4. v2: ghi cả hai, đọc Name
> INSERT INTO "Products"("Name","Title") VALUES ('Ba lo','Ba lo');
> UPDATE "Products" SET "Name" = 'Non la Hue', "Title" = 'Non la Hue' WHERE "Id" = 2;
> SELECT "Id", "Name" AS v2_doc, "Title" FROM "Products" ORDER BY "Id";
> -- 5. Rollback v2 -> v1
> UPDATE "Products" SET "Name" = 'Ba lo du lich' WHERE "Id" = 4;
> INSERT INTO "Products"("Name") VALUES ('Dep to');
> -- 6. Migration v3: dán khối DO ... ALTER ở Phần 6. Rồi v3 chạy:
> UPDATE "Products" SET "Title" = 'Dep to nam' WHERE "Id" = 5;
> INSERT INTO "Products"("Title") VALUES ('Ca phe');
> SELECT "Id", "Title" AS v3_doc, "Name" FROM "Products" ORDER BY "Id";
> -- 7. Rollback v3 -> v1, rồi deploy lại v3
> SELECT "Id", "Name" AS v1_doc FROM "Products" ORDER BY "Id";
> INSERT INTO "Products"("Name") VALUES ('O du');
> UPDATE "Products" SET "Name" = 'Ca phe sua' WHERE "Id" = 6;
> SELECT "Id", "Title" AS v3_doc FROM "Products" ORDER BY "Id";
> SELECT count(*) FILTER (WHERE "Title" IS DISTINCT FROM "Name") AS lech, count(*) AS tong FROM "Products";
> ```
> Kết quả: bước 4, v2 đọc 4 dòng, dòng 1 là "Ao thun co tron" (v1 sửa, trigger chép sang `Title`). Bước 6, v3 đọc 6 dòng đúng, dòng 4 là "Ba lo du lich" (v1 sửa sau rollback). Bước 7, v1 đọc `Name` thấy "Dep to nam" và "Ca phe" (v3 chỉ ghi `Title`, trigger chép ngược). Cuối cùng v3 đọc 7 dòng, dòng 6 là "Ca phe sua"; `lech` = `0`, `tong` = `7`.
>
> Câu "ai cập nhật những dòng bản cũ ghi?" có lời đáp: **trigger**, ngay lúc ghi, không chờ migration sau. Migration v3 chỉ **kiểm**, và chặn lại nếu có gì lọt.
> [!todo] Tiêu chí tự kiểm tra
> - [ ] Với dự án của bạn: startup không còn `EnsureCreated` hay seed demo ở Production.
> - [ ] `migrate` chạy hai lần liên tiếp đều mã 0; đọc được mã 0/2/3 của `admin`.
> - [ ] Dùng `has-pending-model-changes` bắt được một lần quên migration.
> - [ ] Giải thích được expand–contract bằng ví dụ đổi tên cột, nói được cột nào là nguồn đúng ở từng release.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** hai tài khoản database; migration thay `EnsureCreated`; migrate là bước riêng có mã thoát; `has-pending-model-changes`; bootstrap admin; expand–contract.
> - **Giải thích được:** vì sao đổi tên cột trong một lần phát hành làm rollback vỡ; cột nào là nguồn đúng ở từng release, và vì sao đếm `IS NULL` không bắt được dòng bản cũ **sửa**.
> - **Làm được:** `migrate` chạy hai lần liên tiếp đều mã 0; đọc đúng mã 0, 2, 3 của `admin`.
> - **Sửa được:** migration lỗi khi deploy (ca 16) và bản mới chạy với database chưa migrate (ca 17) ở [[Diễn tập sự cố và tự đánh giá - Chặng 3|Diễn tập Chặng 3]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** bắt được một lần quên migration bằng `has-pending-model-changes`.

## Liên quan
- Bài trước: [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]] · Tiếp theo: [[Bài 9 - CI-CD là gì và vì sao cần]]
- Khái niệm: [[Migration]] · [[Expand–contract]] · [[PostgreSQL role và quyền]] · [[Exit code và OOM]] · [[Rollback]]
- [[00 - Mục lục]]
