---
tags: [devops]
loai: diễn tập
nguon_kiem_tra: 2026-12-17
---

# Diễn tập sự cố và tự đánh giá - Chặng 3

> [!abstract] Khi nào dùng
> - Sau [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]], trước Chặng 4. Chặng này luyện những lỗi xuất hiện **giữa code và môi trường**: cấu hình nhúng lúc build, khóa phiên, migration, thứ tự các bước phát hành, health check.
> - Bốn ca chạy trên máy bằng `drill.ps1` (ca 10, 16, 17, 23), một ca đọc output thật (ca 9).
> - Cách chạy script, tiêu chí chung của `-Check` và mẫu báo cáo: xem [[Diễn tập sự cố và tự đánh giá - Chặng 1#Cách diễn tập|Chặng 1, mục Cách diễn tập]].

> [!info] Mức kiểm chứng
> **[Đã chạy 16–17/12/2026]**: ca 10, 16, 17, 23 chạy trọn vòng trên Docker Desktop. Ở ca 16, cách sửa **sai** (giữ `SET NOT NULL`) cũng đã chạy thử để chắc `-Check` bắt được. Ca 9 dùng image `web` build thật với `VITE_API_ORIGIN` sai.

## Các ca của Chặng 3

| Ca | Tên | Cách | Gợi ý thời gian | Ôn ở |
|---|---|---|---|---|
| 9 | Frontend gọi `localhost` trên production | Đọc output | 15 phút | [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]], [[Origin và CORS]] |
| 10 | Đăng nhập xong, deploy lại là mất phiên | Trên máy: `-Chang 3 -Ca 10` | 25 phút | [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]], [[Volume]] |
| 16 | Migration lỗi khi deploy | Trên máy: `-Chang 3 -Ca 16` | 30 phút | [[Bài 8 - Database, migration và seed\|Bài 8]], [[Expand–contract]] |
| 17 | Bản mới không chạy với DB chưa migrate | Trên máy: `-Chang 3 -Ca 17` | 20 phút | [[Bài 8 - Database, migration và seed\|Bài 8]] |
| 23 | DB chết mà live vẫn 200 | Trên máy: `-Chang 3 -Ca 23` | 15 phút | [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]], [[Liveness và readiness]] |

### Ca 9: Frontend gọi `localhost` trên production

Ca này đọc output. Shop lên VPS: trang chủ hiện, nhưng không có sản phẩm. Trên máy của **bạn** thì lại thấy sản phẩm (bạn đang chạy API ở `localhost:5000` để code). Đồng nghiệp ở nhà thì không thấy gì. Tab Network của DevTools cho thấy trình duyệt gọi `http://localhost:5000/api/v1/product`.

Bạn kiểm tra image `web` đang chạy trên VPS và image vừa build lại đúng cách:

```text
PS> docker run --rm --entrypoint sh ondo-shop-web:dang-chay -c 'grep -oh "http://localhost:[0-9]*" /usr/share/nginx/html/assets/*.js | sort | uniq -c'
      1 http://localhost:5000
PS> docker run --rm --entrypoint sh ondo-shop-web:build-lai -c 'grep -oh "http://localhost:[0-9]*" /usr/share/nginx/html/assets/*.js | sort | uniq -c'
PS>
```

**Nhiệm vụ:** giải thích vì sao máy bạn "chạy", máy người khác không; vì sao đổi biến môi trường trên VPS không sửa được; và sửa ở đâu.

> [!tip]- Gợi ý
> `localhost` trong JavaScript chạy ở **trình duyệt** là máy nào? Giá trị đó vào file `.js` lúc nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> Output trên là thật [Đã chạy 17/12/2026]: image thứ nhất build với `--build-arg VITE_API_ORIGIN=http://localhost:5000`, image thứ hai build với giá trị mặc định (rỗng).
>
> - JavaScript chạy trên **máy khách**, nên `localhost:5000` là máy của người đang xem. Máy bạn có API ở đó nên "chạy"; máy khác không có gì.
> - Vite **nhúng** `VITE_API_ORIGIN` vào file `.js` lúc `npm run build`. Container `web` chỉ phục vụ file tĩnh: đặt biến môi trường cho nó trên VPS không đổi được nội dung file.
> - **Sửa:** build lại image `web` với `VITE_API_ORIGIN` rỗng (gọi `/api/...` cùng tên miền, Nginx chuyển vào API). Trong dự án mẫu, `ARG VITE_API_ORIGIN=""` là mặc định của `frontend/Dockerfile`, và CI không truyền giá trị nào: lỗi này xảy ra khi ai đó build tay và truyền `--build-arg VITE_API_ORIGIN=...` của máy dev, rồi đẩy image đó lên.
> - **Kiểm:** lệnh `grep` ở trên không in dòng nào.
>
> **Phòng ngừa:** image lên production chỉ đến từ CI, không build tay ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]). Muốn chắc hơn thì thêm bước kiểm bundle vào CI: chạy lệnh `grep` trên, thấy `localhost` thì cho job đỏ.

### Ca 10: Đăng nhập xong, deploy lại là mất phiên

**Triệu chứng:** admin phàn nàn: cứ mỗi lần deploy (tạo lại container `api`) là bị đăng xuất, phải đăng nhập lại. Thử: đăng nhập ở `http://localhost:18000`, chạy `docker compose up -d --force-recreate api`, F5 là mất phiên.

**Nhiệm vụ:** phiên đăng nhập sống qua việc tạo lại container. Dòng riêng của `-Check`: đăng nhập → `force-recreate api` → `/api/v1/auth/me` vẫn 200.

> [!tip]- Gợi ý
> Cookie đăng nhập được mã hóa bằng khóa nào, và khóa đó nằm ở đâu? Đọc kỹ các dòng `warn` khi `api` khởi động.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> me trước khi tạo lại: 200
> me sau khi tạo lại api: 401
> PS> docker compose exec api ls -la /keys
> -rw------- 1 app  app  1001 Dec 17 02:05 key-10583b08-56fd-45db-9998-2fdd04a6b742.xml
> PS> docker compose logs api
> warn: Microsoft.AspNetCore.DataProtection.Repositories.FileSystemXmlRepository[60] Storing keys in a directory '/keys' that may not be persisted outside of the container. Protected data will be unavailable when container is destroyed.
> ```
> ASP.NET Core mã hóa cookie `ondo_auth` bằng khóa Data Protection trong `/keys`. Service `api` mất dòng `volumes: - dpkeys:/keys`, nên `/keys` nằm trong lớp ghi của container: tạo lại container là khóa mới sinh ra, cookie cũ không giải mã được nữa → 401. Dòng `warn` ở trên nói thẳng điều đó.
>
> **Sửa:** thêm lại vào service `api`:
> ```yaml
>     volumes:
>       - dpkeys:/keys
> ```
> rồi `docker compose up -d --wait api`. Lần đầu sau khi sửa vẫn phải đăng nhập lại một lần (khóa mới nằm trong volume); từ đó trở đi phiên sống qua mọi lần tạo lại.
>
> **Phòng ngừa:** coi `/keys` là **dữ liệu**, giống database: có volume, có trong backup. Lỗi này cũng xảy ra khi chạy hai instance `api` không chung khóa ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]).

### Ca 16: Migration lỗi khi deploy

**Triệu chứng:** pha migrate của bản v2 đỏ. Pipeline chạy `drills/su-co/migration-v2.sql` bằng `psql -1`, tức là một transaction. Bản v1 vẫn đang chạy. Log pipeline:

```text
ALTER TABLE
ERROR:  column "Sku" of relation "Products" contains null values
```

**Nhiệm vụ:** trả lời trước: DB có bị đổi **một phần** không? Rồi sửa migration và chạy lại cho thành công, sao cho bản v1 **đang chạy** vẫn thêm được sản phẩm mới. Dòng riêng của `-Check`: có cột `Sku`; không dòng nào `Sku` NULL; admin thêm sản phẩm được (POST 201).

> [!tip]- Gợi ý
> Bản v1 không biết cột `Sku` tồn tại. Khi nó `INSERT` một sản phẩm, cột `Sku` nhận giá trị gì?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **DB nguyên vẹn** [Đã chạy 17/12/2026]: `psql -1` bọc cả file trong một transaction, câu thứ hai lỗi thì câu `ALTER TABLE ... ADD COLUMN` đã báo thành công cũng bị hoàn tác. Kiểm:
> ```text
> PS> docker compose exec -T db psql -U postgres -d ondo_shop -tAc "SELECT count(*) FROM information_schema.columns WHERE table_name='Products' AND column_name='Sku'"
> 0
> ```
> **Sửa đúng (expand):** thêm cột cho phép NULL, lấp giá trị cho dòng cũ, **chưa** đặt `NOT NULL`:
> ```sql
> ALTER TABLE "Products" ADD COLUMN "Sku" varchar(40);
> UPDATE "Products" SET "Sku" = 'SP-' || "Id" WHERE "Sku" IS NULL;
> ```
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> Get-Content migration-v2.sql -Raw | docker compose exec -T db psql -U postgres -d ondo_shop -1 -v ON_ERROR_STOP=1
> ```
> ```text
> ALTER TABLE
> UPDATE 7
> ```
> **Cách sửa sai mà trông đúng:** lấp giá trị rồi vẫn `SET NOT NULL` ngay. Migration xanh, nhưng `-Check` đỏ, vì bản v1 thêm sản phẩm mà không có `Sku`:
> ```text
>   [CHƯA ĐẠT] Bản v1 đang chạy vẫn thêm được sản phẩm (POST 201) · POST trả 500
> api-1  | ... fail: Request[0] rid=43f941001d606df60ffd1a550e221632 unhandled DbUpdateException: 23502: null value in column "Sku" of relation "Products" violates not-null constraint
> ```
> `NOT NULL` chỉ đặt ở bản v3, khi code đang chạy đã luôn ghi `Sku` (hoặc cột có `DEFAULT`).
>
> **Phòng ngừa:** mỗi migration phải chạy được **cùng lúc với bản code cũ** (vì trong lúc deploy, và khi rollback, bản cũ vẫn chạy). Xem bảng các bước ở [[Expand–contract]] và [[Migration an toàn trên bảng lớn]].

### Ca 17: Bản mới không chạy với DB chưa migrate

**Triệu chứng:** lần deploy đầu lên một "server mới". Pipeline báo xong, container nào cũng `Up`, `/health/live` 200. Nhưng shop không có sản phẩm và báo lỗi.

**Nhiệm vụ:** shop chạy đủ, có 6 sản phẩm demo, admin đăng nhập được (mật khẩu admin vẫn còn trong `.env` cho lần tạo đầu). Dòng riêng của `-Check`: có ít nhất 6 sản phẩm. Ca này không có sản phẩm mốc.

> [!tip]- Gợi ý
> `ready` trả gì? Dòng `Readiness failed` trong log API có mã lỗi PostgreSQL nào?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> {"status":"live"} 200
> {"status":"not ready"} 503
> api-1  | ... warn: Program[0] Readiness failed: 42P01: relation "Products" does not exist  POSITION: 39
> ```
> `42P01` là "bảng không tồn tại": DB mới, chưa ai chạy migration. Pipeline bỏ sót pha migrate.
>
> **Sửa** theo đúng thứ tự [[Bài 8 - Database, migration và seed|Bài 8]]:
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> docker compose run --rm migrate     # Pending migrations: 1 ... Database migrations completed.
> docker compose run --rm admin       # Admin admin@drill.test created. Now remove ADMIN_PASSWORD from .env.
> docker compose run --rm seed        # Demo products added.
> ```
> Rồi xóa dòng `ADMIN_PASSWORD` khỏi `.env` như log nhắc. (Seed chỉ dùng để học, production không seed.)
>
> **Phòng ngừa:** migrate là một **pha riêng** của pipeline, chạy trước khi đổi app, lỗi thì dừng ([[Bài 12 - CD tự động qua SSH|Bài 12]]). Healthcheck của container nhìn `ready`: nếu vậy, `docker compose up --wait` đã báo lỗi thay vì "xong".

### Ca 23: DB chết mà live vẫn 200

**Triệu chứng:** dịch vụ uptime (đang gọi `/health/live`) xanh suốt đêm. Sáng ra khách báo không xem được hàng.

**Nhiệm vụ:** shop chạy lại, và ghi ra nên đổi gì ở phần giám sát.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> docker compose ps -a --format '{{.Service}} {{.Status}}'
> api Up 2 seconds
> db Exited (0) Less than a second ago
> PS> curl.exe -s -w ' %{http_code}\n' http://127.0.0.1:18080/health/live
> {"status":"live"} 200
> PS> curl.exe -s -w ' %{http_code}\n' http://127.0.0.1:18080/health/ready
> {"status":"not ready"} 503
> PS> curl.exe -s -w ' %{http_code}\n' http://localhost:18000/api/v1/product
> {"success":false,"message":"Máy chủ gặp lỗi. Khi báo lỗi, hãy gửi kèm mã requestId này.","requestId":"1f1c1181da1d9b622f961b5d0b6ba1ef"} 500
> ```
> Container `db` đã dừng. `live` chỉ nói "tiến trình API còn sống", không đụng DB, nên vẫn 200. Ba mã khác nhau, một nguyên nhân (đúng bảng ở [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]]).
>
> **Sửa:** `docker compose up -d --wait db`, rồi kiểm `ready` 200.
>
> **Phòng ngừa:** uptime gọi một request **nghiệp vụ** qua đúng tên miền (`/api/v1/product`, Bài 15), không gọi `/health/live`. Tìm luôn vì sao `db` dừng (`docker compose logs db`, `docker inspect`), và vì sao nó không tự lên lại (policy `restart`).

## Tự đánh giá Chặng 3

| Phần | Nội dung | Đạt khi |
|---|---|---|
| A. Bản chất | 3 câu trả lời bằng lời | Nêu được cơ chế |
| B. Dự đoán | 2 lệnh | Đoán đúng, hoặc giải thích được chỗ sai |
| C. Đọc cấu hình | 1 job GitHub Actions có 2 lỗi | Tìm đủ 2 lỗi và nói hậu quả |
| D. Đọc log | 1 đoạn log thật | Chỉ ra dòng then chốt, bước phát hành gây lỗi |
| E. Thực hành | `./drills/drill.ps1 -Chang 3 -Ca 16` | `-Check` ĐẠT |
| F. Sự cố | `./drills/drill.ps1 -Chang 3` (ngẫu nhiên) | `-Check` ĐẠT trong thời gian gợi ý, báo cáo 6 dòng |

**Qua Chặng 3** khi A–D đúng ít nhất 7 trên 8 ý, E và F đều ĐẠT.

> [!todo] Đánh dấu khi đạt
> - [ ] A–D: đúng ít nhất 7 trên 8 ý (tự chấm bằng hộp đáp án gập ở cuối mỗi phần)
> - [ ] E: `-Check` ĐẠT
> - [ ] F: một ca ngẫu nhiên `-Check` ĐẠT trong thời gian gợi ý, có báo cáo 6 dòng

### A. Bản chất

1. `/health/live` và `/health/ready` khác nhau ở đâu? Healthcheck của container nên dùng cái nào, uptime từ ngoài nên gọi gì?
2. Vì sao migration là một bước riêng (`run --rm migrate`) chứ không để app tự chạy lúc khởi động?
3. Vì sao đặt biến môi trường cho container `web` trên VPS không đổi được địa chỉ API mà frontend gọi?

> [!success]- Ý cần có
> 1. `live`: tiến trình còn sống (không đụng DB). `ready`: sẵn sàng phục vụ, có thử DB. Healthcheck và cân bằng tải nhìn `ready`; uptime từ ngoài gọi một request nghiệp vụ qua tên miền.
> 2. Migration cần quyền cao hơn app (sửa bảng), phải chạy **một lần** dù có nhiều instance, và lỗi thì phải **dừng** phát hành trước khi đổi app. Gộp vào lúc app khởi động thì mất cả ba ([[Bài 8 - Database, migration và seed|Bài 8]]).
> 3. Frontend là file tĩnh chạy trên trình duyệt; `VITE_*` được nhúng vào `.js` lúc build. Muốn đổi thì build lại (ca 9).

### B. Dự đoán (môi trường diễn tập đang khỏe)

1. Chạy `docker compose run --rm migrate` lần nữa, khi DB đã migrate đủ. In gì, thoát mã gì?
2. Không đăng nhập, gửi `POST /api/v1/product` qua proxy. Mã gì? Có `X-App-Version` không?

```powershell
# Máy cá nhân · PowerShell 7
curl.exe -s -i -X POST http://localhost:18000/api/v1/product -H 'Content-Type: application/json' -d '{"name":"x","description":"y","price":1}'
```

> [!success]- Kết quả thật [Đã chạy 17/12/2026]
> 1. Không làm gì, thoát `0`. Migration của EF Core chạy lại an toàn:
>    ```text
>    info: MySystem.API[0] Pending migrations: 0
>    info: Microsoft.EntityFrameworkCore.Migrations[20405] No migrations were applied. The database is already up to date.
>    info: MySystem.API[0] Database migrations completed.
>    ```
> 2. ```text
>    HTTP/1.1 401 Unauthorized
>    Content-Length: 0
>    X-App-Version: drill-v1
>    ```
>    401 từ **API** (có `X-App-Version`): đường đi đúng, chỉ thiếu đăng nhập. So với ca nt1 của [[Diễn tập sự cố và tự đánh giá - Chặng 4|Chặng 4]], nơi một POST nhận 403 **từ Nginx**.

### C. Đọc cấu hình: tìm 2 lỗi

Job đóng gói image của một bạn (đặt trong workflow chạy cả `pull_request` lẫn `push` vào `main`):

```yaml
  publish:
    needs: [backend, frontend, secrets]
    runs-on: ubuntu-24.04
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v7
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v7
        with:
          context: .
          file: deploy/Dockerfile
          push: true
          tags: ghcr.io/ban/ondo-shop/api:latest
```

> [!success]- Hai lỗi
> 1. **Không có `if:`**, nên job chạy cả ở lượt `pull_request`: code chưa review, chưa merge cũng được đẩy lên registry. Bản mẫu có `if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'` ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]). (Với PR từ fork, `GITHUB_TOKEN` chỉ có quyền đọc nên bước push sẽ đỏ; với PR từ nhánh cùng repo thì đẩy được: tệ hơn.)
> 2. **Chỉ có tag `latest`**: mỗi lần chạy ghi đè, không biết image nào ứng với commit nào, không có gì để rollback về. Bản mẫu dùng `sha-<commit>` kèm nhãn `org.opencontainers.image.revision`, và deploy theo **digest** ([[Tag và digest]]).

### D. Đọc log

Bản v2 vừa deploy xong, pha migrate xanh. Vài phút sau admin báo không thêm được sản phẩm; khách vẫn xem hàng bình thường. Log API:

```text
api-1  | 2026-12-17T02:10:14Z fail: Request[0] rid=43f941001d606df60ffd1a550e221632 unhandled DbUpdateException:
23502: null value in column "Sku" of relation "Products" violates not-null constraint
```

Container `api` đang chạy image nào: v1 hay v2? Bước nào của lần phát hành gây lỗi? Sửa nhanh thế nào mà không mất dữ liệu?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> - Log đến từ code **không biết cột `Sku`**: rất có thể vẫn là v1 (pha migrate chạy xong, pha đổi app chưa chạy hoặc đã rollback), hoặc một instance cũ còn sót. Kiểm `X-App-Version` trước khi đoán.
> - Nguyên nhân: migration v2 đặt `NOT NULL` ngay (bước contract) trong khi code cũ còn chạy. Mã `23502` là vi phạm `NOT NULL`.
> - Sửa nhanh, không mất dữ liệu: bỏ ràng buộc, giữ cột và giá trị: `ALTER TABLE "Products" ALTER COLUMN "Sku" DROP NOT NULL;`. Sau lệnh đó, một `INSERT` không có `Sku` chạy được (chạy thử trong một transaction rồi `ROLLBACK`). Đặt lại `NOT NULL` ở bản sau, khi mọi instance đang chạy đều ghi `Sku`.

### E và F

- **E:** `./drills/drill.ps1 -Chang 3 -Ca 16`. Đạt khi `-Check` ĐẠT, và bạn trả lời được "DB có bị đổi một phần không" bằng một lệnh, không phải bằng đoán.
- **F:** `./drills/drill.ps1 -Chang 3`.

Xong thì `./drills/drill.ps1 -Reset`.

## Liên quan

- [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]] · [[Bài 8 - Database, migration và seed]] · [[Expand–contract]] · [[Liveness và readiness]]
- Chặng trước: [[Diễn tập sự cố và tự đánh giá - Chặng 2]] · Chặng sau: [[Diễn tập sự cố và tự đánh giá - Chặng 4]]
