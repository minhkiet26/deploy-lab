---
tags: [devops]
loai: lộ trình
status: chưa học
nguon_kiem_tra: 2026-12-17
---

# Lộ trình: từ laptop đến VPS có CI/CD

> [!question] Đã deploy lên Render rồi, học VPS và CI/CD để làm gì?
> Render (một dịch vụ chạy web hộ bạn) đã làm thay rất nhiều việc: tạo máy, nhận HTTPS, chuyển request vào app, giữ biến môi trường, bấm deploy. Lên VPS, **bạn tự làm từng việc đó**. Học xong bạn hiểu mỗi lớp làm gì, nên khi có lỗi bạn biết tìm ở lớp nào, và khi quay lại dùng nền tảng quản lý bạn biết mình đang trả tiền cho cái gì. Chưa dùng Render bao giờ cũng không sao: coi Render là "danh sách việc bạn sắp phải tự làm".

## Năm chặng

```mermaid
graph LR
    C1["Chặng 1<br/>Docker nền tảng"] --> C2["Chặng 2<br/>VPS và mạng"]
    C2 --> C3["Chặng 3<br/>Sẵn sàng phát hành"]
    C3 --> C4["Chặng 4<br/>Deploy từ registry"]
    C4 --> C5["Chặng 5<br/>Vận hành"]
```

### Chặng 1: Docker nền tảng
**Làm được:** đọc hiểu [[Dockerfile]] nhiều giai đoạn, phân biệt [[Image]] và [[Container]], chọn đúng [[Volume]] hay [[Bind mount]], chạy cả shop (API, PostgreSQL, frontend) bằng [[Docker Compose]].

**Học ở:** [[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]] → [[Bài 3 - Docker Compose và vòng đời container|Bài 3]], rồi [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]], rồi [[Diễn tập sự cố và tự đánh giá - Chặng 1|Diễn tập Chặng 1]].

**Dấu hiệu sẵn sàng đi tiếp:**
- Lab 1 xong: `/health/ready` trả `{"status":"ready"}`, `/api/v1/product` trả danh sách, đăng nhập admin được ở `http://localhost:8000`.
- Giải thích được vì sao build image mới xong mà container vẫn chạy bản cũ.
- Nói được trong Compose, API gọi database bằng `db:5432` chứ không phải `localhost:5432`, và vì sao.
- Biết lệnh nào xóa dữ liệu PostgreSQL (`down -v`) và lệnh nào không (`down`, `restart`).
- Qua tự đánh giá Chặng 1: phần A–D đúng ít nhất 7/8 ý, một ca ngẫu nhiên (`drill.ps1 -Chang 1`) ĐẠT trong thời gian gợi ý.

### Chặng 2: VPS và mạng
**Làm được:** đăng nhập VPS bằng [[SSH key]], bật [[Firewall]] mà không tự khóa mình ở ngoài, trỏ [[DNS]] về VPS, giải thích [[Reverse proxy]] và [[TLS và HTTPS|HTTPS]] làm gì.

**Học ở:** [[Bài 4 - Từ Render đến VPS|Bài 4]] → [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], [[Lab SSH trên máy - tự khóa rồi tự cứu|Lab SSH trên máy]], rồi [[Diễn tập sự cố và tự đánh giá - Chặng 2|Diễn tập Chặng 2]]. Có thể **đọc** Bài 6 bây giờ và chỉ thuê VPS, làm theo nó khi tới Chặng 4 (xem lịch bên dưới) để đỡ tiền.

**Dấu hiệu sẵn sàng đi tiếp:**
- Vẽ lại được đường đi: trình duyệt → DNS → Nginx :443 → API :8080 → PostgreSQL :5432, và chỉ ra cổng nào được mở ra Internet.
- Giải thích được vì sao cookie đăng nhập có cờ `Secure` không chạy trên `http://IP`.
- Qua tự đánh giá Chặng 2: gặp lỗi qua proxy thì gọi hai lần (qua Nginx, thẳng vào API) và nói được lỗi ở chặng nào.

### Chặng 3: Sẵn sàng phát hành
**Làm được:** đọc hiểu những chỗ trong code giúp app chạy đúng sau proxy, tách cấu hình khỏi code, chạy [[Migration]] và tạo admin như những bước riêng, dùng Git theo nhánh và PR, để GitHub Actions build/test mỗi PR, đóng gói image `api` và `web` rồi đẩy lên [[Registry]] (GHCR) theo [[Tag và digest|digest]].

**Học ở:** [[Git tối thiểu cho khóa này]], [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]] → [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]], rồi [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]], rồi [[Diễn tập sự cố và tự đánh giá - Chặng 3|Diễn tập Chặng 3]].

**Dấu hiệu sẵn sàng đi tiếp:**
- Cố ý làm hỏng một test: PR đỏ và **không** merge được.
- Merge vào `main`: hai image xuất hiện trên GHCR; kéo về máy theo digest, chạy được, nhãn `revision` khớp SHA commit.
- Qua tự đánh giá Chặng 3: sửa được migration lỗi (ca 16) mà bản đang chạy vẫn ghi được.

### Chặng 4: Deploy từ registry
**Làm được:** đưa website lên VPS chỉ bằng cách **kéo image** (không chép code), cấu hình Nginx và HTTPS; rồi giao việc deploy cho pipeline qua SSH với khóa chỉ chạy đúng một lệnh, có người duyệt.

**Học ở:** [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] → [[Dự án khởi động - Tự deploy chính trang học này|Dự án khởi động]] → [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]] → [[Bài 12 - CD tự động qua SSH|Bài 12]] → [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], rồi [[Diễn tập sự cố và tự đánh giá - Chặng 4|Diễn tập Chặng 4]].

**Dấu hiệu sẵn sàng đi tiếp:**
- `https://TEN_MIEN/api/v1/product` trả JSON `"success":true` từ máy người khác; đăng nhập admin được qua HTTPS; cổng 8080, 8081, 5432 **không** truy cập được từ Internet.
- Merge một thay đổi nhỏ: production chạy đúng SHA của commit đó mà bạn không SSH vào máy.
- Quay về bản trước bằng `sudo ondo-rollback` (0 khi deploy vừa hỏng ở verify, 1 khi bản mới chạy nhưng sai).
- Qua tự đánh giá Chặng 4: có danh sách nghiệm thu bắt được lỗi ẩn (trang chủ xanh mà đăng nhập hỏng).

### Chặng 5: Vận hành
**Làm được:** [[Rollback]] có điều kiện, backup **tự động** mỗi đêm (mã hóa, ra ngoài VPS, cảnh báo khi không chạy) và **thử khôi phục**, đưa trợ lý AI lên production mà không để AI lỗi kéo shop sập, khoanh vùng lỗi từ ngoài vào trong, biết khi nào cần thêm máy.

**Học ở:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]] → [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]] → [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]] → [[Lab 6 - Bật chat AI trên VPS|Lab 6]] → [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]] → [[Bài 16 - Khi một VPS không còn đủ|Bài 16]], rồi [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]].

**Dấu hiệu hoàn thành:**
- Backup chạy qua đêm không cần bạn; đã nhận cảnh báo thật khi nó không chạy; đã khôi phục một bản tải từ ngoài VPS.
- Trợ lý AI chạy trên production; tắt Ollama hoặc làm hỏng key Groq thì khách vẫn xem và mua hàng được.
- Gặp 502 sau deploy, tự tìm được nguyên nhân từ log mà không restart bừa.
- Qua tự đánh giá Chặng 5: dựng lại shop từ backup (ca 25) trong 45 phút, có RTO đo được.

## Lịch học gợi ý (5–7 giờ mỗi tuần, 12 tuần)

| Tuần | Đọc | Làm | Bằng chứng xong |
|---|---|---|---|
| 1 | Trước khi bắt đầu, Bài 0–1 | Cài Docker Desktop, PowerShell 7, Git; tải dự án mẫu; build image `api` | `docker run --rm hello-world` chạy; `docker image ls` có image `ondo-shop-api:manual-v1` (build ở Bài 1; tag `:lab` có từ Lab 1) |
| 2 | Bài 2–3 | Lab 1 | `/health/ready` trả `ready`, `/api/v1/product` trả danh sách, đăng nhập admin ở `localhost:8000` |
| 3 | Bài 4–6 (**chỉ đọc**, chưa thuê VPS) | **Đầu tuần, trước khi đọc:** [[Diễn tập sự cố và tự đánh giá - Chặng 1\|Diễn tập Chặng 1]]. Sau khi đọc: [[Lab SSH trên máy - tự khóa rồi tự cứu\|Lab SSH]]; ôn tập Chặng 1–2 (trang [[02 - Ôn tập]]) | Tự đánh giá Chặng 1 đạt; vẽ ra giấy đường đi request và các cổng; tự khóa rồi tự cứu được trong Lab SSH |
| 4 | Git tối thiểu, Bài 7–8 | **Đầu tuần, trước khi đọc:** [[Diễn tập sự cố và tự đánh giá - Chặng 2\|Diễn tập Chặng 2]]. Sau khi đọc: đọc code dự án mẫu theo bài; chạy lại 6 bước Lab 1 từ volume trống | Tự đánh giá Chặng 2 đạt; giải thích được từng dòng `Program.cs` mà Bài 7 chỉ ra; `migrate` → `admin` đều thoát `0` |
| 5 | Bài 9–10 | Lab 2; ngay sau đó [[Diễn tập sự cố và tự đánh giá - Chặng 3\|Diễn tập Chặng 3]] (lần đầu, đủ A–F) | PR đỏ không merge được; image `api`, `web` trên GHCR chạy được trên máy; tự đánh giá Chặng 3 đạt **trước** khi thuê VPS |
| 6 | Bài 11 | **Thuê VPS**, làm theo Bài 6; có một tên miền (DuckDNS miễn phí hoặc mua, xem [[Trước khi bắt đầu]]); Dự án khởi động Mốc 0–3 | `https://learn.TEN_MIEN` mở được từ 4G |
| 7 | | Lab 3; ôn lại: một ca ngẫu nhiên `drill.ps1 -Chang 3` (không mở đáp án) | `https://shop.TEN_MIEN` đăng nhập admin được; IP thật của bạn xuất hiện trong log API |
| 8 | Bài 12 | Dự án khởi động Mốc 4–5 | Merge → trang học tự đổi SHA; đã diễn tập deploy hỏng |
| 9 | | Lab 4; ôn tập Chặng 3–4; [[Diễn tập sự cố và tự đánh giá - Chặng 4\|Diễn tập Chặng 4]] | Merge → shop đổi SHA; `sudo ondo-rollback 0` sau một bản hỏng cố tình |
| 10 | Bài 13 | Lab 5 (cần qua một đêm) | Backup tự chạy, có cảnh báo, khôi phục được |
| 11 | Bài 14 | Lab 6 | Trợ lý AI trên production; ba lần làm hỏng AI mà shop vẫn chạy |
| 12 | Bài 15–16 | [[Diễn tập sự cố và tự đánh giá - Chặng 5\|Diễn tập Chặng 5]] (ca 25 là bản tập trên máy của [[Dựng lại VPS từ đầu]]); ôn tập tổng | Ghi được RTO đo thật vào [[Sổ vận hành mẫu]] |
| 13+ (tùy chọn) | [[Mang khung này sang dự án của bạn]] | [[Bài tập tốt nghiệp - Deploy một stack khác]]: một app khác (ví dụ Node + PostgreSQL) trên cùng VPS, không có lời giải | Có bằng chứng cho mọi tiêu chí G0–F4 của bài tập; tự xếp mình vào thang 5 mức ở cuối bài |

Mỗi buổi: 20–30 phút đọc, 30–45 phút làm, 10 phút ghi "mình dự đoán gì, máy làm gì, vì sao khác". Kết quả khác bài thì **giữ log, đừng thay nhiều thứ cùng lúc**. Ôn tập: làm lại thẻ ôn tập trên trang chủ sau 1, 3 và 7 ngày.

> [!tip] Diễn tập sự cố làm lịch dài thêm
> Mỗi trang diễn tập mất khoảng 2–3 giờ (các ca, rồi phần tự đánh giá A–F). Mỗi trang nằm **ngay sau lab cuối của chặng**, trước khi sang chặng sau, đúng như mục "Khi nào dùng" của trang đó. Tuần 4 và tuần 5 vì vậy nặng nhất: quá tải thì giãn mỗi tuần thành hai, đừng dời diễn tập ra sau. Riêng Chặng 3: chưa qua tự đánh giá thì **chưa thuê VPS**, vì Chặng 4 dựng trên đúng những kỹ năng đó. Đừng bỏ phần E và F: lab dạy bạn làm theo, diễn tập mới cho biết bạn tự xử lý được khi không ai nói nguyên nhân. Môi trường diễn tập chạy hoàn toàn trên máy, không tốn tiền VPS.

> [!tip] Chi phí VPS theo lịch này
> Thuê từ tuần 6 tới tuần 12, khoảng 7 tuần, tức 2 tháng tiền VPS. Nhiều nhà cung cấp tính theo giờ: nghỉ dài thì backup, xóa VPS, khi học tiếp dựng lại theo [[Dựng lại VPS từ đầu]] (cũng là một lần diễn tập). Làm thêm Tuần 13+ thì giữ VPS tới khi xong bài tập tốt nghiệp. Học xong: [[Dọn dẹp sau khóa học]].

> [!tip] Học nhanh hơn hoặc chậm hơn
> Có nhiều thời gian (12–15 giờ/tuần): gộp từng cặp tuần, xong trong khoảng 6 tuần. Ít thời gian: giữ thứ tự, kéo dài mỗi tuần thành hai. Đừng đổi thứ tự các lab.

> [!warning] Đừng nhảy cóc
> Chặng 4 cần image do CI tạo ở Chặng 3: VPS không bao giờ build hay nhận code chép tay. Và Bài 12 tự động hóa đúng chuỗi lệnh bạn tự chạy **một lần** ở Lab 3; chưa thấy từng pha chạy bằng mắt thì pipeline đỏ sẽ khó biết đỏ vì đâu.

> [!info] Không có tên miền?
> Dùng tên miền phụ miễn phí của [DuckDNS](https://www.duckdns.org) (`ten-ban.duckdns.org`): Let's Encrypt vẫn cấp HTTPS bình thường. Chỉ có IP thì vẫn làm được tới hết Lab 3 bằng `http://IP`, nhưng **đăng nhập admin sẽ không chạy** (cookie `Secure` cần HTTPS, giải thích ở [[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]).

> [!info] Không cần Kubernetes
> Một VPS, Compose, Nginx và quy trình phát hành có kiểm tra là đủ cho dự án nhỏ và vừa. Kubernetes và microservices giải bài toán khác, chỉ cân nhắc khi đã đo thấy một VPS không đủ ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

## Liên quan
- [[00 - Mục lục]] · [[Trước khi bắt đầu]] · [[02 - Ôn tập]] · [[Bản đồ tra nhanh]] · [[Nguồn đã kiểm chứng]]
