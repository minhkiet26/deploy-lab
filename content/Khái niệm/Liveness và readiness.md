---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]"
aliases: ["health endpoint", "/health/ready"]
---

# Liveness và readiness

**Định nghĩa:** **Liveness** trả lời "tiến trình còn đáp ứng không"; **readiness** trả lời "đã đủ điều kiện phục vụ chưa" (DB, schema, quyền).

> [!tip] Nói bằng lời thường
> Liveness hỏi "còn thở không?"; readiness hỏi "đã sẵn sàng tiếp khách chưa?" (đã nối được database chưa).

## Giải thích
Running ≠ [[Healthcheck|healthy]] ≠ ready. Readiness dùng **tài khoản thật** của app, trả 503 không lộ chi tiết lỗi. Bằng chứng cuối vẫn là một request nghiệp vụ.

## Ví dụ Ondo-Shop
`/health/live` luôn 200; `/health/ready` truy vấn `Products` và `Users`.

> [!warning] Hiểu sai hay gặp
> Readiness không gửi email hay gọi dịch vụ trả tiền thật.

## Nguồn
[Health checks in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks)

## Liên quan
- [[Healthcheck]] · [[Release]] · [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]