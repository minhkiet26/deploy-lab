---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 8 - Database, migration và seed]]"
aliases: ["mở rộng rồi thu gọn"]
---
# Expand–contract

**Định nghĩa:** **Expand–contract** là cách đổi schema qua nhiều release để bản app cũ và mới đều chạy được với cùng database.

> [!tip] Nói bằng lời thường
> Chuyển nhà: dọn đồ sang nhà mới trước (expand), ở song song vài hôm, chắc chắn không còn gì ở nhà cũ rồi mới trả nhà (contract).

## Giải thích
Ví dụ đổi cột `Price` thành `PriceVnd`:

| Release | Schema | App đọc / ghi | Nguồn đúng |
|---|---|---|---|
| v2 (expand) | Thêm `PriceVnd` cho phép NULL; **trigger** chép qua lại giữa hai cột mỗi lần `INSERT`, `UPDATE`; backfill `WHERE "PriceVnd" IS DISTINCT FROM "Price"` | `Price` / cả hai | `Price` |
| v3 | Đếm dòng lệch (`IS DISTINCT FROM`) phải bằng 0, không thì dừng migration; có thể đặt `PriceVnd` NOT NULL | `PriceVnd` / `PriceVnd` | `PriceVnd` |
| v4 (contract) | Xóa trigger, xóa cột `Price` | `PriceVnd` | `PriceVnd` |

Trong suốt v2–v3, rollback về bản trước vẫn an toàn vì cột cũ còn đó **và vẫn đúng**. Bản cũ không chỉ thêm dòng mà còn **sửa** dòng cũ (đổi giá); nếu chỉ dựa vào code app ghi cả hai cột, lần sửa của bản cũ làm cột mới giữ giá trị cũ. Đếm `IS NULL` không bắt được dòng như vậy, đếm `IS DISTINCT FROM` thì bắt được. Trigger trong database giữ hai cột khớp dù bản nào ghi. Ví dụ đã chạy, có cả lỗi của cách "chép một lần, đọc dự phòng": [[Bài 8 - Database, migration và seed#Ai đang ghi, và cột nào là nguồn đúng?|Bài 8 Phần 6]].
## Ví dụ Ondo-Shop
Điều kiện được phép xóa cột cũ: không còn bản app nào đang chạy hoặc có thể rollback về mà đọc cột đó, và số dòng **lệch** giữa hai cột là 0.

> [!warning] Hiểu sai hay gặp
> Đổi tên cột trong **một** migration (`RENAME COLUMN`) làm bản app cũ lỗi ngay khi rollback.

## Nguồn
[Martin Fowler: Parallel Change](https://martinfowler.com/bliki/ParallelChange.html) · [PostgreSQL: CREATE TRIGGER](https://www.postgresql.org/docs/17/sql-createtrigger.html)

## Liên quan
- [[Migration]] · [[Rollback]] · [[Bài 13 - Rollback, backup và khôi phục]] · [[Bài 8 - Database, migration và seed]] · [[Migration an toàn trên bảng lớn]]
