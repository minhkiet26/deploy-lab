---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 4: Từ Render đến VPS

> [!abstract] Mục tiêu bài
> Hiểu [[VPS]] là gì và khác Cloud, PaaS thế nào; liệt kê những việc Render đã làm thay bạn; lần theo một request "xem danh sách sản phẩm" từ trình duyệt tới PostgreSQL; chọn cấu hình máy và bố trí thư mục trên VPS có lý do.
> **Thời gian:** khoảng 50 phút · **Cần:** đã làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]. Chưa từng dùng Render cũng được: Render là một dịch vụ "đưa code lên, nó chạy hộ"; bài dùng nó để liệt kê những việc bạn sắp phải tự làm.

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

**VPS (Virtual Private Server)** là một máy chủ ảo được cấp tài nguyên (vCPU tức nhân CPU ảo, RAM, ổ đĩa) và quyền quản trị, chạy trên máy vật lý của nhà cung cấp **[Chính thức]** ([AWS: What is a VPS](https://aws.amazon.com/what-is/vps/)). Lúc mới tạo nó giống một máy Ubuntu vừa cài: chưa có Ondo-Shop, chưa biết tên miền của bạn.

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
| Chọn gói, bấm tạo | Tạo VPS, cài Docker, Nginx ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu\|Bài 6]]) |
| Nhập biến môi trường trên dashboard | Tạo `.env` quyền 600 trên VPS ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]]) |
| Xem log trên web | `docker compose logs`, log Nginx, `journalctl` |
| Nhận `xxx.onrender.com` có HTTPS | [[DNS]], [[Reverse proxy\|Nginx]], chứng chỉ, gia hạn ([[Bài 5 - DNS, HTTPS và reverse proxy\|Bài 5]]) |
| Bấm deploy / tự deploy khi push | Build, chuyển phiên bản, kiểm tra, rollback ([[Bài 12 - CD tự động qua SSH\|Bài 12]]) |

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
    A->>P: giao thức PostgreSQL qua TCP db:5432 (AppDbContext)
    P-->>A: dữ liệu
    A-->>N: JSON 200
    N-->>B: phản hồi qua HTTPS
```

Ba chặng dùng **ba giao thức khác nhau**. Trình duyệt → Nginx dùng **HTTPS**. Nginx → API dùng **HTTP** thường, chỉ đi trong máy. API → PostgreSQL dùng **giao thức riêng của PostgreSQL** chạy trên TCP cổng 5432, **không phải HTTP**: Npgsql (thư viện EF Core dùng) gửi câu SQL và nhận dữ liệu theo định dạng của PostgreSQL ([PostgreSQL: Frontend/Backend Protocol](https://www.postgresql.org/docs/17/protocol.html)) **[Chính thức]**. Vì vậy `curl` gọi được API nhưng không "gọi" được PostgreSQL; muốn hỏi DB thì dùng `psql`.

> [!question]- "Nếu dời PostgreSQL sang một máy khác thì phải kiểm lại gì?"
> Bài này giả định DB nằm **cùng máy** với API, nên chặng API → DB đi trong mạng Docker và không cần mã hóa. Dời DB đi (VPS thứ hai, hay DB dịch vụ quản lý ở [[Bài 16 - Khi một VPS không còn đủ|Bài 16]]) thì giả định đó mất. Kiểm lại trước khi mở kết nối:
> - **Đường mạng:** hai máy nói chuyện qua **mạng riêng** của nhà cung cấp hoặc VPN, không mở 5432 ra Internet. Firewall máy DB chỉ cho IP của máy API.
> - **Mã hóa và xác thực máy chủ:** bật TLS cho kết nối, và client phải **kiểm chứng chỉ** của DB, không chỉ "có mã hóa": libpq gọi là `sslmode=verify-full`, Npgsql là `SSL Mode=VerifyFull` ([PostgreSQL: SSL support](https://www.postgresql.org/docs/17/libpq-ssl.html), [Npgsql: security](https://www.npgsql.org/doc/security.html)) **[Chính thức]**.
> - **Ai được vào:** `pg_hba.conf` của DB chỉ nhận role `ondo_app` từ IP máy API, kiểu `hostssl` ([pg_hba.conf](https://www.postgresql.org/docs/17/auth-pg-hba-conf.html)) **[Chính thức]**.
> - **Độ trễ:** mỗi truy vấn giờ đi qua mạng (thường vài trăm micro giây tới vài mili giây, thay vì gần 0). Trang nào chạy hàng chục truy vấn nối tiếp sẽ chậm thấy rõ: đo lại như [[#Bài tập 4: Đọc số đo trước khi kết luận|Bài tập 4]].

Luồng bạn đã quen (middleware → controller → service → `AppDbContext`) **giữ nguyên**. Deploy chỉ thêm các lớp **trước** middleware và quyết định tiến trình chạy ở đâu.

> [!tip] Giao diện tải được nhưng danh sách trống
> Trình duyệt tải HTML/CSS/JS **trước**, sau đó JavaScript mới gọi API lấy dữ liệu. Giao diện đẹp mà danh sách trống thường nghĩa là **frontend tải được, request API thất bại**. Mở tab Network, xem URL, status, body của request API.

## Phần 6. Chọn máy và bố trí thư mục

**Mốc khởi đầu [Đề xuất]:** Ubuntu Server 24.04 LTS (bản hỗ trợ dài hạn tới 2029) x86-64, 2 vCPU, 4 GB RAM, 40–60 GB SSD. Đủ cho website + API + PostgreSQL nhỏ, cộng model embedding nhỏ của trợ lý AI (khoảng 750 MB RAM, đo ở [[Lab 6 - Bật chat AI trên VPS|Lab 6]]). **Không** đủ để tự chạy model chat 8B (cần khoảng 6–8 GB RAM). Không làm AI thì 2 GB RAM là đủ. Đây không phải công thức "4 GB chịu được X người"; đo rồi mới nâng. Giá tham khảo ở [[Trước khi bắt đầu#5. Tài khoản và chi phí|Trước khi bắt đầu]].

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
> - Tự kiểm tra: liệt kê năm việc Render làm thay bạn và bài nào của khóa dạy bạn tự làm từng việc.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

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
> - D. Viết giao diện cho cửa hàng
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
> > CPU API thấp nghĩa là API chủ yếu đang **chờ** một thứ khác, không phải đang tính toán. Hay gặp nhất là chờ database: truy vấn thiếu **index** (giống tìm một từ trong sách không có mục lục, phải lật từng trang) hoặc trả quá nhiều dòng. Nhưng hai con số này chưa đủ để kết luận: Bài tập 4 cho thấy cần đo thêm ở đâu.

## Thực hành

### Bài tập 1: Bảng "Render đã làm gì"
Lấy một dự án bạn từng deploy trên Render (hoặc Vercel, Railway, Heroku...). Liệt kê mọi thứ bạn đã cấu hình trên dashboard (biến môi trường, health check path, build command, custom domain...). Với mỗi dòng, ghi việc tương ứng trên VPS và bài nào dạy.

Chưa từng deploy ở đâu: dùng bảng ở Phần 2, với mỗi dòng ghi một câu "trên VPS mình sẽ làm việc này bằng lệnh/file gì" sau khi đọc lướt bài tương ứng.

### Bài tập 2: Vẽ đường đi request
Không nhìn bài, vẽ sơ đồ Phần 5 cho request **đăng nhập** (`POST /api/v1/auth/login`). Ghi cổng ở mỗi mũi tên và **giao thức** của từng chặng.

> [!success]- Đối chiếu
> Trình duyệt → Nginx: **HTTPS**, cổng 443. Nginx → API: **HTTP** thường, `127.0.0.1:8080`. API → DB: **giao thức PostgreSQL** qua TCP, `db:5432` trong mạng Docker (không phải HTTP). Mật khẩu người dùng được bảo vệ trên đường Internet nhờ TLS; hai chặng sau không mã hóa nhưng nằm trong một máy bạn kiểm soát. Đặt DB sang máy khác thì phải xem lại: hộp "Nếu dời PostgreSQL sang một máy khác" ở Phần 5.

### Bài tập 3: Chọn VPS
So sánh 2 nhà cung cấp VPS theo các tiêu chí ở Phần 6. Ghi giá/tháng, tính theo giờ hay theo tháng, phí khi tắt máy, có console cứu hộ không, có MFA không, có firewall ở trang quản trị không. **Chưa cần mua**: theo [[Lộ trình - Từ laptop đến VPS có CI-CD#Lịch học gợi ý (5–7 giờ mỗi tuần, 12 tuần)|lịch học]], bạn thuê ở tuần 6.

### Bài tập 4: Đọc số đo trước khi kết luận
`/api/v1/product` mất khoảng 800 ms, CPU của API 12%. Bạn đo thêm ở ba chỗ: log Nginx (tổng thời gian), log API (thời gian xử lý trong API), log truy vấn SQL. Hai tình huống:

| Đo ở | Tình huống A | Tình huống B |
|---|---|---|
| Nginx: tổng thời gian request | 820 ms | 820 ms |
| API: `rid=... -> 200 in N ms` | 805 ms | 805 ms |
| Database: thời gian truy vấn SQL | 780 ms | 6 ms |

Với mỗi tình huống: thời gian bị tiêu ở chặng nào? Việc đầu tiên nên làm là gì?

> [!success]- Đối chiếu
> **A**: gần hết thời gian nằm trong truy vấn SQL. Xem truy vấn đó bằng `EXPLAIN ANALYZE` (PostgreSQL cho biết nó tìm dữ liệu bằng cách nào); nếu thấy `Seq Scan` trên bảng lớn thì thiếu index. Nâng CPU không giúp gì.
>
> **B**: SQL rất nhanh, nhưng API vẫn mất 800 ms và CPU thấp: API đang **chờ một thứ khác ngoài database**, ví dụ gọi một dịch vụ bên ngoài (AI, email, ảnh) mà không đặt thời gian chờ, hoặc chờ một khóa. Tìm trong code chỗ gọi ra ngoài trên đường xử lý request này, đo riêng nó. Thêm index không giúp gì.
>
> Cùng triệu chứng "800 ms, CPU thấp" mà hai hướng điều tra ngược nhau: đó là lý do phải đo từng chặng trước khi sửa. [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]] dạy cách bật thời gian upstream trong log Nginx.

### Bài tập 5: Cổng nào thật sự mở, kiểm trên máy
Chưa có VPS vẫn kiểm được ý "chỉ cổng cần thiết mới mở": lab của Lab 1 bố trí cổng giống VPS. **Máy cá nhân · PowerShell 7**, thư mục `ondo-shop-mau`, lab đang chạy. **Đoán trước** từng dòng:

```powershell
docker compose ps --format '{{.Service}}: {{.Ports}}'
Test-NetConnection 127.0.0.1 -Port 8080 -InformationLevel Quiet
Test-NetConnection 127.0.0.1 -Port 5432 -InformationLevel Quiet -WarningAction SilentlyContinue
curl.exe -sS -m 5 http://127.0.0.1:5432/
```

> [!success]- Kết quả [Đã chạy 17/12/2026, trên môi trường diễn tập: cổng 18000/18080 thay cho 8000/8080 của lab]
> ```text
> api: 127.0.0.1:18080->8080/tcp
> db: 5432/tcp
> proxy: 127.0.0.1:18000->80/tcp
> web: 80/tcp
> True
> False
> curl: (7) Failed to connect to 127.0.0.1 port 5432 after 2068 ms: Could not connect to server
> ```
> Đọc cột cổng: có mũi tên `->` mới là **publish** ra máy (và chỉ trên `127.0.0.1`). `db: 5432/tcp` không có mũi tên: PostgreSQL chỉ nghe **trong** mạng Docker, nên từ máy gọi vào là `(7)`, không có kết nối nào. Trên VPS, Nginx đứng ở 80/443 thay cho `proxy`, và chỉ 22/80/443 mở ra Internet (Phần 4). Kiểm từ **ngoài** VPS thì làm ở Lab 3 Mốc 6.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích VPS, Cloud, PaaS bằng ví dụ của chính bạn.
> - [ ] Vẽ được đường đi request với đúng cổng.
> - [ ] Nói được cổng nào mở ra Internet và vì sao chỉ những cổng đó.
> - [ ] Với một số đo chậm, chỉ ra được chặng cần đo tiếp thay vì đoán.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** VPS, Cloud, PaaS khác nhau; lên VPS thì việc gì bạn tự làm; IP tìm máy, cổng tìm chương trình; chỉ 22/80/443 mở ra Internet.
> - **Giải thích được:** vì sao 5432 và 8080 không mở ra Internet mà khách vẫn mua hàng được.
> - **Làm được:** vẽ đường đi request từ trình duyệt tới PostgreSQL, ghi đúng cổng và giao thức ở từng chặng.
> - **Sửa được:** giao diện lên mà không có dữ liệu (ca 8, [[Diễn tập sự cố và tự đánh giá - Chặng 2|Diễn tập Chặng 2]]): mở tab Network xem request API trước khi đoán.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** so sánh xong hai nhà cung cấp VPS theo Bài tập, chưa thuê.

## Liên quan
- Bài trước: [[Bài 3 - Docker Compose và vòng đời container]] · Tiếp theo: [[Bài 5 - DNS, HTTPS và reverse proxy]]
- Khái niệm: [[VPS]] · [[Firewall]] · [[Port publish]]
- [[00 - Mục lục]]
