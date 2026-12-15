---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 16: Khi một VPS không còn đủ

> [!abstract] Mục tiêu bài
> Nhận ra **dấu hiệu thật** cho thấy một VPS không còn đủ (không phải cảm giác "chắc phải scale"), và biết các bước tiếp theo theo đúng thứ tự: tối ưu → nâng máy → tách database → nhiều instance API → nền tảng điều phối. Mỗi bước giải quyết gì và đổi lại phải trả gì.
> **Thời gian:** khoảng 50 phút · **Cần:** [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Thứ tự chẩn đoán theo tầng khi website lỗi là gì?
> 2. Exit code 137 gợi ý điều gì?
> 3. Sau sự cố, mục nào trong báo cáo biến kinh nghiệm thành hệ thống?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Ondo-Shop chạy ổn. Bạn đọc một bài về Kubernetes và bắt đầu nghĩ phải "chuẩn bị cho scale". Trước khi thêm bất kỳ thứ gì, câu hỏi đúng là: **chỉ số nào** cho thấy một máy không đủ, và **nút thắt nằm ở đâu**?

---

## Phần 1. Dấu hiệu thật

| Dấu hiệu (đo được) | Nút thắt khả dĩ | Bước đầu tiên |
|---|---|---|
| CPU API cao liên tục khi đông người | Code API | Profile, cache, rồi mới nâng CPU |
| CPU API thấp, request vẫn chậm | Truy vấn DB | Xem query chậm, thêm index ([[Bài 4 - Từ Render đến VPS|Bài 4]] quiz 5) |
| RAM cạn, OOM (137) | API hoặc model AI chung máy với DB | Giới hạn RAM, tách Ollama ra máy khác |
| Downtime khi deploy không chấp nhận được | Một instance, Recreate | Nhiều instance + rolling/blue-green |
| RPO/RTO yêu cầu chặt hơn khả năng backup | Một DB tự quản | DB dịch vụ quản lý có PITR |
| Mất VPS = mất tất cả, không chấp nhận được | Một điểm lỗi | Tách thành phần, dự phòng |

Không có dòng nào là "nhiều người dùng hơn" chung chung. Đo trước bằng [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|công cụ của Bài 15]].

## Phần 2. Bậc thang mở rộng

```mermaid
flowchart LR
    S0["Tối ưu code + query"] --> S1["Nâng VPS (scale up)"]
    S1 --> S2["Tách DB ra dịch vụ quản lý"]
    S2 --> S3["Frontend lên CDN / static hosting"]
    S3 --> S4["Nhiều instance API + load balancer"]
    S4 --> S5["Nền tảng điều phối (Kubernetes...)"]
```

| Bậc | Giải quyết | Phải trả |
|---|---|---|
| **Tối ưu** | Phần lớn vấn đề hiệu năng thật | Thời gian đo và sửa |
| **Nâng VPS** | Thiếu CPU/RAM, không đổi kiến trúc | Tiền; vẫn một điểm lỗi; thường có vài phút tắt máy |
| **DB quản lý** | Backup, PITR, vá lỗi, failover do nhà cung cấp lo | Tiền; độ trễ mạng; ít quyền cấu hình hơn |
| **Frontend lên CDN** | Tải trang nhanh khắp nơi, bớt tải VPS | Cấu hình origin/CORS lại nếu khác tên miền ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]) |
| **Nhiều instance API** | Không downtime khi deploy, chịu lỗi một instance | App phải **không trạng thái**: xem Phần 3 |
| **Điều phối** | Tự lên lịch, tự thay thế, scale tự động | Độ phức tạp vận hành rất lớn |

**[Đề xuất]**: đi từng bậc, chỉ bước lên khi bậc hiện tại có số liệu cho thấy không đủ.

## Phần 3. Chạy nhiều instance API: điều kiện trước

Ondo-Shop hiện có những thứ **gắn với một tiến trình**:

| Thứ | Vấn đề khi có 2 instance | Hướng giải |
|---|---|---|
| `AddDistributedMemoryCache()` | Mỗi instance một cache riêng; OTP lưu ở A, xác minh ở B thì thất bại | Redis (lúc này mới thật sự cần) |
| SignalR `/hubs/chat` | Người dùng ở instance A không nhận tin gửi từ B | SignalR backplane (Redis) hoặc dịch vụ SignalR quản lý **[Chính thức]** ([SignalR scale out](https://learn.microsoft.com/en-us/aspnet/core/signalr/scale)) |
| Data Protection keys | Cookie/antiforgery tạo ở A không giải được ở B | Lưu key chung **[Chính thức]** ([Data Protection configuration](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview)) |
| Migration lúc khởi động | Nhiều instance cùng migrate | Đã tách bước riêng ([[Bài 8 - Database, migration và seed|Bài 8]]) ✓ |
| File upload ghi đĩa local | File chỉ có trên một máy | Object storage |
| Rate limit trong bộ nhớ | Mỗi instance đếm riêng | Rate limit ở proxy hoặc kho chung |

Đây là lý do "thêm một container API" không phải việc 5 phút. Bài [[Bài 8 - Database, migration và seed|migration riêng]], [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|cấu hình qua biến môi trường]] và [[Bài 12 - CD tự động qua SSH|image theo digest]] bạn đã làm là nền móng đúng cho bước này.

## Phần 4. Bạn đã có gì sau khóa học

- Image tái tạo được, chạy được ở bất kỳ đâu có Docker.
- Cấu hình tách khỏi code; bí mật ngoài Git.
- Migration là bước riêng, có backup trước.
- CI chặn lỗi trước khi merge; CD deploy đúng digest, có người duyệt, có rollback.
- Backup đã restore thử; RPO/RTO có con số.
- Giám sát từ ngoài, quy trình chẩn đoán, sổ vận hành.

Những thứ này **không đổi** khi chuyển lên nền tảng lớn hơn; chỉ có nơi chạy container thay đổi.

## Tóm tắt nhớ nhanh

- Scale theo **chỉ số đo được**, không theo cảm giác.
- Thứ tự: tối ưu → nâng máy → DB quản lý → CDN → nhiều instance → điều phối.
- Nhiều instance đòi app không trạng thái: cache, SignalR, Data Protection, file, rate limit.
- Nền móng (image, cấu hình, migration riêng, digest, backup) dùng lại được ở mọi bậc.

## Nguồn chính nên đọc
- [The Twelve-Factor App](https://12factor.net/): đọc *III. Config*, *VI. Processes*, *IX. Disposability*. Đối chiếu với Ondo-Shop.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: trước khi nghĩ tới thêm máy, ghi ra số đo thật (CPU, RAM, p95 thời gian phản hồi) và chỉ ra bậc nào trong bài bạn đang đứng.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Ondo-Shop chậm khi đông người; CPU API 15%, CPU PostgreSQL 95%. Bước hợp lý đầu tiên?
> - A. Chạy thêm hai instance API phía sau load balancer
> - B. Chuyển toàn bộ hệ thống sang Kubernetes
> - C. Đưa frontend lên CDN để giảm tải
> - D. Tìm truy vấn chậm và thêm index phù hợp
>
> > [!success]- Đáp án: D
> > Nút thắt ở DB. Thêm API chỉ gửi thêm truy vấn vào DB đang quá tải.

> [!question] 2. Chạy 2 instance API; người dùng nhận OTP nhưng xác minh thường báo "mã không đúng". Nguyên nhân khả dĩ?
> - A. SMTP gửi trùng một mã OTP cho nhiều người
> - B. Cache trong bộ nhớ riêng ở mỗi instance
> - C. PostgreSQL không lưu được bảng chứa OTP
> - D. Nginx đổi nội dung body của request POST
>
> > [!success]- Đáp án: B
> > OTP lưu ở cache của instance A, request xác minh tới instance B. Cần cache dùng chung.

> [!question] 3. Lợi ích chính của database dịch vụ quản lý so với PostgreSQL trong container trên VPS?
> - A. Truy vấn luôn nhanh hơn PostgreSQL tự chạy
> - B. Không cần viết migration cho schema nữa
> - C. Nhà cung cấp lo backup, PITR, vá lỗi, failover
> - D. Không tốn thêm chi phí so với VPS hiện tại
>
> > [!success]- Đáp án: C
> > Đổi tiền và một phần quyền kiểm soát lấy gánh nặng vận hành dữ liệu.

> [!question] 4. Vì sao tách migration thành bước riêng (Bài 8) giúp ích khi chạy nhiều instance?
> - A. Để các instance không cùng chạy migration
> - B. Để mỗi instance có schema riêng của nó
> - C. Để migration chạy nhanh hơn khi đông người
> - D. Để không còn cần backup trước khi deploy
>
> > [!success]- Đáp án: A
> > Một bước, một tiến trình, trước khi bất kỳ instance mới nào lên.

> [!question] 5. Khi nào nên cân nhắc Kubernetes cho Ondo-Shop?
> - A. Ngay khi có người dùng thật đầu tiên
> - B. Khi muốn CV có thêm một từ khóa mới
> - C. Khi bậc trước đo được là không đủ và có người vận hành
> - D. Khi VPS hiện tại dùng hơn 50% dung lượng ổ
>
> > [!success]- Đáp án: C
> > Độ phức tạp vận hành rất lớn; chỉ đáng khi lợi ích đo được vượt chi phí.

## Thực hành

### Bài tập 1: Đo trước khi nghĩ tới scale
Dùng một công cụ tải đơn giản (ví dụ `k6` hoặc `hey`) gửi 20 request/giây tới `GET /api/v1/product` trên VPS **lab** trong 1 phút. Theo dõi `docker stats` cùng lúc. Ghi: thời gian phản hồi p95, CPU API, CPU DB, RAM.

> [!warning] Chỉ thử tải trên hệ thống của bạn
> Không bắn tải vào website của người khác hay dịch vụ bên thứ ba (SMTP, Groq).

### Bài tập 2: Bảng trạng thái
Lập bảng Phần 3 cho source Ondo-Shop **hiện tại**: mỗi thứ gắn với tiến trình, file nào, cần gì để chạy 2 instance.

### Bài tập 3: Tổng kết khóa
Vẽ (canvas hoặc giấy) toàn bộ hệ thống Ondo-Shop sau khóa học: máy, container, luồng request, luồng deploy, luồng backup. So với [[Sơ đồ kiến trúc.canvas|sơ đồ kiến trúc]] của khóa.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Có số liệu tải thật, nói được nút thắt đầu tiên.
> - [ ] Liệt kê đủ thứ cần sửa trước khi chạy 2 instance.
> - [ ] Tự vẽ được toàn bộ hệ thống không nhìn bài.

## Liên quan
- Bài trước: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- Ôn tập: [[02 - Ôn tập]] · [[Lộ trình - Từ laptop đến VPS có CI-CD]]
- Khái niệm: [[VPS]] · [[Chiến lược deploy]] · [[RPO và RTO]]
- [[00 - Mục lục]]
