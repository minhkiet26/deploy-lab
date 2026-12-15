---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 4 - Từ Render đến VPS]]"
aliases: ["Virtual Private Server", "máy chủ ảo"]
---

# VPS

**Định nghĩa:** **VPS** là máy chủ ảo được cấp vCPU, RAM, ổ đĩa và quyền quản trị, chạy trên máy vật lý của nhà cung cấp.

> [!tip] Nói bằng lời thường
> Thuê một máy tính chạy suốt ngày đêm trong trung tâm dữ liệu, bạn điều khiển từ xa qua SSH.

## Giải thích
Khác PaaS (Render): bạn tự lo hệ điều hành, Docker, Nginx, HTTPS, firewall, backup, deploy. Đổi lại có toàn quyền và chi phí thấp. Cloud là **mô hình** rộng hơn; một máy ảo cloud có thể đóng vai VPS.

## Ví dụ Ondo-Shop
Ondo-Shop: Ubuntu 24.04, 2 vCPU, 4 GB RAM làm mốc khởi đầu, chưa tính chạy model AI.

> [!warning] Hiểu sai hay gặp
> Một VPS = một điểm lỗi. Mất máy thì website, API và database cùng dừng.

## Nguồn
[NIST SP 800-145](https://www.nist.gov/publications/nist-definition-cloud-computing)

## Liên quan
- [[SSH key]] · [[Firewall]] · [[DNS]] · [[Bài 4 - Từ Render đến VPS]]