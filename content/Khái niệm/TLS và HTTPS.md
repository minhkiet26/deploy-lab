---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 5 - DNS, HTTPS và reverse proxy]]"
aliases: ["HTTPS", "chứng chỉ", "Let's Encrypt"]
---

# TLS và HTTPS

**Định nghĩa:** **HTTPS** là HTTP chạy trên **TLS**: mã hóa đường truyền, phát hiện sửa đổi và xác minh máy chủ bằng **chứng chỉ**.

> [!tip] Nói bằng lời thường
> HTTPS là gửi thư trong phong bì niêm phong: người đưa thư thấy địa chỉ nhưng không đọc được nội dung, và có giấy tờ chứng minh đúng người nhận.

## Giải thích
Let's Encrypt cấp chứng chỉ miễn phí; Certbot xin và gia hạn tự động. Kiểu HTTP-01 cần **cổng 80** mở và DNS đúng. HTTPS **không** sửa lỗi phân quyền trong app.

## Ví dụ Ondo-Shop
`certbot --nginx -d shop.example.com` rồi `certbot renew --dry-run`.

> [!warning] Hiểu sai hay gặp
> Thử đi thử lại khi lỗi dễ chạm giới hạn của Let's Encrypt; dùng `--dry-run`/`--staging`.

## Nguồn
[Let's Encrypt challenge types](https://letsencrypt.org/docs/challenge-types/), [Certbot](https://certbot.eff.org/instructions?ws=nginx&os=snap)

## Liên quan
- [[DNS]] · [[Reverse proxy]] · [[Bài 5 - DNS, HTTPS và reverse proxy]]