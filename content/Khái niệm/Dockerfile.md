---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]"
---

# Dockerfile

**Định nghĩa:** **Dockerfile** là file văn bản liệt kê các bước tạo [[Image]]: từ image nền nào, chép file gì, chạy lệnh gì, khởi động bằng lệnh nào.

> [!tip] Nói bằng lời thường
> Công thức nấu ăn từng bước để ra một image. Cùng công thức, ai nấu cũng ra món giống nhau.

## Giải thích
Mỗi lệnh `RUN`, `COPY`, `ADD` tạo một lớp. Thứ tự lệnh quyết định [[Layer cache]] có dùng lại được không. `EXPOSE` chỉ là **ghi chú**, không mở cổng.

## Ví dụ Ondo-Shop
Dockerfile của Ondo-Shop có 2 giai đoạn: `sdk` để restore + publish, `aspnet` để chạy, `USER $APP_UID` để không chạy bằng root.

> [!warning] Hiểu sai hay gặp
> `COPY . .` trước `dotnet restore` làm mọi thay đổi code đều chạy lại restore.

## Nguồn
[Dockerfile reference](https://docs.docker.com/reference/dockerfile/)

## Liên quan
- [[Multi-stage build]] · [[Build context]] · [[Layer cache]] · [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]