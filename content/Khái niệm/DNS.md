---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 5 - DNS, HTTPS và reverse proxy]]"
aliases: ["Domain Name System", "bản ghi A"]
---

# DNS

**Định nghĩa:** **DNS** đổi tên miền thành địa chỉ IP (và lưu các bản ghi khác như CNAME, TXT, NS).

> [!tip] Nói bằng lời thường
> Danh bạ điện thoại của Internet: bạn nhớ tên `shop.example.com`, máy tra ra số `203.0.113.10`.

## Giải thích
Sửa bản ghi ở nơi **nameserver** đang trỏ tới. Resolver cache kết quả theo **TTL**: hạ TTL **trước** khi đổi IP. Bản ghi A chỉ chứa IP, không cổng, không đường dẫn.

## Ví dụ Ondo-Shop
`shop` A → `203.0.113.10`.

> [!warning] Hiểu sai hay gặp
> AAAA cũ trỏ sai làm máy ưu tiên IPv6 không vào được.

## Nguồn
[Cloudflare: What is DNS](https://www.cloudflare.com/learning/dns/what-is-dns/)

## Liên quan
- [[TLS và HTTPS]] · [[Reverse proxy]] · [[Bài 5 - DNS, HTTPS và reverse proxy]]