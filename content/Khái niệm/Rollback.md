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

## Giải thích
Rollback **app** (đổi digest) nhanh nhưng chỉ an toàn khi schema tương thích; rollback **frontend** là chạy lại digest `web` cũ; dữ liệu hỏng thì phải **restore** và chấp nhận mất dữ liệu sau thời điểm backup.

## Ví dụ Ondo-Shop
Lab 4: chạy lại script deploy với SHA + digest từ `previous-release.json`, bấm giờ.

> [!warning] Hiểu sai hay gặp
> Rollback image không hoàn tác migration. Dùng expand–contract.

## Nguồn
[EF Core: Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying)

## Liên quan
- [[Migration]] · [[Backup và restore]] · [[Chiến lược deploy]] · [[Bài 13 - Rollback, backup và khôi phục]]