---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]"
aliases: ["named volume"]
---

# Volume

**Định nghĩa:** **Volume** là vùng lưu trữ do Docker quản lý, gắn vào [[Container]] và **sống độc lập** với vòng đời container.

> [!tip] Nói bằng lời thường
> Một ổ đĩa rời Docker quản lý. Xóa container (cái máy), ổ đĩa vẫn còn để cắm vào container mới.

## Giải thích
Xóa và tạo lại container, dữ liệu trong volume vẫn còn. `docker compose down` giữ volume; `down -v` **xóa** volume có tên. Tên volume có tiền tố tên project Compose.

## Ví dụ Ondo-Shop
`pgdata:/var/lib/postgresql/data` giữ dữ liệu PostgreSQL 17 của Ondo-Shop.

> [!warning] Hiểu sai hay gặp
> PostgreSQL chỉ đọc `POSTGRES_PASSWORD` và chạy script init khi volume **trống**. Từ image 18 trở đi đường dẫn dữ liệu đổi sang `/var/lib/postgresql`.

## Nguồn
[Volumes](https://docs.docker.com/engine/storage/volumes/), [postgres image](https://hub.docker.com/_/postgres)

## Liên quan
- [[Bind mount]] · [[Backup và restore]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]