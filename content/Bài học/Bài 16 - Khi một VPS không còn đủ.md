---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-17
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

> [!info] Từ dùng trong bài, nói bằng lời thường
> | Từ | Nghĩa |
> |---|---|
> | **p95** | Sắp xếp thời gian phản hồi của mọi request từ nhanh tới chậm; p95 là con số mà 95% request nhanh hơn. Dùng p95 thay vì trung bình vì trung bình che mất những khách phải chờ lâu |
> | **Profile** (profiling) | Chạy app kèm công cụ đo xem thời gian và CPU tiêu vào **hàm nào** |
> | **Cache** | Giữ sẵn kết quả đã tính để lần sau trả ngay, khỏi hỏi lại database |
> | **Index** | "Mục lục" của một bảng: database tìm thẳng tới dòng cần, không phải đọc hết bảng. Thiếu index thì bảng càng lớn truy vấn càng chậm |
> | **Scale up / scale out** | Up: thay máy mạnh hơn. Out: thêm nhiều máy (hay nhiều container) chạy song song |
> | **Load balancer** | Thứ đứng trước nhiều instance API, chia request cho chúng (Nginx làm được) |
> | **Stateless** (không trạng thái) | Instance không giữ gì riêng trong RAM hay đĩa của nó; request nào tới instance nào cũng như nhau |
> | **Failover** | Máy chính hỏng thì máy dự phòng tự nhận việc |
> | **CDN** | Mạng nhiều máy chủ khắp nơi giữ bản sao file tĩnh, trả cho khách từ chỗ gần nhất |
> | **PITR** (point-in-time recovery) | Khôi phục database về **bất kỳ thời điểm nào**, không chỉ thời điểm của bản backup đêm. Ngoài phạm vi khóa này |

---

## Phần 1. Dấu hiệu thật

| Dấu hiệu (đo được) | Nút thắt khả dĩ | Bước đầu tiên |
|---|---|---|
| CPU API cao liên tục khi đông người | Code API | Profile, cache, rồi mới nâng CPU |
| CPU API thấp, request vẫn chậm | Truy vấn DB, hoặc chờ dịch vụ ngoài | Đo từng chặng ([[Bài 4 - Từ Render đến VPS#Bài tập 4: Đọc số đo trước khi kết luận\|Bài 4 Bài tập 4]]); nếu là DB thì `EXPLAIN ANALYZE`, thêm index |
| RAM cạn, OOM (137) | API hoặc model AI chung máy với DB | Giới hạn RAM (`mem_limit`), tách Ollama ra máy khác |
| Trợ lý AI chậm dần khi thêm sản phẩm | Cosine tính trong RAM API trên **mọi** sản phẩm ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]]) | Chuyển sang pgvector có index vector |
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
| **Frontend lên CDN** | Tải trang nhanh khắp nơi, bớt tải VPS | Cấu hình origin/CORS lại nếu khác tên miền ([[Bài 5 - DNS, HTTPS và reverse proxy\|Bài 5]]) |
| **Nhiều instance API** | Không downtime khi deploy, chịu lỗi một instance | App phải **không trạng thái**: xem Phần 3 |
| **Điều phối** | Tự lên lịch, tự thay thế, scale tự động | Độ phức tạp vận hành rất lớn |

**[Đề xuất]**: đi từng bậc, chỉ bước lên khi bậc hiện tại có số liệu cho thấy không đủ.

## Phần 3. Chạy nhiều instance API: điều kiện trước

Những thứ **gắn với một tiến trình** (hoặc một máy), ở dự án mẫu và ở Ondo-Shop thật:

| Thứ | Vấn đề khi có 2 instance | Dự án mẫu | Ondo-Shop thật | Hướng giải |
|---|---|---|---|---|
| Khóa cookie (Data Protection keys) | Cookie tạo ở A không giải được ở B: người dùng bị đăng xuất ngẫu nhiên | Lưu ở volume `dpkeys`: 2 container **cùng máy** dùng chung volume là đủ | Chưa lưu | Nhiều máy: lưu key ở chỗ chung (database, Redis, blob) **[Chính thức]** ([Data Protection configuration](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview)) |
| Cache trong RAM (`AddDistributedMemoryCache`) | OTP lưu ở A, xác minh ở B thất bại | Không dùng | Có | Redis (lúc này mới thật sự cần) |
| SignalR `/hubs/chat` | Người ở A không nhận tin gửi từ B | Không có | Có | Backplane Redis hoặc dịch vụ SignalR **[Chính thức]** ([SignalR scale out](https://learn.microsoft.com/en-us/aspnet/core/signalr/scale)) |
| Rate limit trong RAM | Mỗi instance đếm riêng: 2 instance = gấp đôi hạn mức | Có (`login`, `ai`) | Có | Rate limit ở Nginx (`limit_req`) hoặc kho đếm chung |
| Migration lúc khởi động | Nhiều instance cùng migrate | Đã tách ✓ | Đã tách sau Bài 8 ✓ | |
| File upload ghi đĩa local | File chỉ có trên một máy | Chỉ lưu link ảnh ✓ | Cloudinary ✓ | [[Object storage]] |

> [!question]- "Một instance thôi, mỗi lần deploy tạo lại container `api` thì có bị đăng xuất không?"
> Có, **nếu** khóa cookie nằm trong container: container mới sinh khóa mới, cookie cũ không giải được. Dự án mẫu đặt `DataProtection__KeysDirectory=/keys` và mount volume `dpkeys:/keys`, nên khóa sống qua mọi lần deploy. [Đã chạy] trên lab: đăng nhập (giữ cookie), `docker compose up -d --force-recreate --wait api`, gọi lại `/api/v1/auth/me` bằng cookie cũ: trước và sau đều `200`. Ondo-Shop thật (dùng JWT) gặp vấn đề tương tự với JWT key: đó là lý do key phải nằm ở `.env` và không đổi qua các lần deploy.

> [!warning] Thêm instance API là thêm kết nối vào **cùng một** database
> Mỗi instance API giữ một **pool** kết nối riêng tới PostgreSQL. Npgsql mặc định cho mỗi pool tối đa 100 kết nối (`Max Pool Size`) **[Chính thức]** ([Npgsql connection string](https://www.npgsql.org/doc/connection-string-parameters.html)); PostgreSQL mặc định nhận tối đa 100 kết nối (`max_connections`, đo trên `postgres:17` của khóa: `SHOW max_connections` → `100`) **[Chính thức]** ([max_connections](https://www.postgresql.org/docs/17/runtime-config-connection.html#GUC-MAX-CONNECTIONS)). Hai instance lúc cao điểm có thể đòi tới 200: kết nối thứ 101 bị từ chối với lỗi `53300 too many clients`, và API **lỗi**, không chỉ chậm.
>
> Đo trên môi trường diễn tập [Đã chạy 17/12/2026]: ở 50 request/giây API chỉ dùng **3** kết nối, ở 400 request/giây là **15**. Phép tính cần làm trước khi thêm instance: số instance × `Max Pool Size` (đặt nhỏ lại trong chuỗi kết nối nếu cần) cộng kết nối của migrate, backup, người quản trị, phải dưới `max_connections`. Và nếu database đã là thứ bận nhất (Bài tập 4), thêm API chỉ dồn thêm việc cho nó.

Đây là lý do "thêm một container API" không phải việc 5 phút. [[Bài 8 - Database, migration và seed|Migration riêng]], [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|cấu hình qua biến môi trường]] và [[Bài 12 - CD tự động qua SSH|image theo digest]] bạn đã làm là nền móng đúng cho bước này.

## Phần 4. Bạn đã có gì sau khóa học

- Image tái tạo được, chạy được ở bất kỳ đâu có Docker.
- Cấu hình tách khỏi code; bí mật ngoài Git.
- Migration là bước riêng, có backup trước.
- CI chặn lỗi trước khi merge; CD deploy đúng digest, có người duyệt, có rollback.
- Backup đã restore thử; RPO/RTO có con số.
- Giám sát từ ngoài, quy trình chẩn đoán, sổ vận hành.

Những thứ này **không đổi** khi chuyển lên nền tảng lớn hơn; chỉ có nơi chạy container thay đổi. Bảng đối chiếu từng thứ trên với AWS, Azure, GitLab CI, Kubernetes, và các câu nên hỏi khi vào một công ty: [[Mang khung này sang dự án của bạn]]. Thêm staging cho dự án của bạn: [[Thêm môi trường staging]].

## Tóm tắt nhớ nhanh

- Scale theo **chỉ số đo được**, không theo cảm giác.
- Thứ tự: tối ưu → nâng máy → DB quản lý → CDN → nhiều instance → điều phối.
- Nhìn p95, không nhìn trung bình.
- Nhiều instance đòi app không trạng thái: khóa cookie, cache, SignalR, rate limit, file.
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

> [!question] 2. Ondo-Shop thật chạy 2 instance API; người dùng nhận OTP nhưng xác minh thường báo "mã không đúng". Nguyên nhân khả dĩ?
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
Dùng **k6** (công cụ đo tải, chạy bằng Docker, không cần cài) gửi đều 20 request/giây trong 30 giây tới `GET /api/v1/product` của **lab**, cùng lúc xem `docker stats`.

Tạo file `tai.js` trong thư mục đang đứng:

```javascript
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  scenarios: { tai: { executor: 'constant-arrival-rate', rate: 20, timeUnit: '1s', duration: '30s', preAllocatedVUs: 20 } },
};
export default function () {
  const r = http.get('http://proxy/api/v1/product?pageSize=10', { headers: { Host: 'localhost' } });
  check(r, { 'status 200': (x) => x.status === 200 });
}
```

```powershell
# Máy cá nhân · PowerShell, cửa sổ 1
docker run --rm --network ondo-lab_appnet -v "${PWD}/tai.js:/tai.js:ro" grafana/k6:1.5.0 run --quiet /tai.js
# Cửa sổ 2, trong lúc cửa sổ 1 đang chạy
docker stats
```

- k6 chạy **trong** mạng Docker của lab và gọi thẳng service `proxy`, nên không đo mạng nhà bạn. Header `Host: localhost` cần vì `AllowedHosts` của lab chỉ nhận `localhost;127.0.0.1` ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]]).
- Ghi: `p(95)` của `http_req_duration`, `checks_succeeded`, CPU của `api` và `db`.

> [!success]- Kết quả [Đã chạy] trên laptop
> `checks_succeeded: 100.00% 601 out of 601`, `http_req_duration ... med=2.08ms ... p(95)=3.08ms`. Với 6 sản phẩm, máy chưa hề chịu tải: đây là con số **nền** để so khi dữ liệu lớn lên.
>
> Nói thẳng: con số này **không** dự báo được production. Nó đo 6 sản phẩm, một loại request, trên laptop nhiều nhân hơn VPS, không có khách thật nào khác. "p95 3 ms ở đây" không có nghĩa "50 người cùng đặt hàng trên VPS vẫn nhanh". Muốn một con số dùng được để quyết định, cần ba thứ: **mục tiêu** viết trước (SLO), **dữ liệu cỡ thật**, và **kịch bản** giống cách khách dùng. Bài tập 4 làm đúng ba thứ đó.

> [!warning] Chỉ thử tải trên hệ thống của bạn
> Không bắn tải vào website của người khác hay dịch vụ bên thứ ba (Groq...). Đo trên VPS thật thì chạy k6 từ **một máy khác** (máy bạn, hoặc một VPS nhỏ thứ hai), **không** chạy trên chính VPS đang đo: k6 sẽ tranh CPU với app. Từ máy nhà thì kết quả gồm cả độ trễ mạng nhà bạn; ghi rõ khi so sánh.

### Bài tập 2: Bảng trạng thái
Lập bảng Phần 3 cho **dự án của bạn**: mỗi thứ gắn với tiến trình, nằm ở file nào (`Program.cs:dòng`), cần gì để chạy 2 instance.

### Bài tập 3: Tổng kết khóa
Vẽ (giấy, hoặc canvas trong Obsidian) toàn bộ hệ thống Ondo-Shop sau khóa học: máy, container, luồng request, luồng deploy, luồng backup, giám sát. Rồi mới mở [[Sơ đồ kiến trúc.canvas|sơ đồ kiến trúc]] của khóa (trang web hiển thị được) và so: bạn thiếu khối nào?

### Bài tập 4: SLO, 100.000 sản phẩm, rồi tự quyết (cấp 3–4)
**Mục tiêu (SLO) giả định, viết trước khi đo:** ở 50 request/giây, 95% request dưới 300 ms, lỗi dưới 1%, **và trả đúng dữ liệu**. Bạn phải quyết: **thêm index**, **nâng máy**, hay **không làm gì**, và bảo vệ quyết định bằng số.

> [!warning] Nhanh chưa chắc đã đúng
> k6 coi mọi phản hồi `200` là "không lỗi". Ở [[Diễn tập sự cố và tự đánh giá - Chặng 2|ca 8]], proxy gõ sai `apis` làm `/api/v1/product` rơi vào trang web: vẫn `200`, nhưng là trang HTML, không có sản phẩm nào. Kịch bản chỉ kiểm `status 200` sẽ báo **xanh và nhanh hơn bình thường** (trang tĩnh, không chạm database). Hiệu năng tốt là "trả lời kịp"; hệ thống đúng là "trả lời **đúng thứ khách cần**". SLO phải đo cả hai, nên kịch bản dưới kiểm bốn tầng: mã HTTP, `Content-Type`, cấu trúc JSON (`success`, `data`), và dữ liệu nghiệp vụ (đúng trang, đủ số sản phẩm, đúng sản phẩm đã hỏi, giá lớn hơn 0).

Làm trên môi trường diễn tập (project riêng `ondo-drill`), không đụng lab của Lab 1:

```powershell
# Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau
./drills/drill.ps1 -Sach                 # Ondo-Shop sạch, không cài lỗi, cổng 18000/18080
cd drills/su-co
Copy-Item ../tai-slo.js .                # kịch bản k6 có sẵn trong dự án mẫu
docker compose exec -T db psql -U postgres -d ondo_shop -c 'INSERT INTO "Products" ("Name", "Description", "Price", "CreatedAt") SELECT ''Sản phẩm thử '' || i, ''Mô tả dài cho sản phẩm thử số '' || i, 1000 + (random() * 1000000)::int, now() - i * interval ''1 minute'' FROM generate_series(1, 100000) AS i;'
docker compose exec -T db psql -U postgres -d ondo_shop -tAc 'SELECT count(*) FROM "Products"'   # số này là SO_SP: 100007
docker compose exec -T db psql -U postgres -tAc 'SHOW max_connections'
```

`tai-slo.js`: 60% xem trang đầu, 20% trang sâu ngẫu nhiên, 20% xem chi tiết một sản phẩm. Kiểm tra chia hai nhóm bằng **tag**, mỗi nhóm một ngưỡng **[Chính thức]** ([k6 Thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [Checks](https://grafana.com/docs/k6/latest/using-k6/checks/)): nhóm kỹ thuật được phép sai dưới 1%, nhóm nghiệp vụ **không** được sai lần nào (giá 0 đến tay khách một lần cũng là sự cố). Một check sai tự nó **không** làm k6 thất bại **[Chính thức]**; chỉ ngưỡng mới làm. Ngưỡng nào trượt thì k6 thoát mã khác 0 (`99` ở các lần chạy dưới).

```javascript
import http from 'k6/http';
import { check } from 'k6';

const SO_SP = Number(__ENV.SO_SP || 100007);   // tổng số sản phẩm đang có (đếm bằng SQL trước khi chạy)
const RATE = Number(__ENV.RATE || 50);         // request/giây
const THOI_GIAN = __ENV.THOI_GIAN || '60s';
export const options = {
  scenarios: { tai: { executor: 'constant-arrival-rate', rate: RATE, timeUnit: '1s', duration: THOI_GIAN, preAllocatedVUs: 100, maxVUs: 400 } },
  thresholds: {
    http_req_duration: ['p(95)<300'],   // SLO nhanh: 95% request dưới 300 ms
    http_req_failed: ['rate<0.01'],      // mã lỗi HTTP (4xx, 5xx) dưới 1%
    'checks{loai:ky_thuat}': ['rate>0.99'],  // mã 200, JSON, success: sai quá 1% là trượt
    'checks{loai:nghiep_vu}': ['rate==1'],   // dữ liệu nghiệp vụ: sai MỘT lần cũng trượt
  },
};
const H = { headers: { Host: 'localhost' } };

// Chỉ đọc JSON khi server NÓI là JSON. Trang HTML có mã 200 sẽ ra null.
function docJson(res) {
  if (!String(res.headers['Content-Type'] || '').startsWith('application/json')) return null;
  try { return res.json(); } catch (e) { return null; }
}

export default function () {
  const r = Math.random();
  if (r < 0.8) {                                                   // 60% trang đầu, 20% trang sâu
    const page = r < 0.6 ? 1 : 1 + Math.floor(Math.random() * 5000);
    const res = http.get(`http://proxy/api/v1/product?page=${page}&pageSize=20`, H);
    const b = docJson(res);
    const data = b && b.data;                                      // null nếu không phải JSON hay thiếu data
    const items = data && data.items;
    check(res, {
      'status 200': (x) => x.status === 200,
      'Content-Type là JSON': () => b !== null,
      'success = true': () => b !== null && b.success === true,
    }, { loai: 'ky_thuat' });
    check(res, {
      'đúng trang, đủ 20 sản phẩm': () => Array.isArray(items) && items.length === 20 && data.page === page,
      'tổng số sản phẩm đúng': () => !!data && data.total === SO_SP,
      'sản phẩm có tên, giá > 0': () => Array.isArray(items) && items.every((p) => p.id > 0 && p.name && p.price > 0),
    }, { loai: 'nghiep_vu' });
  } else {                                                         // 20% chi tiết một sản phẩm
    const id = 1 + Math.floor(Math.random() * 100000);
    const res = http.get(`http://proxy/api/v1/product/${id}`, H);
    const b = docJson(res);
    const data = b && b.data;
    check(res, {
      'status 200': (x) => x.status === 200,
      'Content-Type là JSON': () => b !== null,
      'success = true': () => b !== null && b.success === true,
    }, { loai: 'ky_thuat' });
    check(res, {
      'đúng sản phẩm đã hỏi, giá > 0': () => !!data && data.id === id && !!data.name && data.price > 0,
    }, { loai: 'nghiep_vu' });
  }
}
```

```powershell
# Cửa sổ 1, thư mục drills/su-co. Đổi RATE, THOI_GIAN cho lượt 400.
docker run --rm --network ondo-drill_appnet -e RATE=50 -e THOI_GIAN=60s -e SO_SP=100007 -v "${PWD}/tai-slo.js:/tai.js:ro" grafana/k6:1.5.0 run --quiet /tai.js; "k6 exit $LASTEXITCODE"
# Cửa sổ 2, lặp lại vài lần giữa lúc cửa sổ 1 chạy: CPU, RAM, và kết nối database theo user
docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' ondo-drill-api-1 ondo-drill-db-1 ondo-drill-proxy-1
docker compose exec -T db psql -U postgres -tAc "SELECT usename, count(*) FROM pg_stat_activity WHERE datname='ondo_shop' GROUP BY usename ORDER BY 1"
```

Rồi chạy lượt 400 request/giây trong 30 giây (`-e RATE=400 -e THOI_GIAN=30s`), ghi cùng các số.

**Thử cho kịch bản trượt** (bắt buộc: một bài kiểm chưa từng trượt thì chưa biết nó có bắt được gì không):
- **A. 200 nhưng là HTML:** trong `proxy.conf` đổi `location ~ ^/(api|health)/` thành `^/(apis|health)/`, rồi `docker compose exec -T proxy nginx -s reload`. Chạy 15 giây ở 50 request/giây. Xong trả lại dòng cũ và reload.
- **B. 200, JSON, `success: true`, nhưng dữ liệu sai:** giả một lần nhập hàng lỗi đặt giá 0 cho 2% sản phẩm. Cất giá gốc trước, chạy 15 giây, rồi trả lại:
  ```powershell
  docker compose exec -T db psql -U postgres -d ondo_shop -c 'CREATE TABLE gia_goc AS SELECT "Id","Price" FROM "Products" WHERE "Id" % 50 = 0;' -c 'UPDATE "Products" SET "Price" = 0 WHERE "Id" % 50 = 0;'
  # ... chạy k6 ...
  docker compose exec -T db psql -U postgres -d ondo_shop -c 'UPDATE "Products" p SET "Price" = g."Price" FROM gia_goc g WHERE p."Id" = g."Id";' -c 'DROP TABLE gia_goc;'
  ```

Xong: `cd ../..` rồi `./drills/drill.ps1 -Reset`.

Kịch bản **không** có đăng nhập và thao tác ghi: API giới hạn 5 lần đăng nhập mỗi phút mỗi IP, nên bắn tải vào đó chỉ đo được bộ giới hạn (một loạt `429`), không đo được sức chịu của hệ thống. Tải ghi (thêm, sửa sản phẩm) cần dữ liệu thử riêng và dọn sau khi đo; bài này không đo.

> [!success]- Kết quả [Đã chạy 17/12/2026, laptop: Docker Desktop 12 CPU logic, VM 7,6 GB] và một cách quyết
> | Lượt | p95 | Lỗi HTTP | Kiểm tra kỹ thuật | Kiểm tra nghiệp vụ | k6 thoát |
> |---|---|---|---|---|---|
> | 50/giây, 60 giây (3001 request) | 23,3 ms | 0% | 100% | 100% | `0` |
> | 400/giây, 30 giây (12000 request) | 23,08 ms | 0% | 100% | 100% | `0` |
> | A. 200 nhưng HTML (751 request) | **2,44 ms** | **0%** | 33,33% | 0% | **`99`** |
> | B. Giá 0 cho 2% sản phẩm (751 request) | 22,37 ms | **0%** | 100% | 96,13% | **`99`** |
>
> Ở A và B, **mọi** ngưỡng cũ (`p95`, lỗi HTTP) vẫn xanh. A còn "nhanh gấp 10 lần". Chỉ nhóm kiểm tra nội dung làm k6 trượt. Ở B, nếu gộp chung một ngưỡng `checks: rate>0.99` thì chỉ trượt sát nút (98,4% ở lần thử trước); tách ngưỡng nghiệp vụ `rate==1` thì trượt rõ.
>
> Tài nguyên, lấy mẫu mỗi vài giây bằng `docker stats` và `pg_stat_activity` trong lúc chạy (CPU 100% = một lõi):
>
> | | CPU `api` | CPU `db` | CPU `proxy` | RAM `api` / `db` / `proxy` | Kết nối của `ondo_app` |
> |---|---|---|---|---|---|
> | 50/giây | 13–19% | 21–49% | 2–3% | 93–95 / 101 / 14–15 MiB | 3–4 (pool mới) |
> | 400/giây | 106–139% | 250–366% | 18–23% | 95–104 / 81–113 / 15–17 MiB | 8, lên 20, đỉnh 26 |
>
> Đo lại lượt 50/giây ngay sau lượt 400 thì thấy 20 kết nối: pool của Npgsql giữ kết nối rảnh tới 300 giây rồi mới đóng **[Chính thức]** ([Npgsql: Connection Idle Lifetime, mục Pooling](https://www.npgsql.org/doc/connection-string-parameters.html)). Đọc số kết nối phải biết lượt trước đó là gì.
>
> Đo riêng từng request trên cùng dữ liệu: trang 1 mất khoảng 9 ms, trang 2500 khoảng 12 ms, trang 5000 khoảng 16 ms. Trang càng sâu càng chậm vì API phân trang bằng `OFFSET`, và mỗi lần còn đếm tổng số dòng.
>
> **Quyết định có căn cứ:** không thêm index, không nâng máy. SLO đạt cả phần nhanh lẫn phần đúng, với khoảng dư rất lớn, kể cả ở gấp 8 lần mục tiêu. Nếu một ngày phải làm gì, số liệu chỉ ra chỗ trước tiên là **database** (ở 400/giây, `db` dùng khoảng 3 lõi, `api` khoảng 1,2 lõi), không phải thêm instance API (chỉ thêm kết nối, xem hộp ở Phần 3).
>
> **Giới hạn của bằng chứng này** (ghi kèm mọi lần báo cáo): laptop mạnh hơn VPS 2 vCPU (ở 400/giây, `db` một mình đã dùng hơn 2 lõi); dữ liệu giả đều nhau; k6 chạy cùng máy với hệ thống đang đo; chỉ đo đọc, không đo ghi; chưa có ảnh, chưa có trợ lý AI chạy song song. Bước tiếp theo đúng là chạy **cùng** kịch bản trên VPS (k6 từ một máy khác, hộp cảnh báo ở Bài tập 1) trước khi tin con số. Câu trả lời "không làm gì" vẫn là một quyết định, miễn là có số.
> [!todo] Tiêu chí tự kiểm tra
> - [ ] Có số liệu tải thật (p95, lỗi, CPU, RAM, kết nối), nói được nút thắt đầu tiên.
> - [ ] Kịch bản tải của bạn **trượt** được khi API trả `200` mà sai nội dung (ca A, B).
> - [ ] Liệt kê đủ thứ cần sửa trước khi chạy 2 instance.
> - [ ] Tự vẽ được toàn bộ hệ thống không nhìn bài.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** scale theo số đo; thứ tự các bậc; nhìn p95 thay vì trung bình; nhiều instance đòi app không giữ trạng thái.
> - **Giải thích được:** vì sao thêm instance thứ hai mà chưa dùng chung khóa cookie thì người dùng bị đăng xuất ngẫu nhiên.
> - **Làm được:** đo p95 của `/api/v1/product` dưới tải **kèm kiểm tra nội dung**, và nói được nút thắt đầu tiên.
> - **Sửa được:** API chậm mà CPU thấp (ca 22, [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]]): tìm phiên đang giữ khóa, thay vì thêm máy.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** tự vẽ toàn bộ hệ thống không nhìn bài, rồi làm [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]].

## Liên quan
- Bài trước: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- Ôn tập: [[02 - Ôn tập]] · [[Lộ trình - Từ laptop đến VPS có CI-CD]]
- Khái niệm: [[VPS]] · [[Chiến lược deploy]] · [[RPO và RTO]]
- [[00 - Mục lục]]
