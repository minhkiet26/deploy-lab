---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["S3", "bucket"]
---
# Object storage

**Định nghĩa:** **Object storage** là kho lưu file qua Internet (Amazon S3, Cloudflare R2, Backblaze B2…). File nằm trong **bucket**, truy cập bằng access key.

> [!tip] Nói bằng lời thường
> Tủ gửi đồ ở nơi khác thành phố: nhà bạn cháy thì đồ trong tủ vẫn còn.

## Giải thích
- **S3-compatible**: nói chuyện bằng cùng "ngôn ngữ" với Amazon S3, nên một công cụ (rclone) dùng được cho mọi nhà cung cấp.
- Tạo **hai key**: VPS dùng key **chỉ ghi** (hoặc ghi + đọc) vào đúng một bucket; máy cá nhân dùng key **chỉ đọc** để khôi phục. Mất VPS không làm lộ quyền xóa backup.
- Gói miễn phí khoảng 10 GB (Cloudflare R2, Backblaze B2) là đủ cho khóa học.

## Ví dụ Ondo-Shop
Backup đêm của dự án mẫu: `pg_dump` → mã hóa `age` → `rclone copy` lên `offsite:ten-bucket/ondo-shop`.

> [!warning] Hiểu sai hay gặp
> Backup chỉ nằm trên chính VPS không phải backup ngoài: mất VPS là mất cả hai.

## Nguồn
[rclone S3](https://rclone.org/s3/)

## Liên quan
- [[Backup và restore]] · [[Lab 5 - Backup tự động và diễn tập khôi phục]] · [[Bài 13 - Rollback, backup và khôi phục]]
