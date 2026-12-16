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

| Release | Schema | App |
|---|---|---|
| v2 (expand) | Thêm cột `PriceVnd` cho phép NULL | Ghi cả hai cột, đọc `PriceVnd` nếu có, không thì `Price` |
| Backfill | `UPDATE ... SET "PriceVnd" = "Price" WHERE "PriceVnd" IS NULL` | Kiểm: `SELECT count(*) WHERE "PriceVnd" IS NULL` phải bằng 0 |
| v3 | Chạy **lại** backfill trên (bắt các dòng bản cũ ghi sau lần backfill đầu), có thể đặt `PriceVnd` NOT NULL; **bỏ** NOT NULL của `Price` nếu cột cũ có ràng buộc đó | Chỉ đọc ghi `PriceVnd` |
| v4 (contract) | Xóa cột `Price` | Không còn bản nào đọc `Price` |

Trong suốt v2–v3, rollback về bản trước vẫn an toàn vì cột cũ còn đó. Nhưng mỗi lần bản cũ chạy (trước khi bản mới thay nó, hay sau một lần rollback) là có thể có dòng mới chỉ có cột cũ: backfill phải chạy lại ngay trước khi siết ràng buộc. Ví dụ đã chạy, có lỗi thật khi bỏ bước này: [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8 Phần 6]].

## Ví dụ Ondo-Shop
Điều kiện được phép xóa cột cũ: không còn bản app nào đang chạy hoặc có thể rollback về mà đọc cột đó, và số dòng chưa backfill là 0.

> [!warning] Hiểu sai hay gặp
> Đổi tên cột trong **một** migration (`RENAME COLUMN`) làm bản app cũ lỗi ngay khi rollback.

## Nguồn
[Martin Fowler: Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)

## Liên quan
- [[Migration]] · [[Rollback]] · [[Bài 13 - Rollback, backup và khôi phục]] · [[Bài 8 - Database, migration và seed]] · [[Migration an toàn trên bảng lớn]]
