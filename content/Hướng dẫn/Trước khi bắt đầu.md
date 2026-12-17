---
tags: [devops]
loai: hướng dẫn
---

# Trước khi bắt đầu

> [!abstract] Đọc trang này trước Bài 0
> Trang này trả lời: khóa học cần biết gì trước, lấy dự án để thực hành ở đâu, cài những gì, tốn tiền gì, và khi bí thì tự gỡ thế nào. Mất khoảng 30 phút đọc và 30–60 phút cài đặt.

## 1. Khóa học dành cho ai

**Cần có:**
- Dùng máy tính thành thạo: tải file, giải nén, mở thư mục, sửa file bằng trình soạn thảo.
- Đã từng viết code ở **một** ngôn ngữ bất kỳ và hiểu "chạy chương trình", "file cấu hình", "database" ở mức đại khái.

**Không cần có** (khóa sẽ dạy hoặc đưa sẵn):
- Docker, Linux, mạng, VPS, CI/CD.
- Dòng lệnh: bạn sẽ gõ lại đúng lệnh trong bài, mỗi lệnh có giải thích. Gặp từ lạ thì tra [[Từ điển cho người mới]].
- Git: đọc [[Git tối thiểu cho khóa này]] trước Chặng 3.
- .NET và React: ví dụ của khóa dùng ASP.NET Core và một frontend web, nhưng **code đã viết sẵn** trong dự án mẫu. Các đoạn C# trong bài là để **đọc hiểu** vì sao phải sửa, không bắt bạn tự viết từ đầu.

## 2. Ondo-Shop là gì, lấy ở đâu

**Ondo-Shop** là một website bán hàng thật mà khóa học dùng làm câu chuyện xuyên suốt: frontend chạy trên trình duyệt, API ASP.NET Core (.NET 10), database PostgreSQL, thêm chat AI. Các bài kể lại những lỗi thật của dự án này khi đưa lên mạng.

Bạn **không cần** source Ondo-Shop thật. Để thực hành, khóa có **dự án mẫu Ondo-Shop**: nhỏ hơn nhiều, nhưng có **đúng hình dạng khi deploy** (cùng tên thư mục, tên service, tên biến môi trường, tên database), nên mọi lệnh trong bài chạy được nguyên văn trên nó.

> [!tip] Tải dự án mẫu
> **[Tải du-an-mau.zip](du-an-mau.zip)** (khoảng 70 KB), giải nén ra một thư mục, ví dụ `C:\hoc\ondo-shop-mau` (Windows) hoặc `~/hoc/ondo-shop-mau` (Mac, Linux). Đọc file `README.md` bên trong.
>
> Dự án mẫu đã được **chạy thử trên Docker Desktop** (tháng 12/2026): build, migration, tạo admin, đăng nhập, AI, test với PostgreSQL thật đều chạy đúng như ghi trong Lab 1. Phần chạy trên VPS (Lab 3–6) chưa được chạy trên một VPS thật: bạn sẽ là người kiểm chứng đầu tiên.

| Dự án mẫu có | Ondo-Shop thật có thêm |
|---|---|
| Xem sản phẩm; admin đăng nhập, thêm/sửa/xóa sản phẩm | Đăng ký khách, OTP email, giỏ hàng, đặt hàng |
| Trợ lý AI tìm sản phẩm (Ollama, Groq), dạng thường và dạng stream | Chat realtime giữa người với người (SignalR) |
| Lưu link ảnh | Upload ảnh lên Cloudinary |
| Migration, tạo admin đầu tiên, health, test, CI/CD, script deploy và backup | |

**Nếu bạn có dự án riêng** (Node, Python, Java, Go…): vẫn học được. Mỗi lab có ô "Dùng dự án riêng" nói phần nào cần tương đương. Tóm tắt những thứ dự án của bạn cần có:

| Dự án mẫu dùng | Dự án của bạn cần thứ tương đương |
|---|---|
| `deploy/Dockerfile` nhiều giai đoạn | Một Dockerfile build ra image chạy được (Node: `node:22-alpine`, Python: `python:3.13-slim`…) |
| Đọc cấu hình từ biến môi trường `ConnectionStrings__PostgresSql`… | Đọc mọi cấu hình và mật khẩu từ biến môi trường |
| Lệnh `--migrate` chạy migration rồi thoát | Một lệnh migration riêng (Prisma `migrate deploy`, Alembic `upgrade head`, Flyway…) |
| `/health/live`, `/health/ready` | Hai đường dẫn kiểm tra như vậy (vài dòng code) |
| Nghe cổng 8080 trên `0.0.0.0` | App nghe một cổng cố định trên mọi địa chỉ |

## 3. Render có bắt buộc không

Không. Vài bài so sánh "Render (một dịch vụ chạy web hộ bạn) làm gì cho bạn" với "trên VPS bạn tự làm gì". Chưa từng dùng Render thì cứ đọc bảng so sánh như một danh sách việc phải tự làm. Bài tập nào hỏi về dự án từng deploy trên Render đều có phương án thay thế.

## 4. Cài đặt

### Windows 10/11 (kể cả bản Home)

1. **Bật ảo hóa**: mở Task Manager → Performance → CPU, dòng *Virtualization* phải là *Enabled*. Nếu *Disabled*, bật trong BIOS (tên thường là Intel VT-x hoặc AMD-V/SVM).
2. **WSL 2** (Docker Desktop chạy Linux bên trong nó). Mở PowerShell **Run as administrator**:
   ```powershell
   wsl --install
   ```
   Khởi động lại máy khi được yêu cầu. Windows Home chạy được vì Docker Desktop dùng WSL 2, không cần Hyper-V.
3. **Docker Desktop**: tải ở [docs.docker.com/desktop](https://docs.docker.com/desktop/setup/install/windows-install/), cài với lựa chọn *Use WSL 2*. Mở Docker Desktop, chờ biểu tượng cá voi báo *Engine running*.
4. **PowerShell 7**, **Git**, **VS Code**:
   ```powershell
   winget install Microsoft.PowerShell Git.Git Microsoft.VisualStudioCode
   ```
   Từ giờ mở **PowerShell 7** (biểu tượng đen, tên "PowerShell", không phải "Windows PowerShell" màu xanh).

### macOS

Docker Desktop cho Mac (chọn đúng bản Apple Silicon hoặc Intel), Git (`xcode-select --install`), VS Code, và **PowerShell 7** (mục "macOS và Linux: dùng `pwsh`" ngay dưới).

### Linux

Docker Engine theo [hướng dẫn chính thức](https://docs.docker.com/engine/install/) cho bản phân phối của bạn, cộng gói `git`, và **PowerShell 7** (mục ngay dưới).

### macOS và Linux: dùng `pwsh`

Khối lệnh nào ghi `# Máy cá nhân · PowerShell 7` thì trên Mac, Linux bạn cũng chạy trong **PowerShell 7**, không chạy trong Terminal mặc định. Lý do: nhiều khối dùng cú pháp chỉ PowerShell hiểu (`"exit $LASTEXITCODE"`, `do { } until (...)`, `$q = '...'`, `Compare-Object`), và script diễn tập `drills/drill.ps1` **bắt buộc** PowerShell từ 7.2.

| Tên | Là gì | Dùng trong khóa khi |
|---|---|---|
| **Windows PowerShell 5.1** (`powershell.exe`, biểu tượng xanh) | Bản cũ cài sẵn trong Windows, chỉ có trên Windows | **Không** dùng (hộp cảnh báo dưới) |
| **PowerShell 7** (lệnh `pwsh`) | Bản mới, chạy trên Windows, macOS, Linux | Mọi khối `Máy cá nhân · PowerShell 7`; `drill.ps1` |
| **zsh** | Shell mặc định khi mở Terminal trên macOS | Gõ được lệnh một dòng như `docker ps`, `git status`; **không** chạy được cú pháp PowerShell |
| **Bash** | Shell mặc định của Ubuntu, và của **VPS** | Mọi khối `VPS · Bash` (chạy trên VPS sau khi SSH vào, máy bạn là gì cũng vậy) |

Cài và kiểm tra:
- **macOS:** cài từ file `.pkg` theo [hướng dẫn của Microsoft](https://learn.microsoft.com/powershell/scripting/install/install-powershell-on-macos) (cách Microsoft khuyên; cần macOS 15 trở lên). `brew install powershell` cũng có, nhưng đó là gói do cộng đồng Homebrew duy trì **[Chính thức]**.
- **Ubuntu:** theo [hướng dẫn cho Ubuntu](https://learn.microsoft.com/powershell/scripting/install/install-ubuntu) (kho `packages.microsoft.com`), hoặc `sudo snap install powershell --classic` (gói do Canonical duy trì) **[Chính thức]**.
- Mở Terminal, gõ `pwsh`. Dấu nhắc đổi thành `PS /Users/ban>` (Mac) hay `PS /home/ban>` (Linux). Kiểm: `$PSVersionTable.PSVersion` phải từ `7.2` trở lên. Gõ `exit` để về zsh, Bash.
- Thư mục dự án mẫu: `cd ~/hoc/ondo-shop-mau`, rồi chạy lệnh như bài, ví dụ `./drills/drill.ps1 -DanhSach`. Trên Mac, Linux, PowerShell không chặn script tải từ mạng (chính sách luôn là `Unrestricted`) **[Chính thức]** ([about_Execution_Policies](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_execution_policies)), nên không cần `Unblock-File` như trên Windows.

Một số lệnh trong bài chỉ có trên Windows. Trong `pwsh` trên Mac, Linux, đổi như sau:

| Trong bài (Windows) | Mac, Linux (trong `pwsh`) | Ghi chú |
|---|---|---|
| `curl.exe ...` | `curl ...` | Mac, Linux không có `curl.exe`; `curl` ở đó là curl thật [Đã chạy: `pwsh` 7.4 trên Ubuntu không có lệnh `curl.exe`] |
| `Test-NetConnection 127.0.0.1 -Port 5432` | `nc -vz 127.0.0.1 5432` | Chỉ có trên Windows. `nc` báo `succeeded`/`open` = mở; `refused` = đóng **[Đề xuất]** |
| `Resolve-DnsName example.com` (thêm `-Type NS`) | `dig +short example.com` (`dig +short NS example.com`) | Ubuntu: `sudo apt install dnsutils` **[Đề xuất]** |
| `Get-NetTCPConnection -LocalPort 8000`, `netstat -ano` | `lsof -nP -iTCP:8000 -sTCP:LISTEN` | Xem ai đang giữ cổng **[Đề xuất]** |
| `$env:USERPROFILE\.ssh\...` | `$HOME/.ssh/...` | `$HOME` chạy được trên cả ba hệ điều hành |
| `C:\hoc\ondo-shop-mau` | `~/hoc/ondo-shop-mau` | |
| `winget install ...` | `brew install ...` (Mac), `sudo apt install ...` (Ubuntu) | Lab 5: `brew install rclone age` |
| `notepad file` | `code file` hoặc `nano file` | |

> [!info] Mức kiểm chứng trên macOS và Linux
> **[Đã chạy 17/12/2026]** `drill.ps1` bằng `pwsh` 7.4 trên Ubuntu 22.04 (trong container, dùng Docker của máy thử): `-DanhSach`; ca 5 và ca 8 đi đủ vòng cài lỗi → `-Check` CHƯA ĐẠT → sửa (tạo lại container; sửa `proxy.conf` rồi `nginx -s reload`) → `-Check` ĐẠT; `-DapAn`; `-Reset` chỉ xóa volume `ondo-drill_*`. Các ca khác, các lab, và **mọi thứ trên macOS** (kể cả Apple Silicon) **chưa** chạy thử. Các lệnh thay thế ghi [Đề xuất] trong bảng trên cũng chưa chạy. Gặp chỗ khác bài, ghi lại lệnh và output để báo cho khóa học.

### Chỉ cần khi sửa code hoặc chạy test ngoài Docker (từ Bài 7)

- .NET SDK 10: `winget install Microsoft.DotNet.SDK.10` (Mac, Linux: [dotnet.microsoft.com](https://dotnet.microsoft.com/download)).
- Node.js 22: `winget install OpenJS.NodeJS.LTS`.

### Kiểm tra cài đặt

```powershell
docker version          # có cả phần Client và Server. Thiếu Server = Docker Desktop chưa chạy
docker run --rm hello-world
git --version
$PSVersionTable.PSVersion   # Major phải là 7
```

> [!success]- Kết quả mong đợi
> `hello-world` in ra một đoạn bắt đầu bằng `Hello from Docker!`. `PSVersion` có `Major` là `7`.

> [!warning] Vì sao phải dùng PowerShell 7 trên Windows
> Windows PowerShell 5.1 (bản cài sẵn) có ba chỗ làm lệnh trong bài hỏng:
> - `curl` là tên khác của `Invoke-WebRequest`, không nhận `-m`, `-I`, `-fsS`. Khóa luôn ghi **`curl.exe`** để chạy curl thật trên mọi phiên bản.
> - Dấu `"` bên trong chuỗi truyền cho chương trình khác bị mất. Ví dụ `'SELECT count(*) FROM "Products";'` tới PostgreSQL thành `FROM Products` và báo lỗi. Đã kiểm chứng: PowerShell 7 truyền đúng.
> - Dấu `<` để đưa nội dung file vào lệnh **không có** trong PowerShell (cả bản 7). Chỗ nào cần, bài đưa cách khác.
>
> Một điều đúng với **cả** PowerShell 7: lệnh `docker` lỗi thì dòng sau vẫn chạy. Dán nhiều dòng một lần (chuỗi khởi động ở Lab 1) mà muốn dừng ngay ở lỗi đầu tiên, xem hộp "Dán cả khối lệnh một lần" ở [[Bài 3 - Docker Compose và vòng đời container#Phần 4. Khởi động có chủ ý|Bài 3 Phần 4]].

## 5. Tài khoản và chi phí

| Lúc nào | Cần gì | Chi phí (tham khảo 12/2026, kiểm tra lại trang giá) |
|---|---|---|
| Chặng 1 | Không cần gì ngoài máy của bạn | 0 |
| Chặng 3 | Tài khoản **GitHub** (miễn phí) | 0 |
| Chặng 2–5 | **VPS** Ubuntu 24.04, 2 vCPU, 4 GB RAM (đủ cho cả AI) hoặc 2 GB (không AI) | Khoảng 5–12 USD/tháng ở nhà cung cấp quốc tế (ví dụ Hetzner, DigitalOcean, Vultr), khoảng 150–350 nghìn đồng/tháng ở nhà cung cấp Việt Nam |
| Bài 11 trở đi | **Tên miền** | Miễn phí với tên phụ của [DuckDNS](https://www.duckdns.org) (`ten-cua-ban.duckdns.org`, Let's Encrypt cấp HTTPS bình thường); tên miền riêng `.com` khoảng 10–15 USD/năm |
| Bài 13 | **Object storage** (nơi cất bản backup ngoài VPS) | Gói miễn phí khoảng 10 GB ở Cloudflare R2 hoặc Backblaze B2: đủ cho khóa học |
| Bài 13, 15 | **Healthchecks.io** (báo khi backup không chạy, ổ đầy) | Gói miễn phí đủ dùng |
| Bài 14 | **Groq** (model AI viết câu trả lời) | Không bắt buộc. Có gói miễn phí giới hạn số request |

> [!tip] Đỡ tốn tiền VPS
> - Chỉ thuê VPS ở **tuần 6** của [[Lộ trình - Từ laptop đến VPS có CI-CD|lộ trình]], ngay trước Bài 11, rồi mới làm theo các bước của Bài 6. Bài 6 thì **đọc** từ tuần 3. Chặng 1 và Lab 1–2 làm hoàn toàn trên máy bạn.
> - Nhiều nhà cung cấp tính tiền **theo giờ**. Nghỉ học vài tuần thì backup, xóa VPS, rồi dựng lại theo [[Dựng lại VPS từ đầu]]. Đó cũng là một lần diễn tập rất đáng giá.
> - Học xong thì dọn theo [[Dọn dẹp sau khóa học]] để không bị tính tiền tiếp.

> [!warning] GitHub Free và repo riêng tư
> Hai tính năng khóa dùng, **branch protection** (chặn merge khi CI đỏ, Lab 2) và **required reviewers** (người duyệt deploy, Lab 4), chỉ có cho **repo công khai** ở gói Free. Repo riêng tư cần gói trả phí ([GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)).
> **Khuyên dùng repo công khai** cho dự án mẫu: trong repo không có bí mật nào (mọi mật khẩu nằm ở `.env` ngoài Git và trong GitHub Secrets). Muốn để riêng tư thì hai bước đó bạn chỉ đọc hiểu, không làm được.

## 6. Quy ước trong bài

| Nhãn | Nghĩa |
|---|---|
| **Máy cá nhân · PowerShell** | Máy của bạn, PowerShell 7, đứng ở thư mục gốc dự án mẫu (`ondo-shop-mau`) |
| **VPS · Bash (deploy)** | Phiên SSH vào VPS bằng user `deploy` |
| **VPS · Bash (sudo)** | Như trên, lệnh có `sudo` (chạy bằng quyền root) |
| **Trong psql** | Đang ở trong chương trình psql của PostgreSQL, không phải shell |
| **GitHub Actions** | Máy chạy tạm do GitHub tạo cho mỗi lượt CI, **khác VPS** |
| **[Chính thức]** | Có trong tài liệu chính thức, có link nguồn |
| **[Đã chạy]** | Đã chạy thật và thấy đúng kết quả ghi trong bài |
| **[Đề xuất]** | Cách khóa học chọn, hợp lý nhưng không phải cách duy nhất |
| `203.0.113.10`, `shop.example.com` | IP và tên miền dành riêng cho tài liệu. Thay bằng IP và tên miền **của bạn** |

[[Bản đồ tra nhanh]] tổng hợp mọi lệnh, cổng, bí mật và file trên VPS ở một chỗ.

## 7. Khi bí thì làm gì

Khóa học không có người trả lời trực tiếp. Làm theo thứ tự này, thường sẽ gỡ được:

1. **Đọc nguyên văn thông báo lỗi**, nhất là dòng đầu và dòng cuối. Nhiều lỗi nói thẳng cách sửa (`Set POSTGRES_PASSWORD`, `permission denied`, `address already in use`).
2. **Xem mã thoát và log**: `$LASTEXITCODE` (PowerShell) hoặc `echo $?` (Bash); `docker compose logs TEN_SERVICE --tail 50`.
3. **Quay về bước gần nhất còn đúng**, so với ô "Kết quả mong đợi" của bước đó. Đừng sửa nhiều thứ cùng lúc.
4. **Tra từ**: [[Từ điển cho người mới]] cho từ lạ, trang Khái niệm cho ý tưởng, [[Bản đồ tra nhanh]] cho "lệnh này chạy ở đâu".
5. **Tìm thông báo lỗi** trong tài liệu chính thức được dẫn ở cuối mỗi bài, hoặc tìm nguyên văn trên Internet.
6. **Ghi lại** vào sổ của bạn: đã thử gì, máy trả gì. Lần sau gặp lại sẽ nhanh hơn nhiều.

## 8. Tiến độ học

Trang web lưu tiến độ (bài đã học, quiz, thẻ ôn tập) **trong trình duyệt trên máy này**. Xóa dữ liệu trình duyệt hay đổi máy là mất. Dùng nút **Xuất** ở trang chủ để sao lưu ra file, và **Nhập** để khôi phục trên máy khác.

## Liên quan
- Tiếp theo: [[Lộ trình - Từ laptop đến VPS có CI-CD]] · [[Bài 0 - Docker giải quyết vấn đề gì]]
- [[Git tối thiểu cho khóa này]] · [[Từ điển cho người mới]] · [[Bản đồ tra nhanh]]
