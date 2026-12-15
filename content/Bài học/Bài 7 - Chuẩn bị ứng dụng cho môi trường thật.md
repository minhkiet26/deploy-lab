---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 7: Chuẩn bị ứng dụng cho môi trường thật

> [!abstract] Mục tiêu bài
> Đọc source Ondo-Shop để lập **hợp đồng chạy** của ứng dụng: nó cần dịch vụ nào, đọc cấu hình tên gì, nghe cổng nào, kiểm tra sẵn sàng bằng request nào. Sửa những chỗ "chạy được trên laptop nhưng không được đưa lên Internet": URL `localhost` trong frontend, CORS mở toang, cookie không `Secure`, Swagger luôn bật, chưa tin đúng proxy, chưa có health endpoint.
> **Thời gian:** khoảng 80 phút · **Cần:** [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]], source Ondo-Shop

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Thứ tự an toàn để tắt đăng nhập SSH bằng mật khẩu là gì?
> 2. Deploy key khác khóa đăng nhập VPS ở những điểm nào?
> 3. Vì sao phải `ufw allow OpenSSH` trước `ufw enable`?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Các quan sát về source lấy từ bản đọc ngày 12/10/2026 trong tài liệu gốc của bạn; source có thể đã đổi. Đoạn C# dựa trên [Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer) và **chưa build lại** lúc soạn bài này.

## Vấn đề mở đầu

Ondo-Shop chạy hoàn hảo trên laptop. Đưa nguyên trạng lên VPS thì: trình duyệt của khách gọi `http://localhost:5000` (máy của khách!), Swagger mở cho cả thế giới, cookie token đi qua HTTP, ai cũng đăng ký được tài khoản Admin vì role lấy từ client, và rate limiter thấy mọi request đều từ một IP: IP của Nginx.

Không lỗi nào trong số này là lỗi Docker hay VPS. Đây là **cấu hình ứng dụng** phải được tách khỏi code và sửa trước khi lên mạng.

---

## Phần 1. Lập hợp đồng chạy từ source

```text
Ondo-Shop/
├── frontend/                 React + TS + Vite; build = tsc -b && vite build
│   └── src/api/axiosClient.ts   ← nơi cấu hình URL API
└── System/src/
    ├── MySystem.API/         HTTP, auth, middleware, Program.cs
    ├── MySystem.Service/     nghiệp vụ, email, chat, RAG
    └── MySystem.Repository/  AppDbContext, entities, migrations
```

Ba project .NET chạy **trong cùng một tiến trình** `MySystem.API.dll`: một container API, không phải ba.

| Câu hỏi | Ondo-Shop trả lời | Ảnh hưởng deploy |
|---|---|---|
| App nghe cổng nào? | 8080 (`ASPNETCORE_HTTP_PORTS`) | Nginx upstream `127.0.0.1:8080` |
| Connection string tên gì? | `ConnectionStrings:PostgresSql` | Biến `ConnectionStrings__PostgresSql` |
| DB có extension? | Lịch sử migration từng dùng `vector` | Image `pgvector/pgvector:pg17` |
| Dịch vụ ngoài? | SMTP (OTP, STARTTLS), Ollama/Groq (AI) | Credential, outbound 587, mạng nội bộ |
| Kết nối dài? | SignalR `/hubs/chat`, SSE `AskStream` | Nginx: WebSocket upgrade, tắt buffering |
| Cache? | `AddDistributedMemoryCache()` (RAM của API) | **Chưa** cần Redis dù có lớp tên `RedisCacheService` |

Cách lập bảng cho dự án bất kỳ: tìm `GetConnectionString`, `GetSection`, `IOptions`, `UseNpgsql`, client SMTP/HTTP trong source. Có package Redis chưa có nghĩa app cần Redis lúc khởi động: đọc luồng khởi tạo.

## Phần 2. Frontend: cùng origin, không `localhost`

```typescript
// frontend/src/api/axiosClient.ts
export const API_BASE_URL = (
  import.meta.env.VITE_API_ORIGIN
  ?? (import.meta.env.PROD ? '' : 'http://localhost:5000')
).replace(/\/+$/, '');
```

- Production build với giá trị rỗng → request đi `/api/v1/product`, trình duyệt ghép thành `https://shop.example.com/api/v1/product`. SignalR thành `/hubs/chat`.
- **Đừng đặt biến thành `/api`**: service đã có `/api/v1/...`, sẽ thành `/api/api/v1/...`.
- `VITE_*` nhúng vào JavaScript **lúc build** **[Chính thức]** ([Vite: Env and mode](https://vite.dev/guide/env-and-mode)). Đổi biến môi trường trên VPS **không** sửa được bundle đã build; phải build lại.

## Phần 3. Backend: cấu hình từ biến môi trường

| Biến | Dùng để | Bí mật? |
|---|---|---|
| `ConnectionStrings__PostgresSql` | Kết nối PostgreSQL | Có (mật khẩu) |
| `JwtOption__AccessTokenKey` | Ký và xác minh JWT | Có |
| `JwtOption__Issuer`, `__Audience` | Định danh token | Không |
| `MailOption__Host/Port/Mail/Password` | SMTP gửi OTP | Password có |
| `Cors__Origins__0` | Origin được phép | Không |
| `ReverseProxy__KnownProxy` | IP proxy được tin | Không |
| `Deployment__Release` | Ghi header `X-App-Version` | Không |

ASP.NET Core đổi `__` thành `:` khi đọc biến môi trường **[Chính thức]** ([Configuration in ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/)). JWT key phải **ổn định qua các lần deploy**: đổi key thì mọi token đang có mất hiệu lực.

## Phần 4. Danh sách sửa trước khi công khai

| Hiện trạng (bản đọc 12/10/2026) | Vì sao nguy hiểm | Sửa [Đề xuất] |
|---|---|---|
| FE hard-code `http://localhost:5000` | Khách gọi máy của chính họ | Cấu hình lúc build, production cùng origin |
| `EnsureCreated` + seed khi khởi động | Không có lịch sử migration; tạo tài khoản demo | Tách migration và bootstrap admin ([[Bài 8 - Database, migration và seed|Bài 8]]) |
| CORS cho mọi origin kèm credentials | Website lạ gọi API bằng cookie của khách | Khai báo đúng origin |
| Cookie token `Secure=false` | Cookie có thể đi qua HTTP | `Secure`, `HttpOnly`, `SameSite` phù hợp |
| Đăng ký nhận role từ client | Ai cũng tự xin role Admin | Đăng ký công khai chỉ tạo Customer |
| RAG endpoints / Hub chưa có auth | FE ẩn nút không phải bảo vệ server | `[Authorize]` ở server, danh tính lấy từ token |
| Swagger `Development \|\| true` | Lộ toàn bộ API ở production | Chỉ bật ở Development |
| Chưa có forwarded headers, health | Rate limit thấy IP proxy; không kiểm tra được DB | Phần 5 và 6 |

Danh sách này **không** phải một cuộc audit bảo mật đầy đủ; nó là mức tối thiểu trước khi có người dùng thật.

## Phần 5. Tin đúng proxy

Nginx chạy trên host, API trong container. Kết nối Nginx → API đi qua gateway của mạng Docker (ví dụ `172.30.70.1` nếu mạng Compose đặt subnet `172.30.70.0/24`). Mặc định ASP.NET Core chỉ tin proxy **loopback**, nên phải khai báo IP này **[Chính thức]** ([Forwarded Headers Middleware](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer)):

```csharp
using Microsoft.AspNetCore.HttpOverrides;
using System.Net;

var trustedProxy = builder.Configuration["ReverseProxy:KnownProxy"];
if (!string.IsNullOrWhiteSpace(trustedProxy))
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        options.KnownProxies.Add(IPAddress.Parse(trustedProxy));
    });
}

var app = builder.Build();
app.UseForwardedHeaders();   // trước mọi middleware đọc scheme/IP (auth, rate limiter, logging)
```

- Mặc định chỉ tin `::1` và `127.0.0.0/8`. `ForwardedHeaders` mặc định là `None`, nên phải gán rõ.
- **Tránh** biến `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`: nó **xóa** danh sách proxy tin cậy, tức tin mọi nguồn **[Chính thức]**.
- Trên .NET 10, `KnownNetworks` đã lỗi thời. Cần tin cả một dải thì dùng `KnownIPNetworks` với `System.Net.IPNetwork`.

Đừng "clear danh sách proxy cho chạy hết": như vậy khách tự gửi `X-Forwarded-For` để giả IP. Đổi sơ đồ mạng (thêm Cloudflare, load balancer) thì xác định lại proxy đáng tin.

## Phần 6. Health: live và ready

```csharp
app.MapGet("/health/live", () => Results.Ok()).AllowAnonymous();

app.MapGet("/health/ready", async (AppDbContext db, CancellationToken ct) =>
{
    try
    {
        _ = await db.Products.AnyAsync(ct);   // cần bảng tồn tại + quyền SELECT
        _ = await db.Users.AnyAsync(ct);
        return Results.Ok(new { status = "ready" });
    }
    catch
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
}).AllowAnonymous();
```

| Endpoint | Trả lời | Không chứng minh |
|---|---|---|
| `/health/live` | Pipeline còn đáp ứng | Database có dùng được không |
| `/health/ready` | Kết nối, schema, quyền đọc bằng **tài khoản thật của API** | SMTP, Ollama, đặt hàng có chạy không |

- Bảng trống vẫn ready: đang kiểm tra **schema và quyền**, không phải có dữ liệu.
- 503 không kèm exception hay connection string ra ngoài.
- Readiness **không** gửi email hay gọi thanh toán thật. Kiểm tra cuối cùng luôn là một request nghiệp vụ: `GET /api/v1/product` trả `success: true` và `data.items`.

> [!csharp] So với cách bạn quen
> | Laptop / Render | VPS |
> |---|---|
> | `appsettings.Development.json` có mật khẩu | Biến môi trường từ `.env` quyền 600, ngoài Git |
> | Render tự cho biết HTTPS | `UseForwardedHeaders` + `KnownProxies` |
> | Health check path trên dashboard | `/health/live`, `/health/ready` bạn tự viết |
> | `EnsureCreated()` cho nhanh | Migration là bước deploy riêng |

## Phần 7. Gửi email từ VPS

Phần này để hiểu, không có lab riêng. Ondo-Shop gửi OTP qua SMTP cổng 587 (STARTTLS), cấu hình bằng `MailOption__Host/Port/Mail/Password`. Trên laptop chạy được không có nghĩa là trên VPS chạy được.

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

> [!tip] Kiểm tra cuối
> Đăng ký một tài khoản thử trên production, nhận OTP vào Gmail, mở **Show original**: ba dòng SPF, DKIM, DMARC đều phải là `PASS`.
## Tóm tắt nhớ nhanh

- Lập hợp đồng chạy: cổng, tên cấu hình, dịch vụ ngoài, kết nối dài.
- FE production gọi `/api/...` cùng origin; `VITE_*` cố định lúc build và công khai.
- Tên biến phải khớp đúng khóa code đọc (`PostgresSql`).
- Sửa CORS, cookie, role đăng ký, Swagger, auth của Hub trước khi công khai.
- `UseForwardedHeaders` + `KnownProxies` đúng IP gateway; không tin mọi nguồn.
- Live ≠ ready. Ready kiểm schema + quyền; request nghiệp vụ là bằng chứng cuối.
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
> - A. Có, Nginx truyền biến mới cho React
> - B. Có, nhưng chỉ sau khi xóa cache trình duyệt
> - C. Có, vì Vite đọc lại biến ở mỗi lần tải trang
> - D. Không, giá trị đã nằm trong bundle lúc build
>
> > [!success]- Đáp án: D
> > Vite thay giá trị vào JavaScript khi build. Muốn đổi phải build lại frontend.

> [!question] 3. Sau Nginx, rate limiter theo IP chặn **tất cả** người dùng cùng lúc. Nguyên nhân khả dĩ nhất?
> - A. API thấy mọi request đến từ IP của proxy
> - B. PostgreSQL đang khóa bảng lưu số request
> - C. Firewall UFW đang chặn bớt cổng 443
> - D. JWT key bị đổi nên ai cũng bị từ chối
>
> > [!success]- Đáp án: A
> > Chưa cấu hình forwarded headers (hoặc chưa tin đúng proxy) nên mọi người dùng chung một "IP" và chung một hạn mức.

> [!question] 4. `/health/live` trả 200, `/health/ready` trả 503. Nên kiểm tra gì trước?
> - A. Bản ghi DNS của tên miền
> - B. Chứng chỉ HTTPS trên Nginx
> - C. Kết nối, schema và quyền DB
> - D. Phiên bản Node trên VPS
>
> > [!success]- Đáp án: C
> > Request đã tới API (live 200). Ready lỗi nghĩa là phụ thuộc database có vấn đề: connection string, migration, quyền `ondo_app`.

> [!question] 5. Vì sao đăng ký công khai không được nhận trường `role` từ client?
> - A. Vì JSON không hỗ trợ trường tên `role`
> - B. Vì client có thể tự xin quyền Admin
> - C. Vì role làm token JWT dài quá giới hạn
> - D. Vì PostgreSQL không lưu được kiểu enum
>
> > [!success]- Đáp án: B
> > Server không được tin dữ liệu phân quyền do client gửi. Đăng ký công khai chỉ tạo Customer.

## Thực hành

### Bài tập 1: Bảng hợp đồng chạy
Mở source Ondo-Shop hiện tại, tự điền lại bảng ở Phần 1 bằng bằng chứng (tên file + dòng). Ghi chỗ nào khác với bài (source có thể đã đổi từ 12/10/2026).

### Bài tập 2: Sửa trên nhánh riêng
```powershell
git switch -c hoc-vps
```
Thực hiện Phần 2, 5, 6 và các dòng trong Phần 4 mà source của bạn còn mắc. Sau đó:

```powershell
dotnet build System/MySystem.slnx -c Release
cd frontend; npm ci; npm run build; cd ..
```

> [!success]- Kết quả mong đợi
> Cả hai build thành công. Tìm trong `frontend/dist/assets/*.js` không còn chuỗi `localhost:5000`. `git diff` chỉ chứa thay đổi bạn hiểu.

### Bài tập 3: Thử health trên Lab 1
Build lại image, chạy bằng compose của [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]], gọi `/health/live` và `/health/ready`. Dừng `db` (`docker compose stop db`) rồi gọi lại.

> [!success]- Kết quả mong đợi
> Khi `db` dừng: live vẫn 200, ready 503. Bật lại `db`: ready trở về 200.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Bundle frontend không còn `localhost`.
> - [ ] Swagger tắt ở Production.
> - [ ] Có `/health/live` và `/health/ready`, hành vi đúng khi DB dừng.
> - [ ] Tên mọi biến môi trường khớp khóa code đọc.

## Liên quan
- Bài trước: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] · Tiếp theo: [[Bài 8 - Database, migration và seed]]
- Khái niệm: [[Biến môi trường và secret]] · [[Forwarded headers]] · [[Liveness và readiness]] · [[Origin và CORS]]
- [[00 - Mục lục]]
