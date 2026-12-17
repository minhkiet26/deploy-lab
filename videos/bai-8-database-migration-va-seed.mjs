// Video bài giảng: Bài 8 - Database, migration và seed
// Khái niệm: Migration, Rollback, Liveness và readiness
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 8 - Database, migration và seed',
  scenes: [
    // ================================================================ 1
    {
      title: 'Ba việc bị trộn lúc khởi động',
      html: `
${head('Chặng 3 · Bài 8', 'Database, migration và seed')}
${code(70, 160, 560, [{ t: 'app khởi động', in: 0 }, { t: '  → EnsureCreated()', in: 0, hl: '1' }, { t: '  → seed admin/123456 + 2 sản phẩm demo', in: 0, hl: '1' }, { t: '  → app.Run()', in: 0 }], { title: 'Ondo-Shop thật, trước khi sửa', size: 19 })}
${box(660, 160, 550, 90, '📜 Không có lịch sử migration → không nâng cấp schema được', { in: 1, tone: 'red', style: 'font-size:19px' })}
${box(660, 265, 550, 90, '🔓 Tài khoản demo mật khẩu yếu nằm trên Internet', { in: 1, tone: 'red', style: 'font-size:19px' })}
${box(660, 370, 550, 90, '💣 API phục vụ HTTP cầm quyền <code>DROP TABLE</code>', { in: 1, tone: 'red', style: 'font-size:19px' })}
${box(70, 490, 360, 140, '🏗️ <b>Tạo schema</b><small>migration</small>', { in: 2, tone: 'blue' })}
${box(460, 490, 360, 140, '🌱 <b>Dữ liệu mẫu</b><small>seed</small>', { in: 2, tone: 'green' })}
${box(850, 490, 360, 140, '👑 <b>Admin đầu tiên</b><small>bootstrap</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Chào bạn. Bài này mở đầu bằng cách Ondo-Shop thật từng khởi động. Mỗi lần app chạy, nó gọi EnsureCreated để tạo bảng nếu chưa có, rồi seed một tài khoản admin mật khẩu 123456 cùng vài sản phẩm demo. Trên laptop thì quá tiện.',
        'Lên production thì ba vấn đề. Không có lịch sử migration, nên sau này không nâng cấp schema được. Tài khoản demo mật khẩu yếu nằm phơi trên Internet. Và API, cái đang phục vụ khách, lại cầm tài khoản có quyền xóa cả bảng.',
        'Gốc rễ là ba việc khác nhau bị trộn vào một chỗ: tạo schema, tức migration. Tạo dữ liệu mẫu, tức seed. Và tạo quản trị viên đầu tiên, gọi là bootstrap. Dự án mẫu đã tách chúng thành ba lệnh chạy một lần, bạn dùng cả ba ở Lab 1 rồi. Bài này giải thích vì sao tách như vậy.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Hai tài khoản database',
      html: `
${head('Phần 1 · Phân quyền', 'Chìa khóa tổng và chìa khóa phòng')}
${box(70, 160, 540, 230, '<span class="big">🗝️</span><b>postgres</b><small>khởi tạo · extension · <b>migration</b> · backup</small><small style="margin-top:6px"><b>quản trị</b> · <i>chìa khóa tổng của quản lý</i></small>', { in: 1, tone: 'amber' })}
${box(670, 160, 540, 230, '<span class="big">🔑</span><b>ondo_app</b><small>API phục vụ HTTP</small><small style="margin-top:6px"><code>SELECT/INSERT/UPDATE/DELETE</code> trên bảng · dùng sequence · <i>chìa khóa phòng của nhân viên</i></small>', { in: 2, tone: 'green' })}
${box(70, 420, 540, 210, '<b>💥 Lỡ bị SQL injection</b><small>kẻ tấn công chỉ có quyền của <code>ondo_app</code>: không xóa được bảng</small>', { in: 3, tone: 'blue' })}
${box(670, 420, 540, 210, '<b>⚠️ Chỉ SELECT là không đủ</b><small>Ondo-Shop có đăng ký, OTP, đơn hàng → <code>ondo_app</code> <b>cần quyền ghi</b> dữ liệu, chỉ không có quyền đổi cấu trúc</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Phần một: chia hai tài khoản database. Giống khách sạn: quản lý có chìa khóa tổng, nhân viên chỉ có chìa khóa những phòng cần làm.',
        'Tài khoản postgres là chìa khóa tổng. Dùng để khởi tạo, cài extension, chạy migration và backup. Không dùng nó cho API.',
        'Tài khoản ondo app là chìa của nhân viên, dành cho API. Nó được đọc, thêm, sửa, xóa dữ liệu trong bảng, và dùng sequence để sinh ID. Nhưng không được tạo hay xóa bảng.',
        'Lợi ích: lỡ API bị khai thác lỗi SQL injection, kẻ tấn công chỉ có quyền của ondo app, không xóa được bảng.',
        'Nhưng cũng đừng siết quá tay. Ondo-Shop có đăng ký, OTP, đặt hàng, nên ondo app phải có quyền ghi dữ liệu. Chỉ cho SELECT là app hỏng ngay. Cái mình cắt là quyền đổi cấu trúc, không phải quyền ghi.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Script init-db.sh',
      html: `
${head('Phần 1 · Tạo tài khoản', 'init-db.sh chạy một lần khi volume trống')}
${code(50, 150, 760, [
  { t: 'psql -v ON_ERROR_STOP=1 … -v app_pw="$APP_DB_PASSWORD" &lt;&lt;\'SQL\'', in: 0 },
  { t: "CREATE ROLE ondo_app LOGIN PASSWORD <b style=\"color:#fbbf24\">:'app_pw'</b>;", in: 0, hl: '2' },
  { t: 'GRANT CONNECT ON DATABASE ondo_shop TO ondo_app;', in: 0 },
  { t: 'GRANT USAGE ON SCHEMA public TO ondo_app;', in: 0 },
  { t: '<b>ALTER DEFAULT PRIVILEGES</b> FOR ROLE postgres IN SCHEMA public', in: 0, hl: '1' },
  { t: '  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ondo_app;', in: 0, hl: '1' },
  { t: '… GRANT USAGE, SELECT ON SEQUENCES TO ondo_app;', in: 0 },
  { t: 'SQL', in: 0 },
], { title: 'init-db.sh', size: 15 })}
${box(840, 150, 370, 170, '<b>📂 Bind mount vào</b><small><code>/docker-entrypoint-initdb.d/</code> · chỉ chạy khi volume <b>trống</b> (Bài 2)</small>', { in: 0, tone: 'blue' })}
${box(840, 340, 370, 160, '<b>⏭️ Default privileges</b><small>cấp quyền cho bảng mà postgres tạo <b>sau này</b> (bằng migration)</small>', { in: 1, tone: 'violet' })}
${box(50, 520, 1160, 110, "<b>💬 Vì sao <code>:'app_pw'</code> mà không ghép chuỗi?</b><small style=\"font-size:19px\">psql tự đặt dấu nháy đúng → mật khẩu có ký tự lạ vẫn ổn, tránh SQL injection · dùng <code>openssl rand -hex 32</code> càng ít rắc rối</small>", { in: 2, tone: 'amber' })}`,
      say: [
        'Tài khoản ondo app được tạo bằng script init db chấm sh. Bind mount nó vào thư mục docker entrypoint initdb chấm d của container Postgres. Như bài 2 đã nói: script này chỉ chạy một lần, khi volume còn trống.',
        'Dòng đáng chú ý là ALTER DEFAULT PRIVILEGES. Lúc script chạy, chưa có bảng nào cả, bảng sẽ do migration tạo sau. Dòng này nói: bảng nào postgres tạo sau này, tự động cấp quyền đọc ghi cho ondo app. Không có nó, migration tạo bảng xong, API vẫn bị từ chối quyền.',
        'Còn mật khẩu được truyền bằng hai chấm, nháy, app pw, nháy, thay vì ghép chuỗi. Psql tự đặt dấu nháy đúng, nên mật khẩu có ký tự đặc biệt vẫn ổn, và tránh luôn SQL injection từ chính biến môi trường. Dùng mật khẩu dạng hex sinh bằng openssl thì càng ít rắc rối.',
      ],
    },
    // ================================================================ 4
    {
      title: 'EnsureCreated khác migration',
      html: `
${head('Phần 2 · Hai cách tạo schema', 'Xây nhà một lần vs sổ ghi chép cải tạo')}
${table(70, 155, 1140, [['', '<code>EnsureCreated()</code>', 'Migrations'], ['Tạo schema', 'theo model hiện tại, một lần', 'theo từng bước có tên, có thứ tự'], ['Lịch sử', '<b>không</b> ghi <code>__EFMigrationsHistory</code>', 'ghi bước nào đã áp dụng'], ['Nâng cấp sau này', '❌ không làm được', '✅ áp các bước còn thiếu']], { in: 1, size: 19, rowIn: [1, 2, 2] })}
${box(70, 390, 560, 240, '<b>🚫 Đừng chồng MigrateAsync lên EnsureCreated</b><small>Microsoft: chuyển từ EnsureCreated sang migrations “không liền mạch” · cách đơn giản nhất: <b>xóa DB, tạo lại</b> bằng migrations</small>', { in: 3, tone: 'red' })}
${box(650, 390, 560, 240, '<b>🛣️ Đường chính của khóa này</b><small>DB VPS <b>mới</b>, chưa có dữ liệu → chạy migration từ đầu</small><small style="margin-top:6px">Có DB cũ với đơn hàng thật: backup, thử restore, so schema rồi mới làm baseline · <b>không</b> tự INSERT ID migration cho chạy xanh</small>', { in: 4, tone: 'green' })}`,
      say: [
        'Phần hai: EnsureCreated khác migration thế nào. Hình dung EnsureCreated là xây nhà một lần theo bản vẽ hiện tại. Còn migration là cuốn sổ ghi chép từng lần cải tạo: lần một thêm phòng, lần hai đổi cửa, có tên, có thứ tự.',
        'EnsureCreated tạo schema theo model hiện tại, nhưng không ghi gì vào bảng lịch sử EF Migrations History. Migration thì ghi lại bước nào đã áp dụng.',
        'Hệ quả: sau này model đổi, EnsureCreated không biết nâng cấp, vì nó thấy bảng có rồi là thôi. Migration thì áp đúng những bước còn thiếu.',
        'Một sai lầm hay gặp: giữ EnsureCreated rồi thêm MigrateAsync phía sau, coi như đã chuyển xong. Microsoft nói việc chuyển này không liền mạch, và cách đơn giản nhất là xóa database rồi tạo lại bằng migrations.',
        'Khóa học này đi đường chính: database trên VPS là mới tinh, chưa có dữ liệu, nên chạy migration từ đầu. Nếu bạn đã có database cũ với đơn hàng thật, thì backup, thử restore, so schema thực tế, rồi mới thiết kế bước chuyển. Đừng tự chèn mọi ID migration vào bảng lịch sử chỉ để lệnh chạy xanh.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Migration là bước deploy riêng',
      html: `
${head('Phần 3 · Áp migration', 'Một bước riêng, trước API mới')}
${table(50, 150, 600, [['Cách', 'Khi nào'], ['SQL script <code>--idempotent</code>', 'cần người duyệt SQL'], ['Migration bundle', 'deploy tự động'], ['<code>Migrate()</code> lúc app khởi động', 'đơn giản, cân nhắc kỹ']], { in: 1, size: 17, rowIn: [1, 1, 2] })}
${box(50, 360, 600, 140, '<b>⚠️ Migrate() lúc khởi động</b><small>migration lỗi → app không lên · app phục vụ HTTP phải giữ quyền đổi cấu trúc</small>', { in: 2, tone: 'amber' })}
${code(680, 150, 550, [{ t: 'var app = builder.Build();', in: 3 }, { t: 'if (args.Contains(<span class="s">"--migrate"</span>, …))', in: 3, hl: '3' }, { t: '{', in: 3 }, { t: '  … GetRequiredService&lt;AppDbContext&gt;();', in: 3 }, { t: '  await db.Database.MigrateAsync();', in: 3, hl: '3' }, { t: '  return; ' + c('// thoát trước app.Run()'), in: 3 }, { t: '}', in: 3 }], { title: 'Program.cs', size: 16 })}
${box(680, 400, 550, 100, '❌ Không <code>try/catch</code> nuốt lỗi rồi exit 0: pipeline tưởng thành công', { in: 4, tone: 'red', style: 'font-size:18px' })}
${pill(50, 535, '🗄️ DB sẵn sàng', { in: 5, tone: 'blue', style: 'font-size:21px' })}
${arrow(260, 557, 330, 557, { in: 5 })}
${pill(340, 535, '🏗️ migrate (postgres) → exit 0', { in: 5, tone: 'amber', style: 'font-size:21px' })}
${arrow(730, 557, 800, 557, { in: 5 })}
${pill(810, 535, '⚙️ API mới (ondo_app)', { in: 5, tone: 'green', style: 'font-size:21px' })}
${text(50, 605, 'Migration lỗi → dừng, <b>không</b> thay API', { in: 5, size: 18, tone: 'muted', w: 1180, align: 'center' })}`,
      say: [
        'Phần ba: áp migration lên production thế nào? Microsoft liệt kê vài cách.',
        'Xuất SQL script khi cần người đọc duyệt trước. Migration bundle, một file chạy được, hợp cho deploy tự động. Hoặc gọi Migrate ngay lúc app khởi động, chấp nhận được cho hệ thống đơn giản nhưng phải cân nhắc.',
        'Vì gọi lúc khởi động có hai nhược điểm: migration lỗi thì app không lên luôn. Và app phục vụ khách phải giữ quyền đổi cấu trúc, đúng thứ mình vừa muốn cắt ở phần một.',
        'Khóa học chọn cách ở giữa: một tiến trình migration riêng, dùng chung image API. Thêm cờ trừ trừ migrate vào Program chấm cs. Có cờ này thì app chỉ chạy MigrateAsync rồi return, thoát luôn, không phục vụ HTTP.',
        'Lưu ý: đừng bọc try catch nuốt lỗi rồi thoát với mã không. Pipeline sẽ tưởng migration thành công trong khi nó đã hỏng.',
        'Thứ tự luôn là: database sẵn sàng, rồi chạy migrate bằng tài khoản postgres và phải thoát với mã không, rồi mới đến API mới dùng ondo app. Migration lỗi thì dừng lại, không thay API.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Drift: build xanh chưa chắc khớp',
      html: `
${head('Phần 4 · Drift', 'Build xanh chưa chắc schema khớp')}
${box(70, 155, 1140, 100, '🔎 Đọc source 12/10/2026: EF báo <b>model đã đổi so với migration cuối</b> · cột thừa <code>UserId1</code> trong <code>Orders</code>, <code>ProductReviews</code>', { in: 1, tone: 'amber', style: 'font-size:19px' })}
${term(70, 275, 1140, 160, [{ cmd: 'dotnet ef migrations has-pending-model-changes --project … --startup-project …', in: 2 }, { cmd: 'dotnet ef migrations script --idempotent … --output migration-review.sql', in: 3 }])}
${box(70, 455, 560, 175, '<b>📖 Đọc migration-review.sql</b><small>đặc biệt mọi <code>DROP COLUMN</code> · DB có dữ liệu: cột sắp bỏ có thể cần chuyển dữ liệu trước</small>', { in: 3, tone: 'blue' })}
${box(650, 455, 560, 175, '<b>🧩 Dự án mẫu: không cần extension</b><small>vector lưu trong cột <code>real[]</code> thường · image <code>postgres:17</code> chuẩn là đủ</small>', { in: 4, tone: 'violet' })}`,
      say: [
        'Phần bốn, một khái niệm tên là drift, tức là trôi lệch. Khi đọc source Ondo-Shop, EF báo model đã thay đổi so với migration cuối cùng: có cột thừa UserId1 trong bảng Orders và ProductReviews.',
        'Code vẫn compile được, build vẫn xanh, nhưng cuốn sổ cải tạo không còn khớp với bản vẽ hiện tại. Kiểm tra trước mỗi lần phát hành bằng lệnh has pending model changes.',
        'Rồi xuất toàn bộ migration ra một file SQL để đọc. Đọc kỹ, đặc biệt mọi dòng DROP COLUMN. Nếu database đã có dữ liệu, cột sắp bỏ có thể đang chứa thông tin cần chuyển sang chỗ mới trước.',
        'Thêm một chi tiết về dự án mẫu: vector của phần AI lưu trong cột real mảng bình thường, migration không tạo extension nào, nên image postgres mười bảy chuẩn là đủ. Dự án của bạn mà có migration tạo extension, thì image database phải có sẵn extension đó.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Seed và admin đầu tiên',
      html: `
${head('Phần 5 · Seed', 'Ba loại dữ liệu khởi đầu')}
${table(70, 155, 1140, [['Loại', 'Ví dụ', 'Production?'], ['Dữ liệu tham chiếu', 'danh mục trạng thái đơn', '✅ qua migration / lệnh riêng, chạy lặp không trùng'], ['Dữ liệu demo', '6 sản phẩm của <code>--seed-demo</code>, <code>admin/123456</code>', '❌ <b>không</b>'], ['Admin đầu tiên', 'tài khoản vận hành thật', '1 lần, <code>--bootstrap-admin</code>, mật khẩu ≥ 16 ký tự ngẫu nhiên']], { in: 1, size: 18, rowIn: [1, 2, 3] })}
${box(70, 400, 560, 230, '<span class="big">🧹</span><b>Bootstrap xong thì</b><small><b>xóa</b> <code>ADMIN_PASSWORD</code> khỏi <code>.env</code> · lệnh không ghi đè hay nâng quyền tài khoản đã có</small>', { in: 4, tone: 'amber' })}
${box(650, 400, 560, 230, '<span class="big">📭</span><b>DB mới trả <code>data.items: []</code></b><small>là <b>đúng</b>, chưa phải lỗi deploy</small>', { in: 5, tone: 'green' })}`,
      say: [
        'Phần năm, seed. Có ba loại dữ liệu khởi đầu, xử lý khác nhau.',
        'Dữ liệu tham chiếu là thứ hệ thống cần mới chạy được, ví dụ danh mục trạng thái đơn hàng. Có trên production, qua migration hoặc lệnh riêng, và chạy lặp lại không bị trùng.',
        'Dữ liệu demo, như sáu sản phẩm của lệnh seed demo trong dự án mẫu, hay tài khoản admin 123456 của Ondo-Shop thật: không bao giờ có trên production. Seed demo chỉ chạy trên lab.',
        'Admin đầu tiên là tài khoản vận hành thật. Tạo đúng một lần bằng lệnh trừ trừ bootstrap admin, mật khẩu ngẫu nhiên ít nhất mười sáu ký tự.',
        'Bootstrap xong, xóa ADMIN PASSWORD khỏi file env. Và lệnh này được viết sao cho không ghi đè hay nâng quyền một tài khoản đã có, chạy nhầm lần hai cũng không sao.',
        'Một điều làm nhiều người hoảng: database mới tinh nên API trả danh sách sản phẩm rỗng. Đó là đúng, chưa phải lỗi deploy.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Ba vòng đời và expand–contract',
      html: `
${head('Phần 6 · Expand–contract', 'Rollback code không rollback schema')}
${box(70, 155, 360, 120, '📦 <b>Code</b><small>đổi image là quay lại được</small>', { in: 0, tone: 'blue' })}
${box(460, 155, 360, 120, '🏗️ <b>Schema</b><small>cột đã xóa không tự mọc lại</small>', { in: 0, tone: 'amber' })}
${box(850, 155, 360, 120, '🗃️ <b>Dữ liệu</b><small>đã đổi là đã đổi</small>', { in: 0, tone: 'red' })}
${box(70, 315, 360, 220, '<span class="big">①</span><b>Mở rộng</b><small>thêm cột mới <b>nullable</b> · app mới ghi cả hai · app cũ vẫn chạy</small>', { in: 1, tone: 'green' })}
${arrow(435, 425, 455, 425, { in: 2 })}
${box(460, 315, 360, 220, '<span class="big">②</span><b>Chuyển dữ liệu</b><small>backfill · trigger giữ hai cột khớp khi bản cũ còn ghi · đếm dòng lệch = 0</small>', { in: 2, tone: 'green' })}
${arrow(825, 425, 845, 425, { in: 3 })}
${box(850, 315, 360, 220, '<span class="big">③</span><b>Thu gọn</b><small>xóa cột cũ ở release <b>sau</b>, khi không bản nào cần nó</small>', { in: 3, tone: 'green' })}
${box(70, 560, 1140, 75, '🛟 Trong khoảng giữa, rollback về bản trước vẫn an toàn với schema hiện tại (Bài 13)', { in: 4, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Phần cuối, và là ý quan trọng nhất. Code, schema và dữ liệu có ba vòng đời khác nhau. Đổi image về bản cũ là code quay lại được. Nhưng cột đã xóa không tự mọc lại, và dữ liệu đã đổi là đã đổi.',
        'Nên thay đổi schema theo kiểu mở rộng rồi thu gọn, tiếng Anh là expand contract. Bước một, mở rộng: thêm cột mới cho phép null. App mới ghi cả cột cũ lẫn cột mới, app cũ vẫn chạy bình thường.',
        'Bước hai: chép dữ liệu cũ sang cột mới. Bản cũ vẫn có thể thêm và sửa dòng, nên phải giữ hai cột luôn khớp, ví dụ bằng trigger trong database. Rồi kiểm chứng: không còn dòng nào lệch giữa hai cột.',
        'Bước ba, thu gọn: chỉ xóa cột cũ ở một release sau, khi chắc chắn không còn bản nào cần nó.',
        'Nhờ vậy, trong suốt khoảng giữa, nếu bản mới có lỗi, bạn rollback về bản trước vẫn an toàn. Bài 13 mình sẽ tập rollback thật.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Đúng hay sai, và vì sao?')}
${table(70, 160, 1140, [['Câu', 'Đáp án'], ['① Cho API dùng tài khoản <code>postgres</code> cho tiện', '<span data-in="1">❌ API chỉ cần đọc ghi dữ liệu → <code>ondo_app</code></span>'], ['② Thêm <code>MigrateAsync()</code> sau <code>EnsureCreated()</code> là chuyển xong', '<span data-in="1">❌ không liền mạch · DB mới thì tạo lại bằng migration</span>'], ['③ Migration lỗi nhưng exit 0 cũng không sao', '<span data-in="1">❌ pipeline tưởng thành công, thay API mới lên schema hỏng</span>'], ['④ API mới trả <code>data.items: []</code> là deploy hỏng', '<span data-in="1">❌ DB mới chưa có sản phẩm, đúng như mong đợi</span>'], ['⑤ Rollback image là hoàn tác được cột đã xóa', '<span data-in="1">❌ schema có vòng đời riêng → expand–contract</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm câu, đúng hay sai, và vì sao.', pause: 'Trả lời đúng/sai cho cả 5 câu rồi xem tiếp.' },
        'Đáp án: cả năm câu đều sai. Một: API chỉ cần đọc ghi dữ liệu, dùng ondo app. Hai: thêm MigrateAsync sau EnsureCreated không phải là chuyển xong. Ba: migration lỗi mà thoát mã không thì pipeline sẽ đưa API mới lên schema hỏng. Bốn: danh sách rỗng là đúng với database mới. Năm: rollback image không hoàn tác được schema, nên mới cần expand contract.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '🗝️ <code>postgres</code> cho migration/backup · 🔑 <code>ondo_app</code> cho API, đọc ghi bảng'],
  [2, '📜 <code>EnsureCreated</code> không có lịch sử, không nâng cấp được · production dùng migration'],
  [3, '🏗️ Migration là bước riêng, exit code đúng, chạy <b>trước</b> API mới'],
  [4, '🔎 <code>has-pending-model-changes</code> + đọc SQL script trước khi phát hành'],
  [5, '🌱 Không seed demo ở production · bootstrap admin một lần rồi xóa mật khẩu'],
  [6, '🛟 Expand–contract để rollback code không vỡ vì schema'],
], { size: 22 })}
${box(70, 550, 1140, 90, '📝 Quiz → chạy <code>has-pending-model-changes</code> trên source của bạn → <b>Bài 9:</b> CI/CD là gì và vì sao cần', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: postgres dùng cho migration và backup, ondo app dùng cho API với quyền đọc ghi bảng.',
        'Hai: EnsureCreated không có lịch sử, không nâng cấp được. Production dùng migration.',
        'Ba: migration là một bước riêng, thoát với mã đúng, và chạy trước API mới.',
        'Bốn: kiểm tra drift và đọc SQL script trước mỗi lần phát hành.',
        'Năm: không seed demo trên production. Bootstrap admin một lần rồi xóa mật khẩu.',
        'Sáu: expand contract để rollback code không vỡ vì schema. Làm quiz nhé. Bài sau, vẫn trong chặng ba, mình hỏi: CI CD là gì và vì sao cần.',
      ],
    },
  ],
};
