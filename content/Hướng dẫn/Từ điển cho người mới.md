---
tags: [devops]
loai: hướng dẫn
---

# Từ điển cho người mới

> [!abstract] Cách dùng
> Mỗi từ một câu bằng lời thường. Muốn hiểu sâu thì mở trang Khái niệm (có link) hoặc bài học tương ứng. Bấm `Ctrl+F` để tìm nhanh trên trang này.

## Máy tính và hệ điều hành

| Từ | Nói bằng lời thường |
|---|---|
| **Tiến trình (process)** | Một chương trình đang chạy. Mở Notepad hai lần là hai tiến trình |
| **Kernel (nhân)** | Phần lõi của hệ điều hành, đứng giữa chương trình và phần cứng: chia CPU, RAM, ổ đĩa, mạng cho các tiến trình. Mọi container trên một máy dùng **chung một kernel** đó, nên container nhẹ hơn máy ảo (máy ảo có kernel riêng) |
| **Máy ảo (VM) / hypervisor** | Máy ảo là cả một máy tính giả lập, có kernel riêng. Hypervisor là phần mềm tạo và chạy các máy ảo |
| **Runtime** | Bộ phần mềm cần có để chạy một loại chương trình. App .NET cần .NET runtime, app Node cần Node |
| **Thư viện hệ thống (libc, ICU)** | Những thư viện dùng chung mà nhiều chương trình gọi tới: libc lo việc cơ bản (đọc file, cấp bộ nhớ), ICU lo ngôn ngữ (định dạng ngày, so sánh chữ có dấu) |
| **Chứng chỉ gốc (CA certificates)** | Danh sách "tổ chức được tin" mà máy dùng để kiểm tra HTTPS. Thiếu nó thì app gọi `https://...` báo lỗi chứng chỉ |
| **root** | Tài khoản có mọi quyền trên Linux |
| **sudo** | Chạy **một** lệnh bằng quyền root. Hỏi mật khẩu của chính bạn (không phải của root) |
| **sudoers, visudo** | File quy định ai được `sudo` lệnh gì. Luôn sửa bằng `visudo`: lệnh này kiểm tra cú pháp, sai thì không lưu, tránh tự khóa mình |
| **Filesystem** | Cách tổ chức file và thư mục trên ổ đĩa |
| **Mount (gắn)** | Làm cho một thư mục/ổ đĩa xuất hiện ở một đường dẫn. Volume được "mount" vào container ở `/var/lib/postgresql/data` |
| **amd64 / x86-64, arm64** | Hai họ chip. Đa số PC và VPS là amd64; Mac M1/M2/M3 và một số VPS rẻ là arm64. Image build cho họ này không chạy thẳng được trên họ kia |
| **vCPU** | Một nhân CPU "ảo" nhà cung cấp chia cho VPS |
| **LTS** | Bản hỗ trợ dài hạn. Ubuntu 24.04 LTS nhận bản vá bảo mật tới 2029 |
| **apt** | Trình cài phần mềm của Ubuntu (`sudo apt install nginx`) |
| **snap** | Một cách cài phần mềm khác trên Ubuntu, gói kèm mọi thứ nó cần. Certbot khuyên cài bằng snap để luôn có bản mới |
| **systemd, systemctl** | systemd bật/tắt và giám sát các dịch vụ trên Ubuntu. `systemctl status nginx` xem dịch vụ có chạy không |
| **systemd timer** | Hẹn giờ của systemd, giống "báo thức" cho một lệnh: ví dụ chạy backup lúc 02:30 mỗi đêm. Thay cho cron |
| **journalctl** | Xem log của các dịch vụ systemd: `journalctl -u ondo-backup` |
| **`/etc`, `/opt`, `/var`** | `/etc` chứa cấu hình, `/opt` chứa phần mềm tự cài thêm (khóa học đặt dự án ở `/opt/ondo-shop`), `/var` chứa dữ liệu hay thay đổi (log, backup) |
| **Quyền 600** | Chỉ chủ file đọc và ghi được, người khác không xem được. Dùng cho file chứa mật khẩu |
| **Mã thoát (exit code)** | Con số một lệnh trả về khi kết thúc. `0` = thành công, khác `0` = lỗi. PowerShell xem bằng `$LASTEXITCODE`, Bash bằng `echo $?` |
| **SIGKILL, exit 137** | Tiến trình bị "giết" ngay lập tức. Mã 137 thường gặp khi hết RAM |
| **OOM (Out Of Memory)** | Hết bộ nhớ. Kernel giết bớt tiến trình để cứu máy |
| **stdin, stdout, stderr** | Ba "đường ống" của mọi tiến trình: đầu vào, đầu ra thường, đầu ra lỗi. `docker logs` hiện stdout và stderr |
| **Console cứu hộ** | Màn hình điều khiển VPS ngay trên trang web nhà cung cấp, vào được kể cả khi SSH hỏng |
| **Snapshot** | Ảnh chụp toàn bộ ổ đĩa VPS ở một thời điểm, do nhà cung cấp làm |
| **MFA** | Đăng nhập hai lớp: mật khẩu cộng mã trên điện thoại |

## Dòng lệnh

| Từ | Nói bằng lời thường |
|---|---|
| **Shell** | Chương trình nhận lệnh bạn gõ. Windows: PowerShell. Linux: Bash (hoặc `sh`, bản tối giản) |
| **curl** | Lệnh gửi request HTTP từ dòng lệnh, xem server trả gì. Trên Windows gõ `curl.exe` |
| **nano** | Trình sửa file trong terminal. `Ctrl+O` rồi Enter để lưu, `Ctrl+X` để thoát |
| **`tee`** | Ghi nội dung vào file (thường đi với `sudo` để ghi file của root) |
| **`<<'EOF'` (heredoc)** | Cách đưa nhiều dòng chữ vào một lệnh, kết thúc ở dòng `EOF` |
| **`set -Eeuo pipefail`** | Dòng đầu script Bash: lỗi ở bất kỳ lệnh nào thì dừng ngay, biến chưa đặt cũng là lỗi |
| **`source`** | Bash đọc một file và nạp các biến trong đó vào phiên hiện tại |
| **base64** | Cách viết dữ liệu nhị phân thành chữ thường để dán được vào chỗ chỉ nhận chữ |
| **flock** | Khóa một file để hai lần chạy script không chồng lên nhau |
| **PTY** | "Màn hình ảo" của phiên SSH tương tác. Khóa CI không cần nên bị tắt |

## Docker

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **Image** | Gói đóng sẵn app + mọi thứ để chạy nó. Không đổi sau khi build | [[Image]] |
| **Container** | Một lần chạy của image, có lớp ghi riêng | [[Container]] |
| **Dockerfile** | Công thức build image | [[Dockerfile]] |
| **Layer (lớp)** | Mỗi lệnh trong Dockerfile tạo một lớp; lớp không đổi thì dùng lại cache | [[Layer cache]] |
| **Build context** | Thư mục gửi cho Docker khi build (dấu chấm cuối lệnh) | [[Build context]] |
| **Volume** | Ổ dữ liệu Docker quản lý, sống lâu hơn container | [[Volume]] |
| **Bind mount** | Gắn một thư mục/file của máy vào container | [[Bind mount]] |
| **Metadata** | "Dữ liệu về dữ liệu": thông tin đi kèm image như cổng, người tạo, nhãn SHA |  |
| **Tag** | Nhãn dễ đọc của image (`:v1`, `:sha-abc…`). Có thể bị gán lại cho image khác | [[Tag và digest]] |
| **Digest** | Mã băm `sha256:…` tính từ nội dung image. Hai image khác nội dung thì không bao giờ trùng digest | [[Tag và digest]] |
| **Mã băm (hash)** | Một chuỗi ngắn tính ra từ nội dung; đổi một bit nội dung là mã đổi hoàn toàn. Giống "vân tay" của dữ liệu |  |
| **Registry** | Kho chứa image (Docker Hub, GHCR) | [[Registry]] |
| **GHCR** | GitHub Container Registry: kho image của GitHub, địa chỉ `ghcr.io` | [[Registry]] |
| **Alpine** | Một bản Linux rất nhỏ (vài MB), hay dùng làm nền image |  |
| **Docker Engine / Docker Desktop** | Engine là phần chạy container thật. Desktop là ứng dụng Windows/Mac chứa Engine bên trong một máy Linux nhỏ (WSL 2 trên Windows) |  |
| **Builder (BuildKit)** | Bộ phận của Docker thực hiện việc build image |  |
| **Docker Compose** | Một file YAML mô tả nhiều container chạy cùng nhau | [[Docker Compose]] |
| **YAML** | Định dạng file cấu hình dùng thụt lề để thể hiện cấp. Thụt sai một khoảng trắng là sai nghĩa |  |
| **YAML anchor (`&ten`, `<<: *ten`)** | `&ten` đặt tên cho một khối; `<<: *ten` dán nội dung khối đó vào chỗ khác. Tránh chép lặp |  |
| **Healthcheck** | Lệnh Docker chạy định kỳ để hỏi "container có khỏe không" | [[Healthcheck]] |
| **Restart policy** | Quy định Docker có tự bật lại container khi nó chết hoặc máy khởi động lại không (`restart: unless-stopped`) |  |
| **Swarm, Kubernetes** | Hệ thống chạy container trên **nhiều** máy. Khóa này không dùng |  |
| **WSL 2** | Linux chạy bên trong Windows. Docker Desktop dùng nó |  |

## Mạng

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **IP** | Địa chỉ của một máy trên mạng, ví dụ `203.0.113.10` |  |
| **IP riêng** | Địa chỉ chỉ dùng trong mạng nội bộ, không ra Internet: `10.x.x.x`, `172.16.x.x`–`172.31.x.x`, `192.168.x.x` |  |
| **Cổng (port)** | Số "cửa" trên một máy, mỗi dịch vụ nghe một cửa: 22 SSH, 80 HTTP, 443 HTTPS, 5432 PostgreSQL, 8080 API của shop | [[Port publish]] |
| **Giao diện mạng** | Một "cổng kết nối" của máy: card mạng thật, Wi-Fi, hoặc giao diện ảo |  |
| **127.0.0.1 / localhost / loopback** | "Chính máy này". Request tới đây không rời khỏi máy. Trong container, nó là **chính container đó** | [[Địa chỉ 0.0.0.0 và 127.0.0.1]] |
| **0.0.0.0** | Khi một app **nghe** trên `0.0.0.0`: nhận kết nối từ mọi giao diện mạng của máy | [[Địa chỉ 0.0.0.0 và 127.0.0.1]] |
| **TCP** | Cách truyền dữ liệu có đảm bảo thứ tự và không mất. HTTP đi trên TCP |  |
| **DNS** | "Danh bạ" đổi tên miền thành IP | [[DNS]] |
| **TTL** | Thời gian một câu trả lời DNS được nhớ trong cache | [[DNS]] |
| **Firewall, UFW** | Firewall chặn kết nối không được phép. UFW là firewall dễ dùng trên Ubuntu | [[Firewall]] |
| **iptables / nftables** | Bộ luật mạng bên trong kernel Linux mà UFW và Docker đều ghi vào. Docker ghi luật riêng nên cổng Docker publish có thể **vượt qua UFW** | [[Firewall]] |
| **Firewall của nhà cung cấp** | Firewall cấu hình trên trang web nhà cung cấp VPS, chặn trước khi gói tin tới máy. Có thì nên bật cùng UFW |  |
| **HTTP, HTTPS** | Giao thức trình duyệt nói chuyện với web. HTTPS = HTTP đi trong đường hầm mã hóa TLS | [[TLS và HTTPS]] |
| **TLS (trước đây gọi SSL)** | Lớp mã hóa của HTTPS. SSL là tên cũ, đã bỏ; người ta vẫn quen gọi "chứng chỉ SSL" |  |
| **Chứng chỉ, CA** | Chứng chỉ chứng minh "máy này đúng là shop.example.com". CA là tổ chức cấp chứng chỉ mà trình duyệt tin sẵn (Let's Encrypt là một CA miễn phí) | [[TLS và HTTPS]] |
| **Khóa công khai / khóa riêng** | Một cặp khóa: khóa công khai đưa cho mọi người, khóa riêng giữ kín. Thứ khóa công khai "khóa" thì chỉ khóa riêng "mở" được, và ngược lại để ký |  |
| **SNI** | Trình duyệt nói tên miền muốn vào ngay đầu kết nối TLS, để một IP phục vụ được nhiều tên miền |  |
| **Kết thúc TLS** | Nơi gỡ lớp mã hóa. Ở khóa này: Nginx trên VPS. Từ Nginx vào API là HTTP thường trong cùng máy |  |
| **Reverse proxy** | Máy/chương trình đứng trước app, nhận request rồi chuyển vào trong. Khóa này dùng Nginx | [[Reverse proxy]] |
| **Nginx** | Phần mềm web server và reverse proxy | [[Nginx]] |
| **Upstream** | Trong Nginx: nơi request được chuyển tới (API ở `127.0.0.1:8080`) |  |
| **Origin** | Bộ ba scheme + tên miền + cổng: `https://shop.example.com:443` | [[Origin và CORS]] |
| **CORS** | Luật trình duyệt cho phép trang ở origin A gọi API ở origin B | [[Origin và CORS]] |
| **Mixed content** | Trang HTTPS mà lại gọi một địa chỉ `http://`: trình duyệt chặn |  |
| **Cookie, SameSite, Secure, HttpOnly** | Cookie: mẩu dữ liệu trình duyệt tự gửi kèm mỗi request. `Secure`: chỉ gửi qua HTTPS. `HttpOnly`: JavaScript không đọc được. `SameSite`: không gửi kèm khi request đến từ trang web khác |  |
| **CSRF** | Kiểu tấn công lừa trình duyệt của bạn gửi request kèm cookie đăng nhập từ một trang lạ. `SameSite` giúp chặn |  |
| **Header** | Dòng thông tin đi kèm request/response, ví dụ `X-App-Version: abc123`. Xem bằng `curl.exe -i` hoặc tab Network |  |
| **Mã trạng thái HTTP** | 200 thành công · 301/308 chuyển hướng · 400 request sai · 401 chưa đăng nhập · 403 không có quyền · 404 không có · 429 gọi quá nhiều · 500 lỗi trong app · 502 proxy không gọi được app · 503 chưa sẵn sàng · 504 app trả lời quá lâu |  |
| **Tab Network (DevTools)** | Bấm `F12` trên trình duyệt → tab Network → tải lại trang: mỗi dòng là một request, xem cột Status, Name, và bấm vào để xem header |  |
| **Rate limit** | Giới hạn số request trong một khoảng thời gian; vượt thì nhận 429 | [[Rate limit]] |
| **WebSocket** | Kết nối hai chiều giữ mở lâu (chat realtime) | [[SSE và WebSocket]] |
| **SSE (Server-Sent Events), streaming** | Server gửi dữ liệu thành nhiều mẩu trên một response giữ mở, khách thấy dần dần | [[SSE và WebSocket]] |
| **SignalR** | Thư viện realtime của .NET, thường chạy trên WebSocket, đường dẫn `/hubs/...` |  |
| **VPN** | Mạng riêng ảo nối các máy qua Internet như thể chung một mạng nội bộ |  |
| **Load balancer** | Chia request cho nhiều bản app |  |
| **CDN** | Mạng máy chủ khắp nơi giữ bản sao file tĩnh gần khách |  |
| **Postman** | Ứng dụng gửi request HTTP có giao diện, giống curl nhưng bấm chuột |  |

## Ứng dụng web và .NET

| Từ | Nói bằng lời thường |
|---|---|
| **Frontend, SPA** | Phần chạy trong trình duyệt. SPA (Single Page App) là trang tải một lần rồi tự đổi nội dung bằng JavaScript |
| **Backend, API** | Phần chạy trên server, trả dữ liệu JSON cho frontend |
| **Build, bundle** | Biến source thành thứ chạy được. Bundle là file JavaScript đã gộp và nén của frontend |
| **Vite, `VITE_*`** | Công cụ build frontend. Biến bắt đầu bằng `VITE_` bị **nhúng vào JavaScript lúc build** |
| **npm, `npm ci`, lockfile** | Trình quản lý thư viện của Node. `package-lock.json` (lockfile) ghi đúng phiên bản; `npm ci` cài đúng theo đó |
| **`.nvmrc`** | File một dòng ghi phiên bản Node dự án dùng |
| **.NET SDK / runtime** | SDK có trình biên dịch để build; runtime chỉ để chạy |
| **`.csproj`** | File mô tả một project .NET: phiên bản .NET, thư viện dùng |
| **NuGet** | Kho thư viện của .NET (như npm của Node) |
| **`dotnet restore` / `build` / `publish`** | Tải thư viện / biên dịch / gom bản chạy được vào một thư mục |
| **Assembly, `.dll`** | File kết quả biên dịch của .NET |
| **`-c Release`** | Build bản tối ưu để chạy thật (khác bản Debug để gỡ lỗi) |
| **`global.json`, `packages.lock.json`** | Ghim phiên bản .NET SDK; ghi đúng phiên bản từng thư viện (khóa) |
| **Rider, Visual Studio, VS Code** | Các phần mềm viết code. Khóa không bắt dùng cái nào |
| **Kestrel** | Web server có sẵn bên trong ASP.NET Core |
| **Middleware** | Một bước xử lý mà mọi request đi qua theo thứ tự (ghi log, đọc cookie, giới hạn tần suất…) |
| **Controller, Service, DbContext** | Ba lớp hay gặp trong API: nhận request → xử lý nghiệp vụ → đọc/ghi database |
| **`IOptions`** | Cách .NET đọc một nhóm cấu hình thành object |
| **Connection string** | Chuỗi chứa địa chỉ database, tên, tài khoản, mật khẩu: `Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=...` |
| **Swagger** | Trang web tự sinh để thử API. Không nên mở ở production |
| **JWT** | Một "vé" đăng nhập dạng chuỗi có chữ ký. Ai có khóa ký thì tạo được vé |
| **Data Protection keys** | Khóa .NET dùng để mã hóa cookie đăng nhập. Mất khóa = mọi người bị đăng xuất |
| **OTP, SMTP, STARTTLS** | Mã một lần gửi qua email; giao thức gửi email; lệnh nâng kết nối SMTP lên mã hóa |
| **Validator** | Đoạn code kiểm tra dữ liệu gửi lên có hợp lệ không (độ dài, định dạng) trước khi xử lý |
| **Request id** | Mã riêng của một request, ghi vào log của cả Nginx và API để lần theo một request qua nhiều chỗ |
| **Decompile** | Dịch ngược file đã biên dịch về dạng gần giống source |

## Database

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **PostgreSQL, psql** | Hệ quản trị database; psql là chương trình gõ lệnh SQL vào nó |  |
| **Role** | Tài khoản trong PostgreSQL. Khóa dùng `postgres` (quản trị) và `ondo_app` (cho API) | [[PostgreSQL role và quyền]] |
| **Schema** | "Bản vẽ" database: có những bảng nào, cột nào, kiểu gì |  |
| **DDL** | Lệnh SQL thay đổi bản vẽ: `CREATE TABLE`, `ALTER`, `DROP` |  |
| **Sequence** | Bộ đếm tự tăng của PostgreSQL, sinh số ID |  |
| **Migration** | Một bước thay đổi schema có tên và thứ tự | [[Migration]] |
| **`EnsureCreated`** | Hàm EF Core tạo bảng theo code một lần, không ghi lịch sử. Không dùng cho production | [[Migration]] |
| **Seed** | Thêm dữ liệu ban đầu vào database |  |
| **Bootstrap admin** | Tạo tài khoản quản trị đầu tiên, đúng một lần |  |
| **Drift** | Code (model) và lịch sử migration lệch nhau |  |
| **Nullable** | Cột được phép để trống (NULL) |  |
| **Backfill** | Điền dữ liệu cho cột mới từ dữ liệu cũ |  |
| **Expand–contract** | Đổi schema hai bước: thêm cái mới trước, bỏ cái cũ ở bản sau | [[Expand–contract]] |
| **Idempotent** | Chạy một lần hay mười lần thì kết quả như nhau |  |
| **Baseline** | Đánh dấu "database hiện tại tương ứng migration X" khi chuyển từ cách cũ sang migration |  |
| **JSONB** | Kiểu cột PostgreSQL lưu JSON |  |
| **Index** | "Mục lục" của bảng giúp tìm nhanh, giống mục lục cuối sách. Thiếu index thì database phải đọc cả bảng |  |
| **Kế hoạch thực thi (`EXPLAIN`)** | PostgreSQL cho biết nó định tìm dữ liệu bằng cách nào; dùng để phát hiện thiếu index |  |
| **SQL injection** | Kẻ xấu nhét lệnh SQL vào dữ liệu nhập để database chạy lệnh đó |  |
| **`pg_dump -Fc`, `pg_restore`** | Xuất database ra một file dạng nén có mục lục; nạp file đó vào lại |  |
| **`pg_upgrade`** | Công cụ nâng PostgreSQL lên bản lớn mới (17 → 18) |  |
| **WAL, PITR** | WAL: nhật ký mọi thay đổi của PostgreSQL. PITR: khôi phục tới một thời điểm bất kỳ nhờ WAL. Ngoài phạm vi khóa này |  |
| **pgvector** | Phần mở rộng của PostgreSQL để lưu và tìm vector. Ondo-Shop thật từng dùng; dự án mẫu không cần |  |

## Git, CI/CD và phát hành

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **Commit, SHA, branch, PR, merge, revert** | Xem [[Git tối thiểu cho khóa này]] |  |
| **CI** | Mỗi lần có code mới, máy tự build và test | [[Continuous Integration]] |
| **CD** | Tự đưa bản đã kiểm tra lên server | [[Continuous Delivery]] |
| **GitHub Actions, workflow, job, step, runner** | Dịch vụ CI của GitHub; file kịch bản; một nhóm bước; một bước; máy chạy tạm | [[Workflow GitHub Actions]] · [[Runner]] |
| **Unit test / integration test** | Test một hàm nhỏ riêng lẻ / test nhiều phần ghép lại, ví dụ API với database thật |  |
| **Coverage** | Tỷ lệ code được test chạy qua |  |
| **Lint, format** | Công cụ soi code tìm lỗi hay gặp / tự sắp xếp code cho đều |  |
| **SAST, quét image (Trivy)** | Công cụ soi source tìm lỗ hổng / soi image tìm thư viện có lỗ hổng đã biết |  |
| **Gitleaks** | Công cụ tìm mật khẩu, token lỡ commit vào Git |  |
| **Dependabot** | GitHub tự mở PR khi thư viện có bản mới |  |
| **Branch protection** | Luật chặn merge vào `main` khi CI chưa xanh | [[Branch protection]] |
| **GitHub Environment** | Một "môi trường" trên GitHub (ví dụ `production`) có bí mật riêng và có thể bắt người duyệt | [[GitHub Environment]] |
| **Secrets / vars (GitHub)** | Nơi cất giá trị cho workflow. Secrets bị che, không đọc lại được; vars là giá trị thường, ai xem repo cũng thấy |  |
| **Artifact** | File một job tạo ra và lưu lại để job sau hoặc bạn tải về |  |
| **Release** | Một bản phát hành cụ thể: SHA + digest các image | [[Release]] |
| **Staging** | Một bản sao production để thử trước, dữ liệu giả | [[Staging]] |
| **Rollback** | Quay về bản chạy trước | [[Rollback]] |
| **Recreate, Rolling, Blue-Green, Canary** | Bốn cách thay bản cũ bằng bản mới | [[Chiến lược deploy]] |
| **Downtime** | Khoảng thời gian khách không dùng được dịch vụ |  |
| **Deploy key / khóa CI** | Khóa SSH riêng cho máy CI, chỉ làm được một việc | [[Deploy key]] |
| **Smoke test** | Kiểm tra nhanh vài chức năng chính sau khi deploy |  |

## Vận hành

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **Backup, restore** | Sao lưu; khôi phục từ bản sao lưu | [[Backup và restore]] |
| **3-2-1** | 3 bản sao, trên 2 loại nơi lưu, 1 bản ở nơi khác |  |
| **RPO, RTO** | Mất tối đa bao nhiêu dữ liệu; ngừng tối đa bao lâu | [[RPO và RTO]] |
| **Object storage, S3** | Kho lưu file qua Internet tính tiền theo dung lượng. "S3-compatible" = nói chuyện được bằng cùng cách với Amazon S3 | [[Object storage]] |
| **rclone** | Công cụ chép file lên object storage |  |
| **age** | Công cụ mã hóa file đơn giản. Mã hóa bằng public key, chỉ private key giải được |  |
| **Healthchecks.io, dead man's switch** | Dịch vụ chờ "tín hiệu còn sống". Không nhận đúng hạn thì báo cho bạn | [[Dead man's switch]] |
| **Uptime monitor** | Dịch vụ gọi website từ ngoài mỗi vài phút, báo khi không trả lời đúng |  |
| **logrotate** | Tự cắt và xóa bớt file log cũ |  |
| **unattended-upgrades** | Ubuntu tự cài bản vá bảo mật |  |
| **fail2ban** | Tự chặn IP đoán mật khẩu SSH liên tục |  |
| **Profile (profiling)** | Đo xem chương trình tốn thời gian ở đâu |  |
| **p95** | 95% request nhanh hơn hoặc bằng con số này. p95 = 800 ms nghĩa là cứ 100 request thì khoảng 5 request chậm hơn 800 ms |  |
| **Cache** | Bản sao tạm của dữ liệu để lấy nhanh hơn |  |
| **Scale up / scale out** | Nâng máy mạnh hơn / thêm nhiều máy (nhiều bản app) |  |
| **Stateless** | App không giữ dữ liệu riêng trong bộ nhớ của nó, nên chạy nhiều bản được |  |
| **Failover** | Tự chuyển sang máy dự phòng khi máy chính hỏng |  |

## AI

| Từ | Nói bằng lời thường | Xem thêm |
|---|---|---|
| **Model** | "Bộ não" đã được huấn luyện, nhận chữ và trả kết quả |  |
| **Tham số (8B, 70B)** | Số lượng con số bên trong model (8 tỷ, 70 tỷ). Nhiều hơn thường thông minh hơn nhưng cần nhiều RAM hơn |  |
| **Token** | Mẩu chữ model xử lý, khoảng một từ hoặc một phần từ. Giá và giới hạn thường tính theo token |  |
| **Embedding, vector** | Biến một câu thành một dãy số (ví dụ 768 số). Hai câu nghĩa gần nhau thì hai dãy số "gần nhau" | [[Embedding và vector]] |
| **Cosine** | Cách đo hai vector gần nhau tới đâu: 1 là cùng hướng, 0 là không liên quan |  |
| **RAG** | "Tìm trước, rồi mới nhờ model viết": tìm sản phẩm liên quan, đưa cho model để nó trả lời dựa trên đó | [[Embedding và vector]] |
| **Ollama** | Phần mềm chạy model AI trên máy của bạn |  |
| **Groq** | Dịch vụ chạy model AI trên máy chủ của họ, gọi qua API key |  |
