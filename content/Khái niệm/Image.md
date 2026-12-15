---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 0 - Docker giải quyết vấn đề gì]]"
aliases: ["docker image"]
---

# Image

**Định nghĩa:** **Image** là gói **chỉ đọc** chứa ứng dụng cùng mọi thứ nó cần để chạy (runtime, thư viện, file cấu hình mặc định), xếp thành nhiều lớp.

> [!tip] Nói bằng lời thường
> Một hộp đóng gói sẵn app cùng mọi thứ nó cần để chạy, đóng xong không sửa được. Muốn đổi thì đóng hộp mới.

## Giải thích
Image giống một **bản cài đặt đóng băng**: tạo bằng `docker build` từ [[Dockerfile]], lưu trên máy hoặc trên [[Registry]], và gọi bằng [[Tag và digest|tag hoặc digest]]. Từ một image có thể tạo nhiều [[Container]].

## Ví dụ Ondo-Shop
`ondo-shop-api:lab1` chứa runtime ASP.NET Core và `MySystem.API.dll` đã publish, **không** chứa SDK hay mã nguồn.

> [!warning] Hiểu sai hay gặp
> Image **không** chứa dữ liệu database. Rollback image không lấy lại dữ liệu đã mất.

## Nguồn
[Docker overview](https://docs.docker.com/get-started/docker-overview/)

## Liên quan
- [[Container]] · [[Dockerfile]] · [[Layer cache]] · [[Bài 0 - Docker giải quyết vấn đề gì]]