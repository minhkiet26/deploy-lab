using System.Diagnostics;
using System.Net;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;
using MySystem.API.Features;
using MySystem.API.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ---------- Log: một dòng mỗi sự kiện, có giờ UTC và request id ----------
builder.Logging.ClearProviders();
builder.Logging.AddSimpleConsole(o =>
{
    o.SingleLine = true;
    o.IncludeScopes = false;
    o.UseUtcTimestamp = true;
    o.TimestampFormat = "yyyy-MM-ddTHH:mm:ssZ ";
});

// ---------- Database: tên khóa phải khớp biến ConnectionStrings__PostgresSql ----------
var connectionString = cfg.GetConnectionString("PostgresSql");
if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException("Missing ConnectionStrings__PostgresSql.");
// Npgsql mặc định thử mã hóa Kerberos (GSS) và in lỗi "libgssapi_krb5.so.2" trong image .NET tối giản.
// Shop không dùng Kerberos nên tắt hẳn, trừ khi connection string tự ghi khác.
var csb = new Npgsql.NpgsqlConnectionStringBuilder(connectionString);
if (!connectionString.Contains("GSS Encryption Mode", StringComparison.OrdinalIgnoreCase))
    csb.GssEncryptionMode = Npgsql.GssEncryptionMode.Disable;
builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(csb.ConnectionString));

// ---------- Data Protection: khóa mã hóa cookie đăng nhập ----------
// Không lưu ra volume thì mỗi lần tạo lại container (mỗi lần deploy) khóa mới được sinh ra
// và mọi người đang đăng nhập bị đăng xuất.
var dataProtection = builder.Services.AddDataProtection().SetApplicationName("ondo-shop");
var keysDirectory = cfg["DataProtection:KeysDirectory"];
if (!string.IsNullOrWhiteSpace(keysDirectory))
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysDirectory));

// ---------- Đăng nhập bằng cookie ----------
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "ondo_auth";
        o.Cookie.HttpOnly = true;                       // JavaScript không đọc được cookie
        o.Cookie.SameSite = SameSiteMode.Lax;           // trang web lạ không gửi kèm cookie khi POST
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;                // production: cookie chỉ đi qua HTTPS
        o.ExpireTimeSpan = TimeSpan.FromHours(8);
        o.SlidingExpiration = true;
        // API trả 401/403, không chuyển hướng sang trang đăng nhập như web MVC.
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
    });
builder.Services.AddAuthorizationBuilder().AddPolicy("Admin", p => p.RequireRole(Roles.Admin));

// ---------- Tin đúng một proxy (Nginx) ----------
// Không khai báo thì API thấy mọi request đến từ IP của proxy, qua http.
var knownProxy = cfg["ReverseProxy:KnownProxy"];
if (!string.IsNullOrWhiteSpace(knownProxy))
{
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.ForwardLimit = 1;
        o.KnownProxies.Add(IPAddress.Parse(knownProxy));
    });
}

// ---------- Giới hạn tần suất ----------
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // Đăng nhập: 5 lần mỗi phút mỗi IP, chống dò mật khẩu.
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        "ip:" + (ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown"),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
    // AI: theo tài khoản nếu đã đăng nhập (tên khác rỗng), không thì theo IP.
    o.AddPolicy("ai", ctx =>
    {
        var name = ctx.User.Identity?.IsAuthenticated == true ? ctx.User.Identity.Name : null;
        var key = !string.IsNullOrWhiteSpace(name)
            ? "user:" + name
            : "ip:" + (ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown");
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = cfg.GetValue("Ai:RequestsPerMinute", 10),
            Window = TimeSpan.FromMinutes(1),
        });
    });
});

// ---------- AI (tùy chọn) ----------
builder.Services.AddHttpClient("ollama", c =>
{
    c.BaseAddress = new Uri(cfg["Ollama:BaseUrl"] ?? "http://ollama:11434");
    c.Timeout = TimeSpan.FromSeconds(cfg.GetValue("Ollama:TimeoutSeconds", 60));
});
builder.Services.AddHttpClient("groq", c =>
{
    c.BaseAddress = new Uri("https://api.groq.com/openai/v1/");
    c.Timeout = TimeSpan.FromSeconds(30);
});
builder.Services.AddScoped<AiService>();

var app = builder.Build();

// ---------- Chế độ chạy một lần (cùng image, khác tham số) ----------
if (args.Contains("--migrate", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.MigrateAsync(app);
if (args.Contains("--bootstrap-admin", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.BootstrapAdminAsync(app);
if (args.Contains("--seed-demo", StringComparer.OrdinalIgnoreCase))
    return await StartupCommands.SeedDemoAsync(app);

var release = cfg["Deployment:Release"] ?? "dev";

// Thứ tự middleware quan trọng: forwarded headers TRƯỚC mọi thứ đọc IP/scheme.
app.UseForwardedHeaders();

// Request id: Nginx gửi X-Request-ID, API ghi cùng id vào log để nối hai log với nhau.
app.Use(async (ctx, next) =>
{
    var incoming = ctx.Request.Headers["X-Request-ID"].ToString();
    if (incoming.Length is > 0 and <= 64) ctx.TraceIdentifier = incoming;
    ctx.Response.Headers["X-Request-ID"] = ctx.TraceIdentifier;
    ctx.Response.Headers["X-App-Version"] = release;

    var log = ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Request");
    var sw = Stopwatch.StartNew();
    var crashed = false;
    try
    {
        await next();
    }
    catch
    {
        crashed = true;   // lỗi lọt qua cả exception handler bên dưới (hiếm): vẫn phải có dòng log
        throw;
    }
    finally
    {
        // finally: request lỗi cũng có đúng một dòng "rid=... -> 500", để tìm được bằng mã khách gửi.
        var status = crashed && !ctx.Response.HasStarted ? StatusCodes.Status500InternalServerError : ctx.Response.StatusCode;
        var level = ctx.Request.Path.StartsWithSegments("/health") && status < 500 ? LogLevel.Debug : LogLevel.Information;
        log.Log(level, "rid={RequestId} {Method} {Path} -> {Status} in {Ms} ms from {Ip} ({Scheme})",
            ctx.TraceIdentifier, ctx.Request.Method, ctx.Request.Path, status, sw.ElapsedMilliseconds,
            ctx.Connection.RemoteIpAddress, ctx.Request.Scheme);
    }
});

// Lỗi không ai bắt (ví dụ mất database giữa lúc đọc sản phẩm): trả JSON 500 có mã request,
// thay vì một trang 500 rỗng. Chi tiết lỗi chỉ nằm trong log; khách chỉ thấy mã để báo lại.
app.UseExceptionHandler(errorApp => errorApp.Run(async ctx =>
{
    var error = ctx.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Request")
        .LogError("rid={RequestId} unhandled {Type}: {Error}", ctx.TraceIdentifier,
            error?.GetType().Name, error?.GetBaseException().Message);
    // Exception handler xóa header cũ trước khi gọi tới đây, nên gắn lại.
    ctx.Response.StatusCode = StatusCodes.Status500InternalServerError;
    ctx.Response.Headers["X-Request-ID"] = ctx.TraceIdentifier;
    ctx.Response.Headers["X-App-Version"] = release;
    await ctx.Response.WriteAsJsonAsync(new
    {
        success = false,
        message = "Máy chủ gặp lỗi. Khi báo lỗi, hãy gửi kèm mã requestId này.",
        requestId = ctx.TraceIdentifier,
    });
}));

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();   // sau Authentication để biết người gọi là ai

// ---------- Health ----------
// live: tiến trình còn trả lời. ready: database dùng được bằng đúng tài khoản của API.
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

app.MapGet("/api/v1/version", () => Results.Ok(new { success = true, data = new { release } }));
app.MapProducts();
app.MapAuth();
app.MapAi();

await app.RunAsync();
return 0;

public partial class Program;   // để test tích hợp (WebApplicationFactory) gọi được
