---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]"
aliases: ["UFW", "tường lửa"]
---

# Firewall

**Định nghĩa:** **Firewall** quyết định kết nối mạng nào được vào/ra máy. Trên Ubuntu thường dùng **UFW**; nhà cung cấp VPS thường có thêm firewall riêng.

> [!tip] Nói bằng lời thường
> Bảo vệ cổng tòa nhà: chỉ cho khách vào qua những cửa đã ghi trong danh sách (22, 80, 443).

## Giải thích
Request phải qua **mọi** lớp. Ondo-Shop chỉ mở 22, 80, 443. `ufw allow OpenSSH` **trước** `ufw enable`.

## Ví dụ Ondo-Shop
`ufw default deny incoming` + allow OpenSSH/80/443.

> [!warning] Hiểu sai hay gặp
> Cổng Docker [[Port publish|publish]] trên mọi giao diện có thể vượt UFW. DB không có `ports:`.

## Nguồn
[Ubuntu firewalls](https://ubuntu.com/server/docs/firewalls/), [Docker and ufw](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw)

## Liên quan
- [[Port publish]] · [[VPS]] · [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]