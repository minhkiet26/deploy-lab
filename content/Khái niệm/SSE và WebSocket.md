---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]"
aliases: ["SSE", "WebSocket", "streaming"]
---
# SSE và WebSocket

**Định nghĩa:** **SSE** (Server-Sent Events): server gửi nhiều mẩu dữ liệu trên **một response giữ mở**, một chiều. **WebSocket**: kết nối **hai chiều** giữ mở lâu.

> [!tip] Nói bằng lời thường
> Request thường như gửi thư và nhận thư trả lời một lần. SSE như nghe đài: đài nói dần dần, bạn chỉ nghe. WebSocket như gọi điện: hai bên nói qua lại.

## Giải thích
| | Dùng ở đâu | Nginx cần gì |
|---|---|---|
| SSE | Chat AI trả lời dần (`/api/v1/ai/ask-stream`) | `proxy_buffering off` (không gom cả response rồi mới gửi), `proxy_read_timeout` dài |
| WebSocket | Chat realtime SignalR của Ondo-Shop (`/hubs/...`) | `proxy_http_version 1.1`, header `Upgrade` và `Connection: upgrade` |

Thiếu cấu hình: SSE vẫn chạy nhưng khách thấy mọi thứ hiện ra một lúc ở cuối; WebSocket thì không kết nối được (SignalR tự lùi về cách chậm hơn hoặc lỗi).

## Ví dụ Ondo-Shop
Dự án mẫu gửi event `products` ngay khi tìm xong, rồi `answer` khi model viết xong.

> [!warning] Hiểu sai hay gặp
> Nginx mặc định buffer response. Thấy stream "đứng hình rồi hiện hết một lúc" là dấu hiệu thiếu `proxy_buffering off`.

## Nguồn
[MDN: Server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events), [Nginx WebSocket proxying](https://nginx.org/en/docs/http/websocket.html)

## Liên quan
- [[Nginx]] · [[Reverse proxy]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
