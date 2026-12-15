---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]"
---

# Bind mount

**Định nghĩa:** **Bind mount** gắn một file hoặc thư mục **cụ thể trên máy chủ** vào [[Container]].

> [!tip] Nói bằng lời thường
> Đục một lỗ từ container nhìn thẳng vào một thư mục của máy thật: sửa bên này, bên kia thấy ngay.

## Giải thích
Hợp với file cấu hình bạn tự quản (`init-db.sh`, cấu hình Nginx), thêm `:ro` để chỉ đọc. Khác [[Volume]]: đường dẫn do bạn chọn, quyền file theo máy chủ.

## Ví dụ Ondo-Shop
`./init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro`.

> [!warning] Hiểu sai hay gặp
> Bind mount dữ liệu database trên Windows/Docker Desktop dễ gặp vấn đề quyền và hiệu năng; dùng volume.

## Nguồn
[Bind mounts](https://docs.docker.com/engine/storage/bind-mounts/)

## Liên quan
- [[Volume]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]