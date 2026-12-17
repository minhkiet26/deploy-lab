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

Bạn mua tên miền, sửa bản ghi ở trang bán tên miền, đợi cả ngày vẫn không thấy đổi. Sửa xong thì trình duyệt báo "Not secure". Thử đăng nhập trên `http://IP_VPS`: bấm đăng nhập, báo thành công, nhưng tải lại trang thì vẫn chưa đăng nhập. Thêm `AllowAnyOrigin()` vẫn không hết lỗi đỏ trong console.

Mỗi lỗi thuộc **một lớp khác nhau**. Bài này giúp bạn biết đang đứng ở lớp nào, và Phần 6 giải thích trọn vẹn chuyện đăng nhập.

---

## Phần 1. Tên miền, URL và DNS

- **Tên miền:** `example.com`. **Tên miền phụ:** `shop.example.com`.
- **URL:** địa chỉ đầy đủ `https://shop.example.com/api/v1/product?pageSize=10`, gồm cả giao thức, đường dẫn, tham số.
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
GET /api/v1/product?pageSize=10 HTTP/1.1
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

**Reverse proxy** nhận request thay app phía sau rồi chuyển tiếp **[Chính thức]** ([Nginx beginner's guide](https://nginx.org/en/docs/beginners_guide.html)). Với Ondo-Shop, [[Nginx]] cài trên VPS chia request theo đường dẫn:

1. `/api/...` và `/health/...` → API (Kestrel) ở `127.0.0.1:8080`.
2. Mọi đường dẫn khác → container `web` ở `127.0.0.1:8081`. Trong container đó có **một Nginx khác** chỉ làm một việc: trả file tĩnh của frontend (`index.html`, `assets/*.js`). Hai Nginx này khác nhau thế nào: xem [[Nginx]].

Lab 1 đã chạy đúng mô hình này trên máy bạn: service `proxy` (cổng 8000) đóng vai Nginx trên VPS.

| Thành phần | Trách nhiệm |
|---|---|
| DNS | Tên → IP |
| Nginx trên VPS | Nhận HTTPS, kết thúc TLS (gỡ lớp mã hóa), chọn website theo `server_name`, chuyển tiếp theo đường dẫn |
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

## Phần 6. Vì sao đăng nhập chỉ chạy sau khi có HTTPS

Dự án mẫu (giống Ondo-Shop) giữ phiên đăng nhập bằng **cookie** tên `ondo_auth`: API trả header `Set-Cookie` khi đăng nhập đúng, trình duyệt lưu lại và tự gửi kèm mọi request sau. Cookie này có ba cờ:

| Cờ | Nghĩa | Vì sao bật |
|---|---|---|
| `HttpOnly` | JavaScript không đọc được cookie | Một đoạn script độc chèn vào trang không lấy được phiên |
| `SameSite=Lax` | Không gửi kèm khi một trang web **khác** gửi form tới shop | Chặn kiểu tấn công CSRF (lừa trình duyệt bạn gửi request có cookie) |
| `Secure` | Chỉ được **lưu và gửi qua HTTPS** | Cookie không bao giờ đi qua mạng dạng chữ thường để bị đọc trộm |

Cờ `Secure` là lý do của triệu chứng ở đầu bài. Trên `http://203.0.113.10`, API vẫn trả `Set-Cookie: ondo_auth=...; secure; ...`, nhưng trình duyệt **từ chối lưu** cookie có `Secure` nhận qua kết nối không mã hóa **[Chính thức]** ([MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)). Request đăng nhập trả 200, nhưng request tiếp theo không có cookie nên API trả 401. Riêng `http://localhost` được trình duyệt coi là an toàn, vì vậy Lab 1 đăng nhập được mà không cần HTTPS.

> [!tip] Đọc bằng chứng trong DevTools (F12) trước khi sửa
> 1. Tab **Network**, bấm đăng nhập, chọn request `login`. Ở **Response Headers** tìm `set-cookie`. Có biểu tượng cảnh báo vàng cạnh nó: rê chuột vào, Chrome giải thích cookie bị chặn vì có `Secure` mà kết nối không an toàn.
> 2. Tab **Application** → **Cookies** → tên miền của bạn: `ondo_auth` có nằm trong danh sách không.
> 3. Quay lại **Network**, chọn request ngay sau đó (`me` hoặc `product`). Ở **Request Headers** có dòng `cookie: ondo_auth=...` không. Không có thì API trả 401 là đúng.
>
> Ba bằng chứng này cho biết lỗi nằm ở **lưu cookie**, không phải ở CORS hay mật khẩu sai.
>
> Ảnh chụp thật [Đã chạy 16/12/2026, Chrome 159] từ một bản sao lab của dự án mẫu (cổng `28000` thay cho `8000`; tên `shop.test` được trỏ về máy mình), cùng một tài khoản, chỉ khác địa chỉ mở trang. Giá trị cookie đã được che.
>
> ![[bai-5-devtools-cookie-bi-chan.png|Mở bằng http://shop.test:28000 (không HTTPS, không phải localhost, giống http://IP_VPS): login trả 200 OK, dòng Set-Cookie có cờ secure và tam giác cảnh báo; sau khi trang tải lại, request me vẫn đỏ (401).]]
>
> ![[bai-5-devtools-cookie-duoc-gui.png|Mở bằng http://localhost:28000: me đầu tiên đỏ (chưa đăng nhập), rồi login, trang tải lại, request me thứ hai trả 200; tab Cookies của nó ghi Request cookies: ondo_auth đã được gửi kèm.]]

**"Không lưu" khác "lưu mà không gửi".** Cùng triệu chứng `401`, nhưng hai chỗ hỏng khác nhau và DevTools chỉ ra ở hai nơi khác nhau:

| Trường hợp | Cookie có trong Application → Cookies? | Request sau có gửi? | Dấu hiệu trong DevTools |
|---|---|---|---|
| `Secure` nhận qua `http://` (không phải `localhost`) | **Không** (bị chặn khi lưu) | Không | Network → `login` → Response Headers: tam giác cảnh báo cạnh `Set-Cookie` (ảnh trên) |
| `Domain=` ghi tên miền khác tên đang mở | **Không** | Không | Như trên, lý do là domain không hợp lệ |
| `Expires` trong quá khứ hoặc `Max-Age=0` | **Không** (bị xóa; đăng xuất làm đúng cách này) | Không | `Set-Cookie` có ngày `1970` |
| Lưu ở `localhost`, rồi mở bằng `127.0.0.1` (hay ngược lại) | Có, nhưng dưới **tên khác** | **Không**: cookie gắn với tên máy, `localhost` và `127.0.0.1` là hai tên | Application → Cookies → chỉ thấy dưới `http://localhost...` |
| Lưu qua `https://`, rồi mở `http://` cùng tên miền | Có | **Không** (`Secure` không bao giờ đi qua HTTP) | Network → request → tab **Cookies** → bật **Show filtered-out request cookies**: cookie hiện ra kèm lý do |
| `SameSite=Lax`: một trang **khác** gửi `POST` hay `fetch` tới shop | Có | **Không** (đúng thiết kế, chặn CSRF) | Như trên, lý do là SameSite |
| `Path=/api` mà trang ở `/admin` | Có | **Không** | Như trên, lý do là path |

Dự án mẫu đặt `Path=/` và không đặt `Domain`, nên hai dòng cuối không xảy ra với nó; chúng hay gặp khi bạn mang khung này sang dự án khác **[Chính thức]** ([MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)). Hỏi theo thứ tự: cookie **có được lưu** không (Application)? Có rồi thì **có được gửi** không (tab Cookies của request, nhớ bật "Show filtered-out")?

Có HTTPS rồi vẫn còn hai cách làm hỏng đăng nhập, cả hai đều gặp lại ở các bài sau:

| Triệu chứng | Nguyên nhân | Sửa ở |
|---|---|---|
| Console báo **Mixed Content**, request API bị chặn | Frontend được build với địa chỉ API dạng `http://...` trong khi trang là `https://` | Dùng đường dẫn tương đối `/api` (cùng origin) khi build frontend ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]]) |
| API tưởng mọi request đến qua `http` từ IP của Nginx: chuyển hướng sai về `http://`, rate limit gộp mọi khách thành một | API không đọc `X-Forwarded-Proto`, `X-Forwarded-For` vì chưa khai báo proxy tin cậy | `ReverseProxy__KnownProxy` trong `compose.yaml` ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]], [[Forwarded headers]]) |

Vì vậy thứ tự ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] là: Nginx → HTTPS → **rồi mới** thử đăng nhập.

## Tóm tắt nhớ nhanh

- DNS chỉ đổi tên thành IP. Sửa bản ghi ở nơi **nameserver** đang trỏ tới.
- Bản ghi A không có cổng hay đường dẫn. Hạ TTL **trước** khi chuyển máy.
- Không có mã HTTP → lỗi ở DNS/TCP/firewall/TLS. 502 → proxy không tới được app.
- HTTP-01 cần cổng 80 mở và DNS đúng.
- Nginx trên VPS kết thúc TLS, chuyển `/api` tới Kestrel, phần còn lại tới container `web`.
- Cùng origin thì không cần CORS cho frontend đó.
- Cookie `Secure` chỉ được lưu qua HTTPS (trừ `localhost`): trên `http://IP` đăng nhập "thành công" nhưng không giữ được phiên.

## Nguồn chính nên đọc
- [Let's Encrypt: How it works](https://letsencrypt.org/how-it-works/) và [Challenge types](https://letsencrypt.org/docs/challenge-types/): ngắn, đọc hết.
- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS): đọc phần *simple requests* và *preflighted requests*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: vẽ đường đi `https://shop.example.com/api/v1/product` qua DNS, TLS, Nginx, API; đánh dấu chỗ nào trả 502, 503, 504. Giải thích vì sao cookie `Secure` không chạy trên `http://IP`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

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

> [!success]- Ví dụ [Đã chạy 17/12/2026] với `example.com` (tên miền dành cho ví dụ, ai tra cũng được)
> ```text
> Name        Type TTL Section IPAddress
> example.com A    99  Answer  104.20.23.154
> example.com A    99  Answer  172.66.147.243
>
> Name        Type TTL   Section NameHost
> example.com NS   74395 Answer  hera.ns.cloudflare.com
> example.com NS   74395 Answer  elliott.ns.cloudflare.com
> ```
> Hai bản ghi A: tên này trỏ tới hai IP. Bản ghi NS cho biết nơi sửa DNS là Cloudflare, dù tên miền mua ở đâu cũng vậy (Phần 1). TTL là số giây còn lại trong bộ nhớ đệm của máy chủ DNS bạn hỏi, nên lần tra sau thấy số nhỏ hơn; IP và TTL của bạn có thể khác.

### Bài tập 2: Đoán tầng lỗi
Với mỗi triệu chứng, ghi tầng lỗi đầu tiên cần kiểm tra:
1. `curl: (6) Could not resolve host`
2. `curl: (28) Connection timed out` trên cổng 443
3. Nginx trả trang chào "Welcome to nginx!" thay vì Ondo-Shop
4. Nginx trả 504 sau đúng 60 giây khi hỏi AI chat
5. Console trình duyệt: "Mixed Content: ... requested an insecure resource"

> [!success]- Đối chiếu
> 1. DNS. 2. Firewall/route/IP (nhà cung cấp hoặc UFW). 3. `server_name` sai hoặc site chưa enable. 4. Timeout proxy với upstream chạy lâu (`proxy_read_timeout`, streaming). 5. Frontend gọi URL `http://` trên trang `https://`: sửa URL API lúc build.
>
> Hai lỗi đầu tự tạo được trên máy, không đụng máy chủ của ai [Đã chạy 17/12/2026]. Đuôi `.invalid` được dành riêng để không bao giờ tồn tại; `192.0.2.1` thuộc dải địa chỉ chỉ dùng trong tài liệu, không máy nào trả lời:
> ```text
> PS> curl.exe -sS -m 5 https://khong-ton-tai.invalid/
> curl: (6) Could not resolve host: khong-ton-tai.invalid
> PS> curl.exe -sS -m 5 https://192.0.2.1/
> curl: (28) Connection timed out after 5006 milliseconds
> ```
> Cả hai không có mã HTTP nào: request chưa tới được Nginx, nên đừng tìm lỗi trong log của Nginx hay app.

### Bài tập 3: Ba trang, ba tầng lỗi
Cùng một máy khách: trang A báo lỗi chứng chỉ; trang B hiện 502 của Nginx; trang C tải được giao diện nhưng Console có `Mixed Content`. Với mỗi trang, nêu tầng đầu tiên cần điều tra và bằng chứng bạn nhìn ở đâu.

> [!success]- Đối chiếu
> A: TLS. Bấm vào ổ khóa xem chứng chỉ cấp cho tên nào, hết hạn chưa; trên VPS `sudo certbot certificates`. B: chặng Nginx → app. Trên VPS `curl -fsS http://127.0.0.1:8080/health/live` và `docker compose ps`. C: frontend. Tab Network, request bị chặn có URL bắt đầu bằng `http://`; sửa lúc build frontend.

### Bài tập 4: Đăng nhập không giữ được
Bạn ở `http://203.0.113.10`, bấm đăng nhập: request `login` trả 200, request `me` ngay sau trả 401. Liệt kê ba chỗ trong DevTools bạn sẽ xem, theo thứ tự, và điều bạn mong thấy ở mỗi chỗ nếu nguyên nhân là cờ `Secure`.

> [!success]- Đối chiếu
> Theo hộp "Đọc bằng chứng trong DevTools" ở Phần 6: `set-cookie` của `login` có cảnh báo; Application → Cookies không có `ondo_auth`; request `me` không có header `cookie`. Sửa bằng HTTPS, **không** bằng cách tắt `Secure` hay mở CORS.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Biết sửa bản ghi DNS ở đâu bằng cách xem bản ghi NS.
> - [ ] Giải thích được cờ `Secure`, `HttpOnly`, `SameSite` và chỉ ra được cookie bị chặn trong DevTools.
> - [ ] Phân biệt lỗi "không có mã HTTP" với 502/504.
> - [ ] Giải thích được vì sao Ondo-Shop không cần CORS cho frontend của chính nó.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** DNS chỉ đổi tên thành IP; sửa bản ghi ở nơi nameserver trỏ tới; HTTP-01 cần cổng 80; Nginx kết thúc TLS; cùng origin thì không cần CORS; cookie `Secure`.
> - **Giải thích được:** vì sao trên `http://IP` đăng nhập báo thành công mà tải lại trang vẫn chưa đăng nhập.
> - **Làm được:** tìm nơi sửa DNS của một tên miền bằng bản ghi NS, và chỉ ra cookie bị chặn trong DevTools.
> - **Sửa được:** Nginx trả 502 (ca 12, [[Diễn tập sự cố và tự đánh giá - Chặng 2|Diễn tập Chặng 2]]): biết lỗi không có mã HTTP, 502 và 504 mỗi cái chỉ về chặng nào.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** từ một lỗi trên trình duyệt, nói được nên kiểm DNS, firewall, Nginx hay app trước.

## Liên quan
- Bài trước: [[Bài 4 - Từ Render đến VPS]] · Tiếp theo: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]
- Khái niệm: [[DNS]] · [[TLS và HTTPS]] · [[Reverse proxy]] · [[Forwarded headers]] · [[Origin và CORS]]
- [[00 - Mục lục]]
