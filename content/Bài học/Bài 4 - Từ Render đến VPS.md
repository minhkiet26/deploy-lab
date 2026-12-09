---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 4: Từ Render đến VPS

> [!abstract] Mục tiêu bài
> Hiểu [[VPS]] là gì và khác Cloud, PaaS thế nào; liệt kê những việc Render đã làm thay bạn; lần theo một request "xem danh sách sản phẩm" từ trình duyệt tới PostgreSQL; chọn cấu hình máy và bố trí thư mục trên VPS có lý do.
> **Thời gian:** khoảng 50 phút · **Cần:** đã làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. `restart` và `up -d` khác nhau thế nào khi bạn vừa đổi `.env`?
> 2. Thứ tự 6 lệnh khởi động Ondo-Shop là gì? Dừng ở bước nào nếu migration lỗi?
> 3. Running, healthy, ready: mỗi cái trả lời câu hỏi gì?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp. Nhớ lại khó một chút mới là lúc trí nhớ được củng cố.

## Vấn đề mở đầu

Tắt laptop, backend trên Render vẫn chạy. Bạn chưa bao giờ phải nghĩ tới HTTPS, firewall hay chuyện máy chủ khởi động lại. Giờ thuê một VPS: nhận về **một địa chỉ IP và một tài khoản SSH**. Không URL, không HTTPS, không có gì chạy.

Ai sẽ làm những việc mà trước giờ bạn không nhìn thấy? **Bạn.**

---

## Phần 1. Máy chủ, VPS, Cloud

**Máy chủ (server)** có hai nghĩa: phần cứng cung cấp tài nguyên, hoặc **chương trình** chờ và xử lý yêu cầu. Kestrel là máy chủ web của ASP.NET Core; PostgreSQL là máy chủ cơ sở dữ liệu.

**VPS (Virtual Private Server)** là một máy chủ ảo được cấp tài nguyên (vCPU, RAM, ổ đĩa) và quyền quản trị, chạy trên máy vật lý của nhà cung cấp **[Chính thức]** ([AWS: What is a VPS](https://aws.amazon.com/what-is/vps/)). Lúc mới tạo nó giống một máy Ubuntu vừa cài: chưa có Ondo-Shop, chưa biết tên miền của bạn.

**Cloud computing** là **mô hình** cung cấp tài nguyên qua mạng, tự phục vụ, co giãn, đo theo mức dùng **[Chính thức]** ([NIST SP 800-145](https://www.nist.gov/publications/nist-definition-cloud-computing)). Cloud rộng hơn việc thuê máy: có database quản lý sẵn, object storage, hàng đợi, load balancer... Một máy ảo trên cloud có thể đóng đúng vai trò "VPS".

| Mô hình | Bạn thuê | Bạn tự lo |
|---|---|---|
| **IaaS** (hạ tầng) | Máy ảo / VPS | Hệ điều hành, phần mềm, cấu hình, dữ liệu |
| **PaaS** (nền tảng) | Nơi chạy app (Render) | Code, cấu hình app, dữ liệu, theo dõi hành vi |
| **SaaS** (phần mềm) | App hoàn chỉnh (Gmail) | Tài khoản và dữ liệu của mình |

Dù mô hình nào, **lỗi phân quyền trong code của bạn vẫn là của bạn**: nền tảng có HTTPS không sửa được endpoint trả đơn hàng của người khác **[Chính thức]** ([Shared responsibility](https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility)).

## Phần 2. Render đã làm gì cho bạn

| Trên Render | Trên VPS bạn phải tự |
|---|---|
| Chọn gói, bấm tạo | Tạo VPS, cài Docker, Nginx ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]) |
| Nhập biến môi trường trên dashboard | Tạo `.env` quyền 600 trên VPS ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]) |
| Xem log trên web | `docker compose logs`, log Nginx, `journalctl` |
| Nhận `xxx.onrender.com` có HTTPS | [[DNS]], [[Reverse proxy|Nginx]], chứng chỉ, gia hạn ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]) |
| Bấm deploy / tự deploy khi push | Build, chuyển phiên bản, kiểm tra, rollback ([[Bài 12 - CD tự động qua SSH|Bài 12]]) |

**[Chính thức]** ([Render: Web Services](https://render.com/docs/web-services))

## Phần 3. IP, cổng và địa chỉ lắng nghe

`http://203.0.113.10:8080/api/v1/product` gồm: giao thức `http`, **IP** `203.0.113.10` (tìm đúng máy), **cổng** `8080` (tìm đúng chương trình trên máy), **đường dẫn** `/api/v1/product` (app quyết định controller nào xử lý).

| Giá trị | Ý nghĩa |
|---|---|
| IP công khai | Định tuyến được từ Internet (vẫn cần firewall cho phép) |
| IP riêng | Chỉ dùng trong mạng riêng |
| `127.0.0.1` / `localhost` | Chính môi trường đang kết nối |
| Bind `0.0.0.0` | Nghe trên **mọi** giao diện IPv4 của môi trường đó. Không phải địa chỉ để khách gõ vào |

## Phần 4. Các lớp cửa (firewall)

Request phải qua **mọi** lớp: firewall của nhà cung cấp → firewall hệ điều hành (UFW) → chương trình có nghe đúng cổng không. Một lớp cho phép chưa có nghĩa tất cả đều cho phép.

| Cổng | Ai cần | Mục đích |
|---|---|---|
| 22/TCP | Bạn (ưu tiên IP tin cậy) | SSH |
| 80/TCP | Người dùng, Let's Encrypt | HTTP, rồi chuyển sang HTTPS |
| 443/TCP | Người dùng | Website + API qua HTTPS |
| 8080 | **Chỉ** Nginx trên VPS (loopback) | Nginx → API |
| 5432 | **Chỉ** mạng Docker nội bộ | API → PostgreSQL |

Chỉ 22, 80, 443 mở ra Internet. Đó là mục tiêu của [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]].

## Phần 5. Theo dấu một lần xem danh sách sản phẩm

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant D as DNS resolver
    participant N as Nginx trên VPS
    participant A as API (container)
    participant P as PostgreSQL (container)
    B->>D: IP của shop.example.com?
    D-->>B: 203.0.113.10
    B->>N: HTTPS GET /api/v1/product
    N->>A: HTTP 127.0.0.1:8080, giữ nguyên /api/v1/product
    A->>P: truy vấn qua AppDbContext (db:5432)
    P-->>A: dữ liệu
    A-->>N: JSON 200
    N-->>B: phản hồi qua HTTPS
```

Luồng bạn đã quen (middleware → controller → service → `AppDbContext`) **giữ nguyên**. Deploy chỉ thêm các lớp **trước** middleware và quyết định tiến trình chạy ở đâu.

> [!tip] Giao diện tải được nhưng danh sách trống
> Trình duyệt tải HTML/CSS/JS **trước**, sau đó JavaScript mới gọi API lấy dữ liệu. Giao diện đẹp mà danh sách trống thường nghĩa là **frontend tải được, request API thất bại**. Mở tab Network, xem URL, status, body của request API.

## Phần 6. Chọn máy và bố trí thư mục

**Mốc khởi đầu [Đề xuất]:** Ubuntu Server 24.04 LTS x86-64, 2 vCPU, 4 GB RAM, 40–60 GB SSD. Đủ cho website + API + PostgreSQL nhỏ, **chưa tính** chạy model AI 8B qua Ollama. Đây không phải công thức "4 GB chịu được X người"; đo rồi mới nâng.

Khi chọn nhà cung cấp, kiểm tra: IP công khai, quyền SSH/sudo, **console cứu hộ** trên web, cách tính tiền (ổ đĩa và IP có thể vẫn tính tiền khi máy tắt), backup/snapshot, khả năng nâng cấp. Bật **MFA** cho tài khoản nhà cung cấp: tài khoản đó xóa được cả máy.

| Vị trí trên VPS [Đề xuất] | Vai trò |
|---|---|
| `/opt/ondo-shop/run/` | `compose.yaml`, `.env` (quyền 600, chứa digest đang chạy), `init-db.sh`, lịch sử deploy |
| *(không có thư mục source)* | Code đến dưới dạng image `api` và `web` kéo từ GHCR ([[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]]) |
| `/etc/nginx/sites-available/ondo-shop` | Cấu hình website |
| `/var/backups/ondo-shop` | Backup tạm trước khi chuyển ra ngoài VPS |

Code, cấu hình và dữ liệu có vòng đời khác nhau nên nằm ở chỗ khác nhau: code là image trên registry, cấu hình là `.env`, dữ liệu là volume. Xóa một image cũ **không được** chạm database.

> [!info] Một máy là lựa chọn học tập
> Mô hình một VPS giúp thấy toàn bộ đường đi với chi phí thấp. Đổi lại, máy hỏng thì website, API và database cùng dừng. Có thể kết hợp: frontend trên static hosting, database trên dịch vụ quản lý, API trên VPS ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

## Tóm tắt nhớ nhanh

- VPS = máy chủ ảo bạn tự quản. Cloud = mô hình cung cấp tài nguyên. Render = PaaS.
- Lên VPS, bạn tự làm: cài đặt, biến môi trường, log, DNS/HTTPS, deploy/rollback.
- IP tìm máy, cổng tìm chương trình, đường dẫn do app xử lý.
- Chỉ 22/80/443 mở ra Internet. 8080 loopback, 5432 nội bộ Docker.
- Giao diện có mà dữ liệu không: xem request API trong tab Network trước.

## Nguồn chính nên đọc
- [NIST SP 800-145](https://www.nist.gov/publications/nist-definition-cloud-computing): định nghĩa Cloud gốc, chỉ 3 trang.
- [Render: Web Services](https://render.com/docs/web-services): đọc lại với con mắt "Render đang làm thay mình việc gì".

> [!tip] Chỗ nào chưa rõ?
> Hỏi Claude ngay, kèm đoạn bạn đang đọc hoặc output lỗi thật. Đừng để một chỗ mơ hồ trôi sang bài sau.

## Quiz

> [!question] 1. Bạn vừa thuê VPS nhưng chưa chạy API. Frontend đã có endpoint để gọi chưa?
> - A. Có, vì VPS tự cấp sẵn một API mặc định
> - B. Có, nếu bạn đã mua tên miền cho website
> - C. Chưa, mới có nơi chạy, chưa có gì lắng nghe
> - D. Chưa, vì cần đợi DNS cập nhật vài ngày
>
> > [!success]- Đáp án: C
> > VPS chỉ là máy. Cần chương trình nghe cổng, đường mạng tới nó và cấu hình đúng.

> [!question] 2. Frontend build với `http://localhost:8080`. Máy bạn xem được sản phẩm, máy người khác thì không. Nghi đầu tiên ở đâu?
> - A. Backend trên VPS đang bị lỗi khi xử lý
> - B. URL API trong frontend trỏ về máy người xem
> - C. Firewall đang chặn riêng địa chỉ của họ
> - D. PostgreSQL hết kết nối khi có thêm người
>
> > [!success]- Đáp án: B
> > JavaScript chạy trong trình duyệt của người xem, nên `localhost` là máy họ. Chưa có bằng chứng backend lỗi.

> [!question] 3. Cổng nào Ondo-Shop **không** nên mở ra Internet?
> - A. 22 cho SSH quản trị
> - B. 80 cho HTTP và xác minh chứng chỉ
> - C. 443 cho website qua HTTPS
> - D. 5432 cho PostgreSQL
>
> > [!success]- Đáp án: D
> > Chỉ API cần gọi PostgreSQL, qua mạng Docker nội bộ. Quản trị DB thì đi qua SSH.

> [!question] 4. So với Render, việc nào trên VPS **bạn** phải tự làm?
> - A. Viết controller và service cho API
> - B. Cấu hình chứng chỉ HTTPS và gia hạn
> - C. Thiết kế bảng dữ liệu cho sản phẩm
> - D. Viết giao diện React cho cửa hàng
>
> > [!success]- Đáp án: B
> > Ba việc còn lại bạn vốn đã làm cả trên Render. HTTPS là việc Render làm thay, lên VPS bạn tự làm.

> [!question] 5. API trên VPS dùng CPU 12% nhưng `/api/v1/product` mất 800 ms. Việc nên làm trước?
> - A. Nâng VPS lên gói nhiều CPU hơn
> - B. Chạy thêm một bản API thứ hai song song
> - C. Xem truy vấn database và kế hoạch thực thi
> - D. Đổi sang dùng một nhà cung cấp VPS khác
>
> > [!success]- Đáp án: C
> > CPU API thấp gợi ý nút thắt nằm chỗ khác, thường là truy vấn thiếu index. Đo trước khi mua thêm.

## Thực hành

### Bài tập 1: Bảng "Render đã làm gì"
Lấy một dự án bạn từng deploy trên Render. Liệt kê mọi thứ bạn đã cấu hình trên dashboard (biến môi trường, health check path, build command, custom domain...). Với mỗi dòng, ghi việc tương ứng trên VPS và bài nào dạy.

### Bài tập 2: Vẽ đường đi request
Không nhìn bài, vẽ sơ đồ Phần 5 cho request **đăng nhập** (`POST /api/v1/auth/login`). Ghi cổng ở mỗi mũi tên và đánh dấu chặng nào có HTTPS, chặng nào HTTP nội bộ.

> [!success]- Đối chiếu
> Trình duyệt → Nginx: HTTPS 443. Nginx → API: HTTP `127.0.0.1:8080`. API → DB: TCP `db:5432` trong mạng Docker. Mật khẩu người dùng được bảo vệ trên đường Internet nhờ TLS; chặng nội bộ nằm trong một máy bạn kiểm soát.

### Bài tập 3: Chọn VPS
So sánh 2 nhà cung cấp VPS theo các tiêu chí ở Phần 6. Ghi giá/tháng, phí khi tắt máy, có console cứu hộ không, có MFA không. Chưa cần mua.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích VPS, Cloud, PaaS bằng ví dụ của chính bạn.
> - [ ] Vẽ được đường đi request với đúng cổng.
> - [ ] Nói được cổng nào mở ra Internet và vì sao chỉ những cổng đó.

## Liên quan
- Bài trước: [[Bài 3 - Docker Compose và vòng đời container]] · Tiếp theo: [[Bài 5 - DNS, HTTPS và reverse proxy]]
- Khái niệm: [[VPS]] · [[Firewall]] · [[Port publish]]
- [[00 - Mục lục]]
