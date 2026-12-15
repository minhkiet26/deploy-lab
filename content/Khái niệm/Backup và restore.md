---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["pg_dump", "sao lưu"]
---

# Backup và restore

**Định nghĩa:** **Backup** là bản sao dữ liệu để khôi phục; **restore** là đưa dữ liệu từ bản sao về. Backup chỉ có giá trị khi đã restore thử thành công.

> [!tip] Nói bằng lời thường
> Backup là chụp lại sổ sách cất ở nơi khác; restore là chép sổ đó vào lại. Chưa từng thử chép lại thì chưa biết bản chụp có đọc được không.

## Giải thích
`pg_dump -Fc` cho bản chụp nhất quán một database khi đang chạy, **không** gồm role (dùng `pg_dumpall --globals-only`). Quy tắc 3-2-1; mã hóa; khóa giải mã không để trên VPS.

## Ví dụ Ondo-Shop
Backup trước mỗi migration trong script deploy; restore thử vào `ondo_restore_test`.

> [!warning] Hiểu sai hay gặp
> Backup chỉ nằm trên chính VPS = mất cùng VPS.

## Nguồn
[pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html), [SQL dump](https://www.postgresql.org/docs/17/backup-dump.html)

## Liên quan
- [[RPO và RTO]] · [[Rollback]] · [[Bài 13 - Rollback, backup và khôi phục]]