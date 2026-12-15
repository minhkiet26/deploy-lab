---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["quay lui"]
---

# Rollback

**Định nghĩa:** **Rollback** là đưa hệ thống về [[Release]] trước khi bản mới có vấn đề.

> [!tip] Nói bằng lời thường
> Quay về bản trước khi bản mới có lỗi, giống bấm "hoàn tác" cho cả website.

## Giải thích
Rollback **app** (đổi digest) nhanh nhưng chỉ an toàn khi schema tương thích; rollback **frontend** là chạy lại digest `web` cũ (`ondo-rollback 1 --web-only`); dữ liệu hỏng thì phải **restore** và chấp nhận mất dữ liệu sau thời điểm backup.

## Ví dụ Ondo-Shop
`sudo ondo-rollback` đọc `deploy-history.log` rồi chạy lại script deploy với SHA + digest của bản đã chọn: `0` khi deploy vừa hỏng ở verify, `1` khi bản mới chạy được nhưng sai. "Re-run jobs" trên GitHub cũng được nhưng chỉ trong 30 ngày. [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] diễn tập và bấm giờ.

> [!warning] Hiểu sai hay gặp
> Rollback image không hoàn tác migration. Dùng expand–contract.

## Nguồn
[EF Core: Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying)

## Liên quan
- [[Migration]] · [[Backup và restore]] · [[Chiến lược deploy]] · [[Bài 13 - Rollback, backup và khôi phục]]