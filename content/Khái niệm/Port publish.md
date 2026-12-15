---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]"
aliases: ["publish cổng", "ports"]
---

# Port publish

**Định nghĩa:** **Port publish** (`-p`, `ports:`) nối một cổng trên **máy chủ** tới cổng trong [[Container]].

> [!tip] Nói bằng lời thường
> Container có cửa riêng bên trong. Publish cổng là trổ một cửa ở tường máy host thông vào cửa đó.

## Giải thích
`"127.0.0.1:8080:8080"` chỉ nghe trên loopback của máy chủ; bỏ IP thì nghe **mọi** giao diện. Cổng Docker publish có thể **vượt qua UFW** vì Docker tự quản lý luật iptables/nftables.

## Ví dụ Ondo-Shop
API Ondo-Shop publish `127.0.0.1:8080` cho Nginx; `db` **không** có `ports:`.

> [!warning] Hiểu sai hay gặp
> `EXPOSE` không publish. Và publish trên `0.0.0.0` thì [[Firewall|UFW]] có thể không chặn được.

## Nguồn
[Port publishing](https://docs.docker.com/engine/network/port-publishing/), [Docker and ufw](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw)

## Liên quan
- [[Firewall]] · [[Reverse proxy]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]