---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 7: Chuẩn bị ứng dụng cho môi trường thật

> [!abstract] Mục tiêu bài
> Đọc source để lập **hợp đồng chạy** của ứng dụng: nó cần dịch vụ nào, đọc cấu hình tên gì, nghe cổng nào, kiểm tra sẵn sàng bằng request nào. Nhận ra những chỗ "chạy được trên laptop nhưng không được đưa lên Internet": URL `localhost` trong frontend, CORS mở toang, cookie không `Secure`, Swagger luôn bật, chưa tin đúng proxy, chưa có health endpoint. Tự kiểm chứng từng điều trên lab của dự án mẫu.
> **Thời gian:** khoảng 80 phút · **Cần:** [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], lab của [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]] đang chạy (`docker compose ps` trong thư mục `ondo-shop-mau`)

> [!warning]- Lab không chạy, hoặc bạn đã `down -v` ở cuối Lab 1?
> Gõ `docker compose ps` trong `ondo-shop-mau`:
> - Thấy `db`, `api`, `web`, `proxy` đều `Up`: lab sẵn sàng, đọc tiếp.
> - Không thấy gì, nhưng `docker volume ls --filter name=ondo-lab` còn `ondo-lab_pgdata`: chỉ cần `docker compose up -d --wait db api web proxy`.
> - Volume cũng không còn: chỉ `up` thôi sẽ có API nhưng **không** có bảng và admin (`/health/ready` trả `503`). Làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy#Dựng lại nhanh|Lab 1 "Dựng lại nhanh"]] (khoảng 1 phút, không build lại).

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Thứ tự an toàn để tắt đăng nhập SSH bằng mật khẩu là gì?
> 2. Vì sao user `deploy` cần ở trong nhóm `docker`, và điều đó buộc bạn phải làm gì với khóa SSH của CI?
> 3. Vì sao phải `ufw allow OpenSSH` trước `ufw enable`?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Code trong bài chép từ dự án mẫu `ondo-shop-mau` (build và chạy được). Các dòng **[Đã chạy]** là kết quả thật trên lab Docker Desktop. Cột "Lỗi từng có" ở Phần 4 mô tả Ondo-Shop thật trước khi sửa, để bạn biết cần tìm gì trong dự án của mình.

## Vấn đề mở đầu

Ondo-Shop thật từng chạy hoàn hảo trên laptop. Đưa nguyên trạng lên VPS thì: trình duyệt của khách gọi `http://localhost:5000` (máy của khách!), Swagger mở cho cả thế giới, cookie đăng nhập đi qua HTTP, ai cũng đăng ký được tài khoản Admin vì role lấy từ client, và rate limiter thấy mọi request đều từ một IP: IP của Nginx.

Không lỗi nào trong số này là lỗi Docker hay VPS. Đây là **cấu hình ứng dụng** phải được tách khỏi code và sửa trước khi lên mạng. Dự án mẫu đã sửa sẵn tất cả; bài này dạy bạn **đọc** những chỗ đã sửa và **tự kiểm chứng** chúng, để làm được điều tương tự với dự án của mình.

> [!info] Không biết C#?
> Không sao. Bạn chỉ cần đọc vài đoạn ngắn trong `System/src/MySystem.API/Program.cs` (mở bằng VS Code) theo chỉ dẫn, và chạy các lệnh kiểm chứng. Mỗi đoạn có chú thích tiếng Việt ngay trong code.

---

## Phần 1. Lập hợp đồng chạy từ source

**Hợp đồng chạy** là bảng trả lời "muốn app này chạy được ở chỗ mới thì phải cấp cho nó những gì". Lập bằng cách đọc code, không đoán.

```text
ondo-shop-mau/
├── frontend/src/api.ts                  ← nơi frontend quyết định gọi API ở địa chỉ nào
└── System/src/MySystem.API/
    ├── Program.cs                        ← đọc cấu hình, đăng ký dịch vụ, thứ tự middleware
    ├── Infrastructure/StartupCommands.cs ← --migrate, --bootstrap-admin, --seed-demo
    ├── Features/                         ← Products, Auth, Ai: các endpoint
    └── Data/                             ← AppDbContext, Migrations
```

| Câu hỏi | Dự án mẫu trả lời | Bằng chứng | Ảnh hưởng deploy |
|---|---|---|---|
| App nghe cổng nào? | 8080 | `ENV ASPNETCORE_HTTP_PORTS=8080` trong `deploy/Dockerfile` | Nginx chuyển tới `127.0.0.1:8080` |
| Connection string tên gì? | `ConnectionStrings:PostgresSql` | `Program.cs`: `cfg.GetConnectionString("PostgresSql")`, thiếu thì dừng với `Missing ConnectionStrings__PostgresSql.` | Biến `ConnectionStrings__PostgresSql` trong `compose.yaml` |
| Cần extension DB nào? | Không | Vector lưu ở cột `real[]` thường ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]]) | Image `postgres:17` chuẩn |
| Giữ trạng thái gì ngoài DB? | Khóa mã hóa cookie | `PersistKeysToFileSystem(... "DataProtection:KeysDirectory")` | Volume `dpkeys:/keys` |
| Dịch vụ ngoài? | Ollama, Groq (tùy chọn) | `AddHttpClient("ollama"...)`, `AddHttpClient("groq"...)` | Mạng nội bộ tới `ollama`; Internet ra Groq |
| Kết nối dài? | SSE `/api/v1/ai/ask-stream` | `Features/Ai.cs` | Nginx tắt buffering cho đường này |
| Bước chạy một lần? | `--migrate`, `--bootstrap-admin`, `--seed-demo` | Đầu `Program.cs` sau `builder.Build()` | Service `migrate`, `admin`, `seed` |

Ba project .NET của Ondo-Shop thật (API, Service, Repository) chạy **trong cùng một tiến trình** `MySystem.API.dll`: một container API, không phải ba. Dự án mẫu gộp hết vào một project cho gọn.

> [!tip] Cách lập bảng cho dự án của bạn
> Tìm trong source các từ: `GetConnectionString`, `GetSection`, `Configuration[`, `IOptions`, `UseNpgsql`/`UseSqlServer`, `AddHttpClient`, `SmtpClient`, `AddStackExchangeRedisCache`. Với mỗi chỗ tìm thấy, lần theo: **được đăng ký ở đâu** trong `Program.cs` → **có thật sự được gọi** lúc khởi động hay chỉ khi một tính năng chạy. Ví dụ Ondo-Shop thật có một lớp tên `RedisCacheService` nhưng `Program.cs` đăng ký `AddDistributedMemoryCache()` (cache trong RAM): app **không** cần Redis để chạy. Ghi bằng chứng dạng `Program.cs:34` để lần sau source đổi thì biết kiểm lại chỗ nào.

## Phần 2. Frontend: cùng origin, không `localhost`

`frontend/src/api.ts` của dự án mẫu:

```typescript
// Giá trị VITE_API_ORIGIN được NHÚNG VÀO JavaScript LÚC BUILD,
// đổi biến môi trường trên VPS sau đó không có tác dụng.
// Production: để rỗng → gọi /api/... cùng tên miền với trang (Nginx chuyển vào API).
export const API_BASE = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '');
```

- Build production không đặt biến → `API_BASE` rỗng → request đi `/api/v1/product`, trình duyệt ghép thành `https://shop.example.com/api/v1/product`. Cùng origin, không cần CORS, không có mixed content.
- **Đừng đặt biến thành `/api`**: mọi đường dẫn đã bắt đầu bằng `/api/v1/...`, sẽ thành `/api/api/v1/...`.
- `VITE_*` nhúng vào JavaScript **lúc build** **[Chính thức]** ([Vite: Env and mode](https://vite.dev/guide/env-and-mode)). Đổi biến môi trường trên VPS **không** sửa được bundle đã build; phải build lại image `web`.
- Khi chạy `npm run dev` trên máy, `vite.config.ts` chuyển `/api` sang `127.0.0.1:8080`, nên code vẫn gọi `/api` như production.

## Phần 3. Backend: cấu hình từ biến môi trường

| Biến (trong `compose.yaml`) | Code đọc khóa | Dùng để | Bí mật? |
|---|---|---|---|
| `ConnectionStrings__PostgresSql` | `ConnectionStrings:PostgresSql` | Kết nối PostgreSQL | Có (mật khẩu) |
| `AllowedHosts` | `AllowedHosts` | Tên miền app chấp nhận trong header `Host` | Không |
| `ReverseProxy__KnownProxy` | `ReverseProxy:KnownProxy` | IP proxy được tin | Không |
| `Deployment__Release` | `Deployment:Release` | Header `X-App-Version`, `/api/v1/version` | Không |
| `DataProtection__KeysDirectory` | `DataProtection:KeysDirectory` | Nơi lưu khóa cookie (đặt sẵn trong Dockerfile = `/keys`) | Không (nhưng nội dung thư mục thì có) |
| `Bootstrap__AdminEmail`, `Bootstrap__AdminPassword` | `Bootstrap:*` | Tạo admin đầu tiên, chỉ service `admin` | Mật khẩu có |
| `Ai__Enabled`, `Groq__ApiKey`... | `Ai:*`, `Groq:*` | Trợ lý AI | API key có |

ASP.NET Core đổi `__` thành `:` khi đọc biến môi trường **[Chính thức]** ([Configuration in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/)). Giá trị không bí mật (mức log, tên model) nằm trong `appsettings.json`; biến môi trường ghi đè lên nó.

### `AllowedHosts`: vì sao `curl` trên VPS có thể nhận 400

ASP.NET Core chỉ chấp nhận request có header `Host` nằm trong `AllowedHosts`; tên khác bị trả **400** ngay. Production nên đặt đúng tên miền thay vì `*`, để app không trả lời cho tên miền lạ trỏ về IP của bạn. Nhưng khi bạn chạy `curl http://127.0.0.1:8080/...` trên VPS, header `Host` là `127.0.0.1`: nếu `AllowedHosts` chỉ có `shop.example.com` thì **chính lệnh kiểm tra của bạn** bị 400, kể cả bước verify của script deploy. Vì vậy dự án mẫu đặt:

| Nơi | Giá trị |
|---|---|
| Lab (`compose.yaml`) | `localhost;127.0.0.1` |
| VPS (`.env`) | `ALLOWED_HOSTS=shop.example.com;localhost;127.0.0.1` |

[Đã chạy] Gửi `Host: evil.example` tới API của lab → `400`.

## Phần 4. Danh sách sửa trước khi công khai

Đây là những lỗi Ondo-Shop thật từng có. Cột cuối chỉ chỗ dự án mẫu đã sửa để bạn đối chiếu.

| Lỗi từng có | Vì sao nguy hiểm | Sửa | Trong dự án mẫu |
|---|---|---|---|
| Frontend ghi cứng `http://localhost:5000` | Khách gọi máy của chính họ | Cấu hình lúc build, production cùng origin | `frontend/src/api.ts` |
| `EnsureCreated` + seed khi khởi động | Không có lịch sử migration; tạo tài khoản demo trên production | Migration và bootstrap admin là bước riêng | `--migrate`, `--bootstrap-admin` ([[Bài 8 - Database, migration và seed\|Bài 8]]) |
| CORS cho mọi origin kèm cookie | Website lạ gọi API bằng cookie của khách | Cùng origin, không mở CORS | Không có `AddCors` |
| Cookie đăng nhập `Secure=false` | Cookie có thể đi qua HTTP | `Secure`, `HttpOnly`, `SameSite` | `Program.cs` phần "Đăng nhập bằng cookie" |
| Đăng ký nhận `role` từ client | Ai cũng tự xin quyền Admin | Không có đăng ký công khai; admin tạo bằng lệnh | `Features/Auth.cs` chỉ có login |
| Endpoint AI, hub chat không kiểm quyền | Ẩn nút trên giao diện không phải bảo vệ | Kiểm quyền ở server | `reindex` và sửa sản phẩm có `RequireAuthorization("Admin")` |
| Swagger luôn bật | Lộ toàn bộ API | Chỉ bật ở Development | Dự án mẫu không cài Swagger |
| Chưa có forwarded headers, health | Rate limit thấy IP proxy; không kiểm được DB | Phần 5 và 6 | `Program.cs` |

Danh sách này **không** phải một cuộc kiểm tra bảo mật đầy đủ; nó là mức tối thiểu trước khi có người dùng thật.

## Phần 5. Tin đúng proxy

Nginx đứng trước API. API chỉ thấy kết nối từ IP của Nginx; IP thật của khách và việc khách dùng HTTPS nằm trong hai header Nginx gửi kèm: `X-Forwarded-For` và `X-Forwarded-Proto`. Mặc định ASP.NET Core chỉ tin các header này nếu proxy ở **loopback** (`127.0.0.1`), mà Nginx thì không ở loopback của container. Đoạn trong `Program.cs`:

```csharp
var knownProxy = cfg["ReverseProxy:KnownProxy"];
if (!string.IsNullOrWhiteSpace(knownProxy))
{
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.ForwardLimit = 1;                          // chỉ đọc 1 chặng cuối, do Nginx của mình thêm
        o.KnownProxies.Add(IPAddress.Parse(knownProxy));
    });
}
// ...
app.UseForwardedHeaders();   // TRƯỚC mọi middleware đọc IP hay scheme
app.Use(/* ghi log rid=... from IP (scheme), trong finally: request lỗi cũng có dòng log */);
app.UseExceptionHandler(/* lỗi không ai bắt → JSON 500 có requestId (Phần 6) */);
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();        // sau Authentication để biết người gọi là ai
```

**IP nào là `KnownProxy`?** Là địa chỉ mà **API nhìn thấy** khi Nginx gọi vào, không phải địa chỉ Nginx gọi tới:

| Môi trường | Nginx gọi tới | API thấy kết nối từ | `KnownProxy` |
|---|---|---|---|
| Lab | `api:8080` (trong mạng Docker) | IP của container `proxy`: `172.30.71.10` (đặt cố định trong `compose.yaml`) | `172.30.71.10` |
| VPS | `127.0.0.1:8080` (cổng publish của host) | **Gateway** của mạng Docker: `172.30.70.1` (vì mạng đặt subnet cố định `172.30.70.0/24`) | `KNOWN_PROXY=172.30.70.1` trong `.env` |

Trên VPS kiểm tra gateway bằng `docker network inspect ondo-shop_appnet --format '{{(index .IPAM.Config 0).Gateway}}'` ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]).

- `ForwardedHeaders` mặc định là `None`, nên phải gán rõ.
- **Tránh** biến `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`: nó **xóa** danh sách proxy tin cậy, tức tin mọi nguồn **[Chính thức]** ([Forwarded Headers Middleware](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer)).
- `KnownProxy` phải **vào được container**: chỉ ghi trong `.env` là chưa đủ, phải có dòng `ReverseProxy__KnownProxy: ${KNOWN_PROXY}` trong `environment` của `compose.yaml` (file VPS của dự án mẫu đã có). Thiếu dòng này thì không có lỗi nào hiện ra, API chỉ lặng lẽ thấy mọi khách là `172.30.70.1`.

> [!example] Hậu quả khi thiếu (chuỗi lỗi học viên hay gặp)
> Không có `KnownProxy` → API thấy mọi request từ `172.30.70.1` qua `http`. Kéo theo: log không có IP thật của khách; rate limit "5 lần đăng nhập mỗi phút mỗi IP" thành 5 lần cho **cả** website; app tưởng mình chạy `http`, nên đường dẫn chuyển hướng nó tự sinh sai về `http://`.

## Phần 6. Health: live và ready

```csharp
app.MapGet("/health/live", () => Results.Ok(new { status = "live" }));
app.MapGet("/health/ready", async (AppDbContext db, ILogger<Program> log, CancellationToken ct) =>
{
    try
    {
        _ = await db.Products.AnyAsync(ct);   // cần bảng tồn tại + quyền SELECT
        _ = await db.Users.AnyAsync(ct);
        return Results.Ok(new { status = "ready" });
    }
    catch (Exception ex)
    {
        // Chi tiết lỗi chỉ nằm trong log nội bộ; bên ngoài chỉ thấy 503.
        log.LogWarning("Readiness failed: {Error}", ex.GetBaseException().Message);
        return Results.Json(new { status = "not ready" }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});
```

| Endpoint | Trả lời | Không chứng minh |
|---|---|---|
| `/health/live` | Tiến trình còn đáp ứng | Database có dùng được không |
| `/health/ready` | Kết nối, schema, quyền đọc bằng **tài khoản thật của API** (`ondo_app`) | AI, đăng nhập, thêm sản phẩm có chạy không |

- Bảng trống vẫn ready: đang kiểm tra **schema và quyền**, không phải có dữ liệu.
- Bên ngoài chỉ thấy `503 {"status":"not ready"}`. Nguyên nhân nằm trong **log**: `docker compose logs api` có dòng `Readiness failed: ...`. Ví dụ [Đã chạy] ở Lab 1: `28P01: password authentication failed for user "ondo_app"`; khi `db` dừng: `Name or service not known`.
- Kiểm tra cuối cùng luôn là một request nghiệp vụ: `GET /api/v1/product` trả `"success":true`.

**`live` xanh thì có ai được báo khi khách không xem được hàng không?** **Không.** `live` chỉ nói tiến trình còn trả lời; dùng nó để quyết định có khởi động lại container hay không. Không có gì trong bài này **gửi** cảnh báo cho bạn. Muốn biết khách gặp lỗi, phải có một dịch vụ **bên ngoài** gọi một request nghiệp vụ (`/api/v1/product`) vài phút một lần và email cho bạn khi lỗi: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố#Hai loại giám sát, hai dịch vụ|Bài 15]].

### Cùng một lỗi database, vì sao khách nhận `500` còn `ready` nhận `503`?

Khi `db` dừng, ba đường trả ba mã khác nhau. [Đã chạy 16/12/2026] trên lab:

| Gọi | Mã | Thân phản hồi | Vì sao |
|---|---|---|---|
| `/health/live` | `200` | `{"status":"live"}` | Không đụng database |
| `/health/ready` | `503` | `{"status":"not ready"}` | Code **tự bắt** lỗi (`try/catch` ở trên) và **chọn** trả 503: "tôi đang sống nhưng chưa phục vụ được" |
| `/api/v1/product` | `500` | `{"success":false,"message":"Máy chủ gặp lỗi. Khi báo lỗi, hãy gửi kèm mã requestId này.","requestId":"bf62cc70..."}` | Code đọc sản phẩm **không** bắt lỗi; exception bay lên tới `UseExceptionHandler`, nơi mọi lỗi không ai bắt thành `500` |

`503` nghĩa là "tạm thời không phục vụ", và là **lựa chọn** của người viết code ở chỗ đó. `500` là mặc định cho "có lỗi mà không ai xử lý". Ở endpoint nghiệp vụ, người ta thường để lỗi bay lên một chỗ xử lý chung thay vì `try/catch` khắp nơi, nên khách thấy `500`. Cả hai đều có cùng nguyên nhân trong log: `Readiness failed: Name or service not known` và `rid=bf62cc70... unhandled InvalidOperationException: Name or service not known`.

**Mã `requestId`** trong phản hồi lỗi chính là mã trong header `X-Request-ID` và trong dòng log `rid=bf62cc70... GET /api/v1/product -> 500`. Khách gửi mã đó, bạn tìm đúng một dòng log. Trước khi có `UseExceptionHandler`, lỗi này trả `500` **rỗng**, không header, không dòng `rid=` nào: không lần ra được.

> [!question]- Thử đoán: `db` healthy, `/health/live` 200, `/health/ready` 503
> Log API có dòng `Readiness failed: 42P01: relation "Products" does not exist`. Bước kiểm tra tiếp theo là gì, trước khi đụng DNS, CORS hay Nginx?
>
> > Request đã tới API (live 200), database đang nhận kết nối (healthy), mật khẩu đúng (không phải 28P01). Mã `42P01` nghĩa là **bảng chưa có**: migration chưa chạy, hoặc chạy vào database khác. Kiểm: `docker compose run --rm migrate` và đọc mã thoát. Nếu lỗi là `42501: permission denied for table Products` thì bảng có nhưng `ondo_app` không có quyền: xem `init-db.sh` đã chạy chưa ([[PostgreSQL role và quyền]]).

> [!csharp] So với cách bạn quen
> | Laptop / Render | VPS |
> |---|---|
> | `appsettings.Development.json` có mật khẩu | Biến môi trường từ `.env` quyền 600, ngoài Git |
> | Render tự cho biết HTTPS | `UseForwardedHeaders` + `KnownProxies` |
> | Health check path trên dashboard | `/health/live`, `/health/ready` bạn tự viết |
> | `EnsureCreated()` cho nhanh | Migration là bước deploy riêng |

## Phần 7. Gửi email từ VPS

Dự án mẫu **không** gửi email. Ondo-Shop thật gửi mã OTP qua SMTP cổng 587, và đây là chỗ hay hỏng khi lên VPS, nên đọc để biết. Không có bài tập riêng.

**1. Nhà cung cấp VPS có thể chặn cổng gửi mail** **[Chính thức]**, kiểm tra trước khi chọn VPS:

| Nhà cung cấp | Chặn mặc định | Ghi chú |
|---|---|---|
| [DigitalOcean](https://docs.digitalocean.com/support/why-is-smtp-blocked/) | 25, **465 và 587** | Khuyên gửi qua **HTTP API** của dịch vụ email |
| [Hetzner Cloud](https://docs.hetzner.com/cloud/servers/faq/) | 25 và 465 | 587 dùng được; mở 25/465 phải xin sau khi đủ điều kiện |
| [Vultr](https://docs.vultr.com/support/products/compute/why-is-smtp-blocked) | 25 | 465/587 dùng được |
| [AWS EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-resource-limits.html) | 25 | Có thể xin gỡ |

Cổng **587** là cổng nộp thư cho ứng dụng (submission, [RFC 6409](https://www.rfc-editor.org/info/rfc6409)); **465** là TLS ngay từ đầu ([RFC 8314](https://www.rfc-editor.org/info/rfc8314)). App **không** cần cổng 25: cổng đó dành cho máy chủ mail nói chuyện với nhau.

Kiểm tra nhanh từ VPS: `nc -vz -w 5 smtp.TEN_DICH_VU 587`. Không kết nối được thì app sẽ treo hoặc lỗi khi gửi OTP, dù mọi thứ khác đều xanh.

**2. Dùng dịch vụ gửi email thay cho hộp thư cá nhân** **[Đề xuất]**. Gửi OTP bằng tài khoản Gmail cá nhân và mật khẩu ứng dụng chạy được khi thử, nhưng: dễ bị giới hạn số thư, một lần lộ mật khẩu là lộ cả hộp thư, và thư đi từ `@gmail.com` chứ không phải tên miền của shop. Dịch vụ gửi email giao dịch cho bạn API key riêng (thu hồi được), gửi được qua SMTP 587 **hoặc** HTTP API (vượt được việc chặn cổng), và có thống kê thư bị trả về.

**3. Ba bản ghi DNS để thư không vào spam.** Khi gửi bằng tên miền của mình (`no-reply@shop.TEN_MIEN`):

| Bản ghi | Trả lời câu hỏi | Nguồn |
|---|---|---|
| **SPF** (TXT) | Máy nào được phép gửi thư nhân danh tên miền này? | [RFC 7208](https://www.rfc-editor.org/info/rfc7208) |
| **DKIM** (TXT chứa public key) | Thư này có đúng do tên miền đó ký, không bị sửa trên đường? | [RFC 6376](https://www.rfc-editor.org/info/rfc6376) |
| **DMARC** (TXT `_dmarc`) | Thư không qua SPF/DKIM thì người nhận nên làm gì (none/quarantine/reject)? | [RFC 9989](https://www.rfc-editor.org/info/rfc9989) (thay RFC 7489 từ 05/2026) |

Gmail yêu cầu **mọi** người gửi có SPF **hoặc** DKIM và gửi qua TLS; người gửi trên 5.000 thư/ngày phải có cả hai cùng DMARC **[Chính thức]** ([Google sender guidelines](https://support.google.com/a/answer/81126)). Dịch vụ gửi email sẽ đưa sẵn giá trị các bản ghi; việc của bạn là thêm vào DNS ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]) và bấm "verify".

> [!tip] Kiểm tra cuối (khi dự án của bạn có gửi email)
> Đăng ký một tài khoản thử trên production, nhận OTP vào Gmail, mở **Show original**: ba dòng SPF, DKIM, DMARC đều phải là `PASS`.

## Tóm tắt nhớ nhanh

- Lập hợp đồng chạy bằng bằng chứng trong code: cổng, tên cấu hình, dịch vụ ngoài, kết nối dài, trạng thái cần giữ.
- FE production gọi `/api/...` cùng origin; `VITE_*` cố định lúc build và công khai.
- Tên biến phải khớp đúng khóa code đọc (`PostgresSql`).
- `AllowedHosts` gồm tên miền **và** `localhost;127.0.0.1` để lệnh kiểm tra trên VPS không bị 400.
- Sửa CORS, cookie, role đăng ký, Swagger, kiểm quyền ở server trước khi công khai.
- `UseForwardedHeaders` + `KnownProxies` = IP mà API **nhìn thấy** (lab `172.30.71.10`, VPS gateway `172.30.70.1`); không tin mọi nguồn.
- Live ≠ ready. Ready kiểm schema + quyền; nguyên nhân 503 nằm trong log (`Readiness failed: ...`); request nghiệp vụ là bằng chứng cuối.
- Email: kiểm tra VPS có chặn 587 không; dùng dịch vụ gửi email; SPF + DKIM + DMARC.

## Nguồn chính nên đọc
- [Configure ASP.NET Core to work with proxy servers and load balancers](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer): đọc phần *Forwarded Headers Middleware options* và *Troubleshoot*.
- [Health checks in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks): phần *Separate readiness and liveness probes*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: mở `Program.cs` của dự án mẫu, chỉ ra từng dòng mà bài nhắc tới và nói vì sao thứ tự của chúng quan trọng. Chạy lại phép thử Host lạ (400) và cookie sau proxy ở phần thực hành.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Đặt `VITE_API_ORIGIN=/api` khi build production. Request sản phẩm sẽ đi đâu?
> - A. `/api/v1/product`, đúng như mong muốn
> - B. `/api/api/v1/product`, bị lặp tiền tố
> - C. `http://localhost:5000/api/v1/product`
> - D. `/v1/product`, vì Vite tự bỏ `/api`
>
> > [!success]- Đáp án: B
> > Service đã có `/api/v1/...`. Biến origin phải rỗng cho cùng origin, không phải `/api`.

> [!question] 2. Bạn đổi `VITE_API_ORIGIN` trong `.env` trên VPS rồi tạo lại container Nginx. Frontend có gọi địa chỉ mới không?
> - A. Có, Nginx truyền biến mới cho frontend
> - B. Có, nhưng chỉ sau khi xóa cache trình duyệt
> - C. Có, vì Vite đọc lại biến ở mỗi lần tải trang
> - D. Không, giá trị đã nằm trong bundle lúc build
>
> > [!success]- Đáp án: D
> > Vite thay giá trị vào JavaScript khi build. Muốn đổi phải build lại frontend.

> [!question] 3. Sau Nginx, giới hạn "5 lần đăng nhập mỗi phút mỗi IP" chặn **tất cả** người dùng cùng lúc. Nguyên nhân khả dĩ nhất?
> - A. API thấy mọi request đến từ IP của proxy
> - B. PostgreSQL đang khóa bảng lưu số request
> - C. Firewall UFW đang chặn bớt cổng 443
> - D. Khóa mã hóa cookie bị đổi nên ai cũng bị từ chối
>
> > [!success]- Đáp án: A
> > Chưa cấu hình forwarded headers (hoặc `KnownProxy` sai IP) nên mọi người dùng chung một "IP" và chung một hạn mức. Log API cho thấy ngay: mọi dòng đều `from 172.30.70.1`.

> [!question] 4. `/health/live` trả 200, `/health/ready` trả 503. Nên kiểm tra gì trước?
> - A. Bản ghi DNS của tên miền
> - B. Chứng chỉ HTTPS trên Nginx
> - C. Kết nối, schema và quyền DB
> - D. Phiên bản Node trên VPS
>
> > [!success]- Đáp án: C
> > Request đã tới API (live 200). Ready lỗi nghĩa là phụ thuộc database có vấn đề: connection string, migration, quyền `ondo_app`. Đọc dòng `Readiness failed` trong `docker compose logs api` để biết cái nào.

> [!question] 5. Trên VPS, `AllowedHosts` chỉ có `shop.example.com`. Bạn chạy `curl -fsS http://127.0.0.1:8080/health/ready` trên VPS. Kết quả?
> - A. 200, vì lệnh chạy ngay trên chính VPS
> - B. 503, vì database chưa sẵn sàng phục vụ
> - C. 400, vì `Host: 127.0.0.1` không được phép
> - D. 502, vì không đi qua Nginx của VPS
>
> > [!success]- Đáp án: C
> > `curl` gửi `Host: 127.0.0.1`; ASP.NET Core trả 400 trước khi tới endpoint. Vì vậy `.env` mẫu đặt `shop.example.com;localhost;127.0.0.1`. D sai: gọi thẳng cổng 8080 thì không có Nginx nào để trả 502.

> [!question] 6. Vì sao đăng ký công khai không được nhận trường `role` từ client?
> - A. Vì JSON không hỗ trợ trường tên `role`
> - B. Vì client có thể tự xin quyền Admin
> - C. Vì role làm cookie dài quá giới hạn
> - D. Vì PostgreSQL không lưu được kiểu enum
>
> > [!success]- Đáp án: B
> > Server không được tin dữ liệu phân quyền do client gửi. Đăng ký công khai chỉ tạo khách hàng thường; admin đầu tiên tạo bằng lệnh `--bootstrap-admin` ([[Bài 8 - Database, migration và seed|Bài 8]]).

## Thực hành

Mọi lệnh chạy ở **máy cá nhân · PowerShell**, trong thư mục `ondo-shop-mau`, lab của Lab 1 đang chạy.

### Bài tập 1: Bảng hợp đồng chạy cho dự án của bạn
Lấy dự án .NET của chính bạn (hoặc Ondo-Shop thật nếu có). Tự điền bảng ở Phần 1, mỗi dòng ghi **bằng chứng** dạng `TenFile.cs:dòng`. Đánh dấu dòng nào khác dự án mẫu. Chưa có dự án riêng: điền bảng cho dự án mẫu mà không nhìn bài, rồi đối chiếu.

### Bài tập 2: Host lạ bị chặn
```powershell
curl.exe -s -o NUL -w "%{http_code}`n" -H "Host: evil.example" http://127.0.0.1:8080/api/v1/version
curl.exe -s -o NUL -w "%{http_code}`n" http://127.0.0.1:8080/api/v1/version
```

> [!success]- Kết quả [Đã chạy]
> Dòng đầu `400`, dòng sau `200`. Đọc `AllowedHosts` trong `compose.yaml` để giải thích.

### Bài tập 3: Ai được tin `X-Forwarded-For`
Gửi cùng một header giả hai lần: một lần thẳng vào API, một lần qua proxy, rồi đọc log.

```powershell
curl.exe -s -o NUL -H "X-Forwarded-For: 1.2.3.4" http://127.0.0.1:8080/api/v1/version
curl.exe -s -o NUL -H "X-Forwarded-For: 1.2.3.4" http://localhost:8000/api/v1/version
docker compose logs api --tail 2
```

> [!success]- Kết quả [Đã chạy] và cách đọc
> ```text
> rid=0HNQQBRA6VVTB:00000001 GET /api/v1/version -> 200 in 5 ms from ::ffff:172.30.71.1 (http)
> rid=6b50afe9ad8763ac418c6172d586d28a GET /api/v1/version -> 200 in 0 ms from 172.30.71.1 (http)
> ```
> **Không dòng nào là `1.2.3.4`**, và đó là kết quả đúng:
> - Lần 1 gọi thẳng: kết nối đến từ gateway Docker (Docker Desktop chuyển cổng vào), không phải `172.30.71.10` nên header bị **bỏ qua**. Khách không giả được IP.
> - Lần 2 qua proxy: Nginx dùng `$proxy_add_x_forwarded_for`, tức **nối** IP nó thấy vào sau chuỗi khách gửi: `1.2.3.4, 172.30.71.1`. API tin đúng một chặng cuối (`ForwardLimit = 1`) nên lấy `172.30.71.1`, là IP thật mà proxy thấy. Giá trị giả nằm ở chặng trước, không được tin.
> - `::ffff:172.30.71.1` và `172.30.71.1` là **cùng một địa chỉ**, chỉ khác cách viết. Kestrel nghe cả IPv4 lẫn IPv6 trên một cổng; kết nối IPv4 đi vào được ghi theo dạng IPv6 "bọc" IPv4 (IPv4-mapped): `::ffff:` + địa chỉ IPv4. Lần 2, giá trị lấy từ header `X-Forwarded-For` là chữ thuần nên in dạng IPv4. Khi đọc log hay so IP, bỏ phần `::ffff:` đi.
> - Lần 2 có `rid` dạng 32 ký tự hex: do Nginx tạo (`$request_id`); lần 1 không qua Nginx nên API tự tạo. Đây là cách nối log Nginx với log API ở [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]].
> - Cả hai đều `(http)` vì lab không có HTTPS. Trên VPS, dòng qua Nginx sẽ là `(https)` và IP thật của khách.

### Bài tập 4: Ba endpoint khi database dừng, và lần từ mã lỗi về log
**Đoán trước** mã của từng dòng, ghi ra giấy, rồi chạy:

```powershell
# Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau, lab đang chạy
docker compose stop db
curl.exe -s -w " %{http_code}`n" http://127.0.0.1:8080/health/live
curl.exe -s -w " %{http_code}`n" http://127.0.0.1:8080/health/ready
curl.exe -s -i http://localhost:8000/api/v1/product          # qua proxy, đúng đường khách đi
```

Chép mã `requestId` trong phản hồi cuối, rồi tìm nó trong log, như khi khách gửi mã cho bạn:

```powershell
docker compose logs api --since 5m | Select-String 'MA_VUA_CHEP'
docker compose logs api --since 5m | Select-String 'Readiness failed'
docker compose start db
docker compose up -d --wait db
curl.exe -s http://127.0.0.1:8080/health/ready
```

> [!success]- Kết quả [Đã chạy 16/12/2026]
> | Gọi | Kết quả |
> |---|---|
> | live | `{"status":"live"} 200` |
> | ready | `{"status":"not ready"} 503` |
> | sản phẩm | `HTTP/1.1 500`, header `X-Request-ID: 1b051571...`, thân `{"success":false,"message":"Máy chủ gặp lỗi...","requestId":"1b051571..."}` (chờ khoảng 4 giây) |
>
> Tìm theo mã ra ba dòng: `rid=1b051571... unhandled InvalidOperationException: Name or service not known`, một dòng `ExceptionHandlerMiddleware ... An unhandled exception` kèm stack trace dài, và `rid=1b051571... GET /api/v1/product -> 500 in 4029 ms`. `Readiness failed:` cho `Name or service not known` (container `db` dừng thì tên `db` biến khỏi DNS nội bộ của Docker), hoặc ở lần gọi đầu tiên ngay sau khi dừng là `57P01: terminating connection due to administrator command` (kết nối cũ bị PostgreSQL đóng khi tắt). Bật lại: `{"status":"ready"}`.
>
> Ba mã khác nhau cho cùng một nguyên nhân: xem "Cùng một lỗi database, vì sao khách nhận `500` còn `ready` nhận `503`?" ở Phần 6. Bài học vận hành: theo dõi **request nghiệp vụ** (`/api/v1/product`), không chỉ `live` ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]).

### Bài tập 5: Bundle không còn `localhost`
```powershell
docker run --rm --entrypoint sh ondo-shop-web:lab -c "grep -c localhost /usr/share/nginx/html/assets/*.js || true"
```

> [!success]- Kết quả [Đã chạy]
> `0`: file JavaScript đã build không chứa chữ `localhost`. Làm lại với dự án React/Vue của bạn: `npm run build` rồi tìm trong thư mục `dist`.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Lập được bảng hợp đồng chạy có bằng chứng cho một dự án.
> - [ ] Bundle frontend không còn `localhost`.
> - [ ] Giải thích được vì sao Bài tập 3 không ra `1.2.3.4`, và `KnownProxy` trên VPS là IP nào.
> - [ ] Khi DB dừng, đoán đúng mã của live, ready và `/api/v1/product`, giải thích được vì sao khác nhau, và từ `requestId` tìm ra đúng dòng log.
> - [ ] Tên mọi biến môi trường khớp khóa code đọc.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** hợp đồng chạy có bằng chứng; frontend gọi `/api` cùng origin; `AllowedHosts`; forwarded headers và `KnownProxy`; live khác ready.
> - **Giải thích được:** vì sao khi database dừng, `ready` trả `503` mà `/api/v1/product` trả `500`.
> - **Làm được:** đo ba endpoint khi database tắt, rồi từ `requestId` tìm ra đúng dòng log (Bài tập 4).
> - **Sửa được:** API lỗi `28P01` (sai mật khẩu database); frontend gọi `localhost` (ca 9), deploy lại là mất phiên (ca 10), database chết mà `live` vẫn 200 (ca 23) ở [[Diễn tập sự cố và tự đánh giá - Chặng 3|Diễn tập Chặng 3]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** bảng hợp đồng chạy cho dự án của bạn có bằng chứng `TenFile.cs:dòng` ở mọi dòng.

## Liên quan
- Bài trước: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] · Tiếp theo: [[Bài 8 - Database, migration và seed]]
- Khái niệm: [[Biến môi trường và secret]] · [[Forwarded headers]] · [[Liveness và readiness]] · [[Origin và CORS]]
- [[00 - Mục lục]]
