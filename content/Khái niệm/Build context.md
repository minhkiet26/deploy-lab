---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]"
aliases: ["ngữ cảnh build"]
---

# Build context

**Định nghĩa:** **Build context** là tập file gửi cho builder khi chạy `docker build`, thường là thư mục ở cuối lệnh (dấu `.`).

> [!tip] Nói bằng lời thường
> Cái thùng đồ bạn đưa cho thợ (Docker) trước khi bảo "đóng gói đi". Thợ chỉ dùng được đồ trong thùng.

## Giải thích
Mọi đường dẫn nguồn của `COPY` tính **từ gốc context**, không phải từ vị trí Dockerfile. `.dockerignore` loại `bin/`, `obj/`, `node_modules/`, `.env` khỏi context: build nhanh hơn và không lọt bí mật vào image.

## Ví dụ Ondo-Shop
`docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .` chạy ở gốc repo: context là cả repo, Dockerfile nằm trong `deploy/`.

> [!warning] Hiểu sai hay gặp
> Thiếu `.dockerignore` có thể chép `appsettings.Development.json` chứa mật khẩu vào image.

## Nguồn
[Build context](https://docs.docker.com/build/concepts/context/)

## Liên quan
- [[Dockerfile]] · [[Biến môi trường và secret]] · [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]