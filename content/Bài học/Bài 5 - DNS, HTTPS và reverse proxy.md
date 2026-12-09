---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 5: DNS, HTTPS và reverse proxy

> [!abstract] Mục tiêu bài
> Hiểu ba lớp đứng **trước** API của bạn: [[DNS]] giúp tìm IP, [[TLS và HTTPS|HTTPS]] bảo vệ đường truyền, [[Reverse proxy]] (Nginx) nhận request rồi chuyển đúng chỗ. Đọc được mã trạng thái HTTP để biết lỗi nằm ở lớp nào; biết khi nào cần và không cần [[Origin và CORS|CORS]].
> **Thời gian:** khoảng 60 phút · **Cần:** [[Bài 4 - Từ Render đến VPS|Bài 4]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Ba cổng nào của Ondo-Shop được mở ra Internet? Hai cổng nào không?
> 2. Request `GET /api/v1/product` đi qua những thành phần nào, theo thứ tự?
> 3. Render đã làm thay bạn những việc gì mà lên VPS bạn phải tự làm?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Bạn mua tên miền, sửa bản ghi ở trang bán tên miền, đợi cả ngày vẫn không thấy đổi. Sửa xong thì trình duyệt báo "Not secure". Thêm HTTPS xong thì đăng nhập lỗi vì cookie. Thêm `AllowAnyOrigin()` vẫn không hết lỗi đỏ trong console.

Mỗi lỗi thuộc **một lớp khác nhau**. Bài này giúp bạn biết đang đứng ở lớp nào.

---

## Phần 1. Tên miền, URL và DNS

- **Tên miền:** `example.com`. **Tên miền phụ:** `shop.example.com`.
- **URL:** địa chỉ đầy đủ `https://shop.example.com/api/v1/product?Paginator.PageSize=10`, gồm cả giao thức, đường dẫn, tham số.
- Mua tên miền **không** kèm VPS; thuê VPS **không** kèm tên miền. DNS nối hai thứ lại.

| Vai trò | Làm gì |
|---|---|
| **Registrar** | Nơi bạn đăng ký và gia hạn tên miền |
| **Nameserver có thẩm quyền** | Trả lời **chính thức** các bản ghi của tên miền |
| **Resolver** | Tra cứu thay người dùng và **cache** kết quả |

Registrar và nhà cung cấp DNS có thể là hai công ty khác nhau. Nếu nameserver đang trỏ sang Cloudflare thì sửa bản ghi ở trang bán tên miền **không có tác dụng**: phải sửa ở nơi nameserver đang trỏ tới **[Chính thức]** ([Cloudflare: What is DNS](https://www.cloudflare.com/learning/dns/what-is-dns/)).

| Bản ghi | Dùng cho | Ví dụ |
|---|---|---|
| **A** | Tên → IPv4 | `shop` → `203.0.113.10` |
| **AAAA** | Tên → IPv6 | Chỉ tạo khi VPS phục vụ IPv6 đúng |
| **CNAME** | Tên → tên khác | `www` → `example.com` |
| **TXT** | Xác minh, chính sách | Xác minh quyền sở hữu |
| **NS** | Nameserver của vùng | Cho biết sửa bản ghi ở đâu |

**[Chính thức]** ([Cloudflare: DNS records](https://www.cloudflare.com/learning/dns/dns-records/))

- Giá trị bản ghi A **không** có `https://`, `/api` hay `:8080`. DNS chỉ đổi tên thành IP; cổng và đường dẫn do HTTP lo.
- **TTL** là thời gian kết quả được phép cache. Hạ TTL **sau khi** đã đổi IP không xóa được cache cũ đã nhận TTL dài. Muốn chuyển máy: hạ TTL **trước**, đợi hết TTL cũ.
- AAAA cũ trỏ sai là nguyên nhân hay gặp khi điện thoại (ưu tiên IPv6) không vào được còn laptop vào được.

## Phần 2. Đọc một request và mã trạng thái

```http
GET /api/v1/product?Paginator.PageSize=10 HTTP/1.1
Host: shop.example.com
Accept: application/json
```

Header `Host` cho Nginx biết bạn muốn website nào trên cùng một IP.

| Mã | Khi đi tìm lỗi, nghĩ tới |
|---|---|
| 301/302/307/308 | Có chuyển hướng: xem đích và vòng lặp |
| 400 | Dữ liệu hoặc `Host` không hợp lệ |
| 401 / 403 | Chưa xác thực / bị từ chối |
| 404 | Tầng trả lời không có route này (Nginx hay API?) |
| 413 | Body quá lớn (`client_max_body_size`) |
| 500 | Lỗi bên trong app |
| **502** | Proxy **không nhận được** phản hồi hợp lệ từ app phía sau |
| 503 | Dịch vụ chưa sẵn sàng |
| **504** | Proxy **chờ** app phía sau quá hạn |

**Không có mã HTTP nào** (timeout, "could not resolve host", lỗi chứng chỉ) nghĩa là chưa tới được tầng HTTP: lỗi ở DNS, TCP, firewall hoặc TLS.

## Phần 3. HTTPS giải quyết gì, không giải quyết gì

HTTPS là HTTP chạy trên **TLS**: mã hóa đường truyền, phát hiện sửa đổi, và xác minh máy chủ bằng **chứng chỉ**. Nó **không** sửa lỗi phân quyền, **không** mã hóa dữ liệu trong database thay bạn.

- **Chứng chỉ** gắn tên miền với khóa công khai. **Khóa riêng** phải giữ bí mật trên máy chủ.
- **Let's Encrypt** là CA miễn phí, tự động. **Certbot** là công cụ xin và gia hạn chứng chỉ.
- Kiểu xác minh **HTTP-01**: Let's Encrypt gọi tới **cổng 80** của tên miền để kiểm tra một file. Vì vậy trước khi xin chứng chỉ, **DNS phải trỏ đúng, cổng 80 phải mở, Nginx phải chạy** **[Chính thức]** ([Let's Encrypt: Challenge types](https://letsencrypt.org/docs/challenge-types/)).

## Phần 4. Reverse proxy: Nginx đứng trước Kestrel

**Reverse proxy** nhận request thay app phía sau rồi chuyển tiếp **[Chính thức]** ([Nginx beginner's guide](https://nginx.org/en/docs/beginners_guide.html)). Với Ondo-Shop, Nginx làm hai việc:

1. Trả các file tĩnh React (`index.html`, `assets/*.js`).
2. Chuyển `/api/...` và `/hubs/...` tới Kestrel ở `127.0.0.1:8080`.

| Thành phần | Trách nhiệm |
|---|---|
| DNS | Tên → IP |
| Nginx | Nhận HTTPS, kết thúc TLS, chọn website theo `server_name`, trả file hoặc chuyển tiếp |
| Kestrel | Đưa request vào pipeline ASP.NET Core |
| Controller → Service | Logic nghiệp vụ như bạn đã viết |

Nhiều website dùng chung một IP được vì Nginx phân biệt bằng `server_name` (header `Host` và tên trong TLS).

### Forwarded headers: API biết khách thật là ai

Sau proxy, API chỉ thấy kết nối HTTP từ IP của Nginx. Nginx gửi kèm `X-Forwarded-For` (IP khách) và `X-Forwarded-Proto` (`https`). API **chỉ được tin** các header này khi chúng đến từ proxy đã khai báo; tin mọi nguồn thì khách có thể tự giả IP để né rate limit **[Chính thức]** ([ASP.NET Core: proxy and load balancer](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer)). Chi tiết cấu hình ở [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]] và khái niệm [[Forwarded headers]].

## Phần 5. CORS: khi nào cần, khi nào không

**Origin** = giao thức + hostname + cổng. `https://shop.example.com` và `https://api.example.com` là **hai** origin; `http://` và `https://` cùng tên cũng là hai origin **[Chính thức]** ([MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy)).

CORS là cách server **cho phép trình duyệt** đọc phản hồi khác origin. Nó **không** phải cơ chế xác thực, và không chặn được Postman hay script gọi thẳng API **[Chính thức]** ([MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)).

**Ondo-Shop chọn cùng origin [Đề xuất]:** frontend và API cùng `https://shop.example.com`, API nằm dưới `/api`. Trình duyệt thấy cùng origin nên **không cần mở CORS** cho frontend này. Nếu sau này tách `api.example.com`, phải khai báo đúng origin frontend, và nếu dùng cookie còn phải xét `Secure`, `SameSite`, CSRF.

> [!warning] `AllowAnyOrigin()` không phải thuốc chữa mọi lỗi đỏ
> Nó không biến HTTP thành HTTPS (lỗi *mixed content*), không sửa một backend đang trả 502. Luôn nhìn **URL, status, response** của request lỗi trước.

## Tóm tắt nhớ nhanh

- DNS chỉ đổi tên thành IP. Sửa bản ghi ở nơi **nameserver** đang trỏ tới.
- Bản ghi A không có cổng hay đường dẫn. Hạ TTL **trước** khi chuyển máy.
- Không có mã HTTP → lỗi ở DNS/TCP/firewall/TLS. 502 → proxy không tới được app.
- HTTP-01 cần cổng 80 mở và DNS đúng.
- Nginx kết thúc TLS, trả file React, chuyển `/api` tới Kestrel.
- Cùng origin thì không cần CORS cho frontend đó.

## Nguồn chính nên đọc
- [Let's Encrypt: How it works](https://letsencrypt.org/how-it-works/) và [Challenge types](https://letsencrypt.org/docs/challenge-types/): ngắn, đọc hết.
- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS): đọc phần *simple requests* và *preflighted requests*.

> [!tip] Chỗ nào chưa rõ?
> Hỏi Claude ngay, kèm đoạn bạn đang đọc hoặc output lỗi thật. Đừng để một chỗ mơ hồ trôi sang bài sau.

## Quiz

> [!question] 1. Bạn sửa bản ghi A ở trang bán tên miền nhưng tra cứu vẫn ra IP cũ. Bản ghi NS trỏ sang Cloudflare. Vì sao?
> - A. Bạn sửa ở nơi không có thẩm quyền trả lời
> - B. Bản ghi A cần thêm số cổng mới có hiệu lực
> - C. DNS luôn cần đúng 48 giờ để cập nhật xong
> - D. Trình duyệt chặn đổi IP vì lý do bảo mật
>
> > [!success]- Đáp án: A
> > Nameserver có thẩm quyền đang là Cloudflare, nên phải sửa bản ghi ở Cloudflare.

> [!question] 2. Trình duyệt hiện trang lỗi của Nginx với mã 502 khi gọi `/api/v1/product`. Điều nào **chắc chắn** đúng?
> - A. DNS của tên miền đang trỏ sai địa chỉ IP
> - B. Chứng chỉ HTTPS đã hết hạn sử dụng
> - C. PostgreSQL đã dừng và mất hết dữ liệu
> - D. Request đã tới Nginx nhưng không tới app
>
> > [!success]- Đáp án: D
> > Có mã 502 từ Nginx nghĩa là DNS, TCP và TLS đã qua. Nginx không nhận được phản hồi hợp lệ từ upstream: kiểm tra API có chạy và nghe đúng cổng không.

> [!question] 3. Muốn Certbot xin chứng chỉ bằng HTTP-01 cho `shop.example.com`, điều kiện nào **bắt buộc**?
> - A. Cổng 8080 của API mở ra Internet
> - B. DNS đúng và cổng 80 mở tới Nginx
> - C. Đã tắt hẳn firewall trên toàn VPS
> - D. Có bản ghi AAAA trỏ tới VPS
>
> > [!success]- Đáp án: B
> > Let's Encrypt gọi vào cổng 80 của tên miền. API không cần ra ngoài; AAAA không bắt buộc (và nếu có thì phải đúng).

> [!question] 4. Frontend ở `https://shop.example.com` gọi `/api/v1/product` cùng tên miền. Cần mở CORS không?
> - A. Có, mọi request API đều cần CORS
> - B. Có, vì đi qua Nginx là khác origin
> - C. Không, vì đây là request cùng origin
> - D. Không, vì GET không bao giờ cần CORS
>
> > [!success]- Đáp án: C
> > Cùng giao thức, hostname, cổng nên trình duyệt không áp dụng CORS. D sai: GET khác origin vẫn cần server cho phép thì JavaScript mới đọc được phản hồi.

> [!question] 5. Vì sao API không được tin `X-Forwarded-For` từ mọi nguồn?
> - A. Vì header đó làm request chậm đi nhiều
> - B. Vì Kestrel không đọc được header đó
> - C. Vì Nginx không bao giờ gửi header này
> - D. Vì khách có thể tự gửi để giả mạo IP
>
> > [!success]- Đáp án: D
> > Bất kỳ client nào cũng thêm được header. Chỉ tin khi kết nối đến từ proxy đã khai báo.

## Thực hành

### Bài tập 1: Tra DNS thật
**Máy cá nhân · PowerShell**, với một tên miền bạn biết (ví dụ trang của trường):

```powershell
Resolve-DnsName TEN_MIEN -Type A
Resolve-DnsName TEN_MIEN -Type AAAA
Resolve-DnsName TEN_MIEN -Type NS
```

Ghi lại: IP nào, nameserver là của nhà cung cấp nào, TTL bao nhiêu.

### Bài tập 2: Đoán tầng lỗi
Với mỗi triệu chứng, ghi tầng lỗi đầu tiên cần kiểm tra:
1. `curl: (6) Could not resolve host`
2. `curl: (28) Connection timed out` trên cổng 443
3. Nginx trả trang chào "Welcome to nginx!" thay vì Ondo-Shop
4. Nginx trả 504 sau đúng 60 giây khi hỏi AI chat
5. Console trình duyệt: "Mixed Content: ... requested an insecure resource"

> [!success]- Đối chiếu
> 1. DNS. 2. Firewall/route/IP (nhà cung cấp hoặc UFW). 3. `server_name` sai hoặc site chưa enable. 4. Timeout proxy với upstream chạy lâu (`proxy_read_timeout`, streaming). 5. Frontend gọi URL `http://` trên trang `https://`: sửa URL API lúc build.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Biết sửa bản ghi DNS ở đâu bằng cách xem bản ghi NS.
> - [ ] Phân biệt lỗi "không có mã HTTP" với 502/504.
> - [ ] Giải thích được vì sao Ondo-Shop không cần CORS cho frontend của chính nó.

## Liên quan
- Bài trước: [[Bài 4 - Từ Render đến VPS]] · Tiếp theo: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]
- Khái niệm: [[DNS]] · [[TLS và HTTPS]] · [[Reverse proxy]] · [[Forwarded headers]] · [[Origin và CORS]]
- [[00 - Mục lục]]
