---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 5 - DNS, HTTPS và reverse proxy]]"
aliases: []
---
# Nginx

**Định nghĩa:** **Nginx** là phần mềm web server: trả file tĩnh, và làm [[Reverse proxy]] chuyển request vào app phía sau.

> [!tip] Nói bằng lời thường
> Nginx giống quầy lễ tân của tòa nhà: khách nào cũng vào cửa chính (cổng 80/443), lễ tân xem khách hỏi gì rồi chỉ sang đúng phòng.

## Giải thích
Trong khóa này có **hai Nginx khác nhau**, đừng lẫn:

| | Nginx trên host (VPS) | Nginx trong image `web` |
|---|---|---|
| Cài bằng | `apt install nginx` (Bài 6) | `FROM nginx:1.30-alpine` trong `frontend/Dockerfile` (Bài 10) |
| Nghe | Cổng 80, 443 từ Internet | Cổng 80 **bên trong** container, publish ra `127.0.0.1:8081` |
| Việc | Kết thúc HTTPS, chia đường `/api`, `/health` → API; còn lại → `web` | Chỉ trả file HTML/JS/CSS đã build |
| Cấu hình | `/etc/nginx/sites-available/ondo-shop` | `frontend/web.conf` (nằm trong image) |

Khi chạy lab trên máy, service `proxy` trong `compose.yaml` đóng vai Nginx trên host.

## Ví dụ Ondo-Shop
Request `https://shop.example.com/api/v1/product`: Nginx host nhận ở 443 → gỡ TLS → thấy `/api/` → chuyển tới `127.0.0.1:8080` (API). Request `https://shop.example.com/` → chuyển tới `127.0.0.1:8081` (Nginx trong `web`) → trả `index.html`.

> [!warning] Hiểu sai hay gặp
> Sửa `frontend/web.conf` trên VPS không có tác dụng: file đó nằm **trong image**. Muốn đổi phải build image `web` mới.

## Nguồn
[Nginx Beginner’s Guide](https://nginx.org/en/docs/beginners_guide.html)

## Liên quan
- [[Reverse proxy]] · [[TLS và HTTPS]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · [[Bài 5 - DNS, HTTPS và reverse proxy]]
