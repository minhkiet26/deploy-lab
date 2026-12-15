---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["Healthchecks.io", "heartbeat"]
---
# Dead man's switch

**Định nghĩa:** **Dead man's switch** là cảnh báo dựa trên **sự im lặng**: một dịch vụ chờ tín hiệu định kỳ, quá hạn không nhận thì báo động.

> [!tip] Nói bằng lời thường
> Người gác đêm phải bấm chuông mỗi giờ. Một giờ không nghe chuông thì quản lý biết có chuyện, dù người gác không kịp gọi.

## Giải thích
Script backup tự báo lỗi chỉ khi nó **được chạy**. VPS mất điện, timer hỏng, ổ đầy làm script không chạy: không ai báo. Healthchecks.io giải quyết: script ping `HC_URL` khi xong; quá *Period + Grace* không có ping thì gửi email.

Dự án mẫu dùng hai check: `backup` (mỗi ngày) và `disk` (mỗi giờ, gửi `/fail` khi ổ ≥ 80%).

## Ví dụ Ondo-Shop
Diễn tập nhanh: tạm đặt Period 5 phút, Grace 1 phút, tắt timer, đợi email, rồi trả lại Period 1 ngày.

> [!warning] Hiểu sai hay gặp
> Chỉ cấu hình báo khi lỗi (`/fail`) mà không đặt Period thì vẫn không biết khi script không chạy.

## Nguồn
[Healthchecks.io docs](https://healthchecks.io/docs/)

## Liên quan
- [[Backup và restore]] · [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] · [[Bài 13 - Rollback, backup và khôi phục]]
