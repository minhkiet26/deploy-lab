// Video bài giảng: Bài 2 - Cổng, mạng, dữ liệu và bí mật
// Khái niệm: Port publish, Firewall, Volume, Bind mount, Biến môi trường và secret
import { head, box, text, icon, arrow, bullets, pill, table, code, kw, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 2 - Cổng, mạng, dữ liệu và bí mật',
  scenes: [
    // ================================================================ 1
    {
      title: 'Ba tin nhắn trong nhóm',
      html: `
${head('Chặng 1 · Bài 2', 'Cổng, mạng, dữ liệu và bí mật')}
${box(70, 165, 1140, 95, '💬 “<code>ports: 8080:8080</code> rồi, sao gọi <code>localhost:8080</code> vẫn không được?”', { in: 1, tone: 'blue', style: 'font-size:21px' })}
${box(70, 275, 1140, 95, '💬 “Em sửa <code>APP_DB_PASSWORD</code> trong .env, tạo lại container, giờ API báo <b>password authentication failed</b>.”', { in: 2, tone: 'blue', style: 'font-size:21px' })}
${box(70, 385, 1140, 95, '💬 “Copy Compose sang thư mục mới chạy lại, database <b>trống trơn</b>. Mất hết rồi à?”', { in: 3, tone: 'blue', style: 'font-size:21px' })}
${pill(70, 520, '🚪 Ai nghe ở đâu?', { in: 4, tone: 'violet', style: 'font-size:22px' })}
${pill(400, 520, '🗄️ Dữ liệu sống bao lâu?', { in: 4, tone: 'violet', style: 'font-size:22px' })}
${pill(790, 520, '🔑 Bí mật đi đường nào?', { in: 5, tone: 'violet', style: 'font-size:22px' })}`,
      say: [
        'Chào bạn. Bài này mở đầu bằng ba tin nhắn rất thật, trong cùng một tuần, trong nhóm chat của dự án.',
        { t: 'Tin thứ nhất: em đã ghi ports 8080 rồi, sao gọi localhost 8080 vẫn không được?', s: 'Tin thứ nhất: em đã ghi ports tám không tám không rồi, sao gọi localhost tám không tám không vẫn không được?' },
        'Tin thứ hai: em sửa APP DB PASSWORD, mật khẩu database của API, trong file env, tạo lại container, giờ API báo sai mật khẩu.',
        'Tin thứ ba: em chép file Compose sang thư mục mới chạy lại, database trống trơn. Mất hết dữ liệu rồi hả anh?',
        'Cả ba đều không phải lỗi của Docker. Gốc rễ là hiểu sai hai chuyện: ai đang nghe ở đâu, và dữ liệu sống được bao lâu.',
        'Thêm một chuyện thứ ba mà bài này phải nói: mật khẩu đi vào app bằng đường nào để không bị lọt ra ngoài. Mình đi lần lượt nhé.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Cổng: ba lớp cửa',
      html: `
${head('Phần 1 · Cổng', 'Ba lớp cửa phải mở đúng')}
${box(70, 165, 340, 320, '', { in: 1, tone: 'teal', center: false })}
${text(92, 178, '① App lắng nghe', { in: 1, size: 23, style: 'font-weight:800' })}
${icon(200, 230, '👂', { in: 1, size: 64 })}
${text(92, 320, 'Kestrel mở cổng <b>bên trong</b> container. Nghe <code>127.0.0.1</code> trong container → chỉ chính nó gọi được.', { in: 1, size: 18, tone: 'muted', w: 300 })}
${box(470, 165, 340, 320, '', { in: 2, tone: 'blue', center: false })}
${text(492, 178, '② Publish cổng', { in: 2, size: 23, style: 'font-weight:800' })}
${icon(600, 230, '☎️', { in: 2, size: 64 })}
${text(492, 320, 'Engine nối một cổng của <b>host</b> vào cổng container. Chỉ <code>ports:</code> / <code>-p</code> làm việc này.', { in: 2, size: 18, tone: 'muted', w: 300 })}
${box(870, 165, 340, 320, '', { in: 3, tone: 'amber', center: false })}
${text(892, 178, '③ Đường vào host', { in: 3, size: 23, style: 'font-weight:800' })}
${icon(1000, 230, '💂', { in: 3, size: 64 })}
${text(892, 320, 'Firewall và địa chỉ bind quyết định <b>ai</b> chạm được cổng đã publish.', { in: 3, size: 18, tone: 'muted', w: 300 })}
${arrow(412, 325, 468, 325, { in: 2 })}${arrow(812, 325, 868, 325, { in: 3 })}
${box(70, 520, 1140, 120, '🏢 Như một tòa chung cư: <b>người trong căn hộ</b> phải ở nhà nghe máy · <b>lễ tân</b> phải nối số ngoài vào căn hộ · <b>bảo vệ</b> phải cho khách qua cổng. Thiếu một người là khách không gọi được.', { in: 4, tone: 'violet', style: 'font-size:20px' })}`,
      say: [
        'Tin nhắn thứ nhất là chuyện cổng. Muốn một request đi được vào app trong container, có ba lớp cửa phải mở đúng. Thiếu một lớp là không vào được.',
        'Lớp thứ nhất: app phải lắng nghe. Kestrel phải mở đúng cổng bên trong container. Một cái bẫy: nếu app chỉ nghe địa chỉ 127 chấm không chấm không chấm một bên trong container, thì chỉ chính container đó gọi được nó thôi.',
        'Lớp thứ hai: publish cổng. Docker Engine nối một cổng của máy host vào cổng của container. Chỉ có mục ports trong Compose, hoặc cờ trừ p, mới làm việc này. EXPOSE thì không, như mình đã nói.',
        'Lớp thứ ba: đường từ ngoài vào máy host. Firewall và địa chỉ bind quyết định ai được chạm vào cổng đã publish.',
        'Bạn hình dung một tòa chung cư. Người trong căn hộ phải ở nhà để nghe máy. Lễ tân phải nối số điện thoại bên ngoài vào đúng căn hộ. Và bảo vệ phải cho khách qua cổng. Thiếu một người là khách không gọi được.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Đọc dòng ports',
      html: `
${head('Phần 1 · đọc từ trái sang phải', '"127.0.0.1:8080:8080"')}
${box(110, 175, 380, 120, '<b>127.0.0.1</b><small>địa chỉ <b>host</b>: chỉ loopback</small>', { in: 1, tone: 'amber', hl: '1' })}
${box(520, 175, 300, 120, '<b>:8080</b><small>cổng trên host</small>', { in: 2, tone: 'blue', hl: '2' })}
${box(850, 175, 300, 120, '<b>:8080</b><small>cổng trong container</small>', { in: 2, tone: 'teal', hl: '2' })}
${box(110, 340, 500, 130, '<span class="big">✅</span><b>Nginx trên cùng VPS</b><small>gọi 127.0.0.1:8080 được</small>', { in: 3, tone: 'green' })}
${box(650, 340, 500, 130, '<span class="big">🚫</span><b>Máy khác trên Internet</b><small>không chạm được cổng này</small>', { in: 3, tone: 'red' })}
${box(110, 505, 1040, 120, '<b>⚠️ Bỏ <code>127.0.0.1</code> → publish trên MỌI giao diện mạng</b><small>Và cổng Docker publish đi qua luật iptables riêng, có thể <b>không bị UFW chặn</b> như bạn nghĩ.</small>', { in: 4, tone: 'red' })}`,
      say: [
        { t: 'Giờ đọc dòng ports của Ondo-Shop, đi từ trái sang phải. Phần đầu là 127.0.0.1: địa chỉ của máy host, ở đây là loopback, tức là chỉ trong nội bộ máy đó.', s: 'Giờ đọc dòng ports của Ondo-Shop, đi từ trái sang phải. Phần đầu là một hai bảy chấm không chấm không chấm một: địa chỉ của máy host, ở đây là loopback, tức là chỉ trong nội bộ máy đó.' },
        { t: 'Tiếp theo là cổng trên host, 8080, rồi tới cổng bên trong container, cũng 8080.', s: 'Tiếp theo là cổng trên host, tám không tám không, rồi tới cổng bên trong container, cũng tám không tám không.' },
        'Kết quả là: Nginx chạy cùng VPS gọi vào được, còn máy khác ngoài Internet thì không chạm được cổng này. Đúng ý mình, vì mình muốn mọi request phải đi qua Nginx.',
        'Còn nếu bỏ phần địa chỉ đi, Docker sẽ publish trên mọi giao diện mạng của máy. Và cái này hay bị bất ngờ lắm: cổng Docker publish đi qua luật tường lửa riêng của Docker, có thể vượt qua cả UFW. Bạn tưởng UFW đã chặn rồi, nhưng thật ra cửa vẫn mở.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Database không cần ports',
      html: `
${head('Phần 1 · an toàn', 'Database không cần mở cổng ra ngoài')}
${box(70, 175, 520, 250, '', { in: 1, tone: 'red', center: false })}
${text(92, 188, '❌ Nguy hiểm', { in: 1, size: 24, tone: 'red', style: 'font-weight:800' })}
${code(92, 235, 476, [{ t: 'db:', in: 1 }, { t: '  ports:', in: 1 }, { t: `    - <b style="color:#f87171">"5432:5432"</b>  ${c('# 0.0.0.0')}`, in: 1 }], { title: 'compose.yaml', size: 18 })}
${text(92, 395, '“UFW chặn 5432 rồi mà” → có thể vẫn lọt', { in: 1, size: 17, tone: 'muted', w: 476 })}
${box(690, 175, 520, 250, '', { in: 2, tone: 'green', center: false })}
${text(712, 188, '✅ An toàn', { in: 2, size: 24, tone: 'green', style: 'font-weight:800' })}
${code(712, 235, 476, [{ t: 'db:', in: 2 }, { t: `  ${c('# không có ports:')}`, in: 2 }, { t: 'api:', in: 2 }, { t: '  ports: ["127.0.0.1:8080:8080"]', in: 2 }], { title: 'compose.yaml', size: 18 })}
${box(70, 460, 1140, 170, '<b>Firewall của Ondo-Shop</b><small style="font-size:20px">UFW: chặn hết chiều vào, chỉ mở <b>22</b> (SSH), <b>80</b>, <b>443</b> · nhớ <code>ufw allow OpenSSH</code> <b>trước</b> <code>ufw enable</code> kẻo tự khóa mình ở ngoài · nhà cung cấp VPS thường có thêm firewall riêng</small>', { in: 3, tone: 'amber' })}`,
      say: [
        { t: 'Vậy nên có một quy tắc rất đơn giản: database không có mục ports. Đừng viết 5432 hai chấm 5432 cho tiện, rồi trông vào UFW. Có thể nó vẫn lọt ra Internet.', s: 'Vậy nên có một quy tắc rất đơn giản: database không có mục ports. Đừng viết năm bốn ba hai hai chấm năm bốn ba hai cho tiện, rồi trông vào UFW. Có thể nó vẫn lọt ra Internet.' },
        'Cách an toàn là: db không publish gì cả, còn API chỉ bind vào 127 chấm không chấm không chấm một. Lát nữa bạn sẽ thấy API vẫn gọi được database bình thường, không cần cổng publish nào.',
        'Nói thêm về firewall của Ondo-Shop: UFW chặn hết chiều vào, chỉ mở cổng 22 cho SSH, cổng 80 và 443 cho web. Nhớ cho phép OpenSSH trước khi bật UFW, kẻo tự khóa mình ở ngoài. Nhà cung cấp VPS cũng thường có thêm một lớp firewall riêng, request phải qua được hết.',
      ],
    },
    // ================================================================ 5
    {
      title: 'localhost là nhà ai?',
      html: `
${head('Phần 2 · localhost', '“localhost” = nhà của người đang nói')}
${box(60, 175, 230, 130, '<span class="big">🧑‍💻</span><b>Trình duyệt</b><small>máy khách</small>', { in: 1, tone: 'blue' })}
${box(380, 175, 230, 130, '<span class="big">🚦</span><b>Nginx</b><small>trên VPS</small>', { in: 2, tone: 'violet' })}
${box(700, 175, 230, 130, '<span class="big">⚙️</span><b>container api</b>', { in: 3, tone: 'teal' })}
${box(1020, 175, 200, 130, '<span class="big">🐘</span><b>container db</b>', { in: 3, tone: 'amber' })}
${arrow(292, 240, 378, 240, { in: 1, label: '/api/…', labelDy: -18 })}
${arrow(612, 240, 698, 240, { in: 2, label: ':8080', labelDy: -18 })}
${arrow(932, 240, 1018, 240, { in: 3, label: ':5432', labelDy: -18 })}
${table(60, 345, 1160, [['Ai kết nối', '“localhost” là', 'Ondo-Shop nên gọi'], ['JavaScript trong trình duyệt', '<b>máy của khách</b> 😱', '<code>/api/...</code> cùng tên miền'], ['Nginx trên VPS', 'máy VPS', '<code>127.0.0.1:8080</code>'], ['API trong container', 'chính container API', '<code>db:5432</code> (tên service)']], { in: 1, size: 19, rowIn: [1, 2, 3] })}
${box(60, 575, 1160, 75, '🏷️ Compose tạo mạng riêng, các service gọi nhau bằng <b>tên service</b> · đừng ghi cứng IP container (đổi mỗi lần tạo lại)', { in: 4, tone: 'green', style: 'font-size:19px' })}`,
      say: [
        'Phần hai là từ localhost. Bạn nhớ giùm mình một câu: localhost là nhà của người đang nói. Giống như khi ai đó nói về nhà, thì là nhà của họ, không phải nhà bạn.',
        'Đoạn JavaScript của frontend chạy trong trình duyệt mà gọi localhost, thì nó gọi vào máy của khách hàng. Chắc chắn không có API nào ở đó. Nên frontend phải gọi đường dẫn bắt đầu bằng gạch chéo api, cùng tên miền.',
        { t: 'Nginx trên VPS nói localhost thì là chính máy VPS, nên nó gọi API qua 127.0.0.1:8080, đúng cái cổng mình vừa publish.', s: 'Nginx trên VPS nói localhost thì là chính máy VPS, nên nó gọi API qua một hai bảy chấm không chấm không chấm một, cổng tám không tám không, đúng cái cổng mình vừa publish.' },
        { t: 'Còn API ở trong container mà nói localhost, thì là chính container API. Database đâu có nằm trong đó. Nên API gọi database bằng db:5432, tức là bằng tên service.', s: 'Còn API ở trong container mà nói localhost, thì là chính container API. Database đâu có nằm trong đó. Nên API gọi database bằng d b, cổng năm bốn ba hai, tức là bằng tên service.' },
        'Compose tự tạo một mạng riêng, trong đó các service gọi nhau bằng tên. Đừng ghi cứng địa chỉ IP của container, vì mỗi lần tạo lại nó đổi. Và đây là lý do database không cần publish cổng: API cùng mạng gọi thẳng bằng tên là xong.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Ba nơi cất đồ',
      html: `
${head('Phần 3 · Dữ liệu', 'Ba nơi cất đồ, sống lâu khác nhau')}
${box(70, 165, 360, 270, '<span class="big">📝</span><b>Lớp ghi container</b><small>giấy nháp trên bàn</small><small style="color:#f87171;margin-top:8px">mất khi xóa container</small><small style="margin-top:8px">→ file tạm không cần giữ</small>', { in: 1, tone: 'muted' })}
${box(460, 165, 360, 270, '<span class="big">🗄️</span><b>Volume</b><small>két sắt Docker giữ hộ</small><small style="color:#4ade80;margin-top:8px">sống độc lập container</small><small style="margin-top:8px">→ dữ liệu PostgreSQL</small>', { in: 2, tone: 'amber' })}
${box(850, 165, 360, 270, '<span class="big">📂</span><b>Bind mount</b><small>kệ sách nhà bạn cho mượn</small><small style="color:#60a5fa;margin-top:8px">là thư mục/file trên host</small><small style="margin-top:8px">→ script init, file cấu hình</small>', { in: 3, tone: 'blue' })}
${code(70, 470, 1140, [
  { t: 'volumes:', in: 4 },
  { t: `  - pgdata:/var/lib/postgresql/data                              ${c('# volume (postgres ≤ 17)')}`, in: 4, hl: '4' },
  { t: `  - ./init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro   ${c('# bind mount, chỉ đọc')}`, in: 5, hl: '5' },
], { title: 'compose.yaml', size: 18 })}`,
      say: [
        'Giờ tới tin nhắn thứ ba: dữ liệu. Trong Docker có ba nơi cất đồ, và mỗi nơi sống lâu khác nhau.',
        'Nơi thứ nhất là lớp ghi của container, giống tờ giấy nháp trên bàn. Xóa container là mất. Chỉ hợp cho file tạm.',
        'Nơi thứ hai là volume, giống cái két sắt mà Docker giữ hộ bạn. Nó sống độc lập với container, xóa container thì két vẫn còn. Dữ liệu PostgreSQL phải nằm ở đây.',
        'Nơi thứ ba là bind mount: mượn thẳng một thư mục hay một file có sẵn trên máy host, như cái kệ sách nhà bạn cho container mượn. Hợp với script khởi tạo, file cấu hình mà bạn tự quản lý.',
        'Trong file Compose, dòng pgdata hai chấm đường dẫn là volume. Lưu ý: image postgres từ bản mười tám trở đi đổi đường dẫn dữ liệu. Ondo-Shop dùng postgres bản mười bảy nên vẫn giữ đường cũ.',
        'Dòng init db chấm sh là bind mount, có đuôi ro, nghĩa là chỉ đọc. Đuôi này chỉ khóa ghi qua đúng cái mount đó, chứ không biến cả container thành chỉ đọc.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Mount che mất thư mục',
      html: `
${head('Phần 3 · bẫy', 'Mount đè lên thư mục có sẵn = che mất')}
${box(70, 175, 480, 300, '', { in: 1, tone: 'teal', center: false })}
${text(92, 188, '📦 Trong image', { in: 1, size: 22, style: 'font-weight:700' })}
${bullets(92, 240, 440, [[1, '<code>/app/MySystem.API.dll</code>'], [1, '<code>/app/appsettings.json</code>'], [1, '<code>/app/…</code>']], { size: 20 })}
${arrow(560, 320, 680, 320, { in: 2, label: 'mount', tone: 'red', labelDy: -20 })}
${box(690, 175, 520, 300, '', { in: 2, tone: 'red', center: false })}
${text(712, 188, '▶️ Container chạy', { in: 2, size: 22, style: 'font-weight:700' })}
${text(712, 250, '📂 <code>/app</code> = thư mục trống trên host', { in: 2, size: 20, w: 480 })}
${text(712, 310, '❌ <code>Could not find MySystem.API.dll</code>', { in: 2, size: 19, tone: 'red', w: 480 })}
${text(712, 380, 'DLL vẫn trong image, chỉ bị <b>che</b>, như dán tờ giấy lên bức tranh', { in: 3, size: 18, tone: 'muted', w: 480 })}
${box(70, 520, 1140, 100, '👉 Chỉ mount vào thư mục <b>dành riêng</b> cho dữ liệu hay cấu hình, đừng mount vào thư mục chứa app', { in: 3, tone: 'amber', style: 'font-size:21px' })}`,
      say: [
        'Có một cái bẫy với mount mà mình muốn bạn biết trước. Trong image, thư mục app đang chứa file dll và cấu hình.',
        'Giờ bạn lỡ mount một thư mục trống trên máy host vào đúng đường dẫn app. Container chạy lên, nhìn vào app thì chỉ thấy thư mục trống, và báo không tìm thấy file dll.',
        'File dll không mất đâu, nó vẫn nằm trong image. Chỉ là bị mount che mất, như dán một tờ giấy trắng lên bức tranh. Nên chỉ mount vào thư mục dành riêng cho dữ liệu hay cấu hình, đừng mount vào thư mục chứa app.',
      ],
    },
    // ================================================================ 8
    {
      title: 'stop, down, down -v',
      html: `
${head('Phần 3 · lệnh nào xóa gì', 'stop · down · down -v')}
${table(70, 170, 1140, [['Lệnh', 'Container', 'Volume dữ liệu'], ['<code>docker compose stop</code>', 'dừng, vẫn còn', '<span style="color:#4ade80">còn</span>'], ['<code>docker compose down</code>', 'xóa', '<span style="color:#4ade80"><b>còn</b></span>'], ['<code>docker compose down -v</code>', 'xóa', '<span style="color:#f87171"><b>BỊ XÓA</b></span>']], { in: 1, size: 22, rowIn: [1, 2, 3] })}
${box(70, 420, 560, 210, '<b>🔍 Tin nhắn số 3: “database trống trơn”</b><small>Tên volume có tiền tố tên project. Thư mục mới → project mới → volume mới, trống. <b>Dữ liệu cũ vẫn nằm ở volume cũ.</b></small>', { in: 4, tone: 'blue' })}
${box(650, 420, 560, 210, '<b>⚠️ Volume không phải backup</b><small>Nằm trên cùng ổ đĩa. Mất VPS, hỏng ổ, xóa nhầm bảng → không cứu được. Backup = bản sao <b>ở nơi khác</b>, <b>đã thử restore</b> (Bài 13).</small>', { in: 5, tone: 'red' })}`,
      say: [
        'Ba lệnh này nghe na ná nhau nhưng hậu quả khác hẳn. Lệnh stop chỉ dừng container, container vẫn còn, dữ liệu vẫn còn.',
        'Lệnh down xóa container, nhưng named volume vẫn được giữ lại. Đây là lệnh bạn dùng hằng ngày, yên tâm.',
        'Còn down trừ v thì xóa luôn cả volume. Với database thật, đó là mất trắng. Bạn nên tập thói quen dừng lại một giây mỗi khi tay định gõ trừ v.',
        'Giờ giải thích được tin nhắn số ba rồi. Tên volume có gắn tên project phía trước, mà tên project mặc định lấy theo tên thư mục.',
        'Chép sang thư mục mới, Compose tưởng là project mới, tạo volume mới trống trơn. Dữ liệu cũ vẫn nằm yên ở volume cũ, chưa mất đâu.',
        'Và nhớ: volume không phải backup. Nó nằm trên cùng ổ đĩa với máy. Mất VPS, hỏng ổ, hay lỡ xóa một bảng, là volume không cứu được. Backup thật là bản sao để ở nơi khác, và đã thử khôi phục thành công. Bài 13 mình làm việc này.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Mật khẩu chỉ đọc lần đầu',
      html: `
${head('Phần 3 · tin nhắn số 2', 'PostgreSQL chỉ đọc mật khẩu lần đầu')}
${box(70, 175, 340, 200, '<span class="big">🆕</span><b>Lần 1: volume trống</b><small><code>POSTGRES_PASSWORD</code> → role <code>postgres</code></small><small>init-db.sh: <code>APP_DB_PASSWORD</code> → role <code>ondo_app</code></small>', { in: 1, tone: 'green' })}
${arrow(415, 275, 510, 275, { in: 2 })}
${box(515, 175, 340, 200, '<span class="big">✏️</span><b>Sửa .env</b><small>đổi <code>APP_DB_PASSWORD</code></small><small>tạo lại container</small>', { in: 2, tone: 'muted' })}
${arrow(860, 275, 955, 275, { in: 2 })}
${box(960, 175, 250, 200, '<span class="big">🙈</span><b>Lần 2: volume có dữ liệu</b><small style="color:#f87171">bỏ qua hết</small>', { in: 2, tone: 'red' })}
${text(70, 400, 'Role <code>ondo_app</code> trong DB vẫn giữ <b>mật khẩu cũ</b>, còn API (đăng nhập bằng <code>ondo_app</code>) cầm <b>mật khẩu mới</b> → <code>password authentication failed</code>', { in: 3, size: 20, w: 1140 })}
${box(70, 470, 740, 170, '<b>✅ Sửa đúng</b><small>1. psql bằng <code>postgres</code>: <code>ALTER ROLE ondo_app PASSWORD …</code><br>2. <code>APP_DB_PASSWORD</code> trong .env đúng mật khẩu đó<br>3. Tạo lại riêng API: <code>up -d --no-deps api</code></small>', { in: 4, tone: 'green', center: false })}
${box(840, 470, 370, 170, '<b>❌ Đừng</b><small>xóa volume “cho sạch”: mất luôn dữ liệu</small>', { in: 5, tone: 'red' })}`,
      say: [
        'Còn tin nhắn số hai, chuyện mật khẩu. Ondo-Shop có hai tài khoản database. Tài khoản quản trị postgres lấy mật khẩu từ POSTGRES PASSWORD. Tài khoản ondo app, mà API dùng, do script init tạo với mật khẩu APP DB PASSWORD. Cả hai chỉ được đọc một lần duy nhất: khi volume còn trống.',
        'Lần sau, volume đã có dữ liệu, bạn có sửa file env rồi tạo lại container bao nhiêu lần, nó cũng bỏ qua hết.',
        'Thế là trong database, tài khoản ondo app vẫn giữ mật khẩu cũ, trong khi API lại cầm mật khẩu mới đi gõ cửa. Kết quả: sai mật khẩu. Nếu đổi POSTGRES PASSWORD thì người hỏng là service migrate, vì chỉ migrate dùng tài khoản postgres.',
        'Cách sửa đúng là đổi mật khẩu ngay trong PostgreSQL trước: vào psql bằng tài khoản postgres, chạy ALTER ROLE ondo app với mật khẩu mới. Rồi để APP DB PASSWORD trong file env đúng mật khẩu đó, và tạo lại riêng container API, cờ no deps để khỏi đụng database.',
        'Còn cách sai, mà nhiều người làm: xóa volume cho sạch để nó khởi tạo lại. Làm vậy là mất luôn dữ liệu. Với máy lab thì không sao, với production thì thảm họa.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán: down rồi up',
      html: `
${head('Đến lượt bạn', 'down rồi up, bảng còn không?')}
${term(70, 160, 1140, 330, [
  { cmd: 'docker compose up -d', in: 0 },
  { cmd: 'docker compose exec db psql -U postgres -c "CREATE TABLE t(x int); INSERT INTO t VALUES (1);"', in: 0 },
  { cmd: 'docker compose down', in: 0 },
  { cmd: 'docker compose up -d', in: 0 },
  { cmd: 'docker compose exec db psql -U postgres -c "SELECT * FROM t;"', in: 0 },
  { out: ' x = 1   (1 row)', in: 1, tone: 'green' },
  { cmd: 'docker compose down -v', in: 2 },
  { out: 'Volume vol-test_pgdata  Removed', in: 2, tone: 'red' },
])}
${pill(70, 520, '✅ down: volume còn → SELECT trả 1', { in: 1, tone: 'green', style: 'font-size:20px' })}
${pill(640, 520, '🗑️ down -v: volume bị xóa → lần sau DB sạch', { in: 2, tone: 'red', style: 'font-size:20px' })}`,
      say: [
        { t: 'Bài tập để bạn tự thấy. Bật một container postgres có volume, tạo bảng t và chèn số 1. Rồi down, rồi up lại, và SELECT. Bạn đoán xem: bảng còn hay mất?', pause: 'Sau down rồi up, SELECT trả về gì? Ghi dự đoán.' },
        'Còn nguyên, trả về số 1. Down chỉ xóa container, volume vẫn giữ.',
        'Cuối cùng chạy down trừ v để dọn. Lúc này volume mới thật sự bị xóa, lần up tiếp theo database sẽ sạch trơn.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Bí mật đi đường nào',
      html: `
${head('Phần 4 · Cấu hình và bí mật', 'Năm cơ chế, dễ nhầm vai trò')}
${table(70, 160, 1140, [['Cơ chế', 'Dùng để', 'Dễ nhầm'], ['<code>.env</code> cạnh compose.yaml', 'điền giá trị cho <code>${TEN}</code> khi Compose <b>đọc file</b>', '<b>không</b> tự vào container'], ['<code>environment:</code>', 'biến môi trường cho tiến trình trong container', 'ai <code>docker inspect</code> được thì đọc được'], ['<code>env_file:</code>', 'nạp biến từ file <b>vào container</b>', 'khác vai trò với .env nội suy'], ['<code>ARG</code>', 'tham số lúc <b>build</b>', 'lộ trong lịch sử image'], ['<code>ENV</code> trong Dockerfile', 'ghi giá trị <b>vào image</b>', '<b style="color:#f87171">không bao giờ</b> ghi mật khẩu']], { in: 1, size: 18, rowIn: [1, 2, 3, 4, 5] })}
${box(70, 525, 1140, 110, '📋 <b>.env</b> như tờ ghi chú để <b>điền form</b> (compose.yaml) · <b>environment</b> mới là thứ thật sự <b>trao tận tay</b> app', { in: 6, tone: 'violet', style: 'font-size:21px' })}`,
      say: [
        'Phần cuối: cấu hình và bí mật. Có năm cơ chế, và cái khó là chúng nghe giống nhau nhưng vai trò khác nhau.',
        'File env nằm cạnh compose yaml chỉ dùng để điền giá trị vào chỗ đô la ngoặc nhọn khi Compose đọc file. Nó không tự đổ vào container đâu.',
        'Mục environment mới là thứ đưa biến môi trường vào tiến trình trong container. Có điều, ai chạy được docker inspect thì đọc được hết.',
        'env file thì nạp biến từ một file thẳng vào container, khác vai trò với file env dùng để điền.',
        'ARG là tham số lúc build, và có thể lộ trong lịch sử image, nên không dùng để truyền bí mật.',
        'ENV trong Dockerfile thì ghi thẳng giá trị vào image. Không bao giờ ghi mật khẩu ở đây.',
        'Một hình ảnh cho dễ nhớ: file env như tờ giấy nháp để bạn điền vào cái form là compose yaml. Còn environment mới là thứ thật sự trao tận tay cho app.',
      ],
    },
    // ================================================================ 12
    {
      title: 'Chuỗi kết nối Ondo-Shop',
      html: `
${head('Phần 4 · Ondo-Shop', 'Đưa chuỗi kết nối vào API')}
${code(50, 160, 1180, [
  { t: 'environment:', in: 0 },
  { t: `  <span style="background:#60a5fa33">ConnectionStrings__PostgresSql</span>: Host=<span style="background:#4ade8033">db</span>;Port=5432;Database=ondo_shop;`, in: 0 },
  { t: `      Username=ondo_app;Password=<span style="background:#fbbf2433">\${APP_DB_PASSWORD:?Set APP_DB_PASSWORD}</span>   ${c('# vẫn là một dòng')}`, in: 0 },
], { title: 'compose.yaml', size: 18 })}
${box(50, 335, 370, 165, '<b style="color:#60a5fa">__ thành :</b><small>ASP.NET Core đọc thành <code>ConnectionStrings:PostgresSql</code>. Tên phải khớp đúng tên code đọc: <b>PostgresSql</b>, không phải Default.</small>', { in: 1, tone: 'blue' })}
${box(455, 335, 370, 165, '<b style="color:#4ade80">Host=db</b><small>gọi database bằng tên service trong mạng Compose</small>', { in: 2, tone: 'green' })}
${box(860, 335, 370, 165, '<b style="color:#fbbf24">:?</b><small>lấy từ .env; <b>thiếu thì Compose dừng</b> thay vì chạy với mật khẩu rỗng</small>', { in: 3, tone: 'amber' })}
${box(50, 520, 1180, 110, '⚠️ <code>docker compose config</code> <b>in ra cả mật khẩu</b> → dùng <code>config --quiet</code> để chỉ kiểm tra cú pháp · đừng <code>source .env</code> trong Bash', { in: 4, tone: 'red', style: 'font-size:20px' })}`,
      say: [
        'Ghép lại thành dòng cấu hình thật của Ondo-Shop. Dòng này đưa chuỗi kết nối database vào API qua environment.',
        'Để ý tên biến có hai dấu gạch dưới. ASP.NET Core đổi hai gạch dưới thành dấu hai chấm, nên nó đọc ra khóa ConnectionStrings hai chấm PostgresSql. Tên phải khớp đúng tên trong code: Ondo-Shop đọc PostgresSql, không phải Default.',
        'Host bằng db: gọi database bằng tên service, đúng như phần localhost vừa rồi.',
        'Còn mật khẩu lấy từ file env, qua cú pháp đô la ngoặc nhọn, có thêm dấu hai chấm chấm hỏi. Nghĩa là: thiếu biến này thì Compose dừng lại báo lỗi, chứ không lặng lẽ chạy với mật khẩu rỗng.',
        'Một lưu ý nhỏ: lệnh docker compose config in ra toàn bộ cấu hình đã điền, có cả mật khẩu. Muốn chỉ kiểm tra cú pháp thì thêm cờ quiet. Và đừng source file env trong Bash, nó là file cấu hình, không phải script.',
      ],
    },
    // ================================================================ 13
    {
      title: 'Ba nơi cấm để bí mật',
      html: `
${head('Phần 4 · cấm', 'Ba nơi không bao giờ giữ bí mật backend')}
${box(70, 170, 360, 300, '<span class="big">📢</span><b>Biến VITE_* của frontend</b><small>Vite nhúng vào JavaScript gửi cho trình duyệt → <b>ai cũng đọc được</b></small>', { in: 1, tone: 'red' })}
${box(460, 170, 360, 300, '<span class="big">📦</span><b>ENV / ARG trong Dockerfile</b><small>COPY file credential rồi xóa ở lớp sau? <b>Lớp cũ vẫn còn</b>. Cần token lúc build → dùng <b>build secret</b></small>', { in: 2, tone: 'red' })}
${box(850, 170, 360, 300, '<span class="big">🌍</span><b>Git, log, ảnh chụp, issue công khai</b><small>Lỡ lộ lên GitHub: <b>thu hồi</b> khóa trước, dọn lịch sử sau</small>', { in: 3, tone: 'red' })}
${box(70, 510, 1140, 120, '🔐 Ondo-Shop: <code>.env</code> trên VPS, quyền <b>600</b> (chỉ chủ đọc được), chứa <code>POSTGRES_PASSWORD</code>, <code>APP_DB_PASSWORD</code> · compose dùng <code>${APP_DB_PASSWORD:?…}</code>', { in: 4, tone: 'green', style: 'font-size:20px' })}`,
      say: [
        'Và đây là ba nơi không bao giờ được để bí mật của backend. Thứ nhất: biến bắt đầu bằng VITE của frontend. Vite nhúng chúng thẳng vào file JavaScript gửi cho trình duyệt. Mở công cụ dev ra là ai cũng đọc được. Nó giống như dán mật khẩu lên bảng tin công cộng.',
        'Thứ hai: ENV hay ARG trong Dockerfile. Cũng đừng nghĩ chép file chứa mật khẩu vào rồi xóa ở lớp sau là xong. Lớp cũ vẫn còn trong image. Nếu thật sự cần token lúc build, dùng tính năng build secret của Docker.',
        'Thứ ba: Git, log, ảnh chụp màn hình, issue công khai. Lỡ đẩy mật khẩu lên GitHub thì việc đầu tiên là thu hồi, đổi khóa ngay. Dọn lịch sử Git là việc làm sau.',
        'Còn Ondo-Shop làm thế nào? File env nằm trên VPS, đặt quyền sáu không không, tức là chỉ chủ file đọc được. Trong đó có hai mật khẩu database: của postgres và của ondo app. Compose đọc qua cú pháp chấm hỏi, thiếu là dừng.',
      ],
    },
    // ================================================================ 14
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '🚪 <b>Listen ≠ publish ≠ firewall</b> · API publish <code>127.0.0.1:8080:8080</code> khi chỉ Nginx gọi'],
  [2, '🏠 <b>localhost = nhà người đang nói</b> · trong Compose gọi nhau bằng tên service'],
  [3, '🐘 Database <b>không có</b> <code>ports:</code> · Docker có thể vượt UFW'],
  [4, '🗄️ Volume sống qua <code>down</code>, <code>down -v</code> xóa nó · volume ≠ backup'],
  [5, '🔑 <code>POSTGRES_PASSWORD</code>, <code>APP_DB_PASSWORD</code>, script init: chỉ đọc khi volume trống'],
  [6, '📋 <code>.env</code> để điền · <code>environment</code> vào container · <code>VITE_*</code> là công khai'],
], { size: 22 })}
${box(70, 560, 1140, 85, '📝 Quiz dưới video → vẽ sơ đồ 3 nghĩa của localhost → thử volume qua down → <b>Bài 3:</b> Docker Compose', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: listen, publish và firewall là ba lớp cửa khác nhau. API chỉ cần publish trên 127 chấm không chấm không chấm một, vì chỉ Nginx gọi nó.',
        'Hai: localhost là nhà của người đang nói. Trong Compose, các service gọi nhau bằng tên.',
        'Ba: database không có mục ports. Và nhớ, Docker có thể vượt qua UFW.',
        'Bốn: volume sống qua lệnh down, nhưng down trừ v thì xóa nó. Và volume không phải backup.',
        'Năm: hai mật khẩu database và script init chỉ được đọc khi volume còn trống.',
        'Sáu: file env để điền vào compose, environment mới vào container, còn biến VITE là công khai. Làm quiz và bài tập nhé, hẹn bạn ở bài 3 với Docker Compose.',
      ],
    },
  ],
};
