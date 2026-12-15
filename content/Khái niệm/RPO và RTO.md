---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["RPO", "RTO"]
---

# RPO và RTO

**Định nghĩa:** **RPO** là lượng dữ liệu tối đa được phép mất (đo bằng thời gian); **RTO** là thời gian ngừng dịch vụ tối đa được phép.

> [!tip] Nói bằng lời thường
> RPO: chấp nhận mất tối đa bao nhiêu phút dữ liệu. RTO: chấp nhận website ngừng tối đa bao lâu.

## Giải thích
RPO quyết định tần suất backup (hoặc cần PITR). RTO chỉ là con số trên giấy cho tới khi diễn tập khôi phục và bấm giờ.

## Ví dụ Ondo-Shop
Ondo-Shop: RPO 24 giờ + backup trước migration; RTO 2 giờ khi mất VPS.

> [!warning] Hiểu sai hay gặp
> Không nói được RPO/RTO bằng con số = chưa có kế hoạch khôi phục.

## Nguồn
[Google SRE: Data integrity](https://sre.google/sre-book/data-integrity/)

## Liên quan
- [[Backup và restore]] · [[Bài 13 - Rollback, backup và khôi phục]]