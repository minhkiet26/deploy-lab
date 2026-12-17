---
tags: [devops]
loai: hướng dẫn
nguon_kiem_tra: 2026-12-16
---

# Migration an toàn trên bảng lớn

> [!abstract] Khi nào dùng
> - Bảng `Products` của Ondo-Shop chỉ có vài dòng: migration nào cũng xong trong tích tắc. Trang này dành cho lúc bạn deploy một dự án có bảng **hàng triệu dòng** (đơn hàng, log, sự kiện).
> - Nó nối tiếp hai chỗ đã học: **mở rộng rồi thu gọn** ở [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8 Phần 6]] và hộp "Pha `migrate` lỗi" ở [[Bài 12 - CD tự động qua SSH|Bài 12]].
> - Không có lab bắt buộc. Cuối trang có bài tập chạy trên máy bằng một container `postgres:17` dùng xong thì xóa.

> [!info] Các số đo trên trang này đến từ đâu
> **[Đã chạy]** trên máy thử: laptop Windows, Docker Desktop, `postgres:17` (17.12), bảng `orders` **2 triệu dòng** (158 MB). Phần EF chạy với Npgsql EF Core **10.0.4** (đúng bản của dự án mẫu), bảng 1 triệu dòng. Trên VPS 2 vCPU hay bảng lớn hơn, thời gian sẽ khác, nhưng **cái nào ghi lại bảng, cái nào chặn ai** thì không đổi.

## 1. Vì sao bảng lớn khác

Phần lớn lệnh `ALTER TABLE` lấy khóa **ACCESS EXCLUSIVE** trên bảng **[Chính thức]** ([PostgreSQL: ALTER TABLE](https://www.postgresql.org/docs/17/sql-altertable.html)). Khóa này chặn cả `SELECT` **[Chính thức]** ([Explicit locking](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-TABLES)). Bảng nhỏ thì khóa giữ vài mili giây, không ai thấy. Bảng lớn thì có hai cách gây sự cố:

1. **Lệnh phải ghi lại hoặc quét cả bảng trong lúc giữ khóa.** Mọi request đọc, ghi bảng đó phải chờ tới khi xong. API hết timeout, khách thấy lỗi.
2. **Lệnh phải chờ mới lấy được khóa.** Một transaction dài (báo cáo, backup chạy lâu) đang đọc bảng. `ALTER TABLE` xếp hàng sau nó, và **các `SELECT` bình thường đến sau lại xếp hàng sau `ALTER TABLE`**.

Cách 2 nguy hiểm vì lệnh trông vô hại (thêm một cột cho phép null, vốn tức thì) vẫn làm shop đứng. **[Đã chạy]** trên máy thử:

| Bước | Kết quả |
|---|---|
| Phiên 1: `BEGIN; SELECT count(*) FROM orders;` và **chưa** `COMMIT` | Giữ khóa `AccessShareLock` |
| Phiên 2: `ALTER TABLE orders ADD COLUMN note text;` | Đứng chờ (`wait_event_type = Lock`) tới khi phiên 1 `COMMIT` |
| Phiên 3: `SET statement_timeout = '5s';` rồi `SELECT count(*) FROM orders WHERE id < 10;` (vốn tức thì) | **Cũng đứng chờ**, sau 5 giây bị cắt: `canceling statement due to statement timeout` |

Phiên 3 đặt `statement_timeout` chỉ để phép thử tự dừng, không phải cách chữa. Hai biến này khác nhau:
- `statement_timeout`: hủy lệnh nào kéo dài quá mức đặt, tính từ lúc lệnh tới server cho tới khi xong, nên gồm cả thời gian chờ khóa **[Chính thức]** ([statement_timeout](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-STATEMENT-TIMEOUT)).
- `lock_timeout`: chỉ hủy lệnh **chờ khóa** quá lâu (mục dưới).

Không đặt `statement_timeout` thì phiên 3 cứ đứng chờ tới khi phiên 1 `COMMIT`, phiên 2 chạy xong, rồi mới trả kết quả. Kết quả đó cũng chứng minh đúng điều trên, chỉ không có dòng lỗi.

### `lock_timeout`: chịu thua sớm thay vì chặn shop

`lock_timeout` hủy lệnh nào chờ khóa lâu hơn mức bạn đặt **[Chính thức]** ([lock_timeout](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-LOCK-TIMEOUT)). Migration thất bại thì deploy dừng ở pha `migrate`, production vẫn chạy bản cũ (đúng như script ở Bài 12). Thử lại vào lúc vắng là xong. Như vậy tốt hơn nhiều so với shop đứng không biết bao lâu.

Trong migration EF, đặt dòng đầu tiên của `Up()`:

```csharp
// Chỉ có hiệu lực trong transaction của migration này (SET LOCAL)
migrationBuilder.Sql("SET LOCAL lock_timeout = '3s';");
migrationBuilder.AddColumn<string>(name: "Note", table: "Orders", nullable: true);
```

**[Đã chạy]** với Npgsql EF Core 10.0.4. Một phiên khác giữ transaction đọc bảng `Orders`, `MigrateAsync()` báo `55P03: canceling statement due to lock timeout` sau khoảng 3 giây. Migration đó **không** được ghi vào `__EFMigrationsHistory`, nên lần chạy sau sẽ thử lại từ đầu.

`SET LOCAL` chỉ có tác dụng **bên trong** transaction của migration. Migration chạy ngoài transaction (`CREATE INDEX CONCURRENTLY`, Phần 4) cần cách khác: xem hộp "`lock_timeout` cho `CREATE INDEX CONCURRENTLY`" ở Phần 4.

## 2. Thêm cột có giá trị mặc định

| Lệnh | Ghi lại bảng? | Thời gian trên máy thử (2 triệu dòng) |
|---|---|---|
| `ADD COLUMN status text NOT NULL DEFAULT 'new'` (hằng số) | Không | 3 ms |
| `ADD COLUMN imported_at timestamptz DEFAULT now()` | Không | 2 ms |
| `ADD COLUMN touched_at timestamptz DEFAULT clock_timestamp()` | **Có** | 1,7 giây |

**[Đã chạy]**. Cách nhận ra bảng bị ghi lại: `SELECT pg_relation_filenode('orders');` trước và sau. Số này chỉ đổi ở dòng thứ ba.

Lý do: giá trị mặc định **không đổi theo dòng** (hằng số, hoặc `now()`, vốn trả cùng một giá trị trong cả lệnh) được PostgreSQL lưu một lần trong danh mục, không ghi vào từng dòng. Giá trị mặc định **đổi theo từng lần gọi** (volatile: `clock_timestamp()`, `random()`, `gen_random_uuid()`) bắt PostgreSQL tính và ghi cho từng dòng **[Chính thức]** ([ALTER TABLE: Notes](https://www.postgresql.org/docs/17/sql-altertable.html#SQL-ALTERTABLE-NOTES)).

> [!warning] 1,7 giây là trên 158 MB
> Ghi lại bảng tỉ lệ theo kích thước. Bảng 20 GB có thể mất nhiều phút, suốt thời gian đó bảng bị khóa hoàn toàn. Cần giá trị khác nhau cho mỗi dòng (ví dụ một mã UUID mới)? Thêm cột **cho phép null, không mặc định** → lấp dữ liệu theo lô (Phần 5) → đặt mặc định cho dòng mới → đặt NOT NULL theo Phần 3.

## 3. Đặt NOT NULL mà không quét bảng trong lúc khóa

`ALTER COLUMN ... SET NOT NULL` phải quét cả bảng để chắc không còn dòng null, **trong lúc giữ ACCESS EXCLUSIVE**. Cách an toàn chia việc quét ra một bước nhẹ hơn:

```sql
-- 1. Thêm ràng buộc nhưng KHÔNG kiểm dòng cũ: tức thì
ALTER TABLE orders ADD CONSTRAINT ma_vung_not_null CHECK (ma_vung IS NOT NULL) NOT VALID;
-- 2. Kiểm dòng cũ: có quét, nhưng chỉ giữ khóa SHARE UPDATE EXCLUSIVE
ALTER TABLE orders VALIDATE CONSTRAINT ma_vung_not_null;
-- 3. PostgreSQL thấy ràng buộc ở bước 2 đã chứng minh không có null: bỏ qua bước quét
ALTER TABLE orders ALTER COLUMN ma_vung SET NOT NULL;
-- 4. Ràng buộc CHECK giờ thừa
ALTER TABLE orders DROP CONSTRAINT ma_vung_not_null;
```

Tài liệu nói rõ:
- `NOT VALID` bỏ qua bước quét dòng cũ, `VALIDATE CONSTRAINT` chỉ lấy khóa **SHARE UPDATE EXCLUSIVE** **[Chính thức]** ([ADD CONSTRAINT](https://www.postgresql.org/docs/17/sql-altertable.html#SQL-ALTERTABLE-DESC-ADD-TABLE-CONSTRAINT), [VALIDATE CONSTRAINT](https://www.postgresql.org/docs/17/sql-altertable.html#SQL-ALTERTABLE-DESC-VALIDATE-CONSTRAINT)). Khóa này không xung đột với khóa của `SELECT`, `INSERT`, `UPDATE` **[Chính thức]** ([bảng xung đột khóa](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-TABLES)).
- `SET NOT NULL` bỏ qua bước quét nếu một ràng buộc CHECK hợp lệ đã chứng minh cột không có null **[Chính thức]** ([SET NOT NULL](https://www.postgresql.org/docs/17/sql-altertable.html#SQL-ALTERTABLE-DESC-SET-DROP-NOT-NULL)).

**[Đã chạy]** với `SET client_min_messages = debug1` để PostgreSQL tự kể nó làm gì:

| Cách | PostgreSQL in ra | Thời gian (2 triệu dòng) |
|---|---|---|
| Thẳng: `SET NOT NULL` | `verifying table "orders"`, quét trong lúc giữ ACCESS EXCLUSIVE | 173 ms |
| An toàn, bước 2 `VALIDATE` | `verifying table "orders"`, quét nhưng không chặn đọc, ghi | 125 ms |
| An toàn, bước 3 `SET NOT NULL` | `existing constraints on column "orders.ma_vung" are sufficient to prove that it does not contain nulls` | 1 ms |

Trong EF: viết bốn câu trên bằng `migrationBuilder.Sql(...)`. Đặt bước 1–2 và bước 3–4 ở **hai migration** cũng được, miễn bước 3 chạy sau bước 2.

## 4. Tạo index không khóa ghi: `CREATE INDEX CONCURRENTLY`

`CREATE INDEX` thường chặn mọi `INSERT`, `UPDATE`, `DELETE` vào bảng trong suốt thời gian build index. `CONCURRENTLY` build mà không chặn ghi, đổi lại chậm hơn. Nó **không chạy được trong transaction** **[Chính thức]** ([CREATE INDEX: Building Indexes Concurrently](https://www.postgresql.org/docs/17/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY)).

**[Đã chạy]** trên máy thử:

```text
BEGIN;
CREATE INDEX CONCURRENTLY ix_orders_customer ON orders (customer_id);
ERROR:  CREATE INDEX CONCURRENTLY cannot run inside a transaction block
```

Không có `BEGIN` thì lệnh chạy được: 1,8 giây với 2 triệu dòng.

### Vì sao EF phải chạy nó ngoài transaction

EF Core 10 bọc **mỗi migration trong một transaction riêng** (EF 9 từng bọc tất cả trong một, EF 10 trả lại như cũ) **[Chính thức]** ([EF Core 9 breaking changes](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-9.0/breaking-changes), mục "All pending migrations are applied in a single transaction"). Vậy `CREATE INDEX CONCURRENTLY` viết bình thường trong migration sẽ nằm trong transaction đó và báo lỗi như trên.

Có hai cách:

```csharp
// Cách 1: SQL tay, bảo EF tắt transaction cho câu này
migrationBuilder.Sql(
    "CREATE INDEX CONCURRENTLY \"IX_Orders_CustomerId\" ON \"Orders\" (\"CustomerId\");",
    suppressTransaction: true);
```

```csharp
// Cách 2: trong OnModelCreating, Npgsql tự sinh CONCURRENTLY khi bạn tạo migration
modelBuilder.Entity<Order>().HasIndex(o => o.CustomerId).IsCreatedConcurrently();
```

- `Sql()` có tham số `suppressTransaction` **[Chính thức]** ([MigrationBuilder.Sql](https://learn.microsoft.com/en-us/dotnet/api/microsoft.entityframeworkcore.migrations.migrationbuilder.sql)).
- Npgsql có `IsCreatedConcurrently()` **[Chính thức]** ([Npgsql: Creating indexes concurrently](https://www.npgsql.org/efcore/modeling/indexes.html)).
- Hai trang trên **không** nói rõ "chạy ngoài transaction của migration". Điều đó là **[Đã chạy]** với Npgsql EF Core 10.0.4: bật log transaction của EF, migration có `suppressTransaction: true` và migration dùng `IsCreatedConcurrently()` đều chạy **không có** dòng `Began transaction` đi trước, và thành công. Cùng câu SQL đó nhưng **thiếu** `suppressTransaction` thì `MigrateAsync()` báo `25001: CREATE INDEX CONCURRENTLY cannot run inside a transaction block`, migration không được ghi vào lịch sử.

> [!tip] Để `CREATE INDEX CONCURRENTLY` một mình một migration
> Câu chạy ngoài transaction thì không có gì để hoàn tác nếu câu sau nó lỗi. Một migration chỉ chứa đúng một index `CONCURRENTLY` thì lỗi ở đâu cũng dễ đoán trạng thái.

### Khi `CONCURRENTLY` lỗi giữa chừng: index `INVALID`

Build lỗi (trùng giá trị khi tạo `UNIQUE`, hết chỗ, bị hủy) để lại một index **INVALID**: không dùng để đọc nhưng vẫn tốn công cập nhật khi ghi. Cách xử lý được khuyên: xóa index đó rồi chạy lại, hoặc `REINDEX INDEX CONCURRENTLY` **[Chính thức]** ([CREATE INDEX](https://www.postgresql.org/docs/17/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY)).

**[Đã chạy]**: `CREATE UNIQUE INDEX CONCURRENTLY ux_orders_customer ON orders (customer_id);` lỗi `Key (customer_id)=(15047) is duplicated`, để lại index `INVALID`. Tìm và dọn:

```bash
# VPS · Bash (deploy), thư mục /opt/ondo-shop/run
docker compose exec -T db psql -U postgres -d ondo_shop -c \
  "SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid WHERE NOT i.indisvalid;"
# Có tên nào thì (thay TEN_INDEX):
docker compose exec -T db psql -U postgres -d ondo_shop -c 'DROP INDEX CONCURRENTLY "TEN_INDEX";'
```

Với EF: migration lỗi không được ghi vào lịch sử, nên lần deploy sau EF chạy lại nó. Index INVALID còn nằm đó thì lần chạy lại báo trùng tên. Vì vậy **dọn index INVALID trước rồi mới deploy lại**. Đừng "chữa" bằng `CREATE INDEX CONCURRENTLY IF NOT EXISTS`: lệnh đó thấy tên đã có thì bỏ qua, và bạn giữ luôn index hỏng.

> [!info] `lock_timeout` cho `CREATE INDEX CONCURRENTLY`?
> `CREATE INDEX CONCURRENTLY` cũng phải **chờ**: các transaction đang sửa bảng phải kết thúc trước thì nó mới xong. Nhưng khác `ALTER TABLE`, trong lúc nó chờ thì đọc, ghi bình thường **không bị chặn**. **[Đã chạy]**: một transaction giữ 12 giây sau khi `UPDATE` một dòng. `CREATE INDEX CONCURRENTLY` chờ (`wait_event = virtualxid`) khoảng 11 giây, trong lúc đó một `SELECT`, `UPDATE`, `INSERT` khác vẫn xong trong 1–2 ms. Vì vậy với lệnh này, `lock_timeout` là **tùy chọn**, không cần như với `ALTER TABLE`.
>
> Nếu vẫn muốn giới hạn thời gian chờ, **[Đã chạy]** với Npgsql EF Core 10.0.4 (transaction kia giữ 15 giây):
>
> | Cách viết trong migration | Kết quả |
> |---|---|
> | `Sql("SET LOCAL lock_timeout = '3s';", suppressTransaction: true)` rồi `CREATE INDEX CONCURRENTLY` | **Không tác dụng** (ngoài transaction): chờ đủ khoảng 13 giây rồi xong |
> | `Sql("SET lock_timeout = '3s'; CREATE INDEX CONCURRENTLY …", suppressTransaction: true)` (hai câu một lệnh) | **Lỗi ngay**: `25001: CREATE INDEX CONCURRENTLY cannot be executed within a pipeline` |
> | Ba lệnh `Sql(…, suppressTransaction: true)` riêng: `SET lock_timeout = '3s';` → `CREATE INDEX CONCURRENTLY …` → `RESET lock_timeout;` | Có tác dụng: `55P03 … lock timeout` sau 3,6 giây. **Nhưng để lại index `INVALID`**, lần chạy sau báo `42P07: relation … already exists` |
>
> Dùng cách thứ ba thì nhớ hai điều: có `RESET` ở cuối (`SET` không `LOCAL` giữ nguyên cho các lệnh sau trên cùng kết nối), và khi nó chịu thua thì **dọn index INVALID** như trên rồi mới deploy lại.

## 5. Lấp dữ liệu theo lô

Đây là bước 2 "chuyển dữ liệu" của expand–contract ở [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]]. Với bảng `Products` vài dòng, một câu `UPDATE` trong migration là đủ. Với bảng lớn, một câu `UPDATE` khóa **mọi dòng nó sửa** tới khi xong.

**[Đã chạy]** trên máy thử (2 triệu dòng):

| Cách | Tổng thời gian | Trong lúc chạy, phiên khác `UPDATE ... WHERE id = 5` (`lock_timeout = '2s'`) |
|---|---|---|
| Một câu `UPDATE orders SET kenh = 'web';` | 9,3 giây | **Bị chặn**: `canceling statement due to lock timeout` |
| Theo lô 50 000 dòng (mẫu bên dưới), mỗi lô một transaction | 16,8 giây khi không nghỉ giữa các lô; chậm hơn khi có nghỉ (lần đo song song không bấm giờ) | Xong ngay: 1,2 ms (lần chạy có nghỉ 0,1 giây giữa các lô) |

Mẫu theo lô. Hai điều kiện **bắt buộc**:
- **Tự loại dòng đã làm** (`AND kenh IS NULL`): chạy lại sau khi bị ngắt giữa chừng là làm tiếp, không làm lại, không ghi đè dữ liệu mà app mới đã ghi.
- **Mỗi lô một transaction** (`COMMIT` sau mỗi lô): khóa trên một lô được nhả ngay khi lô đó xong.

```sql
DO $$
DECLARE
  tu bigint := 0;
  max_id bigint;
BEGIN
  SELECT max(id) INTO max_id FROM orders;
  WHILE tu < max_id LOOP
    UPDATE orders SET kenh = 'web'
    WHERE id > tu AND id <= tu + 50000   -- đi theo khoảng khóa chính: mỗi lô chỉ đọc đúng phần của nó
      AND kenh IS NULL;                  -- tự loại dòng đã làm
    COMMIT;                              -- mỗi lô một transaction
    tu := tu + 50000;
    PERFORM pg_sleep(0.1);               -- chừa chỗ cho request thật
  END LOOP;
END $$;
```

`COMMIT` trong khối `DO` được phép khi khối đó chạy ở cấp cao nhất **[Chính thức]** ([PL/pgSQL: Transaction Management](https://www.postgresql.org/docs/17/plpgsql-transactions.html)). **[Đã chạy]**: đặt cùng khối đó sau `BEGIN;` thì PostgreSQL báo `invalid transaction termination`.

Hai hệ quả:
- **Đừng đặt vòng lặp này trong migration EF**, kể cả khi làm được. Lấp dữ liệu là **một bước riêng sau deploy**: chạy tay qua `psql` (như lệnh ở Bài 12 dùng `docker compose exec -T db psql`), hoặc một lệnh riêng của app giống `--seed-demo`. Lý do ở hộp ngay dưới.
- **Đi theo khoảng `id`, đừng chỉ `LIMIT`.** **[Đã chạy]** cách `WHERE id IN (SELECT id FROM orders WHERE kenh IS NULL LIMIT 50000)` cũng đúng, nhưng mỗi lô phải quét lại từ đầu bảng để tìm dòng còn null. Trên máy thử nó mất 30,6 giây (trong đó 4 giây là nghỉ giữa 40 lô), so với 16,8 giây theo khoảng `id` (không nghỉ).

> [!question] Phần 4 có `suppressTransaction: true`. Sao không đặt vòng lặp vào migration?
> **Về kỹ thuật thì chạy được.** **[Đã chạy]** với Npgsql EF Core 10.0.4: `migrationBuilder.Sql(khối DO có COMMIT, suppressTransaction: true)` lấp xong 1 triệu dòng, không lỗi. Nó không lỗi `invalid transaction termination` vì không có transaction nào bọc ngoài. Nhưng có ba lý do để không làm:
> 1. **Sai thứ tự với expand–contract.** Script deploy chạy pha `migrate` **trước** pha `rollout` ([[Bài 12 - CD tự động qua SSH|Bài 12]] Phần 2). Lúc vòng lặp chạy, **app cũ** vẫn đang nhận khách và vẫn tạo dòng mới với cột mới bằng null. Vòng lặp xong, các dòng đó vẫn null. Hộp cảnh báo dưới đây giải thích thứ tự đúng.
> 2. **Bị cắt sau 30 giây.** **[Đã chạy]**: một vòng lặp 35 giây trong migration bị EF hủy đúng ở giây thứ 30 (`CommandTimeout='30'`, lỗi `Timeout during reading attempt`). Migration không được ghi vào lịch sử, nên deploy sau lại chạy lại từ đầu. Bảng thật lấp mất nhiều phút, sẽ không bao giờ xong. Tăng thời gian chờ thì gặp lý do 3.
> 3. **Giữ khóa deploy suốt thời gian lấp.** Pha `migrate` nằm trong `flock` của `ondo-deploy-release`. Lượt deploy sau bị từ chối (mã 75), còn `ondo-backup` đêm đó chờ khóa tối đa 15 phút (`flock -w 900`) rồi mới bỏ cuộc. Ngoài ra, production vẫn chạy bản cũ cho tới khi lấp xong.

> [!warning] App mới phải tự ghi cột mới trước khi lấp
> Thứ tự đúng theo expand–contract: release có migration thêm cột **và** code ghi cột đó cho dòng mới → deploy → **sau đó** chạy vòng lặp cho dòng cũ → kiểm `SELECT count(*) FROM orders WHERE kenh IS NULL;` bằng `0` → release sau mới đặt NOT NULL (Phần 3).
>
> **Đổi tên cột thì khác** (cột mới là bản sao của cột cũ, và bản cũ còn có thể **sửa** dòng): migration chỉ thêm cột và tạo trigger đồng bộ như [[Bài 8 - Database, migration và seed#Cách làm: để database tự giữ hai cột khớp|Bài 8 Phần 6]], không backfill trong đó. Sau deploy mới lấp theo lô với điều kiện `AND "Title" IS DISTINCT FROM "Name"`, và kiểm bằng cùng điều kiện đó, không bằng `IS NULL`.

## 6. Bảng tra nhanh

| Thay đổi | Cách thẳng gây gì trên bảng lớn | Cách an toàn |
|---|---|---|
| Thêm cột cho phép null | Tức thì, nhưng vẫn cần ACCESS EXCLUSIVE một khoảnh khắc | `SET LOCAL lock_timeout` để chịu thua sớm |
| Thêm cột có mặc định hằng số | Tức thì | Như trên |
| Thêm cột có mặc định volatile | Ghi lại cả bảng trong lúc khóa | Cột null → lấp theo lô → đặt mặc định → NOT NULL |
| `SET NOT NULL` | Quét cả bảng trong lúc khóa | `CHECK ... NOT VALID` → `VALIDATE` → `SET NOT NULL` → bỏ CHECK |
| Tạo index | Chặn mọi ghi trong lúc build | `CREATE INDEX CONCURRENTLY`, một mình một migration, `suppressTransaction: true` |
| Sửa dữ liệu hàng loạt | Khóa mọi dòng tới khi xong | Theo lô, tự loại dòng đã làm, mỗi lô một transaction, ngoài migration, **sau** khi app mới đã chạy |
| Đổi tên hoặc xóa cột | App cũ lỗi ngay, rollback không cứu | Expand–contract ([[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời\|Bài 8]]) |

Trước khi deploy migration lên bảng lớn: **chạy thử trên một bản sao dữ liệu cỡ thật** (restore `pre-deploy-*.dump` vào một container riêng như diễn tập ở [[Bài 13 - Rollback, backup và khôi phục|Bài 13]]) và đo thời gian. Bảng nhỏ trên máy bạn không nói lên gì.

## Bài tập: tự đo trên máy

Container tạm, không đụng volume nào của lab:

```powershell
# Máy cá nhân · PowerShell
docker rm -f -v mig-thu 2>$null        # xóa container thử còn sót từ lần trước (nếu có)
docker run -d --name mig-thu -e POSTGRES_PASSWORD=thu postgres:17
# Chờ server THẬT (nghe TCP), không chờ server tạm lúc khởi tạo (chỉ nghe socket). Tối đa 30 giây.
$ok = $false
for ($i = 0; $i -lt 30; $i++) { Start-Sleep 1; docker exec mig-thu pg_isready -h 127.0.0.1 -U postgres *> $null; if ($LASTEXITCODE -eq 0) { $ok = $true; break } }
if (-not $ok) { throw "PostgreSQL chưa sẵn sàng sau 30 giây. Xem: docker logs mig-thu" }
@'
CREATE TABLE orders (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, customer_id int NOT NULL);
INSERT INTO orders (customer_id) SELECT (random()*50000)::int FROM generate_series(1,2000000);
\timing on
SELECT pg_relation_filenode('orders');
ALTER TABLE orders ADD COLUMN status text NOT NULL DEFAULT 'new';
SELECT pg_relation_filenode('orders');
ALTER TABLE orders ADD COLUMN touched_at timestamptz DEFAULT clock_timestamp();
SELECT pg_relation_filenode('orders');
'@ | docker exec -i mig-thu psql -U postgres -X
```

**Bước 1.** Trước khi chạy khối trên, dự đoán: số `filenode` đổi sau lệnh nào? Chạy để kiểm.

**Bước 2.** NOT NULL theo cách an toàn. Bảng thử chưa có cột `ma_vung`. Dòng đầu thêm cột đó **cho phép null nhưng có mặc định hằng số**: theo Phần 2, mọi dòng cũ đều có giá trị `VN` mà không phải ghi lại bảng. Thiếu mặc định thì cột toàn null, `VALIDATE` sẽ báo lỗi.

```powershell
# Máy cá nhân · PowerShell
@'
ALTER TABLE orders ADD COLUMN ma_vung text DEFAULT 'VN';
SELECT count(*) FILTER (WHERE ma_vung IS NULL) AS con_null FROM orders;
SET client_min_messages = debug1;
ALTER TABLE orders ADD CONSTRAINT ma_vung_not_null CHECK (ma_vung IS NOT NULL) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT ma_vung_not_null;
ALTER TABLE orders ALTER COLUMN ma_vung SET NOT NULL;
ALTER TABLE orders DROP CONSTRAINT ma_vung_not_null;
'@ | docker exec -i mig-thu psql -U postgres -X
```

Mong đợi: `con_null` bằng `0`; sau `VALIDATE` có `verifying table "orders"`; sau `SET NOT NULL` có `sufficient to prove`.

**Bước 3.** Hàng chờ khóa. Mở **ba** cửa sổ PowerShell, mỗi cửa sổ gõ `docker exec -it mig-thu psql -U postgres`, rồi làm đúng thứ tự:

| Thứ tự | Cửa sổ | Gõ | Mong đợi |
|---|---|---|---|
| 1 | 1 | `BEGIN;` rồi `SELECT count(*) FROM orders;` (chưa `COMMIT`) | Trả số dòng, transaction còn mở |
| 2 | 2 | `ALTER TABLE orders ADD COLUMN note text;` | Đứng im |
| 3 | 3 | `SET statement_timeout = '5s';` rồi `SELECT count(*) FROM orders WHERE id < 10;` | Đứng im, sau 5 giây: `canceling statement due to statement timeout` |
| 4 | 1 | `COMMIT;` | Cửa sổ 2 xong ngay: `ALTER TABLE` |

Lượt hai, có `lock_timeout`:

| Thứ tự | Cửa sổ | Gõ | Mong đợi |
|---|---|---|---|
| 1 | 1 | `BEGIN;` rồi `SELECT count(*) FROM orders;` | Như trên |
| 2 | 2 | `SET lock_timeout = '3s';` rồi `ALTER TABLE orders ADD COLUMN note2 text;` | Sau 3 giây: `canceling statement due to lock timeout` |
| 3 | 3 | `RESET statement_timeout;` rồi **ngay sau bước 2** `SELECT count(*) FROM orders WHERE id < 10;` | Đứng chờ một chút, rồi trả `9` ngay khi cửa sổ 2 chịu thua |
| 4 | 1 | `COMMIT;` | |

**[Đã chạy]** cả ba bước đúng nguyên văn trên `postgres:17`, ba phiên chạy song song: bước 3 lượt một, cửa sổ 3 bị cắt ở 5,1 giây; lượt hai, cửa sổ 2 chịu thua ở 3,1 giây và cửa sổ 3 trả `9` ngay sau đó.

**Bước 4.** Dọn: `docker rm -f -v mig-thu`.

> [!todo] Tiêu chí hoàn thành
> - [ ] Chỉ ra được lệnh nào ghi lại bảng bằng số `filenode`.
> - [ ] Thấy được dòng `sufficient to prove` khi đặt NOT NULL theo cách an toàn.
> - [ ] Tự gây được cảnh `SELECT` bị kẹt sau `ALTER TABLE`, rồi gỡ được bằng `lock_timeout`.
> - [ ] Giải thích được vì sao vòng lặp theo lô không nằm trong migration EF, dù `suppressTransaction` làm nó chạy được.

## Liên quan
- [[Bài 8 - Database, migration và seed]] · [[Bài 12 - CD tự động qua SSH]] · [[Bài 13 - Rollback, backup và khôi phục]]
- [[Expand–contract]] · [[Migration]] · [[Backup và restore]]
