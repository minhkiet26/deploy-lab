---
tags: [devops]
loai: diễn tập
nguon_kiem_tra: 2026-12-17
---

# Diễn tập sự cố và tự đánh giá - Chặng 4

> [!abstract] Khi nào dùng
> - Sau [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], trước Chặng 5. Chặng này luyện hai việc: **nghiệm thu** một cấu hình người khác bàn giao (lỗi ẩn: trang chủ xanh mà chức năng khác hỏng), và đọc lỗi của đường phát hành HTTPS, SSH, deploy.
> - Hai ca chạy trên máy (`nt1`, `nt2`: lỗi ẩn trong `proxy.conf`), ba ca đọc output thật (ca 13, 14, 15: cần VPS, chứng chỉ thật, GitHub).
> - Cách chạy script, tiêu chí chung của `-Check` và mẫu báo cáo: xem [[Diễn tập sự cố và tự đánh giá - Chặng 1#Cách diễn tập|Chặng 1, mục Cách diễn tập]].

> [!info] Mức kiểm chứng
> **[Đã chạy 17/12/2026]**: `nt1`, `nt2` chạy trọn vòng trên Docker Desktop. Ca 13: chứng chỉ tự ký đã hết hạn, phục vụ bằng `nginx:1.30-alpine`, kiểm bằng `curl` và `openssl` 3.5 trong `nginx:1.30`. Ca 14: `ssh` của Windows tới container SSH lab (OpenSSH của Ubuntu 24.04). Ca 15: `sudo` 1.9.15p5 của Ubuntu 24.04. Các lệnh `certbot` chưa chạy với Let's Encrypt thật: ghi theo tài liệu chính thức.

## Nghiệm thu là gì

Nhận bàn giao một cấu hình (Nginx, compose, workflow), **nghiệm thu** là tự chứng minh nó chạy đúng trước khi nhận trách nhiệm. "Trang chủ mở được" là nghiệm thu yếu nhất: nó chỉ chứng minh Nginx và `web` sống. Một danh sách nghiệm thu tối thiểu cho Ondo-Shop:

| Kiểm | Lệnh (lab) | Chứng minh |
|---|---|---|
| Trang chủ | `curl.exe -s -o NUL -w '%{http_code} %{content_type}' http://localhost:18000/` | Nginx → `web` |
| Đọc qua API | `curl.exe -s -i http://localhost:18000/api/v1/product` có `application/json` **và** `X-App-Version` | Nginx → API → DB |
| Ghi qua API | Đăng nhập admin (POST) được | Method khác GET đi qua, cookie, khóa phiên |
| Đúng bản | `X-App-Version` bằng bản vừa deploy | Không phải bản cũ còn chạy |

Hai ca `nt1`, `nt2` dưới đây đều qua dòng đầu, rồi hỏng ở dòng sau.

## Các ca của Chặng 4

| Ca | Tên | Cách | Gợi ý thời gian | Ôn ở |
|---|---|---|---|---|
| nt1 | Nghiệm thu: trang chủ xanh mà đăng nhập hỏng | Trên máy: `-Chang 4 -Ca nt1` | 25 phút | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]], [[Nginx]] |
| nt2 | Nghiệm thu: trang chủ xanh mà API trả 400 | Trên máy: `-Chang 4 -Ca nt2` | 25 phút | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]], [[Forwarded headers]] |
| 13 | Lỗi HTTPS, chứng chỉ không gia hạn | Đọc output | 20 phút | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]], [[TLS và HTTPS]] |
| 14 | CI xanh mà CD lỗi | Đọc output | 25 phút | [[Bài 12 - CD tự động qua SSH\|Bài 12]], [[Deploy key]] |
| 15 | Deploy xanh mà vẫn chạy bản cũ | Đọc output | 20 phút | [[Bài 12 - CD tự động qua SSH\|Bài 12]], [[sudo và user deploy]] |

`-Chang 4` chọn ngẫu nhiên giữa `nt1` và `nt2`.

### Ca nt1: Trang chủ xanh mà đăng nhập hỏng

**Triệu chứng:** bạn vừa nhận bàn giao một `proxy.conf` "đã tăng cường bảo mật". Nghiệm thu nhanh: trang chủ 200, danh sách sản phẩm hiện đủ. Nhưng admin báo không đăng nhập được.

**Nhiệm vụ:** tìm, sửa, và viết lại danh sách nghiệm thu để lần sau bắt được lỗi này.

> [!tip]- Gợi ý
> Phản hồi lỗi của đăng nhập có `X-App-Version` không? Có thì API đã trả lời; không có thì ai trả lời?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> trang chủ 200
> sản phẩm 200
> login 403 · X-App-Version: [] · X-Request-ID: [db935d299b871ae0106446006c412e4d]
> proxy-1  | ... [error] 24#24: *5 access forbidden by rule, client: 172.30.72.1, server: _, request: "POST /api/v1/auth/login HTTP/1.1", host: "localhost:18000"
> dòng rid POST login trong log api: 0
> ```
> 403 không có `X-App-Version`, log API không có dòng nào của mã `db935d29…`, log proxy ghi `access forbidden by rule`: **Nginx** chặn. Trong location API có thêm:
> ```nginx
>         limit_except GET HEAD { deny all; }   # chặn method lạ cho an toàn
> ```
> `limit_except GET HEAD` nghĩa là "mọi method **trừ** GET và HEAD thì áp quy tắc bên trong", tức chặn POST, PUT, DELETE: đăng nhập, thêm sản phẩm, hỏi AI đều hỏng ([Chính thức](https://nginx.org/en/docs/http/ngx_http_core_module.html#limit_except)).
>
> **Sửa:** bỏ dòng đó, rồi `docker compose exec proxy nginx -t` và `docker compose exec proxy nginx -s reload`:
> ```text
> nginx: configuration file /etc/nginx/nginx.conf test is successful
> login sau sửa: 200
> ```
> **Phòng ngừa:** danh sách nghiệm thu phải có ít nhất một request **ghi** (đăng nhập), không chỉ GET. Việc chặn method để API tự làm: API đã trả 405 cho method không có endpoint.

### Ca nt2: Trang chủ xanh mà API trả 400

**Triệu chứng:** `proxy.conf` vừa được "đồng bộ với cấu hình VPS". Nghiệm thu: trang chủ 200. Nhưng sản phẩm không hiện, đăng nhập không được. Gọi thẳng API ở `18080` thì mọi thứ bình thường.

**Nhiệm vụ:** sản phẩm và đăng nhập chạy lại qua proxy.

> [!tip]- Gợi ý
> Gọi thẳng API, nhưng gửi kèm đúng header `Host` mà Nginx đang gửi. Nginx gửi `Host` gì?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> trang chủ 200
> <BODY><h2>Bad Request - Invalid Hostname</h2> ... 400 text/html
> gọi thẳng 18080: 200
> gọi thẳng 18080 với Host shop.example.com: 400
> ```
> Location API ghi cứng `proxy_set_header Host shop.example.com;`. API chỉ nhận các `Host` trong `AllowedHosts` (ở lab: `localhost;127.0.0.1`) và trả `400 Invalid Hostname` cho mọi `Host` khác. Gọi thẳng `18080` dùng `Host: 127.0.0.1:18080` nên qua. Lệnh thứ tư tái hiện đúng lỗi mà không cần Nginx:
> ```powershell
> # Máy cá nhân · PowerShell 7
> curl.exe -s -o NUL -w '%{http_code}' -H 'Host: shop.example.com' http://127.0.0.1:18080/api/v1/product
> ```
> **Sửa:** `proxy_set_header Host $host;` (giữ `Host` khách gửi), `nginx -t`, `nginx -s reload`.
>
> **Phòng ngừa:** cấu hình "đồng bộ từ VPS" phải đổi tên miền theo môi trường. Khi so hai lần gọi (Bài 11) mà chỉ khác chặng Nginx, hãy so cả **header** Nginx gửi đi, không chỉ đường dẫn.

### Ca 13: Lỗi HTTPS, chứng chỉ không gia hạn

Ca này đọc output. Sáng nay trình duyệt báo trang "không an toàn". Pipeline đêm qua đỏ ở bước smoke test. Output thật của một tình huống giống hệt (chứng chỉ hết hạn lúc `00:00` ngày 16/12, kiểm lúc `02:07` ngày 17/12):

```text
$ curl -fsS https://shop.test/api/v1/product
curl: (60) SSL certificate problem: certificate has expired
More details here: https://curl.se/docs/sslcerts.html
exit 60

$ echo | openssl s_client -connect shop.test:443 -servername shop.test 2>/dev/null | openssl x509 -noout -subject -dates
subject=CN=shop.test
notBefore=Sep 17 00:00:00 2026 GMT
notAfter=Dec 16 00:00:00 2026 GMT

$ date -u
Thu Dec 17 02:07:07 UTC 2026
```

Ghi chú vận hành của VPS cho biết: hai tuần trước có người "khóa bớt cổng không cần thiết" và đóng cổng 80, vì "web đã chạy HTTPS rồi".

**Nhiệm vụ:** nối các dữ kiện thành một nguyên nhân gốc, nêu lệnh kiểm trên VPS, cách sửa và cách phát hiện sớm.

> [!tip]- Gợi ý
> Chứng chỉ Let's Encrypt sống 90 ngày (`notBefore` → `notAfter` ở trên đúng 90 ngày). Certbot chứng minh bạn sở hữu tên miền bằng cách nào, qua cổng nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> - `notAfter` (16/12) đã qua (`date` là 17/12): chứng chỉ **hết hạn**, curl thoát mã `60`. Không phải lỗi app.
> - Certbot gia hạn bằng thử thách **HTTP-01**: Let's Encrypt gọi `http://TEN_MIEN/.well-known/acme-challenge/...` qua **cổng 80**. Đóng cổng 80 thì mọi lần gia hạn tự động (timer chạy hai lần mỗi ngày) đều thất bại trong im lặng, cho tới khi chứng chỉ hết hạn ([Chính thức](https://letsencrypt.org/docs/challenge-types/#http-01-challenge)).
> - **Kiểm trên VPS** [Chính thức](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates):
>   ```bash
>   # VPS · Bash (deploy)
>   sudo certbot certificates            # ngày hết hạn của từng chứng chỉ
>   systemctl list-timers | grep certbot # timer gia hạn có đang chạy không
>   sudo certbot renew --dry-run         # thử gia hạn với máy chủ thử của Let's Encrypt
>   ```
>   Với cổng 80 bị đóng, `--dry-run` báo lỗi kết nối hoặc hết thời gian chờ khi Let's Encrypt gọi về tên miền của bạn.
> - **Sửa:** `sudo ufw allow 80/tcp`, rồi `sudo certbot renew`, rồi `sudo systemctl reload nginx`, rồi kiểm lại `notAfter` bằng lệnh `openssl` ở trên.
>
> **Phòng ngừa:** cổng 80 **phải** mở (Nginx chuyển hướng sang HTTPS, chỉ chừa đường cho thử thách). Giám sát ngày hết hạn chứng chỉ, cảnh báo khi còn dưới 14 ngày, và chạy `certbot renew --dry-run` sau mọi lần đổi firewall ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]).

### Ca 14: CI xanh mà CD lỗi

Ca này đọc output. Các job `backend`, `frontend`, `publish` xanh; job `deploy-production` đỏ ở bước "Gửi lệnh deploy cho wrapper trên VPS". Ba lần đỏ khác nhau, trong ba tuần. Output thật (lấy với SSH lab trên máy, cùng tùy chọn mà workflow dùng: `-o IdentitiesOnly=yes -o StrictHostKeyChecking=yes`, thêm `BatchMode=yes` để không hỏi gì):

```text
--- Lần 1
deploy@127.0.0.1: Permission denied (publickey,password).
exit 255

--- Lần 2
No ED25519 host key is known for [127.0.0.1]:2223 and you have requested strict checking.
Host key verification failed.
exit 255

--- Lần 3
Another deploy is running. Try again later.
exit 75
```

**Nhiệm vụ:** với từng lần: chặng lỗi, nguyên nhân có thể, cách kiểm và cách sửa. Lần nào **không cần** sửa gì?

> [!tip]- Gợi ý
> SSH kiểm hai chiều: máy chủ có đúng là VPS của mình không (host key), và mình có đúng khóa được phép không (khóa của người dùng). Mã 75 đến từ đâu: SSH hay script trên VPS?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> Ba output trên là thật [Đã chạy 17/12/2026].
>
> **Lần 1: `Permission denied (publickey…)`.** VPS từ chối **khóa của CI**. Thường do secret `VPS_SSH_KEY` dán nhầm khóa (khóa cá nhân thay vì khóa CI, thiếu dòng đầu hay cuối), hoặc dòng tương ứng trong `~deploy/.ssh/authorized_keys` bị xóa khi ai đó dọn file. Kiểm: so dấu vân tay hai đầu, khớp thì là đúng cặp khóa:
> ```bash
> # Máy cá nhân · Bash hoặc PowerShell, với file khóa CI
> ssh-keygen -lf id_ci.pub
> # VPS · Bash (deploy)
> ssh-keygen -lf ~/.ssh/authorized_keys
> ```
> `ssh-keygen -lf` đọc được cả dòng có `restrict,command="..."` phía trước; hai đầu cùng in `256 SHA256:3VPD…dVcs ci-dung (ED25519)` là đúng cặp [Đã chạy 17/12/2026].
> (Trên VPS đã tắt đăng nhập mật khẩu như [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], dòng lỗi chỉ ghi `(publickey)`. SSH lab còn bật mật khẩu nên ghi thêm `password`.)
>
> **Lần 2: `Host key verification failed`.** CI không tin máy ở đầu bên kia. `known_hosts` của runner được ghi từ biến `VPS_KNOWN_HOSTS`; biến rỗng, sai, hoặc **VPS vừa dựng lại** (host key mới) đều cho ra lỗi này. Sửa: lấy host key mới (`ssh-keyscan -t ed25519 IP`), **đối chiếu dấu vân tay** với console của nhà cung cấp, rồi cập nhật biến. Đừng "sửa" bằng `StrictHostKeyChecking=no`: đó là tắt đúng cái khóa chống giả mạo máy chủ.
>
> **Lần 3: mã `75`.** SSH thành công; wrapper trên VPS từ chối vì một lần deploy khác đang giữ khóa `flock` (dòng `flock -n 9 || { echo "Another deploy is running. Try again later." >&2; exit 75; }` trong `ondo-deploy-release`). **Không cần sửa gì:** chờ lần kia xong rồi chạy lại job. Nếu lặp lại thường xuyên, kiểm `concurrency` của job deploy (bản mẫu: `group: deploy-production`, `cancel-in-progress: false`) và có ai deploy tay cùng lúc không.
>
> **Phòng ngừa:** sổ vận hành ghi dấu vân tay host key và khóa CI; mỗi lần dựng lại VPS ([[Dựng lại VPS từ đầu]]) có bước cập nhật `VPS_KNOWN_HOSTS`.

### Ca 15: Deploy xanh mà vẫn chạy bản cũ

Ca này đọc output. Một bạn trong nhóm thấy wrapper "rườm rà", tự viết một bước deploy tắt trong workflow: SSH bằng tài khoản quản trị, rồi chạy

```bash
export API_IMAGE=ghcr.io/ban/ondo-shop/api@sha256:<digest-mới>
sudo -u deploy docker compose up -d
```

Job xanh, smoke test (`GET /api/v1/product` có `"success":true`) xanh. Nhưng `X-App-Version` vẫn là SHA của bản **trước**. Bạn thử trên một Ubuntu 24.04 và nhận output thật này:

```text
root thấy: ghcr.io/ban/ondo-shop/api@sha256:moi
sudo -u deploy printenv: []
sudo -u deploy env API_IMAGE=... printenv: [ghcr.io/ban/ondo-shop/api@sha256:moi]
Sudo version 1.9.15p5
Defaults	env_reset
```

**Nhiệm vụ:** giải thích vì sao bản cũ vẫn chạy mà mọi bước đều xanh; sửa thế nào; smoke test nên kiểm thêm gì.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> Output trên là thật [Đã chạy 17/12/2026].
>
> - `sudo` mặc định **xóa** biến môi trường (`Defaults env_reset` trong `/etc/sudoers`), chỉ giữ vài biến an toàn. `API_IMAGE` đã `export` không tới được lệnh chạy bằng `sudo -u deploy` (dòng 2 rỗng).
> - Compose không thấy `API_IMAGE` trong môi trường nên đọc từ `.env` trên VPS, nơi vẫn ghi digest **cũ**. Kết quả: "mọi thứ đã đúng", không tạo lại container nào, job xanh.
> - Smoke test chỉ hỏi "shop có bán được không". Bản cũ vẫn bán được, nên xanh.
> - **Sửa:** truyền biến **qua** `sudo` bằng `env` (dòng 3), đúng như dòng 37 của `ondo-deploy-release`:
>   ```bash
>   sudo -u deploy env API_IMAGE="$api_image" WEB_IMAGE="$web_image" RELEASE_ID="$release_id" docker compose ...
>   ```
>   Tốt hơn: quay lại dùng wrapper, vì nó còn kiểm nhãn `revision` của container đang chạy so với SHA (dòng 80–81) và chỉ ghi `.env` khi đã kiểm xong.
>
> **Phòng ngừa:** smoke test sau deploy phải kiểm **đúng bản**: header `X-App-Version` bằng 12 ký tự đầu của SHA vừa deploy, không chỉ `success: true`.

## Tự đánh giá Chặng 4

| Phần | Nội dung | Đạt khi |
|---|---|---|
| A. Bản chất | 3 câu trả lời bằng lời | Nêu được cơ chế |
| B. Dự đoán | 2 lệnh | Đoán đúng mã và lý do |
| C. Đọc cấu hình | 1 file Nginx của VPS có 2 lỗi | Tìm đủ 2 lỗi và nói hậu quả |
| D. Đọc log | 2 dòng log API thật | Giải thích vì sao IP khác nhau và hậu quả |
| E. Thực hành | `./drills/drill.ps1 -Chang 4 -Ca nt1` | `-Check` ĐẠT, có danh sách nghiệm thu viết lại |
| F. Sự cố | `./drills/drill.ps1 -Chang 4` (ngẫu nhiên) | `-Check` ĐẠT trong thời gian gợi ý, báo cáo 6 dòng |

**Qua Chặng 4** khi A–D đúng ít nhất 7 trên 8 ý, E và F đều ĐẠT. Chặng 4 còn một bằng chứng không diễn tập được trên máy: Lab 3 và Lab 4 chạy thật trên VPS của bạn (xem [[Lộ trình - Từ laptop đến VPS có CI-CD|Lộ trình]]).

> [!todo] Đánh dấu khi đạt
> - [ ] A–D: đúng ít nhất 7 trên 8 ý (tự chấm bằng hộp đáp án gập ở cuối mỗi phần)
> - [ ] E: `-Check` ĐẠT
> - [ ] F: một ca ngẫu nhiên `-Check` ĐẠT trong thời gian gợi ý, có báo cáo 6 dòng

### A. Bản chất

1. Vì sao VPS chỉ **kéo** image theo digest, không bao giờ build hay nhận code?
2. Khóa SSH của CI bị giới hạn thế nào trên VPS, và giới hạn đó bảo vệ điều gì?
3. `sudo ondo-rollback 0` và `sudo ondo-rollback 1` khác nhau ra sao, dùng khi nào?

> [!success]- Ý cần có
> 1. Image đã qua CI (test, quét bí mật) và digest chỉ đúng một nội dung: thứ chạy trên production chính là thứ đã kiểm. Build trên VPS thì mỗi lần một khác, VPS cần mã nguồn và công cụ build, và không ai kiểm bản đó ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]], [[Tag và digest]]).
> 2. Dòng của khóa CI trong `authorized_keys` có `command=` trỏ tới wrapper (cùng các hạn chế như không chuyển tiếp cổng): khóa đó chỉ chạy được **một** lệnh, với tham số được kiểm (SHA, hai digest). Lộ khóa CI thì kẻ tấn công cũng chỉ deploy được một image đã có trên registry, không có shell ([[Bài 12 - CD tự động qua SSH|Bài 12]], [[Deploy key]]).
> 3. Cả hai đọc `deploy-history.log` (chỉ ghi các bản đã qua verify). `0` = deploy lại bản thành công gần nhất: dùng khi một deploy vừa **hỏng ở pha verify** (bản hỏng chưa vào lịch sử nhưng container đang chạy nó). `1` = bản thành công **trước** bản gần nhất: dùng khi bản mới đã qua verify, đã vào lịch sử, nhưng sai. Cả hai chỉ đổi app, không đổi dữ liệu ([[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]).

### B. Dự đoán (môi trường diễn tập đang khỏe)

```powershell
# Máy cá nhân · PowerShell 7
1..6 | ForEach-Object { curl.exe -s -o NUL -w "lan $_ : %{http_code}`n" -X POST http://localhost:18000/api/v1/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@drill.test","password":"sai-mat-khau"}' }
curl.exe -s -I http://localhost:18000/api/v1/product
```

1. Sáu lần đăng nhập sai liên tiếp: mã của từng lần?
2. `curl.exe -I` (gửi `HEAD`) vào danh sách sản phẩm: mã gì? Vì sao không nên dùng `-I` để kiểm API này?

> [!success]- Kết quả thật [Đã chạy 17/12/2026]
> 1. ```text
>    lan 1 : 401
>    lan 2 : 401
>    lan 3 : 401
>    lan 4 : 401
>    lan 5 : 401
>    lan 6 : 429
>    ```
>    Năm lần mỗi phút mỗi IP (`login` rate limit), lần sáu nhận `429 Too Many Requests` mà không cần biết mật khẩu đúng hay sai. Hệ quả ở phần D: nếu API thấy mọi khách cùng một IP, năm người gõ sai là cả shop bị khóa đăng nhập.
> 2. ```text
>    HTTP/1.1 405 Method Not Allowed
>    Allow: GET, POST
>    X-App-Version: drill-v1
>    ```
>    Endpoint chỉ khai báo `GET` và `POST`; `HEAD` bị từ chối. Kiểm API bằng `GET` (`curl.exe -s -o NUL -w '%{http_code}'`), chỉ dùng `-I` cho trang tĩnh.
>
> (Viết JSON trong PowerShell 7.3 trở lên: để nguyên dấu nháy kép bên trong nháy đơn như trên. Kiểu cũ `\"` gửi luôn dấu `\` và API trả `400` vì JSON hỏng [Đã chạy].)

### C. Đọc cấu hình: tìm 2 lỗi

Bản `nginx-ondo-shop.conf` trên VPS của một bạn (đã rút gọn), tên miền thật của bạn là `shop.ten-ban.vn`:

```nginx
upstream ondo_api {
    server 127.0.0.1:8080;
    keepalive 16;
}

server {
    listen 80;
    server_name shop.example.com;

    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;

    location /api/ {
        proxy_pass http://ondo_api;
        proxy_set_header X-Client-Version $http_x_client_version;
    }
}
```

> [!success]- Hai lỗi, đã chạy thử [Đã chạy 17/12/2026]
> 1. **`server_name shop.example.com`** chưa đổi thành tên miền thật. Request có `Host: shop.ten-ban.vn` không khớp server nào nên rơi vào server **mặc định** (trên Ubuntu là site `default`): khách thấy trang "Welcome to nginx!", và `certbot --nginx` không tìm được khối server để gắn chứng chỉ. Thử với `nginx:1.30-alpine`, `Host` không khớp:
>    ```text
>    <title>Welcome to nginx!</title>
>    ```
> 2. **Một dòng `proxy_set_header` trong `location /api/`** làm location đó **không thừa hưởng** bất kỳ `proxy_set_header` nào ở mức `server` nữa ([Chính thức](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)). `Host` quay về tên upstream (`ondo_api`), mất `X-Forwarded-*`, `X-Request-ID`, và `Connection ""` cho keepalive. API từ chối `Host` lạ. Cùng một request, chỉ khác dòng đó:
>    ```text
>    --- có dòng X-Client-Version
>    400 text/html
>    --- bỏ dòng X-Client-Version
>    200 application/json; charset=utf-8
>    ```
>    Sửa: thêm header ở mức `server`, hoặc chép lại **đủ** các dòng vào location (đúng lời nhắc trong file mẫu, phần `/hubs/`).

### D. Đọc log

Hai dòng log API thật, cùng một môi trường diễn tập, cùng máy khách:

```text
rid=424ff2e5a054de3c8db86492445bc556 GET /api/khong-co -> 404 in 0 ms from 172.30.72.1 (http)
rid=e5fdcba23b29b3f97c1f3bdea6173bc5 GET /api/v1/product -> 200 in 669 ms from ::ffff:172.30.72.5 (http)
```

Dòng đầu đi qua proxy của lab (`172.30.72.10`). Dòng hai đi qua một Nginx tạm ở `172.30.72.5` mà ai đó dựng thêm. Vì sao địa chỉ `from` khác nhau? Trên VPS, nếu **mọi** dòng đều ghi cùng một địa chỉ thì hậu quả là gì?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> - API chỉ tin header `X-Forwarded-For` từ **đúng một** proxy (`ReverseProxy__KnownProxy`; lab: `172.30.72.10`). Qua proxy đó, API ghi IP khách (`172.30.72.1`). Qua Nginx tạm không được tin, API bỏ qua header và ghi IP của chính Nginx đó (`172.30.72.5`). Đây là thiết kế đúng: tin mọi nơi thì ai cũng giả được IP.
> - Trên VPS, `KNOWN_PROXY` sai thì mọi dòng ghi cùng một IP (của Nginx, nhìn từ mạng Docker). Hậu quả: log không cho biết khách nào; rate limit đăng nhập (B1) **đếm chung cả shop**, năm lần sai của bất kỳ ai là mọi người nhận `429`. Lab 3 có bước kiểm "IP thật của bạn xuất hiện trong log API" chính vì vậy ([[Forwarded headers]]).
> - `(http)` ở lab là đúng (lab không có HTTPS). Trên VPS phải thấy `(https)`; thấy `(http)` nghĩa là `X-Forwarded-Proto` không được tin.

### E và F

- **E:** `./drills/drill.ps1 -Chang 4 -Ca nt1`. Nộp kèm danh sách nghiệm thu bạn viết lại (ít nhất bốn dòng như bảng đầu trang).
- **F:** `./drills/drill.ps1 -Chang 4`. Ngẫu nhiên giữa `nt1` và `nt2`; hay nhất là nhờ người thứ hai chọn và sửa thêm một chỗ vô hại vào `proxy.conf` để bạn không biết trước.

Xong thì `./drills/drill.ps1 -Reset`.

## Liên quan

- [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · [[Bài 12 - CD tự động qua SSH]] · [[Lab 4 - CD tự động và diễn tập rollback]] · [[Forwarded headers]]
- Chặng trước: [[Diễn tập sự cố và tự đánh giá - Chặng 3]] · Chặng sau: [[Diễn tập sự cố và tự đánh giá - Chặng 5]]
