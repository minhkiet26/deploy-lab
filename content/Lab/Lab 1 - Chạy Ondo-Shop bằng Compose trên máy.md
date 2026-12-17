---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 1: Chạy Ondo-Shop bằng Compose trên máy

> [!abstract] Bạn sẽ làm gì
> Chạy cả shop (PostgreSQL, API, frontend, proxy) trên Docker Desktop bằng dự án mẫu, tạo bảng bằng migration, tạo tài khoản admin đầu tiên, đăng nhập được, rồi chứng minh dữ liệu **còn** sau khi tạo lại container nhưng **mất** sau `down -v`.
>
> **Học sau:** [[Bài 3 - Docker Compose và vòng đời container|Bài 3]] · **Cần:** Docker Desktop, PowerShell 7, dự án mẫu ([[Trước khi bắt đầu]]) · **Thời gian:** 1–2 buổi
>
> **Mức kiểm chứng:** [Đã chạy] toàn bộ lab trên Docker Desktop 29 (Windows 11, 12/2026). Kết quả trong các ô "Kết quả mong đợi" là kết quả thật.

## Sơ đồ mục tiêu

```mermaid
flowchart LR
    B["Trình duyệt<br/>localhost:8000"] --> P["proxy (Nginx)<br/>đóng vai Nginx trên VPS"]
    P -->|"/api, /health"| API["api :8080"]
    P -->|"còn lại"| W["web :80<br/>file tĩnh"]
    API -->|"db:5432<br/>user ondo_app"| DB["db<br/>postgres:17"]
    DB --> V[("volume pgdata")]
    API --> K[("volume dpkeys<br/>khóa cookie")]
    PS["PowerShell"] -.->|"curl.exe 127.0.0.1:8080"| API
```

## Mốc 0: Lấy dự án và đọc cây thư mục

1. Tải [du-an-mau.zip](du-an-mau.zip), giải nén, ví dụ vào `C:\hoc\ondo-shop-mau`.
2. **Máy cá nhân · PowerShell**: `cd C:\hoc\ondo-shop-mau`. Từ đây tới hết lab, mọi lệnh chạy ở thư mục này.
3. Mở thư mục bằng VS Code (`code .`) và đọc `README.md`, phần "Cây thư mục". Ba file quan trọng nhất của lab: `compose.yaml`, `.env.example`, `deploy/Dockerfile`.

> [!info]- Dùng dự án riêng?
> Bạn cần: một Dockerfile build ra image chạy được, một `compose.yaml` có database và app, app đọc chuỗi kết nối từ biến môi trường, và một lệnh migration chạy riêng. Đọc `compose.yaml` của dự án mẫu như một bản mẫu và đổi phần `api`. Các mốc dưới đây vẫn áp dụng; chỉ tên lệnh và đường dẫn khác.

## Mốc 1: Tạo file `.env`

```powershell
Copy-Item .env.example .env
code .env
```

Đặt ba giá trị. Mật khẩu chỉ dùng **chữ thường và số** để tránh lỗi ký tự đặc biệt. Tạo ngẫu nhiên bằng lệnh này (chạy ba lần, mỗi lần một giá trị):

```powershell
-join ((48..57)+(97..122) | Get-Random -Count 32 | % {[char]$_})
```

| Biến | Dùng cho | Lưu ý |
|---|---|---|
| `POSTGRES_PASSWORD` | Tài khoản quản trị `postgres`, dùng khi migrate | Chỉ có tác dụng **lần đầu** tạo volume |
| `APP_DB_PASSWORD` | Tài khoản `ondo_app` mà API dùng | Khác `POSTGRES_PASSWORD`. Cũng chỉ có tác dụng lần đầu |
| `ADMIN_PASSWORD` | Mật khẩu admin của website | Tối thiểu 16 ký tự. Xóa sau Mốc 3 |

`ADMIN_EMAIL` để `admin@example.com` hoặc email bất kỳ (không cần có thật: shop không gửi mail).

> [!warning] `.env` không bao giờ vào Git
> File `.gitignore` của dự án đã có dòng `.env`. Kiểm tra: `Get-Content .gitignore`.

## Mốc 2: Build và bật database

```powershell
docker compose build                 # lần đầu 3–6 phút: tải image .NET SDK, Node
docker compose up -d --wait db
docker compose ps
docker compose logs db --tail 20
```

> [!success]- Kết quả mong đợi [Đã chạy]
> `docker compose ps` có `db` với trạng thái `Up ... (healthy)`. Log `db` có dòng `init-db.sh: role ondo_app created.`: script `deploy/init-db.sh` đã tạo tài khoản cho API.

> [!failure]- Nếu log `db` có `$'\r': command not found` hoặc `pipefail\r`
> File `init-db.sh` bị đổi xuống dòng kiểu Windows (CRLF), thường do mở và lưu lại bằng một trình soạn thảo đặt sẵn CRLF. Script chỉ chạy **khi volume trống**, nên sửa file thôi chưa đủ:
> 1. Trong VS Code, mở `deploy/init-db.sh`, bấm chữ `CRLF` ở góc phải dưới, chọn `LF`, lưu.
> 2. `docker compose down -v` (lab, chưa có dữ liệu gì) rồi làm lại Mốc 2.
>
> Repo đã có `.gitattributes` ép LF cho `*.sh`, nên clone bằng Git sẽ không gặp lỗi này.

## Mốc 3: Migration, admin, dữ liệu mẫu

Ba lệnh, **mỗi lệnh một lần**, kiểm tra mã thoát trước khi sang lệnh sau.

```powershell
docker compose run --rm migrate
$LASTEXITCODE
```

> [!success]- Kết quả mong đợi [Đã chạy]
> Dòng cuối `Database migrations completed.`, `$LASTEXITCODE` in `0`.
>
> Phía trên có **một** dòng `fail: ... Failed executing DbCommand ... "__EFMigrationsHistory"`. Đây là **bình thường** ở lần đầu: EF thử đọc bảng lịch sử migration trước khi tạo nó. Bằng chứng thật là dòng cuối và mã thoát `0`.

```powershell
docker compose run --rm admin
$LASTEXITCODE
```

> [!success]- Kết quả mong đợi [Đã chạy]
> `Admin admin@example.com created. Now remove ADMIN_PASSWORD from .env.` và mã thoát `0`. Chạy lại lần nữa: `An admin already exists. Nothing to do.`, vẫn `0` (lệnh này **idempotent**: chạy nhiều lần không sao).

> [!failure]- Mã thoát 2 hoặc 3
> `2`: dòng `Bootstrap admin refused: ...` cho biết thiếu `ADMIN_EMAIL` hoặc `ADMIN_PASSWORD` ngắn hơn 16 ký tự. `3`: `User ... already exists and is not an admin`: email đó đã có nhưng không phải admin.

Mở `.env`, **xóa giá trị** của `ADMIN_PASSWORD` (giữ `ADMIN_PASSWORD=`). Mật khẩu đã được băm và lưu trong database; để nó nằm trong file chỉ thêm rủi ro.

```powershell
docker compose run --rm seed       # tùy chọn: 6 sản phẩm mẫu để có cái mà xem
$LASTEXITCODE
```

## Mốc 4: Bật API, web, proxy và kiểm tra

```powershell
docker compose up -d --wait api web proxy
docker compose ps
curl.exe -s http://127.0.0.1:8080/health/live
curl.exe -s http://127.0.0.1:8080/health/ready
curl.exe -s "http://localhost:8000/api/v1/product?pageSize=2"
docker compose logs api --tail 5
```

> [!success]- Kết quả mong đợi [Đã chạy]
> - `ps`: `db` healthy; `api`, `web`, `proxy` đều `Up`.
> - `live`: `{"status":"live"}`. `ready`: `{"status":"ready"}`.
> - Danh sách sản phẩm: `{"success":true,"data":{"items":[...],"page":1,"pageSize":2,"total":6}}`.
> - Log API mỗi request một dòng, dạng `rid=... GET /api/v1/product -> 200 in 3 ms from 172.30.71.1 (http)`. Request `/health/...` **thành công** thì không ghi (mức Debug, để log không ngập vì kiểm tra định kỳ); `/health/...` lỗi (`503`) thì vẫn ghi.

Mở **http://localhost:8000** trong trình duyệt. Bấm **Đăng nhập**, dùng `ADMIN_EMAIL` và mật khẩu bạn đã đặt. Thêm một sản phẩm. Ảnh phải là link `https://...` (ví dụ ảnh bất kỳ trên Internet) hoặc để trống.

> [!info] Vì sao đăng nhập được trên `http://localhost` mà sau này trên `http://IP_VPS` thì không
> Cookie đăng nhập có cờ `Secure`: chỉ được gửi qua HTTPS. Chrome, Edge và Firefox **coi `localhost` là an toàn** nên vẫn gửi. Trên `http://203.0.113.10` thì không. Đây chính là lỗi "thêm HTTPS xong mới đăng nhập được" ở [[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]].

| Địa chỉ | Là gì |
|---|---|
| http://localhost:8000 | Trang đầy đủ qua proxy |
| http://127.0.0.1:8080 | API trực tiếp, để `curl.exe` kiểm tra |
| http://127.0.0.1:8081 | Chỉ file tĩnh: trang hiện ra nhưng **không tải được sản phẩm** (khác origin với API). Đúng như thiết kế |

## Mốc 5: Restart khác tạo lại thế nào

**Ghi dự đoán trước mỗi lệnh**: ID container có đổi không?

```powershell
docker compose ps -q api                 # ID hiện tại
docker compose restart api
docker compose ps -q api                 # sau restart
docker compose up -d --force-recreate --wait api
docker compose ps -q api                 # sau khi tạo lại
```

> [!success]- Kết quả mong đợi [Đã chạy]
> `restart` giữ **nguyên ID** (`abe10d64cd0b` → `abe10d64cd0b`): cùng container, chỉ tắt rồi bật. `--force-recreate` cho **ID mới** (`825408ee7d2e`): container cũ bị xóa, container mới tạo từ image và cấu hình hiện tại. Đó là lý do đổi `.env` phải dùng `up -d`, không phải `restart`.
>
> Đăng nhập trên trình duyệt **vẫn còn** sau khi tạo lại `api`: khóa mã hóa cookie nằm trong volume `dpkeys`, không nằm trong container.

## Mốc 6: Vòng đời dữ liệu

```powershell
docker compose exec db psql -U postgres -d ondo_shop -tAc 'SELECT count(*) FROM "Products";'
docker compose down
docker volume ls --filter name=ondo-lab
docker compose up -d --wait db api web proxy
docker compose exec db psql -U postgres -d ondo_shop -tAc 'SELECT count(*) FROM "Products";'
```

> [!success]- Kết quả mong đợi [Đã chạy]
> Số sản phẩm như nhau trước và sau `down`/`up` (6, hoặc 7 nếu bạn đã thêm một cái). `docker volume ls` vẫn thấy `ondo-lab_pgdata` và `ondo-lab_dpkeys` sau `down`.

> [!warning] Trên Windows PowerShell 5.1, lệnh `psql` ở trên báo lỗi
> Bản 5.1 làm mất dấu `"` quanh `"Products"` khi truyền cho `docker`. Dùng PowerShell 7 ([[Trước khi bắt đầu#4. Cài đặt|cài đặt]]). [Đã chạy] cả hai bản: 7 in `6`, 5.1 báo `relation "products" does not exist`.

**Đổi mật khẩu trong `.env` thì sao?** Ghi dự đoán, rồi:
1. Sao lưu: `Copy-Item .env .env.bak`.
2. Sửa `APP_DB_PASSWORD` trong `.env` thành giá trị khác.
3. `docker compose up -d --no-deps api`, đợi 5 giây, `curl.exe -s -i http://127.0.0.1:8080/health/ready`, rồi `docker compose logs api --tail 10`.
4. Trả lại: `Copy-Item .env.bak .env -Force; Remove-Item .env.bak; docker compose up -d --no-deps --wait api`.

> [!info] Vì sao `--no-deps`?
> Service `db` cũng có `APP_DB_PASSWORD` trong `environment` (cho script tạo role lần đầu). Đổi biến này là cấu hình của **cả** `db` đổi theo, và `docker compose up -d api` sẽ tạo lại luôn container `db` (database tắt rồi bật vài giây, dữ liệu trong volume vẫn còn). `--no-deps` bảo Compose chỉ đụng vào `api`.

> [!success]- Kết quả mong đợi [Đã chạy]
> API vẫn `Up` và `/health/live` vẫn 200, nhưng `/health/ready` trả **503**, log có `28P01: password authentication failed for user "ondo_app"`. Mật khẩu trong database được đặt **một lần** lúc tạo volume; sửa `.env` không đổi được nó. Cách đổi đúng: [[Xoay vòng bí mật và nâng cấp]].

Cuối cùng là `down -v`: lệnh xóa luôn volume. **Bài 7 và Lab 2 cần lab đang chạy**, nên chọn một trong hai:

- **A. Thử xóa thật rồi dựng lại** (nên làm một lần, để tận mắt thấy dữ liệu mất): chạy hai lệnh dưới, rồi làm ngay khối "Dựng lại nhanh".
- **B. Chỉ đọc**: không chạy `down -v`, đọc kết quả mong đợi bên dưới. Lab vẫn chạy, sang Mốc 7.

```powershell
# Chỉ vì đây là dữ liệu lab bỏ được
docker compose down -v
docker volume ls --filter name=ondo-lab      # không còn gì
```

> [!success]- Kết quả mong đợi [Đã chạy]
> `down -v` in `Volume ondo-lab_pgdata Removed` (và `ondo-lab_dpkeys`); `docker volume ls` không còn dòng nào. Image vẫn còn (`docker image ls ondo-shop-api`), nên dựng lại **không** cần build.

### Dựng lại nhanh

Dùng mỗi khi volume đã mất (sau `down -v`, sau khi xóa nhầm, hay khi một bài sau cần lab sạch). Image đã có từ Mốc 2 nên không build lại.

1. Mở `.env`, đặt lại `ADMIN_PASSWORD` (ít nhất 16 ký tự). Volume mới là database mới: chưa có admin nào.
2. Chạy:

```powershell
# Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau
docker compose up -d --wait db
docker compose run --rm migrate && docker compose run --rm admin && docker compose run --rm seed && docker compose up -d --wait api web proxy
curl.exe -s http://127.0.0.1:8080/health/ready
```

3. Xóa lại giá trị `ADMIN_PASSWORD` trong `.env`.

`&&` (PowerShell 7) chỉ chạy lệnh sau khi lệnh trước thoát mã `0`: migrate lỗi thì admin, seed và API **không** chạy, đúng thứ tự an toàn của Mốc 3 mà không phải gõ `$LASTEXITCODE` từng lần.

> [!success]- Kết quả mong đợi [Đã chạy 16/12/2026, trên một bản sao lab tên khác]
> Lần lượt `Database migrations completed.`, `Admin admin@example.com created. ...`, `Demo products added.`, rồi các container `Healthy`; `ready` in `{"status":"ready"}`; `/api/v1/product` có `"total":6`. Trên trình duyệt phải **đăng nhập lại**: volume `dpkeys` (khóa cookie) cũng đã bị xóa.
>
> Quên bước 1 (`ADMIN_PASSWORD` trống): `Bootstrap admin refused: ... must have at least 16 characters.`, mã `2`, và chuỗi **dừng** ở đó: `seed` và `api` không chạy. Đặt mật khẩu rồi chạy lại cả dòng thứ hai (migrate chạy lại sẽ báo `No migrations were applied`, vô hại).

## Mốc 7: Ghi chép

Tạo một file ghi chép của riêng bạn (ngoài thư mục dự án), trả lời:
1. `docker image ls ondo-shop-api` nặng bao nhiêu? Image .NET SDK dùng ở giai đoạn build nặng hơn 800 MB: vì sao image cuối nhẹ hơn nhiều? ([Đã chạy]: khoảng 350 MB)
2. Lệnh nào tạo lại container API, lệnh nào chỉ khởi động lại?
3. Dữ liệu PostgreSQL nằm ở đâu? Lệnh nào xóa nó?
4. Vì sao API dùng tài khoản `ondo_app` còn `migrate` dùng `postgres`?

> [!success]- Gợi ý đáp án
> 1. Image cuối chỉ có runtime ASP.NET và file đã publish; SDK chỉ nằm ở giai đoạn build, không đi vào image cuối ([[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]]).
> 2. `docker compose up -d` (khi image hoặc cấu hình đổi) và `up -d --force-recreate` **tạo lại**; `docker compose restart` chỉ khởi động lại container cũ với cấu hình cũ ([[Bài 3 - Docker Compose và vòng đời container|Bài 3]]).
> 3. Trong volume `ondo-lab_pgdata` (`docker volume inspect ondo-lab_pgdata` cho đường dẫn `Mountpoint`). Trên Windows, đường dẫn đó nằm **bên trong máy ảo Linux (WSL 2) của Docker Desktop**, không phải một thư mục bạn mở được bằng File Explorer; cả máy ảo được lưu trong một file đĩa ảo `.vhdx` trong `%LOCALAPPDATA%\Docker\wsl`. Lệnh xóa: `docker compose down -v` hoặc `docker volume rm ondo-lab_pgdata`. `down` không có `-v` thì dữ liệu còn.
> 4. Quyền tối thiểu: API chạy suốt và nhận request từ Internet, nên dùng tài khoản chỉ đọc/ghi dữ liệu; `migrate` chạy một lần và cần quyền đổi bảng ([[Bài 8 - Database, migration và seed|Bài 8]]).

> [!todo] Tiêu chí hoàn thành
> - [ ] `migrate`, `admin` (và `seed` nếu chạy) đều thoát `0`.
> - [ ] `/health/ready` trả `{"status":"ready"}`; `/api/v1/product` trả `"success":true`.
> - [ ] Đăng nhập admin ở `http://localhost:8000` và thêm được một sản phẩm.
> - [ ] `db` **không** có `ports:`; `api` chỉ bind `127.0.0.1`.
> - [ ] Không có mật khẩu nào trong Git hay trong image; `ADMIN_PASSWORD` đã xóa khỏi `.env`.
> - [ ] Dự đoán đúng kết quả Mốc 5 và Mốc 6 trước khi chạy.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** dựng cả shop từ volume trống: `.env`, build, db, migrate, admin, seed, rồi api, web, proxy.
> - **Giải thích được:** kết quả Mốc 5 (restart khác tạo lại) và Mốc 6 (`down` khác `down -v`), bằng vòng đời container và volume.
> - **Làm được:** xóa sạch lab rồi dựng lại tới lúc đăng nhập admin được, chỉ dùng ghi chép Mốc 7 của bạn; ghi số phút.
> - **Sửa được:** một ca ngẫu nhiên của `./drills/drill.ps1 -Chang 1` đạt `-Check` trong thời gian gợi ý ([[Diễn tập sự cố và tự đánh giá - Chặng 1|Diễn tập Chặng 1]]).
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** làm xong phần tự đánh giá A–F cuối trang [[Diễn tập sự cố và tự đánh giá - Chặng 1|Diễn tập Chặng 1]].

## Liên quan
- Bài học: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]] · [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]] · [[Bài 3 - Docker Compose và vòng đời container]]
- Tra cứu: [[Bản đồ tra nhanh]] · [[Exit code và OOM]] · [[PostgreSQL role và quyền]]
- Tiếp theo: [[Bài 4 - Từ Render đến VPS]]
