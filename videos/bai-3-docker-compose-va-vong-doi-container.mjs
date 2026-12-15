// Video bài giảng: Bài 3 - Docker Compose và vòng đời container
// Khái niệm: Docker Compose, Healthcheck, Liveness và readiness, Container (vòng đời)
import { head, box, text, icon, arrow, bullets, pill, table, code, kw, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 3 - Docker Compose và vòng đời container',
  scenes: [
    // ================================================================ 1
    {
      title: 'Ba triệu chứng, một nguyên nhân',
      html: `
${head('Chặng 1 · Bài 3', 'Docker Compose và vòng đời container')}
${box(70, 170, 360, 230, '<span class="big">🔁</span><b>Build v2, restart</b><small>header vẫn <code>X-App-Version: v1</code></small>', { in: 1, tone: 'red' })}
${box(460, 170, 360, 230, '<span class="big">📝</span><b>Sửa .env, restart</b><small>biến mới vẫn không vào</small>', { in: 2, tone: 'red' })}
${box(850, 170, 360, 230, '<span class="big">🏃</span><b>API chạy trước DB</b><small><code>connection refused</code></small>', { in: 3, tone: 'red' })}
${pill(70, 440, '♻️ vòng đời container', { in: 4, tone: 'violet', style: 'font-size:22px' })}
${pill(460, 440, '⏱️ thứ tự khởi động', { in: 4, tone: 'violet', style: 'font-size:22px' })}
${box(70, 530, 1140, 110, '🎯 Cuối bài: đọc hiểu từng khối <code>compose.yaml</code> Ondo-Shop · biết lệnh nào <b>tạo lại</b>, lệnh nào chỉ <b>bật lại</b> · khởi động DB → migration → API', { in: 5, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chào bạn. Bài này mở đầu bằng ba triệu chứng mà gần như ai mới dùng Docker cũng gặp.',
        { t: 'Một: bạn build image v2, gõ docker restart api, mở trình duyệt ra, header vẫn báo phiên bản v1.', s: 'Một: bạn build image vê hai, gõ docker restart api, mở trình duyệt ra, header vẫn báo phiên bản vê một.' },
        'Hai: bạn sửa file env, restart lần nữa. Biến mới vẫn không vào.',
        'Ba: API khởi động trước cả PostgreSQL, gọi database không được, và chết với lỗi connection refused.',
        'Ba triệu chứng, nhưng chỉ một nguyên nhân: chưa hiểu vòng đời của container, và thứ tự khởi động.',
        'Hết bài này, bạn sẽ đọc hiểu từng khối trong file compose của Ondo-Shop, biết lệnh nào tạo lại container, lệnh nào chỉ bật lại, và khởi động đúng thứ tự: database, rồi migration, rồi API.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Bật lại hay thay mới',
      html: `
${head('Phần 1 · Vòng đời', 'Bật lại cái tivi ≠ thay tivi mới')}
${table(70, 160, 1140, [['Lệnh', 'Làm gì', 'Nhận image / .env mới?'], ['<code>docker build</code>', 'tạo image', '<b>không</b> đụng container đang chạy'], ['<code>docker run</code>', 'tạo container <b>mới</b> rồi chạy', 'dùng cấu hình lúc tạo'], ['<code>stop</code> / <code>start</code> / <code>restart</code>', 'tắt, bật <b>cùng</b> container', '<span style="color:#f87171"><b>KHÔNG</b></span>'], ['<code>docker rm</code>', 'xóa container', 'lớp ghi mất'], ['<code>docker exec</code>', 'chạy thêm lệnh bên trong', 'chỉ để chẩn đoán'], ['<code>docker logs</code>', 'xem stdout / stderr', 'log ghi ra file trong container không hiện']], { in: 1, size: 17, rowIn: [1, 1, 2, 3, 3, 3] })}
${box(70, 530, 560, 115, '<span class="big">📺🔌</span><b>restart</b> = rút điện cắm lại · <b>vẫn cái tivi cũ</b>', { in: 2, tone: 'amber' })}
${box(650, 530, 560, 115, '<span class="big">📺✨</span><b>docker compose up -d</b> = thấy cấu hình hay image đổi thì <b>thay tivi mới</b>', { in: 4, tone: 'green' })}`,
      say: [
        'Mình đi qua mấy lệnh quen thuộc, nhưng lần này để ý một câu hỏi: lệnh đó có làm container nhận image mới hay biến môi trường mới không?',
        'Build chỉ tạo image, không đụng gì container đang chạy. Run thì tạo một container mới, dùng cấu hình bạn đưa lúc tạo.',
        'Còn stop, start, restart: tất cả chỉ tắt rồi bật lại đúng cái container cũ. Giống như rút điện cái tivi rồi cắm lại, nó vẫn là cái tivi cũ, chương trình cũ. Biến môi trường đã gắn lúc tạo, nên restart không nhận image mới, cũng không nhận file env mới.',
        'Rm thì xóa container, lớp ghi mất theo. Exec là chạy thêm một lệnh bên trong, chỉ để chẩn đoán. Logs để xem những gì app in ra màn hình. Còn log mà app ghi ra file bên trong container thì không hiện ở đây.',
        'Vậy làm sao để thay tivi mới? Dùng docker compose up trừ d. Compose so sánh cấu hình và image, thấy service nào đổi thì tạo lại container cho service đó. Đây là lời giải cho triệu chứng một và hai.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Đừng sửa trong container',
      html: `
${head('Phần 1 · bẫy', 'Đừng sửa code trong container đang chạy')}
${term(70, 160, 640, 200, [{ cmd: 'docker exec -it api sh', in: 0 }, { cmd: 'vi /app/appsettings.json   # sửa nóng', in: 0, prompt: '/app #' }, { out: '✅ “Đã deploy xong!”', in: 0, tone: 'green' }])}
${arrow(715, 260, 820, 260, { in: 1, label: 'lần tạo lại sau', tone: 'red', labelDy: -20 })}
${box(825, 160, 385, 200, '<span class="big">💨</span><b>Mọi thay đổi biến mất</b><small>tấm kính mới, trắng trơn</small>', { in: 1, tone: 'red' })}
${box(70, 400, 1140, 120, '<b>🧾 Không ai tái tạo được bản đó từ Git</b><small style="font-size:20px">Thay đổi thật phải đi đường chính: sửa code → commit → build image → tạo lại container</small>', { in: 2, tone: 'amber' })}
${pill(70, 560, 'exec = ống nghe của bác sĩ 🩺, không phải dao mổ', { in: 3, tone: 'violet', style: 'font-size:21px' })}`,
      say: [
        'Một cái bẫy rất hấp dẫn: exec vào container đang chạy, sửa thẳng file cấu hình, thấy chạy ngon, rồi coi như đã deploy xong.',
        'Nhưng lần tạo lại container tiếp theo, tấm kính mới tinh, mọi thứ bạn sửa biến mất sạch.',
        'Tệ hơn, không ai tái tạo được phiên bản đó từ Git, vì nó chưa bao giờ nằm trong Git. Thay đổi thật phải đi đường chính: sửa code, commit, build image, tạo lại container.',
        'Bạn coi exec như cái ống nghe của bác sĩ, dùng để khám bệnh. Không phải con dao mổ.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Compose: bản kế hoạch',
      html: `
${head('Phần 2 · Vì sao cần Compose', 'Một file thay cho cả tờ ghi chú lệnh')}
${term(70, 160, 600, 330, [
  { cmd: 'docker network create appnet', in: 1 },
  { cmd: 'docker volume create pgdata', in: 1 },
  { cmd: 'docker run -d --name db --network appnet \\', in: 1 },
  { out: '  -e POSTGRES_PASSWORD=… -v pgdata:… \\', in: 1, tone: 'muted' },
  { out: '  --restart unless-stopped postgres:17', in: 1, tone: 'muted' },
  { cmd: 'docker run -d --name api --network appnet \\', in: 1 },
  { out: '  -e … -e … -e … -p 127.0.0.1:8080:8080 …', in: 1, tone: 'muted' },
  { out: '😵 quên một cờ = khác lần trước', in: 1, tone: 'red' },
])}
${arrow(675, 325, 760, 325, { in: 2, tone: 'green' })}
${box(765, 160, 445, 330, '<span class="big">📋</span><b>compose.yaml</b><small>mạng, volume, biến, cổng, restart… ghi <b>một lần</b></small><small style="margin-top:8px">✅ tái tạo được · ✅ review được · ✅ nằm trong Git</small>', { in: 2, tone: 'green' })}
${box(70, 525, 1140, 110, '<b>⚠️ Compose = một ứng dụng trên một máy</b><small style="font-size:20px">không biến hệ thống thành cụm nhiều VPS, không tự chuyển sang máy khác khi máy chết (Bài 16)</small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Vậy Compose sinh ra để làm gì?',
        'Muốn chạy API và database bằng lệnh docker run, bạn phải gõ cả tràng: tạo mạng, tạo volume, rồi mỗi container một lệnh dài với hàng chục cờ. Quên một cờ là lần này chạy khác lần trước, rất khó dò.',
        'Compose ghi hết mấy thứ đó vào một file duy nhất: mạng, volume, biến, cổng, chính sách restart. Ghi một lần, lần nào chạy cũng giống nhau. File đó nằm trong Git, ai cũng đọc và review được.',
        'Nhưng nhớ giới hạn của nó: Compose quản lý một ứng dụng trên một máy. Nó không biến hệ thống thành một cụm nhiều VPS, và máy chết thì nó không tự chuyển sang máy khác. Chuyện đó để bài 16.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Đọc compose: phần đầu',
      html: `
${head('Phần 3 · compose.yaml Ondo-Shop', 'Tên project và khối dùng chung')}
${code(50, 150, 700, [
  { t: `<b>name: ondo-lab</b>`, in: 1, hl: '1-2' },
  { t: '', in: 1 },
  { t: `x-api-env: <span style="color:#fbbf24">&amp;api-env</span>`, in: 3, hl: '3' },
  { t: '  ASPNETCORE_ENVIRONMENT: Production', in: 3 },
  { t: '  Deployment__Release: ${RELEASE_ID:-lab}', in: 4, hl: '4' },
  { t: '  AllowedHosts: "localhost;127.0.0.1"', in: 3 },
  { t: '  ReverseProxy__KnownProxy: 172.30.71.10', in: 3 },
  { t: '  Ai__Enabled: ${AI_ENABLED:-false}', in: 4, hl: '4' },
  { t: '', in: 3 },
  { t: 'x-logging: <span style="color:#fbbf24">&amp;logs</span>', in: 5, hl: '5' },
  { t: '  driver: json-file', in: 5 },
  { t: '  options: { max-size: "10m", max-file: "3" }', in: 5 },
], { title: 'compose.yaml', size: 17 })}
${box(780, 150, 430, 165, '<b>🏷️ name: cố định tên project</b><small>Không có → lấy <b>tên thư mục</b> → đổi thư mục = volume mới, DB “trống”</small>', { in: 1, tone: 'blue', hl: '1-2' })}
${text(780, 325, 'Ưu tiên: <code>-p</code> &gt; <code>COMPOSE_PROJECT_NAME</code> &gt; <code>name:</code> &gt; tên thư mục', { in: 2, size: 16, tone: 'muted', w: 430 })}
${box(780, 375, 430, 100, '<b>⚓ &amp;api-env</b><small>đặt tên một khối để chỗ khác dán lại</small>', { in: 3, tone: 'amber', hl: '3' })}
${box(780, 485, 430, 80, '<code>:-</code> mặc định · <code>:?</code> thiếu thì dừng', { in: 4, tone: 'violet', hl: '4', style: 'font-size:19px' })}
${box(780, 575, 430, 80, '🧻 log: tối đa 3 file × 10 MB', { in: 5, tone: 'green', hl: '5', style: 'font-size:19px' })}`,
      say: [
        'Giờ mình đọc file compose của lab Ondo-Shop trong dự án mẫu. Dòng đầu tiên: name bằng ondo lab. Nó cố định tên project. Thiếu dòng này, Compose lấy tên thư mục làm tên project, và như bài trước, đổi thư mục là sinh ra volume mới trống trơn.',
        'Nếu có nhiều chỗ cùng đặt tên, thứ tự ưu tiên là: cờ trừ p trên dòng lệnh thắng, rồi tới biến COMPOSE PROJECT NAME, rồi tới dòng name trong file, cuối cùng mới là tên thư mục.',
        'Tiếp theo là khối x api env, có dấu và api env. Đây là tính năng anchor của YAML: đặt tên cho một khối cấu hình, để chỗ khác dán lại nguyên khối, khỏi viết nhiều lần. API, migrate, admin và seed dùng chung khối này. Trong đó có địa chỉ IP của service proxy, để API chỉ tin thông tin IP khách do đúng proxy đó gửi, bài 7 sẽ giải thích. Cổng tám không tám không thì không cần ghi ở đây, vì Dockerfile ở bài 1 đã đặt sẵn.',
        'Trong đó có hai cú pháp nhỏ. Hai chấm gạch ngang là giá trị mặc định nếu thiếu biến. Hai chấm chấm hỏi là thiếu biến thì dừng hẳn. Phiên bản release và công tắc AI có mặc định. Còn mật khẩu database ở service db thì dùng chấm hỏi: thiếu trong file env là Compose dừng, không chạy với mật khẩu rỗng.',
        'Khối logging giới hạn mỗi container tối đa ba file log, mỗi file mười mê ga. Không có cái này, log cứ phình ra tới lúc đầy ổ đĩa.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Đọc compose: db và api',
      html: `
${head('Phần 3 · compose.yaml Ondo-Shop', 'Service db và api')}
${code(50, 150, 590, [
  { t: '<b>db:</b>', in: 0 },
  { t: '  image: postgres:17', in: 0 },
  { t: '  restart: unless-stopped', in: 4, hl: '4' },
  { t: '  volumes: [pgdata:…, ./init-db.sh:…:ro]', in: 0 },
  { t: '  healthcheck:', in: 1, hl: '1' },
  { t: '    test: [CMD-SHELL, "pg_isready …"]', in: 1, hl: '1' },
  { t: '    interval: 5s · retries: 30', in: 1, hl: '1' },
  { t: `  ${c('# không có ports:')}`, in: 0 },
], { title: 'service db', size: 17 })}
${code(660, 150, 570, [
  { t: '<b>api:</b>', in: 2 },
  { t: '  image: ondo-shop-api:lab', in: 2 },
  { t: '  restart: unless-stopped', in: 4, hl: '4' },
  { t: '  environment:', in: 2 },
  { t: '    <span style="color:#fbbf24">&lt;&lt;: *api-env</span>', in: 2 },
  { t: '    ConnectionStrings__PostgresSql: …', in: 2 },
  { t: '  volumes: [dpkeys:/keys]', in: 2 },
  { t: '  ports: ["127.0.0.1:8080:8080"]', in: 2 },
  { t: '  depends_on:', in: 3, hl: '3' },
  { t: '    db: { condition: service_healthy }', in: 3, hl: '3' },
], { title: 'service api', size: 17 })}
${box(50, 520, 380, 120, '🩺 <b>healthcheck</b><small>5 giây hỏi một lần: “PostgreSQL nhận kết nối chưa?”</small>', { in: 1, tone: 'teal' })}
${box(450, 520, 380, 120, '⏳ <b>depends_on: service_healthy</b><small>API <b>chờ</b> db healthy mới khởi động</small>', { in: 3, tone: 'blue' })}
${box(850, 520, 380, 120, '🔄 <b>unless-stopped</b><small>tiến trình chết hay máy reboot → tự chạy lại, trừ khi bạn chủ động stop</small>', { in: 4, tone: 'green' })}`,
      say: [
        'Tiếp theo là service db, dùng image postgres bản mười bảy chuẩn, có volume và script khởi tạo như bài trước, và không có ports.',
        'Phần mới là healthcheck. Cứ năm giây, Docker chạy lệnh pg isready để hỏi: PostgreSQL đã nhận kết nối chưa? Hỏi tối đa ba mươi lần. Qua thì container được đánh dấu healthy.',
        'Service api dùng image ondo shop api tag lab, dán khối api env bằng dòng nhỏ hơn nhỏ hơn hai chấm sao api env, thêm chuỗi kết nối. Volume dpkeys giữ khóa mã hóa cookie đăng nhập, nên tạo lại container api không làm mọi người bị đăng xuất. Và chỉ publish cổng trên 127 chấm không chấm không chấm một.',
        'Rồi tới depends on với điều kiện service healthy: API phải chờ db healthy rồi mới được khởi động. Đây là lời giải cho triệu chứng thứ ba, API không còn chạy trước database nữa.',
        'Cả hai service đều có restart unless stopped: tiến trình chết hay máy khởi động lại thì Docker tự chạy lại, trừ khi chính bạn chủ động stop.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Đọc compose: migrate',
      html: `
${head('Phần 3 · compose.yaml Ondo-Shop', 'Service migrate: chạy một lần rồi nghỉ')}
${code(50, 150, 640, [
  { t: '<b>migrate:</b>', in: 0 },
  { t: '  image: ondo-shop-api:lab', in: 1, hl: '1' },
  { t: '  profiles: [tools]', in: 2, hl: '2' },
  { t: '  command: [--migrate]', in: 1, hl: '1' },
  { t: `  ${c('# không có restart: chạy xong là nghỉ')}`, in: 2, hl: '2' },
  { t: '  environment:', in: 0 },
  { t: '    &lt;&lt;: *api-env', in: 0 },
  { t: '    …Username=<b style="color:#f87171">postgres</b>;Password=${POSTGRES_PASSWORD…}', in: 3, hl: '3' },
], { title: 'service migrate', size: 17 })}
${box(720, 150, 490, 120, '🧳 <b>Cùng image với API</b><small>chỉ khác lệnh: thêm <code>--migrate</code> → cập nhật DB rồi <b>thoát</b></small>', { in: 1, tone: 'violet' })}
${box(720, 285, 490, 120, '🧰 <b>profiles: [tools]</b><small><code>up</code> mặc định <b>không</b> chạy nó · phải gọi đích danh</small>', { in: 2, tone: 'blue' })}
${box(720, 420, 490, 120, '🔑 <b>Tài khoản quản trị</b><small>migrate dùng <code>postgres</code> · API dùng <code>ondo_app</code> quyền hẹp hơn</small>', { in: 3, tone: 'amber' })}
${box(50, 560, 1160, 85, 'ℹ️ <code>--migrate</code> là <b>code của bạn</b> trong <code>Program.cs</code>: thấy cờ thì chạy <code>MigrateAsync()</code> rồi thoát (Bài 8)', { in: 4, tone: 'muted', style: 'font-size:19px' })}`,
      say: [
        'Service thứ ba là migrate, khá thú vị.',
        'Nó dùng chung image với API, chỉ khác lệnh chạy: thêm cờ trừ trừ migrate. Nhớ bài 1 không, tham số được nối sau ENTRYPOINT. Container này cập nhật cấu trúc database rồi thoát.',
        'Dòng profiles tools nghĩa là lệnh up bình thường sẽ không chạy nó. Muốn chạy phải gọi đích danh. Và nó không có dòng restart: mặc định Docker không tự chạy lại, đúng ý mình, vì đây là việc làm một lần, xong thì nghỉ.',
        'Để ý tài khoản: migrate dùng tài khoản quản trị postgres, vì nó cần quyền tạo bảng. Còn API dùng tài khoản ondo app với quyền hẹp hơn. Lỡ API bị tấn công, kẻ xấu cũng không xóa được bảng.',
        'Một lưu ý: ASP.NET Core không tự có cờ migrate đâu. Đó là một nhánh bạn tự viết trong Program cs: thấy cờ thì chạy migrate rồi thoát. Bài 8 mình viết nó.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Khởi động có chủ ý',
      html: `
${head('Phần 4 · Khởi động có chủ ý', '6 bước, lỗi ở đâu dừng ở đó')}
${term(50, 150, 760, 330, [
  { cmd: 'docker compose config --quiet', in: 1 },
  { cmd: 'docker compose build', in: 2 },
  { cmd: 'docker compose up -d --wait db', in: 3 },
  { cmd: 'docker compose run --rm migrate', in: 4 },
  { cmd: 'docker compose run --rm admin', in: 5 },
  { cmd: 'docker compose up -d --wait api web proxy', in: 6 },
])}
${box(840, 150, 370, 50, '① cú pháp + đủ biến, không in bí mật', { in: 1, tone: 'muted', hl: '1', style: 'font-size:16px' })}
${box(840, 205, 370, 50, '② build image api và web', { in: 2, tone: 'muted', hl: '2', style: 'font-size:16px' })}
${box(840, 260, 370, 50, '③ chạy DB, <b>chờ healthy</b>', { in: 3, tone: 'teal', hl: '3', style: 'font-size:16px' })}
${box(840, 315, 370, 50, '④ migration một lần · <b>lỗi thì DỪNG</b>', { in: 4, tone: 'red', hl: '4', style: 'font-size:16px' })}
${box(840, 370, 370, 50, '⑤ admin đầu tiên · lỗi thì DỪNG', { in: 5, tone: 'amber', hl: '5', style: 'font-size:16px' })}
${box(840, 425, 370, 50, '⑥ bật app, <b>chờ</b> tới khi chạy', { in: 6, tone: 'green', hl: '6', style: 'font-size:16px' })}
${box(50, 510, 570, 130, '<b>Vì sao tách bước?</b><small>Một lệnh <code>up</code> cũng chạy, nhưng lỗi migration hay admin lẫn trong log. Tách ra: lỗi ở đâu, thấy ngay ở đó.</small>', { in: 7, tone: 'amber' })}
${box(640, 510, 570, 130, '<b>run --rm</b> ≠ <b>exec</b><small><code>run --rm</code> tạo container tác vụ rồi xóa · <code>exec</code> chạy trong container đang có</small>', { in: 8, tone: 'blue' })}`,
      say: [
        'Có hiểu từng khối rồi, giờ mình khởi động có chủ ý, sáu bước. Mỗi bước kiểm tra một chuyện, lỗi ở đâu dừng ở đó.',
        'Bước một: config quiet, kiểm tra cú pháp và đủ biến, mà không in mật khẩu ra màn hình.',
        'Bước hai: build, ra hai image của dự án: api và web.',
        'Bước ba: bật riêng database với cờ wait, lệnh sẽ chờ tới khi db healthy mới trả về.',
        'Bước bốn: chạy migrate một lần. Đây là chỗ quan trọng nhất: nếu nó báo lỗi, bạn dừng ở đây, không đi tiếp. API mới mà chạy trên database chưa cập nhật là toang.',
        'Bước năm: tạo tài khoản admin đầu tiên. Bước này chỉ chạy lần đầu, và cũng vậy, lỗi thì dừng.',
        'Bước sáu: bật ba service api, web và proxy. Cờ wait chờ tới khi chúng chạy và healthy mới trả về.',
        'Vì sao không gõ một lệnh up cho xong? Gõ vậy vẫn chạy, nhưng lỗi migration hay lỗi tạo admin sẽ lẫn trong đống log. Tách bước thì lỗi ở đâu, bạn thấy ngay ở đó.',
        'Và run trừ trừ rm khác exec: run tạo một container tác vụ mới, xong thì xóa. Exec thì chạy bên trong container đang có sẵn.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Running, healthy, ready',
      html: `
${head('Phần 5 · Ba câu hỏi khác nhau', 'Running ≠ healthy ≠ ready')}
${box(70, 160, 360, 270, '<span class="big">🧍</span><b>Running</b><small>nhân viên <b>có mặt</b></small><small style="margin-top:10px">tiến trình chính còn sống?</small><small><code>docker compose ps</code> → Up</small>', { in: 1, tone: 'muted' })}
${box(460, 160, 360, 270, '<span class="big">👔</span><b>Healthy</b><small>đã <b>mặc đồng phục</b>, mở cửa</small><small style="margin-top:10px">healthcheck có qua?</small><small><code>pg_isready</code>: DB nhận kết nối</small>', { in: 2, tone: 'teal' })}
${box(850, 160, 360, 270, '<span class="big">🍜</span><b>Ready</b><small><b>phục vụ được khách</b></small><small style="margin-top:10px">đủ điều kiện làm việc?</small><small><code>/health/ready</code> đọc bảng Products bằng tài khoản thật</small>', { in: 3, tone: 'green' })}
${box(70, 460, 1140, 70, '⚠️ <code>pg_isready</code> qua <b>không</b> chứng minh bảng đã có hay <code>ondo_app</code> có quyền đọc', { in: 4, tone: 'amber', style: 'font-size:20px' })}
${box(70, 545, 1140, 95, '🩺 <code>/health/live</code> luôn 200 · <code>/health/ready</code> lỗi trả <b>503</b>, không lộ chi tiết · không gửi email hay gọi dịch vụ tốn tiền · bằng chứng cuối: <b>một request nghiệp vụ thật</b>', { in: 5, tone: 'blue', style: 'font-size:19px' })}`,
      say: [
        'Phần năm là ba trạng thái hay bị gộp làm một. Mình ví như một nhân viên quán ăn. Running nghĩa là nhân viên có mặt ở quán: tiến trình chính còn sống, docker compose ps thấy chữ Up.',
        'Healthy nghĩa là đã mặc đồng phục, mở cửa: healthcheck đã qua. Với db là pg isready thành công, PostgreSQL nhận kết nối.',
        'Ready nghĩa là thật sự phục vụ được khách: biết thực đơn, có nguyên liệu. Với Ondo-Shop là đường dẫn health ready, nó đọc thử bảng Products bằng chính tài khoản của API.',
        'Để ý: pg isready qua không chứng minh bảng đã tồn tại, cũng không chứng minh tài khoản ondo app có quyền đọc. Nhân viên mặc đồng phục rồi, nhưng bếp có thể chưa có gạo.',
        'Ondo-Shop có hai đường: health live lúc nào cũng trả 200, cho biết tiến trình còn sống. Health ready thì nếu lỗi trả 503 mà không lộ chi tiết. Readiness đừng gửi email hay gọi dịch vụ tốn tiền. Và bằng chứng cuối cùng vẫn là một request nghiệp vụ thật.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Hai hiểu lầm',
      html: `
${head('Phần 5 · hiểu lầm', 'depends_on và unhealthy')}
${box(70, 165, 560, 280, '', { in: 1, tone: 'amber', center: false })}
${text(92, 178, '❌ “depends_on lo cho mình mãi mãi”', { in: 1, size: 21, style: 'font-weight:700', w: 520 })}
${text(92, 240, 'Chỉ lo <b>lúc khởi động</b>. DB chết giữa chừng → API phải <b>tự xử lý</b> lỗi kết nối (thử lại, trả lỗi gọn).', { in: 1, size: 19, w: 520 })}
${box(650, 165, 560, 280, '', { in: 2, tone: 'red', center: false })}
${text(672, 178, '❌ “unhealthy thì Docker tự restart”', { in: 2, size: 21, style: 'font-weight:700', w: 520 })}
${text(672, 240, 'Docker Engine <b>không</b> làm vậy. Restart policy chỉ phản ứng khi <b>tiến trình thoát</b>, không theo kết quả healthcheck.', { in: 2, size: 19, w: 520 })}
${box(70, 480, 1140, 140, '💡 Healthcheck chỉ là cái <b>đèn báo</b> trên bảng điều khiển. Có người (hoặc công cụ giám sát, Bài 15) nhìn đèn và hành động thì mới có tác dụng.', { in: 3, tone: 'blue', style: 'font-size:21px' })}`,
      say: [
        'Hai hiểu lầm về chuyện này. Hiểu lầm thứ nhất: có depends on rồi thì yên tâm mãi mãi. Không đâu, nó chỉ lo lúc khởi động. Database chết giữa chừng thì API phải tự xử lý lỗi kết nối, ví dụ thử lại, hoặc trả lỗi gọn gàng.',
        'Hiểu lầm thứ hai: container unhealthy thì Docker tự restart. Docker Engine bình thường không làm vậy. Restart policy chỉ phản ứng khi tiến trình thoát, không quan tâm kết quả healthcheck.',
        'Bạn coi healthcheck như cái đèn báo trên bảng điều khiển. Phải có người, hay một công cụ giám sát, nhìn đèn rồi hành động, thì nó mới có tác dụng. Bài 15 mình nói chuyện giám sát.',
      ],
    },
    // ================================================================ 11
    {
      title: 'RAM, CPU và mã 137',
      html: `
${head('Phần 6 · Tài nguyên', 'RAM, CPU và mã thoát 137')}
${box(70, 165, 540, 230, '<span class="big">🍽️</span><b>Mặc định: không giới hạn RAM</b><small>API ăn quá nhiều → PostgreSQL cùng máy bị hệ điều hành “giết” vì hết RAM (OOM)</small>', { in: 1, tone: 'red' })}
${term(640, 165, 570, 230, [{ cmd: 'docker stats', in: 2 }, { out: 'NAME   CPU %   MEM USAGE / LIMIT', in: 2, tone: 'muted' }, { out: 'api    2.1%    310MiB / 3.8GiB', in: 2 }, { out: 'db     0.8%    120MiB / 3.8GiB', in: 2 }])}
${code(70, 430, 540, [{ t: `mem_limit: 512m   ${c('# ví dụ cú pháp')}`, in: 3 }, { t: 'cpus: 1.0', in: 3 }], { title: 'compose.yaml', size: 18 })}
${text(70, 565, '⚠️ Con số <b>chưa đo</b> cho Ondo-Shop. Đo trước, đặt sau.', { in: 3, size: 18, tone: 'amber', w: 540 })}
${box(640, 430, 570, 205, '<b>Exit code 137</b><small>thường là bị SIGKILL, có thể do hết RAM · xem <code>docker inspect</code> trường <code>OOMKilled</code> trước khi kết luận</small><small style="margin-top:8px">🚫 Không log connection string, token, toàn bộ body request</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Phần cuối là tài nguyên. Mặc định container không bị giới hạn RAM. Nếu API ăn quá nhiều, hệ điều hành có thể giết luôn PostgreSQL chạy cùng máy vì hết bộ nhớ.',
        'Lệnh docker stats cho bạn xem mỗi container đang dùng bao nhiêu CPU và RAM. Theo dõi một thời gian để biết con số thật.',
        'Đo xong rồi mới đặt giới hạn, bằng mem limit và cpus. Con số trên màn hình chỉ là ví dụ cú pháp, không phải con số đã đo cho Ondo-Shop.',
        'Nếu container thoát với mã 137, thường là nó bị giết bằng tín hiệu SIGKILL, có thể do hết RAM. Xem trường OOMKilled trong docker inspect trước khi kết luận. Và trong log, đừng bao giờ ghi chuỗi kết nối, token, hay toàn bộ nội dung request.',
      ],
    },
    // ================================================================ 12
    {
      title: 'Thử đoán: restart hay up',
      html: `
${head('Đến lượt bạn', 'Đổi MSG thành v2, restart thì in ra gì?')}
${code(70, 160, 480, [{ t: 'services:', in: 0 }, { t: '  web:', in: 0 }, { t: '    image: nginx:alpine', in: 0 }, { t: '    environment: { MSG: <b style="color:#fbbf24">"v2"</b> }', in: 0 }], { title: 'compose.yaml', size: 19 })}
${term(590, 160, 620, 330, [
  { cmd: 'docker compose restart web', in: 0 },
  { cmd: 'docker compose exec web printenv MSG', in: 0 },
  { out: 'v1   ← vẫn cái tivi cũ', in: 1, tone: 'red' },
  { cmd: 'docker compose up -d', in: 2 },
  { out: 'Container web  Recreated', in: 2, tone: 'muted' },
  { cmd: 'docker compose exec web printenv MSG', in: 2 },
  { out: 'v2   ← tivi mới', in: 2, tone: 'green' },
])}
${box(70, 520, 1140, 100, '🧪 Làm thật trước Lab 1: chạy với <code>"v1"</code>, đổi thành <code>"v2"</code>, thử <code>restart</code> rồi <code>up -d</code>', { in: 3, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        { t: 'Kiểm tra nhanh. Service web đang chạy với biến MSG bằng v1. Bạn sửa file thành v2, rồi gõ docker compose restart web, và in biến MSG ra. Nó in gì?', s: 'Kiểm tra nhanh. Service web đang chạy với biến MSG bằng vê một. Bạn sửa file thành vê hai, rồi gõ docker compose restart web, và in biến MSG ra. Nó in gì?', pause: 'restart xong in ra v1 hay v2?' },
        { t: 'Vẫn là v1. Restart chỉ rút điện cắm lại cái tivi cũ.', s: 'Vẫn là vê một. Restart chỉ rút điện cắm lại cái tivi cũ.' },
        { t: 'Giờ chạy docker compose up trừ d. Compose thấy cấu hình đổi, báo Recreated, tạo container mới. In lại thì ra v2.', s: 'Giờ chạy docker compose up trừ d. Compose thấy cấu hình đổi, báo Recreated, tạo container mới. In lại thì ra vê hai.' },
        'Bạn làm thử bài tập này trước khi vào Lab 1 nhé, tự tay thấy một lần là nhớ luôn.',
      ],
    },
    // ================================================================ 13
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '5 ý mang theo')}
${bullets(70, 165, 1140, [
  [1, '📺 <code>build</code> không đụng container · <code>restart</code> không nhận image / .env mới · <code>up -d</code> mới <b>tạo lại</b>'],
  [2, '🏷️ <code>name:</code> cố định tên project, không lạc sang volume mới'],
  [3, '⏱️ DB healthy → migrate (<b>lỗi thì dừng</b>) → API'],
  [4, '🧍👔🍜 Running ≠ healthy ≠ ready · unhealthy <b>không</b> tự restart'],
  [5, '🧻 Giới hạn log · đo RAM rồi mới đặt giới hạn'],
], { size: 23 })}
${box(70, 540, 1140, 100, '📝 Quiz dưới video → bài tập restart / up → <b>Lab 1:</b> chạy Ondo-Shop bằng Compose trên máy', { in: 6, tone: 'teal', style: 'font-size:21px' })}`,
      say: [
        'Chốt lại năm ý.',
        'Một: build không đụng container, restart không nhận image hay file env mới, chỉ up trừ d mới tạo lại.',
        'Hai: dòng name cố định tên project, để không lạc sang một volume mới.',
        'Ba: thứ tự khởi động là database healthy, rồi migrate, lỗi thì dừng, rồi mới tới API.',
        'Bốn: running, healthy và ready là ba câu hỏi khác nhau. Và unhealthy không tự restart.',
        'Năm: giới hạn log, đo RAM rồi mới đặt giới hạn. Làm quiz, làm bài tập nhỏ, rồi vào Lab 1 chạy cả Ondo-Shop trên máy bạn. Đó là cột mốc kết thúc chặng một đó.',
      ],
    },
  ],
};
