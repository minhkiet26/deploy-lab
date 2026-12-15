---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 9 - CI-CD là gì và vì sao cần]]"
aliases: ["CD", "Continuous Deployment"]
---

# Continuous Delivery

**Định nghĩa:** **Continuous Delivery** đưa sản phẩm đã qua CI lên môi trường một cách tự động, lặp lại được, có kiểm tra và đường lùi; lên **production cần người duyệt**. **Continuous Deployment** bỏ bước duyệt.

> [!tip] Nói bằng lời thường
> Mỗi lần code xong và qua kiểm tra, hàng đã đóng hộp sẵn trên kệ: muốn giao cho khách chỉ còn một nút bấm.

## Giải thích
Build một lần, deploy nhiều nơi (cùng digest cho staging và production). Secret theo môi trường, migration là một bước, health check rồi mới coi là xong.

## Ví dụ Ondo-Shop
Dự án mẫu: job `deploy-production` gắn GitHub Environment `production` có required reviewer; bấm duyệt thì digest vừa build được deploy qua SSH ([[Bài 12 - CD tự động qua SSH|Bài 12]]).

> [!warning] Hiểu sai hay gặp
> `deploy.sh` chạy từ laptop vẫn để khóa production trên máy cá nhân và không có lịch sử.

## Nguồn
[Martin Fowler: ContinuousDelivery](https://martinfowler.com/bliki/ContinuousDelivery.html)

## Liên quan
- [[Continuous Integration]] · [[Release]] · [[Registry]] · [[Bài 9 - CI-CD là gì và vì sao cần]]