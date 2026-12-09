---
tags: [devops]
loai: mục lục
---

# 00 - Mục lục: Docker, VPS và CI/CD cho dự án thật

> [!abstract] Câu hỏi xuyên suốt cả bộ
> "Ondo-Shop đang chạy ngon trên laptop. Làm sao để **người khác chạy lại được bằng một lệnh**, website **lên tên miền thật có HTTPS**, mỗi lần push code thì **hệ thống tự kiểm tra rồi tự deploy**, và khi hỏng thì **biết lùi về đâu mà không mất dữ liệu**?"

**Ví dụ dùng trong mọi bài:** dự án **Ondo-Shop** của bạn: frontend React + TypeScript/Vite, backend ASP.NET Core .NET 10 (`MySystem.API` → `MySystem.Service` → `MySystem.Repository`), PostgreSQL có pgvector. Người dùng mở `https://shop.example.com/shop`, trình duyệt gọi `GET /api/v1/product`, Nginx chuyển vào API, API đọc PostgreSQL. Mọi bài đều trả lời: **request đó đi qua đâu, cái gì có thể hỏng ở chặng đó, kiểm chứng bằng lệnh gì.**

**Trọng tâm:** đi từ "Docker là gì" tới một quy trình phát hành thật: CI chặn code lỗi, CD đưa đúng bản đã kiểm tra lên VPS, có backup và rollback. Mỗi bài trả lời 3 câu hỏi:

| Câu hỏi | Ý nghĩa |
|---|---|
| **Nó chạy ở đâu?** | Laptop, container, VPS, runner GitHub hay trình duyệt của khách |
| **Trạng thái nằm ở đâu?** | Code/image, cấu hình/bí mật, hay dữ liệu: ba thứ có vòng đời khác nhau |
| **Kiểm chứng bằng gì?** | `docker compose ps`, `curl`, `dig`, log, readiness, `release.json` |

---

## Thứ tự nên đọc

### Bắt đầu
1. [[Lộ trình - Từ laptop đến VPS có CI-CD]]: biết mình đang ở đâu và học xong làm được gì.

### Chặng 1: Docker nền tảng
2. [[Bài 0 - Docker giải quyết vấn đề gì]]
3. [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]
4. [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]
5. [[Bài 3 - Docker Compose và vòng đời container]]
6. [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]]: API + PostgreSQL chạy bằng một lệnh, dữ liệu còn sau khi tạo lại container.

### Chặng 2: VPS và mạng
7. [[Bài 4 - Từ Render đến VPS]]
8. [[Bài 5 - DNS, HTTPS và reverse proxy]]
9. [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]

### Chặng 3: Sẵn sàng phát hành
10. [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]
11. [[Bài 8 - Database, migration và seed]]
12. [[Bài 9 - CI-CD là gì và vì sao cần]]
13. [[Bài 10 - CI với GitHub Actions và GHCR]]
14. [[Lab 2 - CI đầu tiên và image trên GHCR]]: PR có CI chặn lỗi; merge xong thì image `api` và `web` nằm trên GHCR, kéo về chạy được.

### Chặng 4: Deploy từ registry
15. [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
16. [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]]: website chạy trên tên miền thật, có HTTPS, VPS chỉ kéo image.
17. [[Bài 12 - CD tự động qua SSH]]
18. [[Lab 4 - CD tự động và diễn tập rollback]]: merge một dòng chữ, xem nó tự lên production, rồi lùi lại.

### Chặng 5: Vận hành
19. [[Bài 13 - Rollback, backup và khôi phục]]
20. [[Lab 5 - Backup tự động và diễn tập khôi phục]]: backup mã hóa mỗi đêm ra ngoài VPS, có cảnh báo, đã restore thử.
21. [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
22. [[Lab 6 - Bật chat AI trên VPS]]: chat AI chạy trên production, không mở cổng Ollama, shop vẫn bán được khi AI lỗi.
23. [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
24. [[Bài 16 - Khi một VPS không còn đủ]]

### Ôn tập, sơ đồ, nguồn
- [[02 - Ôn tập]]: câu hỏi trộn nhiều bài, làm lại sau 1, 3 và 7 ngày.
- [[Sơ đồ kiến trúc.canvas|Sơ đồ kiến trúc]]: đường đi của một request và một lần deploy, gắn với từng khái niệm.
- [[Phụ lục - Bộ mẫu deploy-playbook]]: bản đồ các file mẫu (workflow, Compose, script deploy) và nên đọc file nào khi nào.
- [[Nguồn đã kiểm chứng]]: link gốc cho mọi nhận định kỹ thuật quan trọng.

### Theo dõi
- [[Tiến độ học.base|Tiến độ học]]: đổi `status` từng ghi chú thành `chưa học`, `đang học` hoặc `đã hiểu`.

---

> [!warning] Mức kiểm chứng của cả bộ
> Bộ này viết lại từ tài liệu bạn tự soạn trước đây (xem [[Nguồn đã kiểm chứng#Tài liệu gốc|Tài liệu gốc]]) và đối chiếu với tài liệu chính thức được dẫn link. **Chưa có lệnh Docker, VPS hay workflow nào được chạy trong lúc soạn** (Docker Desktop chưa bật, chưa có VPS/GitHub thật). Mỗi Lab là lần kiểm chứng đầu tiên của bạn: làm xong, sửa nhãn trong bài thành **[Đã chạy]** nếu kết quả khớp.

## Tra cứu khái niệm

**A. Docker**
- [[Image]] · [[Container]] · [[Dockerfile]] · [[Multi-stage build]] · [[Build context]] · [[Layer cache]]

**B. Mạng, dữ liệu, cấu hình**
- [[Port publish]] · [[Volume]] · [[Bind mount]] · [[Biến môi trường và secret]] · [[Docker Compose]] · [[Healthcheck]]

**C. Máy chủ và mạng Internet**
- [[VPS]] · [[SSH key]] · [[Firewall]] · [[DNS]] · [[TLS và HTTPS]] · [[Reverse proxy]] · [[Forwarded headers]] · [[Origin và CORS]]

**D. Ứng dụng và dữ liệu**
- [[Migration]] · [[Liveness và readiness]] · [[Backup và restore]] · [[RPO và RTO]]

**E. Phát hành**
- [[Registry]] · [[Tag và digest]] · [[Release]] · [[Rollback]] · [[Chiến lược deploy]]

**F. CI/CD**
- [[Continuous Integration]] · [[Continuous Delivery]] · [[Workflow GitHub Actions]] · [[Runner]] · [[Deploy key]]

---

## Cách đọc ký hiệu nguồn

| Ký hiệu | Nghĩa |
|---|---|
| **[Chính thức]** | Có trong tài liệu chính thức: Docker Docs, GitHub Docs, Microsoft Learn, PostgreSQL, Nginx, Let's Encrypt, Ubuntu. Có link nguồn. |
| **[Đã chạy]** | Đã chạy thử và thấy đúng kết quả ghi trong bài. Hiện bộ này **chưa có** nhãn này: bạn tự thêm sau khi làm Lab. |
| **[Đề xuất]** | Cách tổ chức hoặc lựa chọn của giáo trình cho Ondo-Shop. Hợp lý, nhưng không phải cách duy nhất. |
| **(địa chỉ mẫu)** | `203.0.113.10` và `shop.example.com` là địa chỉ dành cho tài liệu. Thay bằng IP và tên miền **bạn kiểm soát**. |

> [!tip] Quy ước nơi chạy lệnh
> | Nhãn | Nơi chạy |
> |---|---|
> | **Máy cá nhân · PowerShell** | Windows của bạn, ở thư mục gốc Ondo-Shop |
> | **VPS · Bash** | Phiên SSH vào Ubuntu |
> | **Trong psql** | Phiên PostgreSQL, không phải shell Linux |
> | **GitHub Actions** | Runner GitHub tạo cho một lượt chạy, **khác VPS** |
