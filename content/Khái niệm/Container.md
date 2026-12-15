---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 0 - Docker giải quyết vấn đề gì]]"
aliases: ["docker container"]
---

# Container

**Định nghĩa:** **Container** là một phiên bản đang chạy (hoặc đã dừng) của [[Image]]: image + một **lớp ghi** riêng + cấu hình lúc tạo (biến môi trường, cổng, mount).

> [!tip] Nói bằng lời thường
> Image là khuôn bánh, container là chiếc bánh đúc ra từ khuôn. Nhiều bánh chung một khuôn, mỗi bánh trang trí riêng được, ăn (xóa) bánh thì khuôn vẫn còn.

## Giải thích
Container là **tiến trình được cô lập**, dùng chung kernel với máy chủ, không phải máy ảo. Cấu hình gắn vào lúc tạo: muốn đổi image hay biến môi trường phải **tạo lại**, `restart` không đủ.

## Ví dụ Ondo-Shop
`api` và `db` trong Compose của Ondo-Shop là hai container chạy từ hai image khác nhau, nói chuyện qua mạng nội bộ.

> [!warning] Hiểu sai hay gặp
> Lớp ghi **mất khi xóa container**. Dữ liệu cần giữ phải nằm trong [[Volume]].

## Nguồn
[What is a container](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)

## Liên quan
- [[Image]] · [[Volume]] · [[Docker Compose]] · [[Bài 0 - Docker giải quyết vấn đề gì]]