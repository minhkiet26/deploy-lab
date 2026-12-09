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

## Giải thích
ASP.NET Core đổi `__` thành `:` (`ConnectionStrings__PostgresSql`). File `.env` của Compose dùng để **thay biến trong `compose.yaml`**, không tự đổ vào container. `ARG` có thể lộ trong lịch sử image. `VITE_*` nhúng vào JavaScript lúc build nên **công khai**.

## Ví dụ Ondo-Shop
`.env` trên VPS quyền 600 chứa `POSTGRES_PASSWORD`, `JWT_KEY`; `compose.yaml` dùng `${JWT_KEY:?Set JWT_KEY}` để dừng nếu thiếu.

> [!warning] Hiểu sai hay gặp
> Không đặt secret trong `VITE_*`, `ARG`, Git hay log. Lộ trên GitHub thì **thu hồi** trước, dọn lịch sử sau.

## Nguồn
[Configuration in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/), [Compose interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [Vite env](https://vite.dev/guide/env-and-mode)

## Liên quan
- [[Docker Compose]] · [[Deploy key]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]