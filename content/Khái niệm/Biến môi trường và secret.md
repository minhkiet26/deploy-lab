---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]"
aliases: ["secret", ".env"]
---

# Biến môi trường và secret

**Định nghĩa:** **Biến môi trường** đưa cấu hình vào ứng dụng lúc chạy; **secret** là cấu hình mà lộ ra sẽ gây hại (mật khẩu, khóa, token).

> [!tip] Nói bằng lời thường
> Code là cái máy, biến môi trường là các nút chỉnh gắn bên ngoài: cùng một máy, chỉnh nút khác nhau cho máy tính của bạn và cho VPS. Secret là những nút có mật khẩu, không được ghi vào code.

## Giải thích
ASP.NET Core đổi `__` thành `:` (`ConnectionStrings__PostgresSql`). File `.env` của Compose dùng để **thay biến trong `compose.yaml`**, không tự đổ vào container. `ARG` có thể lộ trong lịch sử image. `VITE_*` nhúng vào JavaScript lúc build nên **công khai**.

## Ví dụ Ondo-Shop
`.env` trên VPS quyền 600 chứa `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `GROQ_API_KEY`; `compose.yaml` dùng `${APP_DB_PASSWORD:?Chưa đặt APP_DB_PASSWORD}` để dừng nếu thiếu, và khối `x-api-env` chuyển từng biến vào container `api`.

> [!warning] Hiểu sai hay gặp
> Không đặt secret trong `VITE_*`, `ARG`, Git hay log. Lộ trên GitHub thì **thu hồi** trước, dọn lịch sử sau.

## Nguồn
[Configuration in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/), [Compose interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [Vite env](https://vite.dev/guide/env-and-mode)

## Liên quan
- [[Docker Compose]] · [[Deploy key]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]