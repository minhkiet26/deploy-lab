// Video bài giảng: Bài 7 - Chuẩn bị ứng dụng cho môi trường thật
// Khái niệm: Biến môi trường và secret, Forwarded headers, Liveness và readiness, Origin và CORS
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 7 - Chuẩn bị ứng dụng cho môi trường thật',
  scenes: [
    // ================================================================ 1
    {
      title: 'Chạy ngon trên laptop',
      html: `
${head('Chặng 3 · Bài 7', 'Chuẩn bị ứng dụng cho môi trường thật')}
${box(70, 160, 1140, 70, '💻 Ondo-Shop thật từng chạy hoàn hảo trên laptop → đưa <b>nguyên trạng</b> lên VPS thì…', { in: 0, tone: 'muted', style: 'font-size:21px' })}
${box(70, 255, 360, 165, '🏠 <b>Trình duyệt khách gọi</b><small><code>http://localhost:5000</code>, tức máy của <b>chính khách</b></small>', { in: 1, tone: 'red' })}
${box(460, 255, 360, 165, '📖 <b>Swagger mở</b><small>cho cả thế giới xem toàn bộ API</small>', { in: 1, tone: 'red' })}
${box(850, 255, 360, 165, '🍪 <b>Cookie token</b><small>có thể đi qua HTTP</small>', { in: 1, tone: 'red' })}
${box(70, 440, 560, 120, '👑 <b>Ai cũng tự đăng ký làm Admin</b><small>vì role lấy từ client</small>', { in: 2, tone: 'red' })}
${box(650, 440, 560, 120, '🚦 <b>Rate limiter thấy mọi khách cùng 1 IP</b><small>IP của Nginx</small>', { in: 2, tone: 'red' })}
${box(70, 580, 1140, 60, '🎯 Không lỗi nào là lỗi Docker hay VPS: đây là <b>cấu hình ứng dụng</b>', { in: 3, tone: 'teal', style: 'font-size:21px' })}`,
      say: [
        'Chào bạn. Ondo-Shop thật, bản trước khi được sửa, từng chạy hoàn hảo trên laptop. Giờ thử tưởng tượng đưa nguyên trạng nó lên VPS xem chuyện gì xảy ra.',
        'Trình duyệt của khách gọi localhost 5000, mà localhost với khách là máy của chính khách, chứ đâu phải server của bạn. Swagger mở cho cả thế giới xem. Cookie chứa token có thể đi qua HTTP không mã hóa.',
        'Tệ hơn: ai cũng tự đăng ký làm Admin được, vì role lấy từ dữ liệu client gửi lên. Và bộ giới hạn request thấy mọi khách đều cùng một IP, là IP của Nginx.',
        'Để ý: không lỗi nào là lỗi của Docker hay VPS cả. Đây là cấu hình ứng dụng, phải được tách khỏi code và sửa trước khi lên mạng. Dự án mẫu đã sửa sẵn tất cả. Bài này dạy bạn đọc những chỗ đã sửa và tự kiểm chứng, để làm được điều tương tự với dự án của mình.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Hợp đồng chạy',
      html: `
${head('Phần 1 · Đọc source', 'Lập “hợp đồng chạy” của ứng dụng')}
${code(50, 150, 470, [{ t: 'ondo-shop-mau/', in: 0 }, { t: '├── frontend/src/api.ts ' + c('Vite + TS'), in: 0 }, { t: '└── System/src/MySystem.API/', in: 0, hl: '1' }, { t: '    ├── Program.cs', in: 0 }, { t: '    ├── Infrastructure/StartupCommands.cs', in: 0 }, { t: '    ├── Features/ ' + c('Products, Auth, Ai'), in: 0 }, { t: '    └── Data/ ' + c('DbContext, Migrations'), in: 0 }], { title: 'cấu trúc dự án mẫu', size: 16 })}
${box(50, 435, 470, 95, '🧩 <b>Một</b> project .NET → <b>một</b> tiến trình <code>MySystem.API.dll</code> → <b>một</b> container API', { in: 1, tone: 'violet', style: 'font-size:18px' })}
${table(550, 150, 680, [['Câu hỏi', 'Ondo-Shop', 'Ảnh hưởng deploy'], ['Cổng?', '8080', 'Nginx → <code>127.0.0.1:8080</code>'], ['Tên chuỗi kết nối?', '<code>PostgresSql</code>', '<code>ConnectionStrings__PostgresSql</code>'], ['Extension DB?', 'không (<code>real[]</code>)', 'image <code>postgres:17</code>'], ['Dịch vụ ngoài?', 'Ollama, Groq (tùy chọn)', 'mạng nội bộ, Internet'], ['Kết nối dài?', 'SSE của AI', 'tắt buffering'], ['Trạng thái ngoài DB?', 'khóa cookie', 'volume <code>dpkeys</code>']], { in: 2, size: 15, rowIn: [2, 2, 3, 3, 4, 4] })}
${box(50, 545, 1180, 90, '🔍 Dự án bất kỳ: tìm <code>GetConnectionString</code>, <code>GetSection</code>, <code>IOptions</code>, <code>UseNpgsql</code> · có package Redis ≠ app cần Redis', { in: 5, tone: 'blue', style: 'font-size:19px' })}`,
      say: [
        'Việc đầu tiên là đọc source để lập một bản hợp đồng chạy: ứng dụng cần những gì để sống. Dự án mẫu có frontend Vite viết bằng TypeScript, và phía backend chỉ một project MySystem API.',
        'Project đó chạy thành một tiến trình, file MySystem API dll, nên cần đúng một container API. Ondo-Shop thật chia ba project API, Service, Repository, nhưng cả ba vẫn chạy chung một tiến trình, nên cũng chỉ một container.',
        'Bản hợp đồng trả lời mấy câu. App nghe cổng nào? 8080, nên Nginx chuyển vào cổng đó. Chuỗi kết nối tên gì? Đúng chữ PostgresSql, nên biến môi trường phải là ConnectionStrings hai gạch dưới PostgresSql, sai một chữ là app không tìm thấy.',
        'Database có cần extension không? Không. Vector của phần AI lưu trong cột real mảng bình thường, nên dùng image postgres mười bảy chuẩn. Dịch vụ ngoài thì có Ollama và Groq cho phần AI, cả hai đều tùy chọn.',
        'Kết nối dài có một chỗ: AI trả lời từng chữ qua SSE, nên Nginx phải tắt buffering cho đường đó. Còn trạng thái nằm ngoài database là khóa mã hóa cookie, nên cần volume dpkeys.',
        'Với dự án bất kỳ, cách lập bảng là tìm trong source mấy chữ như GetConnectionString, GetSection, IOptions. Và nhớ: thấy một lớp tên Redis chưa có nghĩa là app cần Redis. Ondo-Shop thật có lớp Redis Cache Service, nhưng Program cs lại đăng ký cache trong RAM. Phải đọc luồng khởi tạo.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Frontend: bỏ localhost',
      html: `
${head('Phần 2 · Frontend', 'Cùng origin, không localhost')}
${code(70, 150, 1140, [{ t: c('// nhúng vào JavaScript LÚC BUILD · production: để rỗng'), in: 0 }, { t: 'export const API_BASE = (', in: 0 }, { t: '  import.meta.env.VITE_API_ORIGIN <b>?? <span class="s">\'\'</span></b>', in: 0, hl: '0' }, { t: ").replace(/\\/+$/, '');", in: 0 }], { title: 'frontend/src/api.ts', size: 19 })}
${box(70, 362, 560, 140, '<b>✅ Production: chuỗi rỗng</b><small>request đi <code>/api/v1/product</code> → trình duyệt ghép thành <code>https://shop.example.com/api/v1/product</code></small>', { in: 1, tone: 'green' })}
${box(650, 362, 560, 140, '<b>❌ Đừng đặt biến thành /api</b><small>service đã có <code>/api/v1/…</code> → thành <code>/api/api/v1/…</code></small>', { in: 2, tone: 'red' })}
${box(70, 520, 1140, 115, '<b>🧁 VITE_* được “nướng” vào JavaScript lúc build</b><small style="font-size:19px">đổi biến môi trường trên VPS <b>không</b> sửa được bundle đã build → phải build lại · và nó <b>công khai</b>, ai cũng đọc được</small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Phần hai, frontend. Trong file api chấm ts của dự án mẫu, địa chỉ API đọc từ biến VITE API ORIGIN, không có thì là chuỗi rỗng. Khi chạy npm run dev trên máy, Vite tự chuyển gạch chéo api sang cổng tám không tám không, nên code vẫn gọi gạch chéo api như production.',
        'Chuỗi rỗng nghĩa là request đi tới đường dẫn tương đối gạch chéo api gạch chéo v1 gạch chéo product. Trình duyệt tự ghép với tên miền đang mở, thành https shop chấm example chấm com. Cùng origin, không cần CORS, như bài 5.',
        'Một lỗi hay gặp: đặt biến thành gạch chéo api. Nhưng service trong code đã có sẵn gạch chéo api gạch chéo v1 rồi, nên thành api api, ra 404.',
        'Và điều quan trọng nhất: biến VITE được nướng thẳng vào JavaScript lúc build, như nướng bánh. Bánh ra lò rồi thì đổi công thức cũng không đổi được cái bánh. Đổi biến trên VPS là vô ích, phải build lại. Và vì nó nằm trong JavaScript gửi cho khách, ai cũng đọc được, nên đừng bao giờ để bí mật trong biến VITE.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Backend: cấu hình từ biến môi trường',
      html: `
${head('Phần 3 · Backend', 'Cấu hình từ biến môi trường')}
${table(70, 150, 1140, [['Biến', 'Dùng để', 'Bí mật?'], ['<code>ConnectionStrings__PostgresSql</code>', 'kết nối PostgreSQL', '🔒 có (mật khẩu)'], ['<code>AllowedHosts</code>', 'tên miền nhận trong header <code>Host</code>', 'không'], ['<code>ReverseProxy__KnownProxy</code>', 'IP proxy được tin', 'không'], ['<code>Deployment__Release</code>', 'header <code>X-App-Version</code>', 'không'], ['<code>DataProtection__KeysDirectory</code>', 'nơi lưu khóa cookie (<code>/keys</code>)', 'thư mục thì 🔒'], ['<code>Bootstrap__AdminEmail/Password</code>', 'tạo admin đầu tiên', '🔒 Password'], ['<code>Ai__Enabled</code>, <code>Groq__ApiKey</code>', 'trợ lý AI', '🔒 ApiKey']], { in: 1, size: 15 })}
${box(70, 545, 560, 95, '<b>__ → :</b><small>ASP.NET Core đổi hai gạch dưới thành dấu hai chấm khi đọc biến</small>', { in: 0, tone: 'blue' })}
${box(650, 545, 560, 95, '<b>🔑 Khóa cookie phải ổn định</b><small>volume <code>dpkeys</code> giữ khóa qua mỗi lần deploy · mất = mọi người phải đăng nhập lại</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Phần ba, backend. Nhắc lại từ bài 2: ASP.NET Core đọc biến môi trường và đổi hai dấu gạch dưới thành dấu hai chấm, tức là một tầng trong file appsettings.',
        'Đây là bảng biến của dự án mẫu. Chuỗi kết nối, mật khẩu admin đầu tiên, key Groq là bí mật. Còn AllowedHosts, IP proxy được tin, số phiên bản là cấu hình bình thường.',
        'AllowedHosts là danh sách tên miền app chấp nhận trong header Host. Đặt đúng tên miền, nhưng giữ thêm localhost và 127 chấm không chấm không chấm một, để lệnh curl kiểm tra ngay trên VPS không bị trả 400. Còn KnownProxy phải được truyền vào container qua compose. Chỉ ghi trong file env là chưa đủ, và thiếu thì không có lỗi nào hiện ra, API chỉ lặng lẽ thấy mọi khách cùng một IP.',
        'Một lưu ý: dự án mẫu giữ phiên đăng nhập bằng cookie, mã hóa bằng khóa Data Protection nằm trong volume dpkeys. Khóa đó phải giữ ổn định qua các lần deploy. Mất volume là toàn bộ khách bị đăng xuất.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Danh sách sửa trước khi công khai',
      html: `
${head('Phần 4 · Sửa trước khi mở cửa', '8 chỗ “được trên laptop, không được trên Internet”')}
${table(50, 145, 1180, [['Lỗi từng có', 'Vì sao nguy hiểm', 'Sửa'], ['FE hard-code <code>localhost:5000</code>', 'khách gọi máy của chính họ', 'cấu hình lúc build, cùng origin'], ['<code>EnsureCreated</code> + seed khi khởi động', 'không có lịch sử migration', 'tách migration (Bài 8)'], ['CORS mọi origin + credentials', 'web lạ gọi API bằng cookie của khách', 'khai báo đúng origin'], ['Cookie <code>Secure=false</code>', 'cookie đi qua HTTP', '<code>Secure</code>, <code>HttpOnly</code>, <code>SameSite</code>'], ['Đăng ký nhận role từ client', 'ai cũng xin được Admin', 'admin tạo bằng lệnh riêng'], ['Endpoint AI, chat không kiểm quyền', 'ẩn nút ≠ bảo vệ server', 'kiểm quyền ở server'], ['Swagger luôn bật', 'lộ toàn bộ API', 'chỉ bật ở Development'], ['Chưa có forwarded headers, health', 'rate limit thấy IP proxy', 'Phần 5 và 6']], { in: 0, size: 16, rowIn: [1, 1, 2, 2, 3, 3, 4, 4] })}
${text(50, 610, 'Đây là mức <b>tối thiểu</b> trước khi có người dùng thật, chưa phải audit bảo mật đầy đủ', { in: 5, size: 18, tone: 'muted', w: 1180, align: 'center' })}`,
      say: [
        'Phần bốn là những lỗi Ondo-Shop thật từng có, dự án mẫu đã sửa hết, bạn đối chiếu trong code. Hai dòng đầu: frontend hard code localhost, sửa như phần hai. Và EnsureCreated cùng seed chạy mỗi lần khởi động, không có lịch sử migration, còn tạo luôn tài khoản demo. Bài 8 mình tách riêng việc này.',
        'Kế tiếp: CORS cho phép mọi origin kèm cookie, nghĩa là một trang web lạ có thể gọi API bằng chính cookie đăng nhập của khách. Dự án mẫu chọn cùng origin nên không mở CORS gì cả. Cookie đang để Secure bằng false, nên có thể đi qua HTTP. Bật Secure, HttpOnly, và SameSite phù hợp.',
        'Đăng ký tài khoản nhận role từ client, ai cũng tự xin làm Admin được. Dự án mẫu không có đăng ký công khai, admin đầu tiên tạo bằng một lệnh riêng. Endpoint AI và chat từng không kiểm quyền. Frontend ẩn nút đi không phải là bảo vệ. Phải kiểm quyền ở server: trong dự án mẫu, reindex và sửa sản phẩm đòi quyền Admin.',
        'Swagger từng luôn bật, lộ toàn bộ API. Nếu dùng thì chỉ bật ở Development, dự án mẫu thì không cài. Và cuối cùng là forwarded headers với health check, hai phần tiếp theo.',
        'Nói cho rõ: đây chưa phải cuộc kiểm tra bảo mật đầy đủ. Đây là mức tối thiểu trước khi có người dùng thật.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Tin đúng proxy',
      html: `
${head('Phần 5 · Forwarded headers', 'Chỉ tin lễ tân đã khai báo')}
${box(50, 150, 280, 120, '🛎️ <b>Nginx trên host</b>', { in: 0, tone: 'violet' })}
${arrow(335, 210, 455, 210, { in: 0, label: '172.30.70.1', labelDy: -16 })}
${box(460, 150, 280, 120, '⚙️ <b>API trong container</b><small>chỉ tin loopback mặc định</small>', { in: 0, tone: 'teal' })}
${code(50, 290, 760, [{ t: 'var trustedProxy = builder.Configuration[<span class="s">"ReverseProxy:KnownProxy"</span>];', in: 1 }, { t: 'options.ForwardedHeaders = XForwardedFor | XForwardedProto;', in: 1, hl: '1' }, { t: 'options.ForwardLimit = 1;', in: 1 }, { t: 'options.KnownProxies.Add(IPAddress.Parse(trustedProxy));', in: 1, hl: '1' }, { t: '', in: 1 }, { t: 'app.UseForwardedHeaders(); ' + c('// trước auth, rate limiter, logging'), in: 2, hl: '2' }], { title: 'Program.cs', size: 16 })}
${box(840, 150, 390, 190, '<b>Mặc định tin</b><small><code>::1</code> và <code>127.0.0.0/8</code></small><small><code>ForwardedHeaders</code> mặc định <b>None</b> → phải gán rõ</small>', { in: 1, tone: 'blue' })}
${box(840, 360, 390, 170, '<b>❌ Tránh</b><small><code>ASPNETCORE_FORWARDEDHEADERS_ENABLED=true</code> xóa danh sách proxy tin cậy = <b>tin mọi nguồn</b></small>', { in: 3, tone: 'red' })}
${box(50, 555, 1180, 80, '🔁 Đổi sơ đồ mạng (thêm Cloudflare, load balancer) → xác định lại proxy đáng tin · .NET 10: dùng <code>KnownIPNetworks</code> cho cả dải', { in: 4, tone: 'amber', style: 'font-size:18px' })}`,
      say: [
        'Phần năm, nối tiếp chuyện tờ ghi chú ở bài 5. Nginx chạy trên host, API chạy trong container. Kết nối từ Nginx vào API đi qua gateway của mạng Docker, ví dụ 172 chấm 30 chấm 70 chấm 1. Mà mặc định ASP.NET Core chỉ tin proxy là chính máy nó, tức loopback.',
        'Nên mình khai báo: đọc IP proxy từ cấu hình, bật hai loại header X Forwarded For và X Forwarded Proto, vì mặc định là None, không bật gì cả. Giới hạn một lớp proxy, và thêm đúng IP đó vào danh sách tin cậy.',
        'Rồi gọi UseForwardedHeaders thật sớm, trước mọi middleware cần biết IP hay scheme, như xác thực, rate limiter, logging. Gọi muộn thì mấy middleware đó vẫn thấy IP của Nginx.',
        'Có một biến môi trường trông rất tiện là ASP NET CORE FORWARDED HEADERS ENABLED bằng true. Tránh nó. Nó xóa danh sách proxy tin cậy, tức là tin mọi nguồn, khách tự viết header giả để đổi IP được.',
        'Sau này nếu đổi sơ đồ mạng, thêm Cloudflare hay load balancer phía trước, thì phải xác định lại proxy nào đáng tin. Cần tin cả một dải trên .NET 10 thì dùng KnownIPNetworks.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Health: live và ready',
      html: `
${head('Phần 6 · Health', 'Còn thở ≠ sẵn sàng làm việc')}
${code(50, 150, 680, [{ t: 'app.MapGet(<span class="s">"/health/live"</span>, () => Results.Ok());', in: 0, hl: '0' }, { t: '', in: 1 }, { t: 'app.MapGet(<span class="s">"/health/ready"</span>, async (AppDbContext db, …) =>', in: 1, hl: '1' }, { t: '{', in: 1 }, { t: '  try { await db.Products.AnyAsync(ct);', in: 1 }, { t: '        await db.Users.AnyAsync(ct);', in: 1 }, { t: '        return Results.Ok(new { status = <span class="s">"ready"</span> }); }', in: 1 }, { t: '  catch { return Results.StatusCode(<b>503</b>); }', in: 2, hl: '2' }, { t: '});', in: 1 }], { title: 'Program.cs', size: 16 })}
${table(760, 150, 470, [['', 'Trả lời', 'Không chứng minh'], ['<b>live</b>', 'pipeline còn đáp ứng', 'DB dùng được'], ['<b>ready</b>', 'kết nối, schema, quyền đọc', 'SMTP, AI, đặt hàng']], { in: 0, size: 16, rowIn: [0, 1] })}
${box(760, 345, 470, 160, '<b>Bảng trống vẫn ready</b><small>kiểm <b>schema và quyền</b>, không kiểm có dữ liệu · 503 không kèm exception hay chuỗi kết nối</small>', { in: 3, tone: 'amber' })}
${box(50, 525, 1180, 110, '🧾 Bằng chứng cuối luôn là <b>request nghiệp vụ</b>: <code>GET /api/v1/product</code> trả <code>success: true</code> và <code>data.items</code> · readiness <b>không</b> gửi email hay gọi thanh toán thật', { in: 4, tone: 'green', style: 'font-size:19px' })}`,
      say: [
        'Phần sáu, health check. Bài 3 mình đã phân biệt running, healthy, ready. Giờ viết endpoint thật. Gạch chéo health gạch chéo live rất đơn giản: trả OK. Nó chỉ chứng minh pipeline còn đáp ứng, như người còn thở.',
        'Gạch chéo health gạch chéo ready thì thử truy vấn hai bảng Products và Users. Nó chứng minh kết nối được database, bảng tồn tại, và tài khoản thật của API có quyền đọc. Như người đã ngồi vào bàn làm việc.',
        'Lỗi thì trả 503, và chỉ 503 thôi. Không kèm exception hay chuỗi kết nối ra ngoài, kẻo lộ thông tin.',
        'Để ý: bảng trống vẫn là ready. Mình kiểm tra schema và quyền, không kiểm tra có dữ liệu hay không.',
        'Và ready cũng không chứng minh gửi email được hay AI trả lời được. Đừng gửi email thật trong health check. Bằng chứng cuối cùng luôn là một request nghiệp vụ thật: gọi danh sách sản phẩm, thấy success bằng true và có data items.',
      ],
    },
    // ================================================================ 7b
    {
      title: 'Ba endpoint khi DB tắt',
      html: `
${head('Phần 6 · Thử thật', 'Ba endpoint khi DB tắt')}
${term(50, 134, 1180, 332, [{ cmd: 'docker compose stop db', in: 0 }, { cmd: 'curl.exe -s -w " %{http_code}" http://127.0.0.1:8080/health/live', in: 1 }, { out: '{"status":"live"} 200', in: 1, tone: 'green' }, { cmd: 'curl.exe -s -w " %{http_code}" http://127.0.0.1:8080/health/ready', in: 2 }, { out: '{"status":"not ready"} 503', in: 2 }, { cmd: 'curl.exe -s -i http://localhost:8000/api/v1/product', in: 3 }, { out: 'HTTP/1.1 500 Internal Server Error', in: 3, tone: 'red' }, { out: 'X-Request-ID: 1b051571…', in: 3 }, { out: '{"success":false,"message":"Máy chủ gặp lỗi…","requestId":"1b051571…"}', in: 3, tone: 'red' }], { title: 'Máy cá nhân · PowerShell 7 · lab đang chạy' })}
${term(50, 476, 760, 164, [{ cmd: "docker compose logs api --since 5m | Select-String '1b051571'", in: 4 }, { out: 'rid=1b051571… unhandled InvalidOperationException', in: 4, tone: 'red' }, { out: 'rid=1b051571… GET /api/v1/product -&gt; 500 in 4029 ms', in: 4 }], { title: 'tra mã khách gửi' })}
${box(830, 476, 400, 164, '<b>Ba mã, một nguyên nhân</b><small>live: không đụng DB → 200</small><small>ready: code <b>tự bắt</b> lỗi → chọn 503</small><small>sản phẩm: không ai bắt → <code>UseExceptionHandler</code> → 500</small>', { in: 5, tone: 'amber' })}
${box(50, 650, 1180, 54, '🔔 live xanh <b>không báo động ai</b> · theo dõi request nghiệp vụ từ bên ngoài (Bài 15) · xong nhớ <code>docker compose up -d --wait db</code>', { in: 6, tone: 'violet', style: 'font-size:18px' })}`,
      say: [
        { t: 'Giờ thử thật trên lab để thấy live, ready và request nghiệp vụ khác nhau thế nào. Mình dừng container db, rồi gọi ba đường. Bạn đoán trước mã của từng đường nhé.', pause: 'DB đang dừng: đoán mã của /health/live, /health/ready và /api/v1/product.' },
        'Health live trả 200. Nó không đụng tới database, nên vẫn xanh.',
        'Health ready trả 503, not ready. Code ở đây tự bắt lỗi, và chọn trả 503, nghĩa là: tôi còn sống, nhưng chưa phục vụ được.',
        'Còn danh sách sản phẩm, gọi qua proxy đúng đường khách đi, trả 500. Code đọc sản phẩm không bắt lỗi, nên exception bay lên tới UseExceptionHandler. Thân phản hồi là JSON có mã requestId, và header X Request ID mang đúng mã đó.',
        'Khách gửi mã đó cho bạn. Bạn lọc log của api theo mã, ra đúng request ấy: một dòng exception cho biết nguyên nhân, và một dòng GET product, trả 500, mất khoảng bốn giây.',
        'Ba mã khác nhau cho cùng một nguyên nhân. Live không đụng database. Ready tự bắt lỗi nên chọn 503. Còn lỗi không ai bắt thì thành 500.',
        'Và nhớ: live xanh không báo động cho ai cả. Muốn biết khách đang gặp lỗi, phải có một dịch vụ bên ngoài gọi request nghiệp vụ, như danh sách sản phẩm, vài phút một lần. Bài 15 mình làm phần đó. Thử xong thì nhớ bật lại db.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Gửi email từ VPS',
      html: `
${head('Phần 7 · Email', 'Laptop gửi được ≠ VPS gửi được')}
${table(50, 150, 640, [['Nhà cung cấp', 'Chặn mặc định'], ['DigitalOcean', '25, <b>465 và 587</b>'], ['Hetzner Cloud', '25 và 465'], ['Vultr', '25'], ['AWS EC2', '25']], { in: 1, size: 18 })}
${term(50, 405, 640, 125, [{ cmd: 'nc -vz -w 5 smtp.TEN_DICH_VU 587', in: 2 }, { out: 'succeeded!  / hoặc timeout', in: 2, tone: 'muted' }], { title: 'VPS · Bash' })}
${box(720, 150, 510, 170, '<b>📮 Cổng nào?</b><small><b>587</b>: app nộp thư (STARTTLS) · <b>465</b>: TLS ngay từ đầu · <b>25</b>: máy chủ mail nói với nhau, app không cần</small>', { in: 1, tone: 'blue' })}
${box(720, 340, 510, 185, '<b>✉️ Dùng dịch vụ gửi email</b><small>thay Gmail cá nhân: API key riêng thu hồi được · gửi qua SMTP <b>hoặc HTTP API</b> (vượt chặn cổng)</small>', { in: 3, tone: 'green' })}
${box(50, 540, 1180, 95, '📛 Thư không vào spam: <b>SPF</b> (máy nào được gửi) · <b>DKIM</b> (chữ ký) · <b>DMARC</b> (không qua thì làm gì) → kiểm tra “Show original” đều <b>PASS</b>', { in: 4, tone: 'amber', style: 'font-size:19px' })}`,
      say: [
        'Phần bảy là để hiểu, không có bài lab riêng. Ondo-Shop gửi OTP qua SMTP cổng 587. Laptop gửi được không có nghĩa là VPS gửi được.',
        'Vì nhiều nhà cung cấp VPS chặn cổng gửi mail để chống spam. DigitalOcean chặn cả 25, 465 và 587. Hetzner chặn 25 và 465. Vultr và AWS chặn 25. Kiểm tra trước khi chọn VPS.',
        'Trên VPS, thử bằng lệnh nc tới cổng 587 của dịch vụ mail. Không kết nối được thì app sẽ treo hoặc lỗi lúc gửi OTP, dù mọi thứ khác đều xanh. Cổng 587 là cổng app nộp thư, 465 là TLS ngay từ đầu, còn 25 là cổng các máy chủ mail nói chuyện với nhau, app không cần.',
        'Lời khuyên: dùng một dịch vụ gửi email giao dịch thay cho Gmail cá nhân. Bạn có API key riêng thu hồi được, gửi được qua SMTP hoặc HTTP API, mà HTTP API thì vượt được việc chặn cổng.',
        'Và để thư không vào spam, thêm ba bản ghi DNS. SPF nói máy nào được gửi thư nhân danh tên miền. DKIM là chữ ký chứng minh thư không bị sửa. DMARC nói nếu thư không qua hai cái trên thì người nhận nên làm gì. Kiểm tra cuối: mở thư OTP trong Gmail, chọn Show original, ba dòng đều phải PASS.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Thử đoán: sửa ở đâu',
      html: `
${head('Đến lượt bạn', 'Triệu chứng này sửa ở đâu?')}
${table(70, 160, 1140, [['Triệu chứng trên production', 'Sửa ở đâu'], ['Console: request tới <code>http://localhost:5000/api/v1/product</code>', '<span data-in="1">🧁 biến build của frontend · build lại</span>'], ['Log API: mọi request đều từ <code>172.30.70.1</code>', '<span data-in="1">🛎️ <code>KnownProxies</code> + <code>UseForwardedHeaders</code></span>'], ['Request tới <code>/api/api/v1/product</code> → 404', '<span data-in="1">🧁 <code>VITE_API_ORIGIN</code> đặt nhầm thành <code>/api</code></span>'], ['Mỗi lần deploy, mọi người bị đăng xuất', '<span data-in="1">🔑 khóa cookie bị tạo mới: thiếu volume <code>dpkeys</code> → giữ cố định</span>'], ['<code>/health/live</code> 200 nhưng <code>/health/ready</code> 503', '<span data-in="1">🗄️ DB: kết nối, bảng, hay quyền của tài khoản API</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm triệu chứng trên production. Với mỗi cái, đoán xem phải sửa ở đâu.', pause: 'Đoán chỗ sửa cho 5 triệu chứng rồi xem tiếp.' },
        'Đáp án. Gọi localhost: sửa biến build của frontend, và nhớ build lại. Mọi request đều từ IP gateway: khai báo KnownProxies và gọi UseForwardedHeaders. Ra api api: biến VITE bị đặt nhầm thành gạch chéo api. Mỗi lần deploy là bị đăng xuất: khóa ký đang bị tạo mới. Với dự án mẫu là thiếu volume dpkeys, với dự án dùng JWT là key sinh mới mỗi lần. Giữ cố định nó. Còn live 200 mà ready 503: nhìn vào database, kết nối, bảng, hoặc quyền của tài khoản API.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '📋 Lập hợp đồng chạy: cổng, tên cấu hình, dịch vụ ngoài, kết nối dài'],
  [2, '🧁 FE production gọi <code>/api/…</code> cùng origin · <code>VITE_*</code> cố định lúc build và công khai'],
  [3, '🔤 Tên biến phải khớp đúng khóa code đọc (<code>PostgresSql</code>)'],
  [4, '🛠️ Sửa CORS, cookie, role đăng ký, Swagger, quyền ở server trước khi công khai'],
  [5, '🛎️ <code>UseForwardedHeaders</code> + <code>KnownProxies</code> đúng IP gateway'],
  [6, '❤️ live ≠ ready · request nghiệp vụ là bằng chứng cuối · email: kiểm 587, SPF/DKIM/DMARC'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → lập bảng hợp đồng chạy cho Ondo-Shop → <b>Bài 8:</b> database, migration và seed', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: lập hợp đồng chạy từ source: cổng, tên cấu hình, dịch vụ ngoài, kết nối dài.',
        'Hai: frontend production gọi gạch chéo api cùng origin. Biến VITE cố định lúc build và ai cũng đọc được.',
        'Ba: tên biến môi trường phải khớp đúng khóa mà code đọc.',
        'Bốn: sửa CORS, cookie, role đăng ký, Swagger, và kiểm quyền ở server trước khi mở cửa.',
        'Năm: UseForwardedHeaders cùng KnownProxies đúng IP gateway, không tin mọi nguồn.',
        'Sáu: live khác ready, request nghiệp vụ là bằng chứng cuối, và với email thì kiểm tra cổng 587 cùng ba bản ghi DNS. Bài sau mình nói về database, migration và seed.',
      ],
    },
  ],
};
