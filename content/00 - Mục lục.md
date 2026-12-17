---
tags: [devops]
loai: mục lục
---

# 00 - Mục lục: Docker, VPS và CI/CD cho dự án thật

> [!abstract] Câu hỏi xuyên suốt cả khóa
> "Dự án của tôi đang chạy ngon trên laptop. Làm sao để **người khác chạy lại được bằng một lệnh**, website **lên tên miền thật có HTTPS**, mỗi lần push code thì **hệ thống tự kiểm tra rồi tự deploy**, và khi hỏng thì **biết lùi về đâu mà không mất dữ liệu**?"

**Ví dụ dùng trong mọi bài:** **Ondo-Shop**, một website bán hàng: frontend chạy trên trình duyệt, API ASP.NET Core .NET 10, database PostgreSQL, thêm trợ lý AI. Người dùng mở `https://shop.example.com`, trình duyệt gọi `GET /api/v1/product`, Nginx chuyển vào API, API đọc PostgreSQL. Mọi bài đều trả lời: **request đó đi qua đâu, cái gì có thể hỏng ở chặng đó, kiểm chứng bằng lệnh gì.**

Bạn thực hành trên **dự án mẫu Ondo-Shop** (tải ở [[Trước khi bắt đầu]]): nhỏ hơn bản thật nhưng cùng hình dạng khi deploy, nên mọi lệnh trong bài chạy nguyên văn. Có dự án riêng thì mỗi lab có ghi chú phần cần tương đương.

Mỗi bài trả lời 3 câu hỏi:

| Câu hỏi | Ý nghĩa |
|---|---|
| **Nó chạy ở đâu?** | Máy cá nhân, container, VPS, máy chạy CI của GitHub hay trình duyệt của khách |
| **Trạng thái nằm ở đâu?** | Code/image, cấu hình/bí mật, hay dữ liệu: ba thứ có vòng đời khác nhau |
| **Kiểm chứng bằng gì?** | `docker compose ps`, `curl.exe`, `nslookup`, log, `/health/ready`, `release.json` |

---

## Thứ tự nên đọc

### Bắt đầu
1. [[Trước khi bắt đầu]]: cần biết gì, tải dự án mẫu, cài đặt, chi phí, khi bí thì làm gì.
2. [[Lộ trình - Từ laptop đến VPS có CI-CD]]: biết mình đang ở đâu và học xong làm được gì.

### Chặng 1: Docker nền tảng
3. [[Bài 0 - Docker giải quyết vấn đề gì]]
4. [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]
5. [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]
6. [[Bài 3 - Docker Compose và vòng đời container]]
7. [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]]: cả shop chạy bằng vài lệnh, đăng nhập admin được, dữ liệu còn sau khi tạo lại container.
8. [[Diễn tập sự cố và tự đánh giá - Chặng 1]]: script cài lỗi ẩn vào một bản shop riêng, bạn tự tìm và sửa; cuối trang là bài tự đánh giá chặng.

### Chặng 2: VPS và mạng
9. [[Bài 4 - Từ Render đến VPS]]
10. [[Bài 5 - DNS, HTTPS và reverse proxy]]
11. [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]
12. [[Diễn tập sự cố và tự đánh giá - Chặng 2]]: khoanh vùng lỗi theo chặng (Nginx, API, firewall).

### Chặng 3: Sẵn sàng phát hành
13. [[Git tối thiểu cho khóa này]]
14. [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]
15. [[Bài 8 - Database, migration và seed]]
16. [[Bài 9 - CI-CD là gì và vì sao cần]]
17. [[Bài 10 - CI với GitHub Actions và GHCR]]
18. [[Lab 2 - CI đầu tiên và image trên GHCR]]: PR có CI chặn lỗi; merge xong thì image `api` và `web` nằm trên GHCR, kéo về chạy được.
19. [[Diễn tập sự cố và tự đánh giá - Chặng 3]]: khóa phiên, migration lỗi, quên migrate, health check nói dối.

### Chặng 4: Deploy từ registry
20. [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
21. [[Dự án khởi động - Tự deploy chính trang học này]]: đi hết đường ống trên một trang không có dữ liệu (Mốc 0–3 bây giờ, Mốc 4–5 sau Bài 12).
22. [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR]]: shop chạy trên tên miền thật, có HTTPS, VPS chỉ kéo image.
23. [[Bài 12 - CD tự động qua SSH]]
24. [[Lab 4 - CD tự động và diễn tập rollback]]: merge một dòng chữ, xem nó tự lên production, rồi lùi lại.
25. [[Diễn tập sự cố và tự đánh giá - Chặng 4]]: nghiệm thu cấu hình có lỗi ẩn; đọc lỗi HTTPS, SSH và deploy.

### Chặng 5: Vận hành
26. [[Bài 13 - Rollback, backup và khôi phục]]
27. [[Lab 5 - Backup tự động và diễn tập khôi phục]]: backup mã hóa mỗi đêm ra ngoài VPS, có cảnh báo, đã khôi phục thử.
28. [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
29. [[Lab 6 - Bật chat AI trên VPS]]: trợ lý AI chạy trên production, không mở cổng Ollama, shop vẫn bán được khi AI lỗi.
30. [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
31. [[Bài 16 - Khi một VPS không còn đủ]]
32. [[Diễn tập sự cố và tự đánh giá - Chặng 5]]: rollback khi schema đã đổi, khôi phục sai thứ tự, ổ đầy, OOM, khóa database, mất máy chủ.

### Sau 12 tuần (tùy chọn)
- [[Mang khung này sang dự án của bạn]]: đọc trước khi làm bài tốt nghiệp hoặc vào một công ty.
- [[Bài tập tốt nghiệp - Deploy một stack khác]]: một app khác trên cùng VPS, chỉ có đề và tiêu chí bằng chứng, không có lời giải.

### Tra cứu và vận hành
- [[Bản đồ tra nhanh]]: lệnh chạy ở đâu, lệnh Compose, bí mật, cổng, file trên VPS, tài khoản.
- [[Từ điển cho người mới]]: mỗi từ một câu bằng lời thường.
- [[Sổ vận hành mẫu]]: việc định kỳ và các bước khi có sự cố, chép về điền cho website của bạn.
- [[Dựng lại VPS từ đầu]]: thứ tự đúng khi mất VPS, kể cả khôi phục database.
- [[Xoay vòng bí mật và nâng cấp]]: đổi mật khẩu, khóa, token và nâng phiên bản mà không làm sập dịch vụ.
- [[Mang khung này sang dự án của bạn]]: đối chiếu từng khái niệm của khóa với AWS, Azure, GitLab CI, Kubernetes, và các câu nên hỏi trước khi đụng vào hệ thống công ty.
- [[Thêm môi trường staging]]: VPS staging riêng, hai environment GitHub, cùng một digest đi qua staging rồi production.
- [[Lab SSH trên máy - tự khóa rồi tự cứu]]: tập sửa cấu hình SSH, tự khóa mình ra ngoài và cứu lại trên một container, trước khi đụng VPS thật (đi kèm Bài 6).
- [[Migration an toàn trên bảng lớn]]: thêm cột, đặt NOT NULL, tạo index, lấp dữ liệu trên bảng hàng triệu dòng mà không khóa shop.
- [[Dọn dẹp sau khóa học]]: tắt mọi thứ để khỏi bị tính tiền.
- [[02 - Ôn tập]]: câu hỏi trộn nhiều bài, làm lại sau 1, 3 và 7 ngày.
- [[Sơ đồ kiến trúc.canvas|Sơ đồ kiến trúc]]: đường đi của một request và một lần deploy, gắn với từng khái niệm.
- [[Phụ lục - Bộ mẫu deploy-playbook]]: bản đồ các file trong dự án mẫu và nên đọc file nào khi nào.
- [[Nguồn đã kiểm chứng]]: link gốc cho mọi nhận định kỹ thuật quan trọng.

---

> [!info] Mức kiểm chứng
> Toàn bộ phần chạy trên máy cá nhân (Chặng 1, Lab 1, phần build/test/migration của Chặng 3, AI với Ollama, khôi phục database) đã được **chạy thật** với dự án mẫu trên Docker Desktop (tháng 12/2026); chỗ nào chạy rồi có nhãn **[Đã chạy]**. Phần cần VPS, tên miền và GitHub thật (Lab 3–6) được viết theo tài liệu chính thức và đã soát kỹ, nhưng chưa chạy trên một VPS thật: nếu kết quả của bạn khác bài, ghi lại thông báo lỗi và đối chiếu theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

> [!tip] Tiến độ học lưu ở đâu
> Trang web lưu bài đã học, kết quả quiz và thẻ ôn tập **trong trình duyệt trên máy này**. Dùng nút **Xuất** ở trang chủ để sao lưu, **Nhập** để chuyển sang máy khác.

## Tra cứu khái niệm

**A. Docker**
- [[Image]] · [[Container]] · [[Dockerfile]] · [[Multi-stage build]] · [[Build context]] · [[Layer cache]] · [[Exit code và OOM]]

**B. Mạng, dữ liệu, cấu hình**
- [[Port publish]] · [[Địa chỉ 0.0.0.0 và 127.0.0.1]] · [[Volume]] · [[Bind mount]] · [[Biến môi trường và secret]] · [[Docker Compose]] · [[Healthcheck]]

**C. Máy chủ và mạng Internet**
- [[VPS]] · [[SSH key]] · [[sudo và user deploy]] · [[Firewall]] · [[DNS]] · [[TLS và HTTPS]] · [[Reverse proxy]] · [[Nginx]] · [[Forwarded headers]] · [[Origin và CORS]] · [[SSE và WebSocket]] · [[systemd timer]]

**D. Ứng dụng và dữ liệu**
- [[Migration]] · [[PostgreSQL role và quyền]] · [[Expand–contract]] · [[Liveness và readiness]] · [[Rate limit]] · [[Embedding và vector]] · [[Backup và restore]] · [[Object storage]] · [[Dead man's switch]] · [[RPO và RTO]]

**E. Phát hành**
- [[Registry]] · [[Tag và digest]] · [[Release]] · [[Staging]] · [[Rollback]] · [[Chiến lược deploy]]

**F. CI/CD**
- [[Continuous Integration]] · [[Continuous Delivery]] · [[Workflow GitHub Actions]] · [[Runner]] · [[Branch protection]] · [[GitHub Environment]] · [[Deploy key]]

---

## Cách đọc ký hiệu

| Ký hiệu | Nghĩa |
|---|---|
| **[Chính thức]** | Có trong tài liệu chính thức: Docker Docs, GitHub Docs, Microsoft Learn, PostgreSQL, Nginx, Let's Encrypt, Ubuntu. Có link nguồn. |
| **[Đã chạy]** | Đã chạy thật với dự án mẫu và thấy đúng kết quả ghi trong bài. |
| **[Đề xuất]** | Cách khóa học chọn. Hợp lý, nhưng không phải cách duy nhất. |
| **(địa chỉ mẫu)** | `203.0.113.10` và `shop.example.com` là địa chỉ dành cho tài liệu. Thay bằng IP và tên miền **của bạn**. |

> [!tip] Quy ước nơi chạy lệnh
> | Nhãn | Nơi chạy |
> |---|---|
> | **Máy cá nhân · PowerShell** | Máy của bạn, PowerShell 7, ở thư mục gốc dự án mẫu `ondo-shop-mau` |
> | **VPS · Bash (deploy)** | Phiên SSH vào Ubuntu bằng user `deploy`; dòng có `sudo` chạy bằng quyền root |
> | **Trong psql** | Phiên PostgreSQL, không phải shell Linux |
> | **GitHub Actions** | Máy chạy tạm GitHub tạo cho một lượt CI, **khác VPS** |
>
> Xem đầy đủ ở [[Bản đồ tra nhanh]].
