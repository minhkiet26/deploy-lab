---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]"
aliases: ["0.0.0.0", "127.0.0.1", "loopback"]
---
# Địa chỉ 0.0.0.0 và 127.0.0.1

**Định nghĩa:** `127.0.0.1` (localhost, loopback) là "chính máy này". `0.0.0.0` khi **nghe** nghĩa là "nhận kết nối từ mọi giao diện mạng".

> [!tip] Nói bằng lời thường
> Một căn nhà có cửa trong (chỉ người trong nhà đi được) và cửa ra phố. Nghe `127.0.0.1` = chỉ mở cửa trong. Nghe `0.0.0.0` = mở mọi cửa.

## Giải thích
Cùng một con số nhưng **ai đang nói** thì nghĩa khác:

| Câu | Nghĩa | Tốt hay xấu |
|---|---|---|
| App **trong container** nghe `127.0.0.1:8080` | Chỉ chính container gọi được. Docker chuyển cổng vào thì không ai trả lời | **Hỏng**: `ports: 8080:8080` rồi vẫn không gọi được |
| App trong container nghe `0.0.0.0:8080` | Nhận kết nối Docker chuyển vào | **Đúng**: image .NET mặc định như vậy |
| Compose `ports: "127.0.0.1:8080:8080"` | Chỉ **máy host** gọi được cổng 8080 | **Tốt** trên VPS: Internet không vào thẳng API |
| Compose `ports: "8080:8080"` (không ghi IP = `0.0.0.0`) | Mọi máy trên Internet gọi được cổng 8080 của VPS | **Nguy hiểm** trên VPS, và Docker còn vượt qua UFW |

Hai chuyện "0.0.0.0 tốt" và "0.0.0.0 nguy hiểm" không mâu thuẫn: một cái là cửa **của container** (chỉ Docker đi vào), cái kia là cửa **của VPS** ra Internet.

## Ví dụ Ondo-Shop
Kiểm tra app trong container đang nghe địa chỉ nào: `docker compose exec api cat /proc/net/tcp` khó đọc; cách dễ hơn là đọc log khởi động .NET (`Now listening on: http://[::]:8080` = mọi địa chỉ) hoặc thử `curl.exe http://127.0.0.1:8080/health/live` từ máy host.

> [!warning] Hiểu sai hay gặp
> Trong container, `localhost` là **chính container đó**, không phải máy host và không phải container khác. API gọi database phải dùng tên service `db`.

## Nguồn
[Docker: Port publishing](https://docs.docker.com/engine/network/port-publishing/)

## Liên quan
- [[Port publish]] · [[Firewall]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]
