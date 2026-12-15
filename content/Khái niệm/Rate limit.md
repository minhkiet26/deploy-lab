---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]"
aliases: ["giới hạn tần suất", "429"]
---
# Rate limit

**Định nghĩa:** **Rate limit** giới hạn số request một người (theo IP hoặc tài khoản) được gửi trong một khoảng thời gian. Vượt thì nhận **429 Too Many Requests**.

> [!tip] Nói bằng lời thường
> Quầy phát nước mỗi người tối đa 10 ly mỗi phút. Muốn chia đúng thì phải nhận ra đúng từng người.

## Giải thích
Hai nơi có thể trả 429, phải phân biệt:

| Ai trả 429 | Dấu hiệu |
|---|---|
| **Shop của bạn** (ASP.NET Core rate limiter) | Response 429 ngay, log API có dòng `-> 429` |
| **Groq** (hạn mức tài khoản của bạn) | API vẫn trả 200/503 cho khách, log API có `Groq answered 429` |

Giới hạn theo IP chỉ đúng khi API thấy **IP thật** của khách ([[Forwarded headers]]). Nếu không, mọi khách chung một IP (của Nginx) và chung một hạn mức. Nhiều người dùng chung Wi-Fi văn phòng cũng chung một IP công khai.

## Ví dụ Ondo-Shop
Dự án mẫu: đăng nhập 5 lần/phút/IP (đã thử: lần thứ 6 nhận 429); AI 10 lần/phút theo tài khoản nếu đã đăng nhập, không thì theo IP.

> [!warning] Hiểu sai hay gặp
> Đặt `UseRateLimiter()` **trước** `UseAuthentication()` thì limiter không biết người gọi là ai, mọi người rơi về giới hạn theo IP.

## Nguồn
[Rate limiting middleware in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit)

## Liên quan
- [[Forwarded headers]] · [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]] · [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
