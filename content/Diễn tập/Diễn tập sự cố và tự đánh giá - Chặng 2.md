---
tags: [devops]
loai: diễn tập
nguon_kiem_tra: 2026-12-17
---

# Diễn tập sự cố và tự đánh giá - Chặng 2

> [!abstract] Khi nào dùng
> - Sau [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], trước Chặng 3. Chặng này luyện một kỹ năng: **khoanh vùng theo chặng**. Request đi trình duyệt → Nginx → API → database; lỗi nằm ở chặng nào thì sửa ở chặng đó.
> - Hai ca chạy trên máy bằng `drill.ps1` (ca 8, 12), một ca đọc output thật (ca 11, cần VPS nên không dựng lại trên máy được).
> - Cách chạy script, tiêu chí chung của `-Check` và mẫu báo cáo: xem [[Diễn tập sự cố và tự đánh giá - Chặng 1#Cách diễn tập|Chặng 1, mục Cách diễn tập]].

> [!info] Mức kiểm chứng
> **[Đã chạy 16–17/12/2026]**: ca 8 và 12 chạy trọn vòng trên Docker Desktop (cài lỗi → `-Check` CHƯA ĐẠT → sửa → ĐẠT). Ca 11 dùng output thật: `Test-NetConnection` tới một cổng đóng trên máy, `ufw` 0.36.2 trong container Ubuntu 24.04 có quyền `NET_ADMIN`. Trên VPS thật, địa chỉ và tên miền sẽ là của bạn.

## Công cụ chính của chặng: gọi hai lần

Gặp lỗi qua proxy, gọi **cùng một đường dẫn** hai lần: một lần qua Nginx, một lần thẳng vào API.

```powershell
# Máy cá nhân · PowerShell 7
curl.exe -s -i http://localhost:18000/api/v1/product      # qua proxy (khách đi đường này)
curl.exe -s -i http://127.0.0.1:18080/api/v1/product      # thẳng vào API
```

| Qua proxy | Thẳng vào API | Lỗi nằm ở |
|---|---|---|
| Hỏng | Hỏng giống vậy | API hoặc database: đọc `docker compose logs api` |
| Hỏng | Tốt | Chặng Nginx → API: đọc `docker compose logs proxy` và `proxy.conf` |
| Không kết nối được | Không kết nối được | Trước cả Nginx: cổng, firewall, DNS |

Hai header giúp phân biệt: `X-App-Version` chỉ có khi **API** đã trả lời; `X-Request-ID` có ở mọi phản hồi qua proxy (kể cả 502, 504), dùng để tìm dòng `rid=` trong log API.

## Các ca của Chặng 2

| Ca | Tên | Cách | Gợi ý thời gian | Ôn ở |
|---|---|---|---|---|
| 8 | Frontend lên mà không có dữ liệu | Trên máy: `-Chang 2 -Ca 8` | 20 phút | [[Bài 5 - DNS, HTTPS và reverse proxy\|Bài 5]], [[Nginx]] |
| 11 | DNS đúng mà không vào được | Đọc output | 15 phút | [[Bài 5 - DNS, HTTPS và reverse proxy\|Bài 5]], [[Firewall]] |
| 12 | Nginx trả 502 | Trên máy: `-Chang 2 -Ca 12` | 20 phút | [[Bài 5 - DNS, HTTPS và reverse proxy\|Bài 5]], [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]] |

### Ca 8: Frontend lên mà không có dữ liệu

**Triệu chứng:** sau khi sửa `proxy.conf` "cho gọn", trang `http://localhost:18000` vẫn hiện giao diện, nhưng danh sách sản phẩm trống và có báo lỗi. Gọi thẳng API ở cổng `18080` thì vẫn có dữ liệu.

**Nhiệm vụ:** sản phẩm hiện lại qua `:18000`.

> [!tip]- Gợi ý
> Đọc kỹ dòng `Content-Type` của hai lần gọi. Trình duyệt chờ JSON, nó nhận được gì?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> curl.exe -s -D - -o NUL http://localhost:18000/api/v1/product
> HTTP/1.1 200 OK
> Content-Type: text/html
> PS> curl.exe -s -o NUL -w '%{http_code} %{content_type}' http://127.0.0.1:18080/api/v1/product
> 200 application/json; charset=utf-8
> ```
> Qua proxy vẫn **200**, nhưng là `text/html` và không có `X-App-Version`: API không hề nhận request. Trong `proxy.conf`, location của API bị gõ thành `^/(apis|health)/`, nên `/api/v1/product` rơi xuống `location /` và đi vào `web`. Nginx trong `web` trả `index.html` cho mọi đường dẫn lạ (để trang một-trang chạy được), nên lỗi trông như "thành công".
>
> **Sửa:** trả lại `location ~ ^/(api|health)/ {`, rồi `docker compose restart proxy`.
>
> **Phòng ngừa:** kiểm tra sau khi đổi Nginx phải nhìn **kiểu nội dung**, không chỉ mã: `curl.exe -s -o NUL -w '%{http_code} %{content_type}' http://localhost:18000/api/v1/product` phải ra `application/json`. Chạy `nginx -t` chỉ bắt lỗi cú pháp, không bắt lỗi kiểu này.

### Ca 11: DNS đúng mà không vào được

Ca này cần VPS thật nên bạn **đọc output**. Bạn vừa trỏ `shop.TEN_MIEN` về VPS, Nginx đã cấu hình HTTPS. Từ 4G, trình duyệt báo hết thời gian chờ. Bạn chạy ba lệnh (định dạng giống output thật; output gốc chạy trên máy lab nằm ở cuối hộp đáp án):

```text
PS> nslookup shop.TEN_MIEN
...
Address:  (đúng IP của VPS)

PS> Test-NetConnection shop.TEN_MIEN -Port 443
WARNING: TCP connect to (... : 443) failed
ComputerName     : shop.TEN_MIEN
RemotePort       : 443
TcpTestSucceeded : False

deploy@vps:~$ sudo ufw status
Status: active

To                         Action      From
--                         ------      ----
22/tcp                     ALLOW       Anywhere
80/tcp                     ALLOW       Anywhere
22/tcp (v6)                ALLOW       Anywhere (v6)
80/tcp (v6)                ALLOW       Anywhere (v6)
```

**Nhiệm vụ:** chỉ ra chặng lỗi, lệnh sửa, và cách kiểm lại.

> [!tip]- Gợi ý
> DNS đã trả đúng IP, vậy gói tin tới được máy. Nó dừng ở đâu trên máy đó?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> DNS đúng (đã ra đúng IP). Kết nối TCP tới cổng 443 thất bại, và firewall chỉ mở 22 và 80: **thiếu 443**. Gói tin bị `ufw` chặn trước khi tới Nginx, nên log Nginx không có gì.
>
> Output thật [Đã chạy 17/12/2026] khi sửa (trong container Ubuntu 24.04 với `ufw` 0.36.2):
> ```text
> $ sudo ufw allow 443/tcp
> Rule added
> Rule added (v6)
> $ sudo ufw status
> To                         Action      From
> --                         ------      ----
> 22/tcp                     ALLOW       Anywhere
> 80/tcp                     ALLOW       Anywhere
> 443/tcp                    ALLOW       Anywhere
> ...
> ```
> Kiểm lại từ **ngoài** VPS: `Test-NetConnection shop.TEN_MIEN -Port 443` phải ra `TcpTestSucceeded : True`, rồi `curl.exe -I https://shop.TEN_MIEN/` (trang chủ chịu `HEAD`).
>
> Hai điều dễ nhầm: nếu bạn mở cổng theo profile (`ufw allow OpenSSH`, `ufw allow 'Nginx Full'`) thì `ufw status` ghi tên profile thay vì `22/tcp`. Nhà cung cấp VPS nào có thêm **firewall ở bảng điều khiển** thì phải mở 443 ở cả đó.
>
> **Phòng ngừa:** checklist dựng VPS ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]) mở đủ 22, 80, 443 cùng lúc, và bước nghiệm thu luôn gọi từ ngoài vào (4G hoặc máy khác), không gọi từ chính VPS.
>
> Output `Test-NetConnection` thật lấy trên máy lab, tới một cổng không ai nghe [Đã chạy 17/12/2026]:
> ```text
> ComputerName     : 127.0.0.1
> RemoteAddress    : 127.0.0.1
> RemotePort       : 18443
> TcpTestSucceeded : False
> ```

### Ca 12: Nginx trả 502

**Triệu chứng:** khách báo trang hiện "502 Bad Gateway" mỗi khi tải sản phẩm. Container `api` vẫn `Up`, gọi thẳng `http://127.0.0.1:18080/health/ready` thì 200.

**Nhiệm vụ:** sản phẩm hiện lại qua proxy.

> [!tip]- Gợi ý
> API khỏe, vậy hỏng ở chặng Nginx → API. Log của container nào ghi lý do Nginx không nói chuyện được với API?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> curl.exe -s -D - -o NUL http://localhost:18000/api/v1/product
> HTTP/1.1 502 Bad Gateway
> X-Request-ID: 0f3b6b3145191138727ed8a96fbb65c1
> PS> docker compose logs proxy
> proxy-1  | ... [error] 21#21: *1 connect() failed (111: Connection refused) while connecting to upstream, client: 172.30.72.1, server: _, request: "GET /api/v1/product HTTP/1.1", upstream: "http://172.30.72.4:8081/api/v1/product", host: "localhost:18000"
> ```
> Có `X-Request-ID` (do Nginx gắn) nhưng không có `X-App-Version`: API chưa trả lời. Log proxy ghi rõ upstream là cổng **8081**; API nghe 8080. `proxy_pass` trong location API bị đổi thành `http://api:8081`. Tìm mã `0f3b6b31…` trong log API sẽ không thấy dòng nào: request không tới API.
>
> **Sửa:** `proxy_pass http://api:8080;`, rồi `docker compose restart proxy`.
>
> **Phòng ngừa:** 502 kèm `connect() failed (111: Connection refused)` nghĩa là "tới được máy, sai cổng hoặc chưa ai nghe". Đọc dòng `upstream:` trong log proxy trước khi đụng vào API. Muốn so với 504 (chờ quá lâu) xem phần D bên dưới.

## Tự đánh giá Chặng 2

| Phần | Nội dung | Đạt khi |
|---|---|---|
| A. Bản chất | 3 câu trả lời bằng lời | Nêu được cơ chế |
| B. Dự đoán | 2 lệnh, đoán mã và kiểu nội dung | Đoán đúng, hoặc giải thích được chỗ sai |
| C. Đọc cấu hình | 1 file Nginx có 2 lỗi | Tìm đủ 2 lỗi và nói hậu quả |
| D. Đọc log | 1 đoạn log thật của 504 | Chỉ ra chặng chậm và nối được log Nginx với log API |
| E. Thực hành | `./drills/drill.ps1 -Chang 2 -Ca 8` | `-Check` ĐẠT |
| F. Sự cố | `./drills/drill.ps1 -Chang 2` (ngẫu nhiên) | `-Check` ĐẠT trong thời gian gợi ý, báo cáo 6 dòng |

**Qua Chặng 2** khi A–D đúng ít nhất 7 trên 8 ý, E và F đều ĐẠT. Phần SSH của chặng này tập riêng ở [[Lab SSH trên máy - tự khóa rồi tự cứu]]: làm xong Mốc cuối của lab đó trước khi thuê VPS.

> [!todo] Đánh dấu khi đạt
> - [ ] A–D: đúng ít nhất 7 trên 8 ý (tự chấm bằng hộp đáp án gập ở cuối mỗi phần)
> - [ ] E: `-Check` ĐẠT
> - [ ] F: một ca ngẫu nhiên `-Check` ĐẠT trong thời gian gợi ý, có báo cáo 6 dòng

### A. Bản chất

1. Vẽ đường đi của `GET https://shop.TEN_MIEN/api/v1/product` trên VPS, ghi giao thức và cổng từng chặng. Cổng nào mở ra Internet?
2. Vì sao cookie đăng nhập có cờ `Secure` không chạy khi bạn mở shop bằng `http://IP`?
3. "Container `Up` và gọi thẳng API được" vì sao chưa đủ để nói khách dùng được? Nêu cách chứng minh khách dùng được.

> [!success]- Ý cần có
> 1. Trình duyệt →(HTTPS, 443)→ Nginx →(HTTP, 127.0.0.1:8080)→ API →(giao thức PostgreSQL qua TCP, 5432)→ database. Chỉ 22, 80, 443 mở ra Internet; 8080 và 5432 chỉ nghe nội bộ.
> 2. `Secure` bảo trình duyệt chỉ gửi cookie qua HTTPS. Qua `http://IP`, trình duyệt nhận `Set-Cookie` rồi bỏ đi (hoặc không gửi lại), nên đăng nhập xong vẫn như chưa đăng nhập ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]).
> 3. Khách đi qua DNS, firewall, Nginx rồi mới tới API. Mỗi chặng hỏng riêng được (ca 8, 11, 12). Chứng minh bằng một request **nghiệp vụ** từ ngoài vào, qua đúng tên miền: `GET /api/v1/product` trả JSON `success: true`.

### B. Dự đoán (môi trường diễn tập đang khỏe)

```powershell
# Máy cá nhân · PowerShell 7
curl.exe -s -o NUL -w '%{http_code} %{content_type}' http://localhost:18000/khong-co-trang-nay
curl.exe -s -i http://localhost:18000/api/khong-co
```

1. Lệnh 1 trả mã gì, kiểu nội dung gì?
2. Lệnh 2 trả mã gì? Có `X-App-Version` không? Vì sao điều đó quan trọng?

> [!success]- Kết quả thật [Đã chạy 17/12/2026]
> 1. `200 text/html`. Đường dẫn không bắt đầu bằng `/api/` hay `/health/` thì đi vào `web`, và `web` trả `index.html` cho mọi đường dẫn lạ để trang một-trang tự xử lý. Vì vậy uptime check gọi một trang **không tồn tại** vẫn xanh.
> 2. ```text
>    HTTP/1.1 404 Not Found
>    Content-Length: 0
>    X-App-Version: drill-v1
>    X-Request-ID: 424ff2e5a054de3c8db86492445bc556
>    ```
>    Có `X-App-Version`, tức **API** đã trả 404: đường tới API thông, chỉ là API không có endpoint đó. Log API có đúng dòng của mã này:
>    ```text
>    rid=424ff2e5a054de3c8db86492445bc556 GET /api/khong-co -> 404 in 0 ms from 172.30.72.1 (http)
>    ```

### C. Đọc cấu hình: tìm 2 lỗi

Một bạn viết lại `proxy.conf` "cho dễ đọc":

```nginx
server {
    listen 80;
    server_name _;

    location /api/ {
        proxy_pass http://api:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://web:80;
        proxy_set_header Host $host;
    }
}
```

> [!success]- Hai lỗi, đã chạy thử [Đã chạy 17/12/2026]
> Chạy file này bằng một Nginx tạm trong mạng `ondo-drill_appnet`:
> 1. **Dấu `/` cuối `proxy_pass http://api:8080/;`** bảo Nginx thay phần `/api/` bằng `/`. API nhận `/v1/product` và trả 404:
>    ```text
>    rid=0HNQRSO2EQ5MF:00000001 GET /v1/product -> 404 in 0 ms from ::ffff:172.30.72.5 (http)
>    ```
>    Bỏ dấu `/` cuối để Nginx giữ nguyên đường dẫn ([Chính thức](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass)). (Để ý `rid=` ở đây là mã tự sinh của API: file này cũng quên gửi `X-Request-ID`, nên không nối được với log Nginx.)
> 2. **Không có location cho `/health/`**, nên `/health/ready` đi vào `web` và nhận `index.html`. Kết quả: dừng hẳn `api` mà `/health/ready` qua proxy này **vẫn 200 `text/html`**; uptime check sẽ xanh khi shop chết. Proxy đúng của lab trả `504` trong cùng tình huống.

### D. Đọc log

Một proxy có `proxy_read_timeout 1s;` trong location API. Database bị treo (container `db` bị `pause`). Khách nhận:

```text
HTTP/1.1 504 Gateway Time-out
X-Request-ID: f391e2e9b0ddf13e6a12655774a696a6
```

Log Nginx và log API cùng lúc:

```text
[error] 21#21: *3 upstream timed out (110: Operation timed out) while reading response header from upstream, client: 172.30.72.1, server: _, request: "GET /api/v1/product HTTP/1.1", upstream: "http://172.30.72.4:8080/api/v1/product", host: "localhost:18091"

api-1  | ... rid=f391e2e9b0ddf13e6a12655774a696a6 GET /api/v1/product -> 499 in 1202 ms from ::ffff:172.30.72.5 (http)
```

Chặng nào chậm? Vì sao API ghi `499`? Khác gì với ca 12?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> - Nginx **đã kết nối được** API (khác ca 12: `connect() failed`), nhưng chờ quá 1 giây mà API chưa trả header: `while reading response header from upstream`. Vậy API nhận request và đang chờ thứ phía sau nó, ở đây là database.
> - Cùng mã `f391e2e9…` ở cả hai log: đây là **một** request. API ghi `499` (không phải mã HTTP chuẩn) vì Nginx đã bỏ đi trước khi API trả lời; `1202 ms` là lúc API phát hiện điều đó.
> - Hướng xử lý: không tăng timeout trước. Tìm vì sao API chậm: `docker compose ps` (db `Paused`), log API, rồi mới tới database ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]).

### E và F

- **E:** `./drills/drill.ps1 -Chang 2 -Ca 8`.
- **F:** `./drills/drill.ps1 -Chang 2`. Chặng này chỉ có hai ca chạy trên máy, nên F chỉ có giá trị khi bạn làm nó **cách vài ngày** sau khi đọc đáp án, hoặc khi người thứ hai chọn ca giúp.

Xong thì `./drills/drill.ps1 -Reset`.

## Liên quan

- [[Bài 5 - DNS, HTTPS và reverse proxy]] · [[Nginx]] · [[Firewall]] · [[Lab SSH trên máy - tự khóa rồi tự cứu]]
- Chặng trước: [[Diễn tập sự cố và tự đánh giá - Chặng 1]] · Chặng sau: [[Diễn tập sự cố và tự đánh giá - Chặng 3]]
