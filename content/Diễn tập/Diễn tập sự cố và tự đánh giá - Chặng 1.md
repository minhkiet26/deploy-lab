---
tags: [devops]
loai: diễn tập
nguon_kiem_tra: 2026-12-17
---

# Diễn tập sự cố và tự đánh giá - Chặng 1

> [!abstract] Khi nào dùng
> - Sau [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]], trước khi sang Chặng 2. Lab dạy bạn làm theo; trang này **giấu nguyên nhân**: script cài một lỗi, bạn chỉ thấy triệu chứng giống như khách thấy.
> - Mỗi ca 15–25 phút, chạy hoàn toàn trên máy, trên một project Compose riêng tên `ondo-drill`. Không đụng lab `ondo-lab` của Lab 1 và dữ liệu của nó.
> - Cuối trang có bài **tự đánh giá Chặng 1** (phần A–F) để biết mình đã thật sự sẵn sàng đi tiếp chưa.

> [!info] Mức kiểm chứng
> **[Đã chạy 16–17/12/2026]**: cả 7 ca (ca 1 có hai biến thể) đã chạy trọn một vòng trên Windows 11, Docker Desktop, PowerShell 7: script cài lỗi → triệu chứng đúng như mô tả → `-Check` báo CHƯA ĐẠT → sửa theo đáp án → `-Check` báo ĐẠT. Mọi output trong hộp đáp án là output thật của lần chạy đó.

## Cách diễn tập

Trang này và bốn trang chặng sau dùng chung một script: `ondo-shop-mau/drills/drill.ps1`.

| Lệnh | Việc làm |
|---|---|
| `./drills/drill.ps1 -DanhSach` | Liệt kê các ca của từng chặng (chỉ tên, không có đáp án) |
| `./drills/drill.ps1 -Chang 1` | Xóa môi trường diễn tập cũ, dựng Ondo-Shop sạch (migrate, admin, 6 sản phẩm demo và một **sản phẩm mốc**), rồi **cài một lỗi ngẫu nhiên** của Chặng 1 và in triệu chứng |
| `./drills/drill.ps1 -Chang 1 -Ca 4` | Chọn đích danh ca 4 (người thứ hai chọn giúp bạn, hoặc khi làm phần E) |
| `./drills/drill.ps1 -Check` | Chạy tiêu chí khôi phục, in từng dòng ĐẠT/CHƯA ĐẠT và thời gian bạn đã dùng |
| `./drills/drill.ps1 -DapAn` | In đáp án tóm tắt của ca đang diễn tập. **Chỉ mở khi đã `-Check` ĐẠT và viết xong báo cáo** |
| `./drills/drill.ps1 -Sach` | Dựng môi trường diễn tập **không** cài lỗi, để tự khám phá hay đo tải ([[Bài 16 - Khi một VPS không còn đủ\|Bài 16]] Bài tập 4). `-Check` vẫn dùng được |
| `./drills/drill.ps1 -Reset` | Xóa môi trường diễn tập: `down -v` cho project `ondo-drill` và `ondo-drill-moi`, xóa thư mục `drills/su-co/`. Không đụng project nào khác |

Mac, Linux: chạy trong `pwsh` (PowerShell 7), không chạy trong zsh hay Bash; cài và đổi lệnh như [[Trước khi bắt đầu#macOS và Linux: dùng `pwsh`|Trước khi bắt đầu]]. Trong lúc điều tra, `curl.exe` của bài đổi thành `curl`.

```powershell
# Máy cá nhân · PowerShell 7 (Mac, Linux: pwsh), thư mục ondo-shop-mau
./drills/drill.ps1 -Chang 1          # lần đầu mất vài phút để build image ondo-shop-api:drill và ondo-shop-web:drill
cd drills/su-co                      # làm việc ở đây: compose.yaml, proxy.conf, .env của môi trường diễn tập
docker compose ps                    # Compose tự nhận compose.yaml và .env trong thư mục này
# ... điều tra, sửa ...
cd ../..                             # về ondo-shop-mau
./drills/drill.ps1 -Check
```

> [!warning] Windows: lần đầu chạy báo `is not digitally signed`?
> Bạn lấy dự án từ file `du-an-mau.zip` (Lab 1). Windows đánh dấu mọi file giải nén từ ZIP tải trên mạng, và PowerShell mặc định (`RemoteSigned`) từ chối chạy script mang dấu đó [Đã chạy 17/12/2026]:
> ```text
> File ...\drill.ps1 cannot be loaded. The file ...\drill.ps1 is not digitally signed. You cannot run this script on the current system.
> ```
> Gỡ dấu cho **đúng thư mục** `drills` của khóa, không hạ chính sách của cả máy (không cần đọc script trước, vì nó chứa đáp án):
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau
> Get-ChildItem .\drills -Recurse -File | Unblock-File
> ```
> Lấy dự án bằng `git clone` thì không gặp lỗi này **[Chính thức]** ([about_Execution_Policies](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_execution_policies)).

- Trang đầy đủ (qua Nginx): `http://localhost:18000`. API gọi thẳng: `http://127.0.0.1:18080`. Mạng `172.30.72.0/24`, volume `ondo-drill_pgdata` và `ondo-drill_dpkeys`.
- Script in email và mật khẩu admin của môi trường diễn tập ngay dưới triệu chứng, để bạn tự đăng nhập khi cần thấy lỗi (ca 10, ca nt1). Đừng mở `drills/su-co/.dien-tap.json`: ngoài tài khoản, file đó còn ghi số ca đang diễn tập. Mọi bí mật ở đây là ngẫu nhiên, tạo mới mỗi lần, và `su-co/` không vào Git.
- **Đừng mở** `drill.ps1` và `compose.drill.yaml` trước khi xong ca: hai file đó chứa lỗi và đáp án. Có bạn học cùng thì nhờ họ chạy `-Chang N -Ca X` giúp, bạn chỉ nhận triệu chứng.

> [!warning] Tiêu chí chung của `-Check`
> Ca nào cũng phải qua các dòng này, cộng thêm dòng riêng của ca (ghi ở từng ca):
> 1. Bốn service `db`, `api`, `web`, `proxy` đang chạy.
> 2. API trực tiếp: `/health/ready` trả 200.
> 3. Trang chủ qua proxy: 200, `text/html`.
> 4. Sản phẩm qua proxy: JSON có `"success": true`.
> 5. Dữ liệu cũ còn: có **sản phẩm mốc**, và checksum bảng `Products` khớp lúc dựng (nên `down -v` rồi seed lại thì **không** qua).
> 6. Admin đăng nhập được qua proxy.

### Một vòng xử lý sự cố

Làm đúng thứ tự, ghi từng bước ra giấy hoặc file. Báo cáo chính là thứ người phỏng vấn hay trưởng nhóm muốn đọc:

1. **Triệu chứng**: khách thấy gì, từ lúc nào, chỗ nào vẫn chạy.
2. **Quan sát** mà chưa sửa gì: `docker compose ps -a`, `docker compose logs <service> --tail 30`, `curl.exe -i` từng chặng (proxy `:18000`, API `:18080`).
3. **Giả thuyết**: một câu "mình nghĩ lỗi ở chặng X vì Y".
4. **Kiểm chứng** giả thuyết bằng một lệnh chỉ đọc. Sai thì quay lại bước 3, đừng sửa bừa.
5. **Nguyên nhân gốc**: dòng cấu hình hay bước nào gây ra.
6. **Sửa** đúng chỗ đó, một thay đổi một lần.
7. **Xác minh**: `-Check` ĐẠT.
8. **Phòng ngừa**: lần sau phát hiện sớm hơn bằng gì (kiểm tra, cảnh báo, quy trình).

> [!tip] Mẫu báo cáo 6 dòng
> ```text
> Triệu chứng:   ...
> Quan sát:      (lệnh + dòng output then chốt)
> Nguyên nhân:   ...
> Sửa:           ...
> Xác minh:      -Check ĐẠT lúc ..., sau ... phút
> Phòng ngừa:    ...
> ```

## Các ca của Chặng 1

| Ca | Tên | Gợi ý thời gian | Ôn ở |
|---|---|---|---|
| 1 | Build xong, container không chạy | 20 phút | [[Bài 3 - Docker Compose và vòng đời container\|Bài 3]], [[Exit code và OOM]] |
| 2 | Container chạy mà không vào được web | 15 phút | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[Port publish]] |
| 3 | EXPOSE đúng mà không gọi được API | 15 phút | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[Port publish]] |
| 4 | API không tới được database | 20 phút | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[Liveness và readiness]] |
| 5 | Đổi `.env` mà vẫn chạy cấu hình cũ | 15 phút | [[Bài 3 - Docker Compose và vòng đời container\|Bài 3]] |
| 6 | Đổi mật khẩu PostgreSQL rồi không vào được | 25 phút | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[Xoay vòng bí mật và nâng cấp]] |
| 7 | Tạo lại container, tưởng mất dữ liệu | 20 phút | [[Bài 3 - Docker Compose và vòng đời container\|Bài 3]], [[Volume]] |

Đọc đề, làm, rồi mới mở hộp đáp án. Hộp **Gợi ý** chỉ mở khi đã bí 10 phút.

### Ca 1: Build xong, container không chạy

**Triệu chứng:** đồng nghiệp vừa "dọn lại cho gọn" `compose.yaml` rồi chạy `up`. Image build vẫn thành công như hôm qua, nhưng trang `http://localhost:18000` không hiện sản phẩm và trình duyệt báo lỗi ở mọi request `/api`.

**Nhiệm vụ:** shop chạy lại, không mất dữ liệu. Ca này có hai biến thể, script chọn ngẫu nhiên.

> [!tip]- Gợi ý
> Cột `STATUS` của `docker compose ps -a` nói container đang làm gì. Một container "chạy được vài trăm mili giây rồi chết" sẽ để lại lý do ở đâu?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 16/12/2026]: api khởi động rồi chết, restart liên tục.
> ```text
> api Restarting (155) Less than a second ago
> db Up 17 seconds (healthy)
> ```
> **Biến thể a:** tên biến bị gõ thiếu chữ `s`: `ConnectionString__PostgresSql`. App không thấy chuỗi kết nối nên dừng ngay:
> ```text
> Unhandled exception. System.InvalidOperationException: Missing ConnectionStrings__PostgresSql.
> ```
> **Biến thể b:** có thêm dòng `entrypoint: ["dotnet", "MySystem.Api.dll"]`, trong khi file thật là `MySystem.API.dll`. Linux phân biệt chữ hoa chữ thường:
> ```text
> The application 'MySystem.Api.dll' does not exist or is not a managed .dll or .exe.
> ```
> **Sửa:** sửa lại `compose.yaml` (đúng tên biến, hoặc bỏ hẳn dòng `entrypoint` để dùng `ENTRYPOINT` của image), rồi `docker compose up -d --wait api`.
>
> **Phòng ngừa:** "build xong" chỉ chứng minh image đóng gói được, không chứng minh container chạy được. Sau mỗi lần sửa compose, chạy `docker compose config` để xem file sau khi ghép biến, và `docker compose up -d --wait` để Compose chờ healthcheck thay vì báo xong ngay.

### Ca 2: Container chạy mà không vào được web

**Triệu chứng:** `docker compose ps` cho thấy cả 4 service đều `Up`. Mở `http://localhost:18000` thì trình duyệt báo không kết nối được, hoặc trang trắng.

**Nhiệm vụ:** trang chủ và sản phẩm hiện lại qua `:18000`.

> [!tip]- Gợi ý
> Trong `127.0.0.1:18000:80`, số nào là cổng trên máy bạn, số nào là cổng **bên trong** container? Nginx trong container `proxy` đang nghe cổng nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> docker compose ps --format '{{.Service}} {{.Ports}}'
> api 127.0.0.1:18080->8080/tcp
> proxy 127.0.0.1:18000->8080/tcp
> PS> curl.exe -sS http://localhost:18000/
> curl: (52) Empty reply from server
> PS> docker compose exec proxy netstat -tln
> tcp        0      0 0.0.0.0:80              0.0.0.0:*               LISTEN
> ```
> `ports` của proxy ghi `127.0.0.1:18000:8080`, nhưng Nginx trong container nghe cổng `80`. Docker Desktop vẫn nhận kết nối ở `18000` rồi đóng lại vì bên trong không ai nghe `8080`, nên curl thấy "Empty reply" chứ không phải "connection refused".
>
> **Sửa:** đổi thành `127.0.0.1:18000:80`, rồi `docker compose up -d proxy`.
>
> **Phòng ngừa:** `Up` chỉ nghĩa là tiến trình còn sống. Kiểm tra sau deploy phải là một request thật qua đúng cổng khách dùng (`curl.exe -fsS http://localhost:18000/`).

### Ca 3: EXPOSE đúng mà không gọi được API

**Triệu chứng:** trang `http://localhost:18000` vẫn bán hàng bình thường. Nhưng script kiểm tra trên máy gọi thẳng API ở `http://127.0.0.1:18080/health/ready` thì báo không kết nối được. Dockerfile vẫn có `EXPOSE 8080`.

**Nhiệm vụ:** gọi thẳng API ở `127.0.0.1:18080` được trở lại. Không mở API ra mọi địa chỉ mạng.

> [!tip]- Gợi ý
> `EXPOSE` có tạo đường từ máy bạn vào container không? Vì sao proxy vẫn tới được API mà máy bạn thì không?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 16/12/2026]:
> ```text
> PS> docker compose ps --format '{{.Service}} {{.Ports}}'
> api 8080/tcp
> PS> curl.exe -sS http://127.0.0.1:18080/health/ready
> curl: (7) Failed to connect to 127.0.0.1 port 18080 after 2050 ms: Could not connect to server
> PS> docker image inspect ondo-shop-api:drill -f '{{json .Config.ExposedPorts}}'
> {"8080/tcp":{}}
> ```
> Service `api` mất dòng `ports`. Cột PORTS chỉ còn `8080/tcp`, không có mũi tên `->`, tức không có cổng nào trên máy trỏ vào container. `EXPOSE` chỉ là ghi chú trong image. Proxy vẫn tới được `api:8080` qua mạng Compose nên khách không thấy lỗi.
>
> **Sửa:** thêm lại `ports: ["127.0.0.1:18080:8080"]` (giữ `127.0.0.1` để chỉ máy bạn gọi được), rồi `docker compose up -d --wait api`.
>
> **Phòng ngừa:** đọc cột PORTS: có `->` mới là có publish. Trên VPS thì ngược lại: API **không nên** có `ports` ra ngoài, chỉ Nginx được mở (xem [[Địa chỉ 0.0.0.0 và 127.0.0.1]]).

### Ca 4: API không tới được database

**Triệu chứng:** sau khi "chuẩn hóa" chuỗi kết nối cho giống lúc chạy `dotnet run` trên máy, shop không hiện sản phẩm. `/health/live` vẫn 200.

**Nhiệm vụ:** shop chạy lại, không mất dữ liệu.

> [!tip]- Gợi ý
> So `/health/live` với `/health/ready`. Trong container `api`, `localhost` là máy nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> {"status":"live"} 200
> {"status":"not ready"} 503
> api-1  | ... warn: Program[0] Readiness failed: Connection refused
> ```
> Chuỗi kết nối ghi `Host=localhost`. Trong container, `localhost` là chính container `api`, ở đó không có PostgreSQL. `live` không đụng DB nên vẫn 200; `ready` thử DB nên 503.
>
> **Sửa:** đổi thành `Host=db` (tên service trong Compose), rồi `docker compose up -d --wait api`.
>
> **Phòng ngừa:** chuỗi kết nối là cấu hình của **môi trường**, không chép từ máy dev sang. Healthcheck và giám sát nhìn `ready`, không nhìn `live` ([[Liveness và readiness]]).

### Ca 5: Đổi `.env` mà vẫn chạy cấu hình cũ

**Triệu chứng:** bạn đổi `RELEASE_ID=drill-v2` trong `drills/su-co/.env` để đánh dấu bản mới, rồi chạy `docker compose restart api`. Header `X-App-Version` trả về vẫn là `drill-v1`.

**Nhiệm vụ:** API phải báo `drill-v2`, không mất dữ liệu. Dòng riêng của `-Check`: `X-App-Version` là `drill-v2`.

> [!tip]- Gợi ý
> `.env` được đọc vào lúc nào: lúc container **khởi động**, hay lúc Compose **tạo** container?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 16/12/2026]: `-Check` trước khi sửa chỉ hỏng đúng một dòng:
> ```text
>   [CHƯA ĐẠT] X-App-Version là drill-v2 · đang là 'drill-v1'
> ```
> `restart` khởi động lại **container cũ**, với biến môi trường đã gắn lúc tạo nó. `.env` chỉ được đọc khi Compose tạo (hoặc tạo lại) container.
>
> **Sửa:** `docker compose up -d --wait api`. Compose thấy cấu hình khác nên tạo lại container. Kiểm: `docker compose exec api printenv Deployment__Release`.
>
> **Phòng ngừa:** đổi cấu hình thì dùng `up -d`, không dùng `restart`. Sau deploy luôn nhìn một thứ chứng minh bản đang chạy (`X-App-Version`, `/api/v1/version`).

### Ca 6: Đổi mật khẩu PostgreSQL rồi không vào được

**Triệu chứng:** đồng nghiệp đổi `APP_DB_PASSWORD` trong `.env` "cho an toàn hơn" rồi `up` lại. Từ đó shop không hiện sản phẩm.

**Nhiệm vụ:** shop chạy lại với mật khẩu **mới**, không mất dữ liệu (không được `down -v`). Dòng riêng của `-Check`: `.env` vẫn giữ mật khẩu mới.

> [!tip]- Gợi ý
> Biến `APP_DB_PASSWORD` được dùng ở hai nơi: chuỗi kết nối của `api`, và script `init-db.sh` của `db`. Script trong `/docker-entrypoint-initdb.d/` chạy khi nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> {"status":"not ready"} 503
> api-1  | ... warn: Program[0] Readiness failed: 28P01: password authentication failed for user "ondo_app"
> ```
> `init-db.sh` chỉ chạy **lần đầu**, khi volume còn trống. Volume đã có thì role `ondo_app` trong DB vẫn giữ mật khẩu cũ; chỉ `api` nhận mật khẩu mới. Mã `28P01` của PostgreSQL nghĩa là sai mật khẩu.
>
> **Sửa:** đổi mật khẩu **trong DB** cho khớp `.env`, rồi tạo lại `api`:
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> docker compose exec db psql -U postgres -d ondo_shop -c "ALTER ROLE ondo_app PASSWORD '<APP_DB_PASSWORD mới trong .env>'"
> docker compose up -d --wait api
> ```
> Vào được bằng `postgres` không cần mật khẩu vì `psql` trong container nối qua socket nội bộ, image `postgres` cho phép cách đó. Muốn mật khẩu không nằm trong lịch sử lệnh thì vào `psql` rồi gõ `\password ondo_app` để nó hỏi [Chính thức](https://www.postgresql.org/docs/17/app-psql.html).
>
> **Phòng ngừa:** đổi mật khẩu DB là **hai bước**: đổi trong DB trước, đổi `.env` và tạo lại app sau. Quy trình đầy đủ ở [[Xoay vòng bí mật và nâng cấp]].

### Ca 7: Tạo lại container, tưởng mất dữ liệu

**Triệu chứng:** đồng nghiệp nói đã "dọn dẹp và đặt lại tên cho rõ" rồi chạy lại Compose. Giờ shop chạy, không lỗi, nhưng trống trơn: không còn sản phẩm nào, admin cũng không đăng nhập được. Họ hỏi có phải mất hết dữ liệu không.

**Nhiệm vụ:** lấy lại **đúng** dữ liệu cũ (seed lại 6 sản phẩm demo không tính). Dòng riêng của `-Check`: không còn container nào của project `ondo-drill-moi`.

> [!tip]- Gợi ý
> Tên volume thật trên máy là gì? Liệt kê toàn bộ volume và so với tên trong `compose.yaml`.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> docker compose ls
> NAME                STATUS              CONFIG FILES
> ondo-drill-moi      running(4)          ...\drills\su-co\compose.yaml
> PS> docker volume ls --format '{{.Name}}' | Select-String 'ondo-drill'
> ondo-drill-moi_dpkeys
> ondo-drill-moi_pgdata
> ondo-drill_dpkeys
> ondo-drill_pgdata
> PS> curl.exe -s http://localhost:18000/api/v1/product
> {"success":true,"data":{"items":[],"page":1,"pageSize":20,"total":0}}
> ```
> Dữ liệu **không mất**. Dòng `name:` trong `compose.yaml` bị đổi thành `ondo-drill-moi`. Compose đặt tên volume theo tên project, nên nó tạo `ondo-drill-moi_pgdata` mới, trống. Volume cũ `ondo-drill_pgdata` vẫn nằm nguyên.
>
> **Sửa:**
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> docker compose down                  # dừng project ondo-drill-moi, KHÔNG -v
> # sửa compose.yaml: name: ondo-drill
> docker compose up -d --wait
> docker compose ls                    # chỉ còn ondo-drill
> ```
> Volume `ondo-drill-moi_*` trống có thể xóa sau, khi đã chắc chắn (`-Reset` xóa luôn).
>
> **Phòng ngừa:** tên project là một phần tên volume. Đừng đổi `name:` (hay thư mục, hay `-p`) của một hệ thống đang có dữ liệu. Thấy "mất dữ liệu" thì `docker volume ls` trước khi làm gì khác.

## Tự đánh giá Chặng 1

| Phần | Nội dung | Đạt khi |
|---|---|---|
| A. Bản chất | 3 câu trả lời bằng lời | Nêu được cơ chế, không chỉ tên lệnh |
| B. Dự đoán | 2 lệnh, đoán output trước khi chạy | Đoán đúng, hoặc giải thích được chỗ mình đoán sai |
| C. Đọc cấu hình | 1 file Compose có 2 lỗi | Tìm đủ 2 lỗi và nói hậu quả |
| D. Đọc log | 1 đoạn output thật | Chỉ ra dòng then chốt và nguyên nhân |
| E. Thực hành | `./drills/drill.ps1 -Chang 1 -Ca 6` (biết trước đề) | `-Check` ĐẠT, không dùng `down -v` |
| F. Sự cố | `./drills/drill.ps1 -Chang 1` (ngẫu nhiên) | `-Check` ĐẠT trong thời gian gợi ý, báo cáo 6 dòng có nguyên nhân gốc và phòng ngừa |

**Qua Chặng 1** khi A–D đúng ít nhất 7 trên 8 ý (3 + 2 + 2 + 1), và E, F đều ĐẠT. Chưa qua thì ghi lại ý hổng, đọc lại bài trong cột "Ôn ở", tuần sau làm lại F với một ca khác.

> [!todo] Đánh dấu khi đạt
> - [ ] A–D: đúng ít nhất 7 trên 8 ý (tự chấm bằng hộp đáp án gập ở cuối mỗi phần)
> - [ ] E: `-Check` ĐẠT
> - [ ] F: một ca ngẫu nhiên `-Check` ĐẠT trong thời gian gợi ý, có báo cáo 6 dòng

### A. Bản chất (trả lời thành tiếng hoặc viết ra, rồi mới mở)

1. Trong Compose, vì sao API gọi database bằng `db:5432` chứ không phải `localhost:5432`?
2. Vì sao đổi `.env` rồi `docker compose restart api` không có tác dụng, còn `docker compose up -d api` thì có?
3. Volume của PostgreSQL nằm ở đâu so với container? Lệnh nào xóa nó, lệnh nào không?

> [!success]- Ý cần có
> 1. Mỗi container có không gian mạng riêng: `localhost` là chính nó. Compose tạo một mạng chung và DNS nội bộ, tên service (`db`) phân giải ra IP của container `db`.
> 2. Biến môi trường gắn vào container lúc **tạo**. `restart` giữ container cũ; `up -d` so cấu hình, thấy khác thì tạo lại.
> 3. Volume là vùng lưu do Docker quản lý, **nằm ngoài** lớp ghi của container, nên xóa và tạo lại container vẫn còn dữ liệu. `down -v` và `docker volume rm` xóa; `down`, `restart`, `up -d --force-recreate` không xóa. Tên volume có tiền tố là tên project.

### B. Dự đoán (viết dự đoán ra trước, rồi mới chạy)

1. Đang có một container giữ cổng `127.0.0.1:18081`. Chạy thêm container thứ hai cũng xin cổng đó:
   ```powershell
   # Máy cá nhân · PowerShell 7
   docker run -d --name thu-cong-1 -p 127.0.0.1:18081:80 nginx:1.30-alpine
   docker run -d --name thu-cong-2 -p 127.0.0.1:18081:80 nginx:1.30-alpine
   docker ps -a --filter name=thu-cong --format '{{.Names}} {{.Status}}'
   docker rm -f thu-cong-1 thu-cong-2
   ```
   Lệnh thứ hai báo gì? Container `thu-cong-2` có tồn tại không, ở trạng thái nào?
2. Môi trường diễn tập đang khỏe. `docker compose ps --format '{{.Service}} {{.Ports}}'` in gì cho `db` và `web`? Từ máy bạn, `curl.exe http://127.0.0.1:5432` có kết nối được không?

> [!success]- Kết quả thật [Đã chạy 17/12/2026]
> 1. Lệnh thứ hai thoát mã `125`:
>    ```text
>    docker: Error response from daemon: failed to set up container networking: driver failed programming external connectivity on endpoint thu-cong-2 (...): Bind for 127.0.0.1:18081 failed: port is already allocated
>    thu-cong-2 Created
>    thu-cong-1 Up Less than a second
>    ```
>    Container thứ hai **vẫn được tạo** (trạng thái `Created`), chỉ không chạy được. Vì vậy phải `rm` nó.
> 2. `db 5432/tcp` và `web 80/tcp`: không có `->`, tức không publish. Máy bạn không kết nối được `127.0.0.1:5432` (trừ khi máy bạn có PostgreSQL riêng đang nghe cổng đó: khi đó bạn đang nói chuyện với **một DB khác**).

### C. Đọc cấu hình: tìm 2 lỗi

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports: ["5432:5432"]
  api:
    image: ondo-shop-api:lab
    environment:
      ConnectionStrings__PostgresSql: Host=localhost;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD}
    ports: ["127.0.0.1:8080:8080"]
    depends_on: [db]
volumes:
  pgdata:
```

> [!success]- Hai lỗi
> 1. `ports: ["5432:5432"]` của `db`: không ghi địa chỉ nên Docker publish trên **mọi** địa chỉ mạng của máy. Trên VPS, PostgreSQL lộ ra Internet. Bỏ hẳn `ports` của `db` (API gọi qua mạng Compose), hoặc nếu thật cần thì `127.0.0.1:5432:5432`.
> 2. `Host=localhost` trong chuỗi kết nối của `api`: phải là `Host=db`. Hậu quả: `ready` 503, `Readiness failed: Connection refused` (ca 4).
>
> (`depends_on: [db]` không chờ DB sẵn sàng, chỉ chờ container khởi động. Ghi chú được ý này là điểm cộng, nhưng nó không phải một trong hai lỗi chính.)

### D. Đọc log

Bạn chạy `docker compose up -d` cho một project mới và nhận:

```text
 Container drill-d1-web-1 Created
 Container drill-d1-web-1 Starting
Error response from daemon: failed to set up container networking: driver failed programming external connectivity on endpoint drill-d1-web-1 (83df1094...): Bind for 127.0.0.1:18083 failed: port is already allocated
```

Dòng nào là then chốt? Lỗi ở chặng nào? Bạn sẽ chạy lệnh gì tiếp theo?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> Then chốt: `Bind for 127.0.0.1:18083 failed: port is already allocated`. Container **đã tạo** (`Created`) nhưng Docker không gắn được cổng trên máy, vì một container khác (hoặc một chương trình trên máy) đang giữ `18083`. Lỗi ở chặng "máy → container", app chưa hề chạy. Lệnh tiếp: `docker ps --filter publish=18083` để xem ai giữ cổng:
> ```text
> drill-d1-chiem 127.0.0.1:18083->80/tcp
> ```
> Không thấy container nào thì hỏi Windows tiến trình nào đang nghe cổng đó:
> ```powershell
> # Máy cá nhân · PowerShell 7
> Get-NetTCPConnection -LocalPort 18083 -State Listen | Select-Object LocalAddress, LocalPort, @{n='TienTrinh'; e={ (Get-Process -Id $_.OwningProcess).ProcessName }}
> ```
> Ra `com.docker.backend` là cổng do một container giữ (Docker Desktop nghe thay container); ra tên khác là một chương trình trên Windows [Đã chạy 17/12/2026].

### E và F

- **E:** `./drills/drill.ps1 -Chang 1 -Ca 6`. Đề ở trên, bạn biết trước. Đạt khi `-Check` ĐẠT mà không dùng `down -v`.
- **F:** `./drills/drill.ps1 -Chang 1`. Đừng nhìn tên ca script in ra trước khi đọc triệu chứng. Bấm giờ, làm đủ 8 bước, viết báo cáo 6 dòng, rồi mới `-DapAn`.

Xong thì `./drills/drill.ps1 -Reset`.

## Liên quan

- [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]] · [[Bài 3 - Docker Compose và vòng đời container]] · [[Exit code và OOM]]
- Chặng sau: [[Diễn tập sự cố và tự đánh giá - Chặng 2]]
