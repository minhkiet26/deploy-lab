---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 8 - Database, migration và seed]]"
aliases: ["role", "ondo_app"]
---
# PostgreSQL role và quyền

**Định nghĩa:** **Role** là tài khoản trong PostgreSQL. Mỗi role có quyền riêng trên database, bảng, sequence.

> [!tip] Nói bằng lời thường
> Chìa khóa tổng mở được mọi phòng và đập được tường (`postgres`); chìa khóa phòng chỉ mở cửa, lấy và cất đồ (`ondo_app`).

## Giải thích
| Role | Ai dùng | Quyền |
|---|---|---|
| `postgres` | Migration, backup, bạn khi bảo trì | Mọi quyền, kể cả `CREATE/DROP TABLE` |
| `ondo_app` | API khi phục vụ khách | `SELECT, INSERT, UPDATE, DELETE` trên bảng; dùng sequence. **Không** tạo/xóa bảng |

`init-db.sh` tạo `ondo_app` và đặt **default privileges**: mọi bảng mà `postgres` tạo **sau này** tự cấp quyền cho `ondo_app`. Vì vậy migration (chạy bằng `postgres`) tạo bảng xong, API đọc ghi được ngay.

Mật khẩu của hai role là hai biến khác nhau: `POSTGRES_PASSWORD` (role `postgres`), `APP_DB_PASSWORD` (role `ondo_app`). Cả hai chỉ có tác dụng **lần đầu** tạo volume.

## Ví dụ Ondo-Shop
Đã chạy thử với dự án mẫu: `ondo_app` chạy `DROP TABLE "Products"` → `ERROR: must be owner of table Products`.

> [!warning] Hiểu sai hay gặp
> Đổi `APP_DB_PASSWORD` trong `.env` **không** đổi mật khẩu đã lưu trong database. Phải `ALTER ROLE ondo_app PASSWORD ...` trong psql trước (xem [[Xoay vòng bí mật và nâng cấp]]).

## Nguồn
[PostgreSQL: ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html)

## Liên quan
- [[Migration]] · [[Biến môi trường và secret]] · [[Bài 8 - Database, migration và seed]] · [[Bài 8 - Database, migration và seed]]
