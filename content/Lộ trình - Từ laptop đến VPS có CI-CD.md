---
tags: [devops]
loai: lộ trình
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Lộ trình: từ laptop đến VPS có CI/CD

> [!question] Đã deploy lên Render rồi, học VPS và CI/CD để làm gì?
> Render đã làm thay bạn rất nhiều việc: tạo máy, nhận HTTPS, chuyển request vào app, giữ biến môi trường, bấm deploy. Lên VPS, **bạn tự làm từng việc đó**. Học xong bạn hiểu mỗi lớp làm gì, nên khi có lỗi bạn biết tìm ở lớp nào, và khi quay lại dùng nền tảng quản lý bạn biết mình đang trả tiền cho cái gì.

## Năm chặng

```mermaid
graph LR
    C1["Chặng 1<br/>Docker nền tảng"] --> C2["Chặng 2<br/>VPS và mạng"]
    C2 --> C3["Chặng 3<br/>Sẵn sàng phát hành"]
    C3 --> C4["Chặng 4<br/>Deploy từ registry"]
    C4 --> C5["Chặng 5<br/>Vận hành"]
```

### Chặng 1: Docker nền tảng
**Làm được:** đọc và viết [[Dockerfile]] nhiều giai đoạn cho ASP.NET Core, phân biệt [[Image]] và [[Container]], chọn đúng [[Volume]] hay [[Bind mount]], chạy API + PostgreSQL bằng [[Docker Compose]].

**Học ở:** [[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]] → [[Bài 3 - Docker Compose và vòng đời container|Bài 3]], rồi [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]].

**Dấu hiệu sẵn sàng đi tiếp:**
- Giải thích được vì sao build image v2 xong mà API vẫn chạy v1.
- Nói được trong Compose, API gọi database bằng `db:5432` chứ không phải `localhost:5432`, và vì sao.
- Biết lệnh nào xóa dữ liệu PostgreSQL (`down -v`) và lệnh nào không (`down`, `restart`).

### Chặng 2: VPS và mạng
**Làm được:** thuê và đăng nhập VPS bằng [[SSH key]], bật [[Firewall]] mà không tự khóa mình ở ngoài, trỏ [[DNS]] về VPS, giải thích [[Reverse proxy]] và [[TLS và HTTPS|HTTPS]] làm gì.

**Học ở:** [[Bài 4 - Từ Render đến VPS|Bài 4]] → [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]].

**Dấu hiệu sẵn sàng đi tiếp:**
- Vẽ lại được đường đi: trình duyệt → DNS → Nginx :443 → API :8080 → PostgreSQL :5432, và chỉ ra cổng nào được mở ra Internet.
- Đăng nhập VPS bằng tài khoản `deploy` trong một phiên mới sau khi đã tắt đăng nhập bằng mật khẩu.

### Chặng 3: Sẵn sàng phát hành
**Làm được:** tách cấu hình khỏi code, chạy [[Migration]] như một bước riêng, viết workflow GitHub Actions chạy build/test/scan trên mỗi PR, đóng gói image `api` và `web` rồi đẩy lên [[Registry]] (GHCR) theo [[Tag và digest|digest]].

**Học ở:** [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]] → [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]], rồi [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]].

**Dấu hiệu sẵn sàng đi tiếp:**
- Cố ý làm hỏng một test: PR đỏ và **không** merge được.
- Merge vào `main`: hai image xuất hiện trên GHCR; kéo về máy theo digest, chạy được, label khớp SHA commit.

### Chặng 4: Deploy từ registry
**Làm được:** đưa Ondo-Shop lên VPS chỉ bằng cách **kéo image** (không chép file), cấu hình Nginx cho `/api`, `/hubs` và frontend, xin chứng chỉ HTTPS; rồi giao việc deploy cho pipeline qua SSH với khóa chỉ chạy đúng một lệnh, có người duyệt.

**Học ở:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] → [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]] → [[Bài 12 - CD tự động qua SSH|Bài 12]] → [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]].

**Dấu hiệu sẵn sàng đi tiếp:**
- `https://TEN_MIEN/api/v1/product` trả JSON `success: true` từ máy người khác; cổng 8080, 8081, 5432 **không** truy cập được từ Internet.
- Merge một thay đổi nhỏ: production chạy đúng SHA của commit đó mà bạn không SSH vào máy.

### Chặng 5: Vận hành
**Làm được:** [[Rollback]] có điều kiện, backup **tự động** mỗi đêm (mã hóa, ra ngoài VPS, cảnh báo khi không chạy) và **thử restore** trên máy khác, đưa chat AI lên production mà không để AI lỗi kéo shop sập, khoanh vùng lỗi từ ngoài vào trong, biết khi nào cần thêm máy.

**Học ở:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] → [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] → [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]] → [[Lab 6 - Bật chat AI trên VPS|Lab 6]] → [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]] → [[Bài 16 - Khi một VPS không còn đủ|Bài 16]].

**Dấu hiệu hoàn thành:**
- Backup chạy qua đêm không cần bạn; đã nhận cảnh báo thật khi nó không chạy; đã restore một bản tải từ ngoài VPS.
- Chat AI chạy trên production; tắt Ollama hoặc làm hỏng key Groq thì khách vẫn mua hàng được.
- Gặp 502 sau deploy, tự tìm được nguyên nhân từ log mà không restart bừa.

## Lịch học gợi ý (5–7 giờ mỗi tuần)

| Tuần | Đọc | Làm | Bằng chứng xong |
|---|---|---|---|
| 1 | Bài 0–3 | Lab 1 trên Docker Desktop | `docker compose ps` thấy `db` healthy, API trả `/health/ready` 200 |
| 2 | Bài 4–6 | Thuê VPS, SSH key, firewall | Phiên SSH mới vào được bằng `deploy`, chỉ cổng 22/80/443 mở |
| 3 | Bài 7–8 | Chuẩn bị app, migration trên DB thử | Migration chạy trên DB trống, readiness 200 |
| 4 | Bài 9–10 | Lab 2 | CI chặn lỗi trên PR; image `api`, `web` trên GHCR chạy được trên máy |
| 5 | Bài 11–12 | Lab 3, Lab 4 | Website có HTTPS từ image GHCR; merge → production đổi đúng SHA, không SSH tay |
| 6 | Bài 13 | Lab 5 (qua một đêm) | Backup tự chạy, có cảnh báo, restore từ object storage trên máy khác |
| 7 | Bài 14 | Lab 6 | Chat AI trên production; ba lần làm hỏng AI mà shop vẫn bán được |
| 8 | Bài 15–16 | Diễn tập sự cố | Tự giải một lỗi 502 bằng log |

Mỗi buổi: 20–30 phút đọc, 30–45 phút làm, 10 phút ghi "mình dự đoán gì, máy làm gì, vì sao khác". Kết quả khác bài thì **giữ log, đừng thay nhiều thứ cùng lúc**.

> [!warning] Đừng nhảy cóc
> Chặng 4 cần image do CI tạo ở Chặng 3: VPS không bao giờ build hay nhận file chép tay. Và Bài 12 tự động hóa đúng chuỗi lệnh bạn tự gõ **một lần** ở Bài 11; chưa thấy từng pha chạy bằng mắt thì pipeline đỏ sẽ khó biết đỏ vì đâu.

> [!info] Không cần Kubernetes
> Một VPS, Compose, Nginx và quy trình phát hành có kiểm tra là đủ cho dự án nhỏ và vừa. Kubernetes và microservices giải bài toán khác, chỉ cân nhắc khi đã đo thấy một VPS không đủ ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

## Liên quan
- [[00 - Mục lục]] · [[02 - Ôn tập]] · [[Nguồn đã kiểm chứng]]
