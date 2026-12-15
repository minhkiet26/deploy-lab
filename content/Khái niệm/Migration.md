---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 8 - Database, migration và seed]]"
aliases: ["EF migrations", "migrate"]
---

# Migration

**Định nghĩa:** **Migration** là một bước thay đổi schema có tên và thứ tự, được ghi lại trong bảng lịch sử (`__EFMigrationsHistory`).

> [!tip] Nói bằng lời thường
> Mỗi lần sửa cấu trúc database được ghi thành một bước có số thứ tự, giống sổ sửa nhà. Máy nào cũng làm lại đúng các bước theo đúng thứ tự.

## Giải thích
Khác `EnsureCreated` (không lịch sử, chuyển sang migrations không liền mạch). Production áp dụng bằng SQL script, migration bundle, hoặc một tiến trình riêng; tránh để app phục vụ HTTP giữ quyền DDL. Thiết kế kiểu expand–contract để rollback code vẫn chạy với schema mới.

## Ví dụ Ondo-Shop
`docker compose run --rm migrate` (cờ `--migrate`, tài khoản `postgres`) trước khi thay API.

> [!warning] Hiểu sai hay gặp
> Migration lỗi phải trả exit code khác 0. Rollback image **không** hoàn tác schema.

## Nguồn
[Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying), [EnsureCreated](https://learn.microsoft.com/en-us/ef/core/managing-schemas/ensure-created)

## Liên quan
- [[Backup và restore]] · [[Rollback]] · [[Bài 8 - Database, migration và seed]]