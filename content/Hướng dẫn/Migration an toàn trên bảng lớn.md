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
| Phiên 1: `BEGIN; SELECT count(*) FROM orders;` rồi giữ transaction 12 giây | Giữ khóa `AccessShareLock` |
| Phiên 2: `ALTER TABLE orders ADD COLUMN note text;` | Đứng chờ (`wait_event_type = Lock`) |
| Phiên 3: `SELECT count(*) FROM orders WHERE id < 10;` (vốn tức thì) | **Cũng đứng chờ**, bị `statement_timeout` 3 giây cắt |

### `lock_timeout`: chịu thua sớm thay vì chặn shop

`lock_timeout` hủy lệnh nào chờ khóa lâu hơn mức bạn đặt **[Chính thức]** ([lock_timeout](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-LOCK-TIMEOUT)). Migration thất bại thì deploy dừng ở pha `migrate`, production vẫn chạy bản cũ (đúng như script ở Bài 12). Thử lại vào lúc vắng là xong. Như vậy tốt hơn nhiều so với shop đứng không biết bao lâu.

Trong migration EF, đặt dòng đầu tiên của `Up()`:

```csharp
// Chỉ có hiệu lực trong transaction của migration này (SET LOCAL)
migrationBuilder.Sql("SET LOCAL lock_timeout = '3s';");
migrationBuilder.AddColumn<string>(name: "Note", table: "Orders", nullable: true);
```

**[Đã chạy]** với Npgsql EF Core 10.0.4. Một phiên khác giữ transaction đọc bảng `Orders`, `MigrateAsync()` báo `55P03: canceling statement due to lock timeout` sau khoảng 3 giây. Migration đó **không** được ghi vào `__EFMigrationsHistory`, nên lần chạy sau sẽ thử lại từ đầu.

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

## 5. Lấp dữ liệu theo lô

Đây là bước 2 "chuyển dữ liệu" của expand–contract ở [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]]. Với bảng `Products` vài dòng, một câu `UPDATE` trong migration là đủ. Với bảng lớn, một câu `UPDATE` khóa **mọi dòng nó sửa** tới khi xong.

**[Đã chạy]** trên máy thử (2 triệu dòng):

| Cách | Tổng thời gian | Trong lúc chạy, phiên khác `UPDATE ... WHERE id = 5` (`lock_timeout = '2s'`) |
|---|---|---|
| Một câu `UPDATE orders SET kenh3 = 'web';` | 9,3 giây | **Bị chặn**: `canceling statement due to lock timeout` |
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
- **Đừng đặt vòng lặp này trong migration EF.** Migration chạy trong transaction (Phần 4), nên `COMMIT` sẽ báo lỗi như trên. Lấp dữ liệu là **một bước riêng sau deploy**: chạy tay qua `psql` (như lệnh ở Bài 12 dùng `docker compose exec -T db psql`), hoặc một lệnh riêng của app giống `--seed`.
- **Đi theo khoảng `id`, đừng chỉ `LIMIT`.** **[Đã chạy]** cách `WHERE id IN (SELECT id FROM orders WHERE kenh IS NULL LIMIT 50000)` cũng đúng, nhưng mỗi lô phải quét lại từ đầu bảng để tìm dòng còn null. Trên máy thử nó mất 30,6 giây (trong đó 4 giây là nghỉ giữa 40 lô), so với 16,8 giây theo khoảng `id` (không nghỉ).

> [!warning] App mới phải tự ghi cột mới trước khi lấp
> Thứ tự đúng theo expand–contract: release có migration thêm cột **và** code ghi cột đó cho dòng mới → deploy → **sau đó** chạy vòng lặp cho dòng cũ → kiểm `SELECT count(*) FROM orders WHERE kenh IS NULL;` bằng `0` → release sau mới đặt NOT NULL (Phần 3).

## 6. Bảng tra nhanh

| Thay đổi | Cách thẳng gây gì trên bảng lớn | Cách an toàn |
|---|---|---|
| Thêm cột cho phép null | Tức thì, nhưng vẫn cần ACCESS EXCLUSIVE một khoảnh khắc | `SET LOCAL lock_timeout` để chịu thua sớm |
| Thêm cột có mặc định hằng số | Tức thì | Như trên |
| Thêm cột có mặc định volatile | Ghi lại cả bảng trong lúc khóa | Cột null → lấp theo lô → đặt mặc định → NOT NULL |
| `SET NOT NULL` | Quét cả bảng trong lúc khóa | `CHECK ... NOT VALID` → `VALIDATE` → `SET NOT NULL` → bỏ CHECK |
| Tạo index | Chặn mọi ghi trong lúc build | `CREATE INDEX CONCURRENTLY`, một mình một migration, `suppressTransaction: true` |
| Sửa dữ liệu hàng loạt | Khóa mọi dòng tới khi xong | Theo lô, tự loại dòng đã làm, mỗi lô một transaction, ngoài migration |
| Đổi tên hoặc xóa cột | App cũ lỗi ngay, rollback không cứu | Expand–contract ([[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]]) |

Trước khi deploy migration lên bảng lớn: **chạy thử trên một bản sao dữ liệu cỡ thật** (restore `pre-deploy-*.dump` vào một container riêng như diễn tập ở [[Bài 13 - Rollback, backup và khôi phục|Bài 13]]) và đo thời gian. Bảng nhỏ trên máy bạn không nói lên gì.

## Bài tập: tự đo trên máy

Container tạm, không đụng volume nào của lab:

```powershell
# Máy cá nhân · PowerShell
docker run -d --name mig-thu -e POSTGRES_PASSWORD=thu postgres:17
Start-Sleep 5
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

1. Dự đoán trước: số `filenode` đổi sau lệnh nào? Chạy để kiểm.
2. Làm lại Phần 3 với `SET client_min_messages = debug1;` và tìm dòng `sufficient to prove`.
3. Mở hai cửa sổ PowerShell, làm lại bảng ở Phần 1 (`docker exec -it mig-thu psql -U postgres`), rồi lặp lại với `SET lock_timeout = '3s';` ở phiên `ALTER`.
4. Dọn: `docker rm -f -v mig-thu`.

> [!todo] Tiêu chí hoàn thành
> - [ ] Chỉ ra được lệnh nào ghi lại bảng bằng số `filenode`.
> - [ ] Thấy được dòng `sufficient to prove` khi đặt NOT NULL theo cách an toàn.
> - [ ] Tự gây được cảnh `SELECT` bị kẹt sau `ALTER TABLE`, rồi gỡ được bằng `lock_timeout`.
> - [ ] Giải thích được vì sao vòng lặp theo lô không nằm trong migration EF.

## Liên quan
- [[Bài 8 - Database, migration và seed]] · [[Bài 12 - CD tự động qua SSH]] · [[Bài 13 - Rollback, backup và khôi phục]]
- [[Expand–contract]] · [[Migration]] · [[Backup và restore]]
