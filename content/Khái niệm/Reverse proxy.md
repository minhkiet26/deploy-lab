---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 5 - DNS, HTTPS và reverse proxy]]"
aliases: ["proxy ngược"]
---

# Reverse proxy

**Định nghĩa:** **Reverse proxy** nhận request thay ứng dụng phía sau rồi chuyển tiếp, thường kiêm kết thúc TLS và phục vụ file tĩnh.

> [!tip] Nói bằng lời thường
> Lễ tân đứng ở cửa chính: nhận mọi khách, xem khách hỏi gì rồi dẫn vào đúng phòng phía sau.

## Giải thích
Nginx chọn website theo `server_name`. `proxy_pass` **không** có URI giữ nguyên đường dẫn. WebSocket cần `proxy_http_version 1.1` + `Upgrade`/`Connection`. SPA cần `try_files ... /index.html` (với Ondo-Shop, nằm trong Nginx của image `web`). 502 = proxy không nhận được phản hồi hợp lệ từ app.

## Ví dụ Ondo-Shop
Nginx trên host: `/` → container `web` ở `127.0.0.1:8081`, `/api/` → API ở `127.0.0.1:8080` (Ondo-Shop thật thêm `/hubs/` cho SignalR). Trên máy, service `proxy` của lab đóng đúng vai này ở cổng 8000.

> [!warning] Hiểu sai hay gặp
> `proxy_pass http://upstream/;` có `/` cuối sẽ cắt tiền tố `location`.

## Nguồn
[proxy_pass](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass), [WebSocket proxying](https://nginx.org/en/docs/http/websocket.html)

## Liên quan
- [[Forwarded headers]] · [[TLS và HTTPS]] · [[Bài 5 - DNS, HTTPS và reverse proxy]]