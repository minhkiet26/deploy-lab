---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 9 - CI-CD là gì và vì sao cần]]"
aliases: ["môi trường staging"]
---
# Staging

**Định nghĩa:** **Staging** là một bản sao của production để thử bản mới trước khi đưa cho khách: cùng image, cấu hình giống, nhưng **database và bí mật riêng**, dữ liệu giả.

> [!tip] Nói bằng lời thường
> Buổi tổng duyệt trước đêm diễn: cùng sân khấu, cùng kịch bản, nhưng khán giả là người nhà.

## Giải thích
Có staging thì phải trả thêm: một VPS nữa (hoặc chạy chung VPS với tên project, cổng, database khác), một tên miền phụ (`staging.shop.example.com`), thêm công vận hành.

**Khóa này không bắt buộc dựng staging.** Lab 4 chỉ có môi trường `production` với một bước người duyệt. Staging là bước nâng cấp khi dự án có người dùng thật và có nhiều người cùng merge.

Vì dùng **cùng image**, staging và production khác nhau chỉ ở `.env`: mật khẩu database, tên miền (`ALLOWED_HOSTS`), key Groq. Đó là lý do mọi cấu hình phải đọc từ biến môi trường.

## Ví dụ Ondo-Shop
Khóa này **không** dựng staging: merge vào `main` → người duyệt bấm nút → production. Khi thêm staging sau này: merge → tự deploy staging → thử → người duyệt bấm nút → production dùng **đúng digest** đã chạy ở staging.

> [!warning] Hiểu sai hay gặp
> Staging dùng chung database với production thì không còn là chỗ thử an toàn: một migration lỗi ở staging phá luôn dữ liệu thật.

## Nguồn
[GitHub: Using environments for deployment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

## Liên quan
- [[Continuous Delivery]] · [[GitHub Environment]] · [[Bài 12 - CD tự động qua SSH]] · [[Bài 9 - CI-CD là gì và vì sao cần]] · [[Thêm môi trường staging]]
