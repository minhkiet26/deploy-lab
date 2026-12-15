---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 9 - CI-CD là gì và vì sao cần]]"
aliases: ["tích hợp liên tục"]
---

# Continuous Integration

**Định nghĩa:** **Continuous Integration** là kiểm tra **tự động** code sau khi ghép (build, test, quét) mỗi lần có thay đổi, để `main` luôn build được và chạy đúng.

> [!tip] Nói bằng lời thường
> Mỗi lần có người nộp bài, máy chấm tự chạy ngay. Lỗi phát hiện trong vài phút thay vì vài tuần.

## Giải thích
Git chỉ phát hiện sửa cùng dòng; CI phát hiện ghép xong có chạy không. Kết hợp branch protection để CI đỏ chặn merge. CI xanh ≠ code tốt nhất.

## Ví dụ Ondo-Shop
Hai PR sửa hai file khác nhau, `GetAll()` bị đổi tên: CI đỏ ở bước build.

> [!warning] Hiểu sai hay gặp
> CI không có branch protection chỉ là trang trí.

## Nguồn
[Martin Fowler: Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html)

## Liên quan
- [[Workflow GitHub Actions]] · [[Continuous Delivery]] · [[Bài 9 - CI-CD là gì và vì sao cần]]