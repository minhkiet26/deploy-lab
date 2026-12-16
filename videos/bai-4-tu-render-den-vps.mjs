// Video bài giảng: Bài 4 - Từ Render đến VPS
// Khái niệm: VPS, Cloud/IaaS/PaaS/SaaS, IP-cổng-đường dẫn, Firewall, Port publish
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

export default {
  lesson: 'Bài 4 - Từ Render đến VPS',
  scenes: [
    // ================================================================ 1
    {
      title: 'Từ khách sạn ra căn hộ trống',
      html: `
${head('Chặng 2 · Bài 4', 'Từ Render đến VPS')}
${box(70, 170, 520, 300, '<span class="big">🏨</span><b>Render = ở khách sạn</b><small>có lễ tân, dọn phòng, khóa cửa, điện nước</small><small style="margin-top:8px">tắt laptop, backend vẫn chạy · có sẵn HTTPS</small>', { in: 1, tone: 'teal' })}
${arrow(595, 320, 685, 320, { in: 2 })}
${box(690, 170, 520, 300, '<span class="big">🏚️</span><b>VPS = thuê căn hộ trống</b><small>nhận về <b>một địa chỉ IP + một tài khoản SSH</b></small><small style="margin-top:8px">không URL, không HTTPS, không gì đang chạy</small>', { in: 2, tone: 'amber' })}
${box(70, 505, 1140, 130, '<b style="font-size:26px">Ai làm những việc trước giờ bạn không thấy? → Bạn.</b><small style="font-size:20px">Chặng 2: hiểu VPS, DNS, HTTPS, SSH và chuẩn bị máy thật</small>', { in: 3, tone: 'violet' })}`,
      say: [
        'Chào bạn, chào mừng sang chặng hai. Chặng một mình đã chạy được Ondo-Shop bằng Compose trên máy. Giờ là lúc đưa nó ra ngoài đời.',
        'Có lẽ trước giờ bạn deploy trên Render. Render giống như ở khách sạn: có lễ tân, có người dọn phòng, có khóa cửa, điện nước đầy đủ. Bạn tắt laptop, backend vẫn chạy. HTTPS có sẵn, bạn chưa bao giờ phải nghĩ tới.',
        'Còn thuê một VPS thì giống thuê một căn hộ trống trơn. Thứ bạn nhận về chỉ có một địa chỉ IP và một tài khoản SSH. Không có đường link, không có HTTPS, không có gì đang chạy cả.',
        'Vậy những việc mà Render âm thầm làm thay bạn, giờ ai làm? Câu trả lời là: bạn. Chặng này mình học dần từng việc đó.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Máy chủ, VPS, Cloud',
      html: `
${head('Phần 1 · Khái niệm', 'Máy chủ · VPS · Cloud')}
${box(70, 165, 360, 300, '<span class="big">🖥️</span><b>Máy chủ (server)</b><small>① phần cứng cung cấp tài nguyên</small><small>② <b>chương trình</b> chờ và xử lý yêu cầu</small><small style="margin-top:8px">Kestrel: máy chủ web · PostgreSQL: máy chủ CSDL</small>', { in: 1, tone: 'blue' })}
${box(460, 165, 360, 300, '<span class="big">📦</span><b>VPS</b><small>máy chủ <b>ảo</b> có vCPU, RAM, ổ đĩa riêng và quyền quản trị</small><small>chạy trên máy vật lý của nhà cung cấp</small><small style="margin-top:8px">mới tạo = Ubuntu vừa cài, chưa có gì</small>', { in: 2, tone: 'amber' })}
${box(850, 165, 360, 300, '<span class="big">☁️</span><b>Cloud</b><small>một <b>mô hình</b>: tài nguyên qua mạng, tự phục vụ, co giãn, tính theo mức dùng</small><small style="margin-top:8px">rộng hơn thuê máy: DB quản lý sẵn, kho file, hàng đợi…</small>', { in: 3, tone: 'teal' })}
${box(70, 500, 1140, 120, '🧩 Một máy ảo trên cloud có thể đóng đúng vai “VPS” · Cloud không chỉ là “máy của người khác”', { in: 4, tone: 'muted', style: 'font-size:21px' })}`,
      say: [
        'Trước tiên, mình gỡ rối mấy từ hay bị dùng lẫn lộn.',
        'Máy chủ, hay server, có hai nghĩa. Nghĩa thứ nhất là cái máy phần cứng cung cấp tài nguyên. Nghĩa thứ hai là một chương trình ngồi chờ và xử lý yêu cầu. Ví dụ Kestrel là máy chủ web của ASP.NET Core, PostgreSQL là máy chủ cơ sở dữ liệu.',
        'VPS là một máy chủ ảo: bạn được cấp một phần CPU, RAM, ổ đĩa và toàn quyền quản trị, chạy trên máy vật lý của nhà cung cấp. Lúc mới tạo, nó giống một máy Ubuntu vừa cài xong: chưa có Ondo-Shop, chưa biết tên miền của bạn là gì.',
        'Cloud thì là một mô hình: thuê tài nguyên qua mạng, tự bấm là có, co giãn được, dùng bao nhiêu trả bấy nhiêu. Nó rộng hơn chuyện thuê máy nhiều: có database quản lý sẵn, kho lưu file, hàng đợi, và đủ thứ khác.',
        'Nên một máy ảo thuê trên cloud hoàn toàn có thể đóng đúng vai một VPS. Cloud không chỉ đơn giản là máy của người khác.',
      ],
    },
    // ================================================================ 3
    {
      title: 'IaaS, PaaS, SaaS: chuyện pizza',
      html: `
${head('Phần 1 · Ai lo phần nào', 'IaaS · PaaS · SaaS')}
${box(70, 165, 360, 260, '<span class="big">🧑‍🍳</span><b>IaaS: thuê bếp</b><small>bạn thuê: <b>máy ảo / VPS</b></small><small style="margin-top:8px">tự lo: hệ điều hành, phần mềm, cấu hình, dữ liệu</small>', { in: 1, tone: 'amber' })}
${box(460, 165, 360, 260, '<span class="big">🛵</span><b>PaaS: gọi giao tận nơi</b><small>bạn thuê: <b>chỗ chạy app</b> (Render)</small><small style="margin-top:8px">tự lo: code, cấu hình app, dữ liệu, theo dõi</small>', { in: 2, tone: 'teal' })}
${box(850, 165, 360, 260, '<span class="big">🍕</span><b>SaaS: ăn tại tiệm</b><small>bạn dùng: <b>app hoàn chỉnh</b> (Gmail)</small><small style="margin-top:8px">tự lo: tài khoản và dữ liệu của mình</small>', { in: 3, tone: 'blue' })}
${box(70, 460, 1140, 170, '<b>⚖️ Trách nhiệm chia đôi</b><small style="font-size:20px">Mô hình nào thì <b>lỗi phân quyền trong code của bạn vẫn là của bạn</b>. HTTPS của nền tảng không sửa được một API lỡ trả đơn hàng của người khác.</small>', { in: 4, tone: 'red' })}`,
      say: [
        'Ba chữ IaaS, PaaS, SaaS nghe thì rối, nhưng mình ví với chuyện ăn pizza là dễ nhớ ngay.',
        'IaaS là thuê bếp: người ta cho bạn cái bếp với lò nướng, còn bột, nhân, nướng thế nào là bạn tự lo. Trong máy tính, bạn thuê máy ảo, rồi tự lo hệ điều hành, phần mềm, cấu hình và dữ liệu. VPS thuộc loại này.',
        'PaaS là gọi pizza giao tận nơi: bạn chỉ chọn món. Render là PaaS: bạn đưa code, nó lo chỗ chạy. Bạn vẫn phải lo code, cấu hình app, dữ liệu, và để mắt xem app chạy có ổn không.',
        'SaaS là ăn ngay tại tiệm: mọi thứ có sẵn. Ví dụ Gmail: bạn chỉ lo tài khoản và dữ liệu của mình.',
        'Nhưng có một điều không đổi dù chọn kiểu nào: lỗi trong code của bạn vẫn là của bạn. Nền tảng có HTTPS xịn tới đâu cũng không sửa được một API lỡ trả đơn hàng của người này cho người khác.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Render đã làm gì cho bạn',
      html: `
${head('Phần 2 · Danh sách việc phải tự làm', 'Render đã âm thầm làm gì?')}
${table(70, 160, 1140, [['Trên Render', 'Trên VPS bạn phải tự', 'Học ở'], ['Chọn gói, bấm tạo', 'tạo VPS, cài Docker, Nginx', 'Bài 6'], ['Nhập biến môi trường trên dashboard', 'tạo <code>.env</code> quyền 600 trên VPS', 'Bài 11'], ['Xem log trên web', '<code>docker compose logs</code>, log Nginx, <code>journalctl</code>', 'Bài 15'], ['Nhận <code>xxx.onrender.com</code> có HTTPS', 'DNS, Nginx, chứng chỉ, gia hạn', 'Bài 5'], ['Bấm deploy / tự deploy khi push', 'build, chuyển phiên bản, kiểm tra, rollback', 'Bài 12–13']], { in: 1, size: 19, rowIn: [1, 2, 3, 4, 5] })}
${box(70, 520, 1140, 110, '🗺️ Bảng này chính là <b>bản đồ của cả khóa học</b>: mỗi dòng là một bài phía trước', { in: 6, tone: 'violet', style: 'font-size:22px' })}`,
      say: [
        'Giờ liệt kê thử xem Render đã âm thầm làm gì cho bạn. Trên Render, bạn chọn gói rồi bấm tạo. Trên VPS, bạn phải tự tạo máy, cài Docker, cài Nginx. Bài 6 mình làm.',
        'Trên Render, bạn nhập biến môi trường vào dashboard. Trên VPS, bạn tạo file env với quyền chỉ chủ được đọc. Bài 11.',
        'Render có trang xem log. Trên VPS, bạn dùng docker compose logs, log của Nginx, và journalctl.',
        'Render cho bạn sẵn một địa chỉ onrender chấm com có HTTPS. Trên VPS, bạn tự cấu hình DNS, Nginx, xin chứng chỉ, và lo gia hạn. Đó là bài 5.',
        'Và Render tự deploy mỗi khi bạn push. Trên VPS, bạn tự build, tự chuyển phiên bản, kiểm tra, và quay lại bản cũ khi lỗi. Đó là bài 12 và 13.',
        'Bạn thấy không, bảng này chính là bản đồ của cả khóa học. Mỗi dòng là một bài phía trước.',
      ],
    },
    // ================================================================ 5
    {
      title: 'IP, cổng, đường dẫn',
      html: `
${head('Phần 3 · Đọc một địa chỉ', 'IP tìm máy · cổng tìm chương trình')}
${box(70, 165, 160, 100, '<b>http://</b><small>giao thức</small>', { in: 1, tone: 'muted', hl: '1' })}
${box(245, 165, 300, 100, '<b>203.0.113.10</b><small>IP: tìm đúng máy</small>', { in: 1, tone: 'blue', hl: '1' })}
${box(560, 165, 160, 100, '<b>:8080</b><small>cổng: đúng chương trình</small>', { in: 2, tone: 'amber', hl: '2' })}
${box(735, 165, 475, 100, '<b>/api/v1/product</b><small>đường dẫn: app chọn controller</small>', { in: 3, tone: 'teal', hl: '3' })}
${text(70, 285, '🏢 địa chỉ tòa nhà → 🚪 số phòng → 🙋 người trong phòng', { in: 3, size: 20, tone: 'muted', w: 1140, align: 'center' })}
${table(70, 345, 1140, [['Giá trị', 'Ý nghĩa'], ['IP công khai', 'đi tới được từ Internet (vẫn cần firewall cho phép)'], ['IP riêng', 'chỉ dùng trong mạng riêng'], ['<code>127.0.0.1</code> / localhost', 'chính môi trường đang kết nối'], ['bind <code>0.0.0.0</code>', 'nghe trên <b>mọi</b> giao diện IPv4 · <b>không phải</b> địa chỉ để khách gõ vào']], { in: 4, size: 19, rowIn: [4, 4, 5, 5] })}`,
      say: [
        'Phần ba là đọc một địa chỉ. Lấy ví dụ: http, hai chấm, gạch gạch, rồi một dãy IP, cổng tám không tám không, rồi đường dẫn api v1 product.',
        'Giao thức cho biết nói chuyện bằng ngôn ngữ gì. IP giúp tìm đúng cái máy. Như địa chỉ một tòa nhà.',
        'Cổng giúp tìm đúng chương trình trên máy đó. Như số phòng trong tòa nhà.',
        'Còn đường dẫn thì do app tự quyết định: controller nào xử lý. Như người trong phòng nhận việc.',
        'Vài loại địa chỉ cần phân biệt. IP công khai thì từ Internet đi tới được, nhưng vẫn cần firewall cho phép. IP riêng chỉ dùng trong mạng nội bộ. 127 chấm không chấm không chấm một, hay localhost, là chính môi trường đang kết nối.',
        'Còn 0 chấm 0 chấm 0 chấm 0 thì hay bị hiểu nhầm. Khi app bind vào địa chỉ này, nghĩa là nó nghe trên mọi giao diện mạng. Đó không phải là địa chỉ để khách gõ vào trình duyệt.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Các lớp cửa',
      html: `
${head('Phần 4 · Firewall', 'Request phải qua MỌI lớp cửa')}
${box(70, 165, 300, 120, '☁️ <b>Firewall nhà cung cấp</b>', { in: 1, tone: 'muted' })}
${arrow(375, 225, 445, 225, { in: 1 })}
${box(450, 165, 300, 120, '🧱 <b>UFW trên VPS</b>', { in: 1, tone: 'amber' })}
${arrow(755, 225, 825, 225, { in: 1 })}
${box(830, 165, 380, 120, '👂 <b>Chương trình nghe đúng cổng?</b>', { in: 1, tone: 'teal' })}
${table(70, 320, 1140, [['Cổng', 'Ai cần', 'Mục đích'], ['<b>22</b>/TCP', 'bạn (ưu tiên IP tin cậy)', 'SSH'], ['<b>80</b>/TCP', 'người dùng, Let’s Encrypt', 'HTTP, rồi chuyển sang HTTPS'], ['<b>443</b>/TCP', 'người dùng', 'website + API qua HTTPS'], ['8080', '<b>chỉ</b> Nginx trên VPS (loopback)', 'Nginx → API'], ['5432', '<b>chỉ</b> mạng Docker nội bộ', 'API → PostgreSQL']], { in: 2, size: 17, rowIn: [2, 2, 2, 3, 3] })}
${pill(70, 640, '🌍 Ra Internet chỉ có 22 · 80 · 443', { in: 4, tone: 'green', style: 'font-size:20px' })}`,
      say: [
        'Phần bốn là các lớp cửa. Một request từ Internet muốn vào được phải qua mọi lớp: firewall của nhà cung cấp, rồi UFW trên VPS, rồi cuối cùng có chương trình nào đang nghe đúng cổng đó không. Một lớp cho phép chưa có nghĩa là tất cả đều cho phép.',
        'Ondo-Shop cần mấy cổng? Cổng 22 cho SSH, dành cho bạn, tốt nhất chỉ cho phép từ IP tin cậy. Cổng 80 cho HTTP, để người dùng vào và để Let’s Encrypt xác minh tên miền, rồi chuyển sang HTTPS. Cổng 443 cho website và API qua HTTPS.',
        'Còn cổng 8080 chỉ để Nginx trên chính VPS gọi vào API, qua loopback. Cổng 5432 chỉ dùng trong mạng nội bộ của Docker, để API gọi PostgreSQL.',
        'Vậy thứ mở ra Internet chỉ có ba cổng: 22, 80 và 443. Mọi thứ khác đóng hết. Bài 6 mình sẽ cấu hình đúng như vậy.',
        'Bạn nhớ lại bài 2: cổng Docker publish có thể vượt qua UFW. Nên ngoài firewall, mình còn chặn từ gốc: database không publish, API chỉ bind loopback.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Theo dấu một request',
      html: `
${head('Phần 5 · Theo dấu', 'Một lần xem danh sách sản phẩm')}
${box(40, 160, 190, 110, '<span class="big">🧑‍💻</span><b>Trình duyệt</b>', { in: 0, tone: 'blue' })}
${box(40, 380, 190, 110, '<span class="big">📖</span><b>DNS</b>', { in: 1, tone: 'muted' })}
${arrow(120, 275, 120, 375, { in: 1 })}
${arrow(155, 375, 155, 275, { in: 1, label: '203.0.113.10', labelDy: 30, tone: 'green' })}
${box(340, 160, 220, 110, '<span class="big">🚦</span><b>Nginx</b><small>trên VPS</small>', { in: 2, tone: 'violet' })}
${arrow(235, 215, 335, 215, { in: 2, label: 'HTTPS 443', labelDy: -18 })}
${box(670, 160, 240, 110, '<span class="big">⚙️</span><b>API</b><small>container</small>', { in: 3, tone: 'teal' })}
${arrow(565, 215, 665, 215, { in: 3, label: 'HTTP :8080', labelDy: -18 })}
${box(1010, 160, 210, 110, '<span class="big">🐘</span><b>PostgreSQL</b>', { in: 4, tone: 'amber' })}
${arrow(915, 215, 1005, 215, { in: 4, label: 'db:5432', labelDy: -18 })}
${arrow(1005, 250, 915, 250, { in: 5, tone: 'green' })}${arrow(665, 250, 565, 250, { in: 5, label: 'JSON 200', labelDy: 22, tone: 'green' })}${arrow(335, 250, 235, 250, { in: 5, tone: 'green' })}
${box(340, 330, 880, 150, '<b>🧠 Phần bạn đã quen giữ nguyên</b><small style="font-size:19px">middleware → controller → service → <code>AppDbContext</code>. Deploy chỉ thêm các lớp <b>phía trước</b> middleware và quyết định tiến trình chạy ở đâu.</small>', { in: 6, tone: 'blue' })}
${box(40, 520, 1180, 115, '🔍 <b>Giao diện có mà danh sách trống?</b> Trình duyệt tải HTML/JS <b>trước</b>, JS mới gọi API. Thường là <b>frontend tải được, request API lỗi</b> → mở tab Network: URL, status, body.', { in: 7, tone: 'amber', style: 'font-size:19px' })}`,
      say: [
        'Phần năm mình theo dấu một việc rất bình thường: khách mở trang xem danh sách sản phẩm. Mọi thứ bắt đầu từ trình duyệt.',
        'Trình duyệt chỉ biết tên miền, nên việc đầu tiên là hỏi DNS: địa chỉ IP của shop là gì? DNS trả về một dãy IP. Giống tra danh bạ.',
        'Có IP rồi, trình duyệt gửi request HTTPS tới cổng 443 của VPS. Người đón ở cửa là Nginx.',
        { t: 'Nginx chuyển request vào API qua HTTP thường, địa chỉ 127.0.0.1 cổng 8080, giữ nguyên đường dẫn.', s: 'Nginx chuyển request vào API qua HTTP thường, địa chỉ một hai bảy chấm không chấm không chấm một, cổng tám không tám không, giữ nguyên đường dẫn.' },
        'API truy vấn PostgreSQL qua AppDbContext, bằng tên db, cổng 5432 trong mạng Docker.',
        'Dữ liệu đi ngược về: PostgreSQL trả cho API, API trả JSON mã 200 cho Nginx, Nginx gửi về trình duyệt qua HTTPS.',
        'Bạn để ý: phần bạn đã quen, từ middleware tới controller, service, AppDbContext, giữ y nguyên. Deploy chỉ thêm mấy lớp phía trước middleware, và quyết định tiến trình chạy ở đâu.',
        'Một mẹo gỡ lỗi rất hay dùng: giao diện hiện đẹp mà danh sách trống trơn. Vì trình duyệt tải HTML và JavaScript trước, rồi JavaScript mới gọi API. Nên thường là frontend tải được, nhưng request API bị lỗi. Mở tab Network ra, xem URL, mã trạng thái và nội dung trả về của request API trước tiên.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Chọn máy',
      html: `
${head('Phần 6 · Chọn VPS', 'Mốc khởi đầu, đo rồi mới nâng')}
${box(70, 165, 520, 250, '<b>🖥️ Đề xuất khởi đầu</b><small style="font-size:20px">Ubuntu Server 24.04 LTS x86-64<br>2 vCPU · 4 GB RAM · 40–60 GB SSD</small><small style="margin-top:10px">đủ web + API + PostgreSQL nhỏ · <b>chưa tính</b> model AI 8B qua Ollama</small>', { in: 1, tone: 'teal' })}
${box(620, 165, 590, 250, '', { in: 2, tone: 'muted', center: false })}
${text(642, 178, '✅ Kiểm tra trước khi thuê', { in: 2, size: 22, style: 'font-weight:700' })}
${bullets(642, 225, 550, [[2, 'IP công khai, quyền SSH / sudo'], [2, '<b>Console cứu hộ</b> trên web'], [3, 'Cách tính tiền: ổ đĩa, IP <b>vẫn tính khi tắt máy</b>'], [3, 'Backup / snapshot, nâng cấp được']], { size: 19 })}
${box(70, 450, 1140, 100, '🔐 Bật <b>MFA</b> cho tài khoản nhà cung cấp: tài khoản đó <b>xóa được cả máy</b>', { in: 4, tone: 'red', style: 'font-size:22px' })}
${text(70, 580, '⚠️ Không có công thức “4 GB chịu được X người”: đo bằng số thật', { in: 1, size: 19, tone: 'amber', w: 1140 })}`,
      say: [
        'Phần sáu, chọn máy. Mốc khởi đầu mình đề xuất là Ubuntu Server 24 chấm 04 LTS, hai vCPU, bốn gigabyte RAM, ổ SSD bốn mươi tới sáu mươi gigabyte. Đủ cho website, API và một PostgreSQL nhỏ. Nhưng chưa tính chuyện chạy model AI tám tỷ tham số qua Ollama, cái đó ăn RAM nhiều lắm. Và không có công thức kiểu bốn gigabyte chịu được bao nhiêu người, phải đo bằng số thật rồi mới nâng.',
        'Trước khi thuê, kiểm tra: có IP công khai, có quyền SSH và sudo, và rất quan trọng: có console cứu hộ trên web. Lỡ bạn tự khóa mình ngoài SSH, đó là cửa sau duy nhất.',
        'Xem kỹ cách tính tiền: nhiều nơi vẫn tính tiền ổ đĩa và IP khi máy đã tắt. Và xem có backup, snapshot, nâng cấp được không.',
        'Cuối cùng: bật xác thực hai lớp cho tài khoản nhà cung cấp. Tài khoản đó có quyền xóa cả cái máy, mất nó là mất hết.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Bố trí thư mục',
      html: `
${head('Phần 6 · Bố trí', 'Code, cấu hình, dữ liệu: ở ba nơi khác nhau')}
${table(70, 160, 1140, [['Vị trí trên VPS', 'Vai trò'], ['<code>/opt/ondo-shop/run/</code>', '<code>compose.yaml</code>, <code>.env</code> (600, chứa digest đang chạy), <code>init-db.sh</code>, lịch sử deploy'], ['<i>(không có thư mục source)</i>', 'code đến dưới dạng image <b>api</b> và <b>web</b> kéo từ GHCR (Bài 10)'], ['<code>/etc/nginx/sites-available/ondo-shop</code>', 'cấu hình website'], ['<code>/var/backups/ondo-shop</code>', 'backup tạm trước khi chuyển ra ngoài VPS']], { in: 1, size: 18, rowIn: [1, 2, 3, 3] })}
${box(70, 455, 360, 110, '📦 <b>code</b><small>image trên registry</small>', { in: 4, tone: 'violet' })}
${box(460, 455, 360, 110, '📋 <b>cấu hình</b><small>.env</small>', { in: 4, tone: 'blue' })}
${box(850, 455, 360, 110, '💾 <b>dữ liệu</b><small>volume</small>', { in: 4, tone: 'amber' })}
${text(70, 590, 'Vòng đời khác nhau → nằm chỗ khác nhau · xóa image cũ <b>không được</b> chạm database', { in: 4, size: 19, tone: 'muted', w: 1140, align: 'center' })}`,
      say: [
        'Còn bố trí thư mục trên VPS thì sao? Thư mục chính là opt ondo shop run, chứa file compose, file env quyền sáu không không, trong đó ghi cả digest của bản đang chạy, script init, và lịch sử các lần deploy.',
        'Điều thú vị là: trên VPS không có thư mục mã nguồn nào cả. Code đến dưới dạng image api và web, kéo từ GHCR về. Bài 10 mình làm phần đó.',
        'Cấu hình Nginx nằm ở etc nginx sites available.',
        'Còn backup tạm để ở var backups, trước khi chuyển ra một nơi ngoài VPS.',
        'Ý tưởng đằng sau là: code, cấu hình và dữ liệu có vòng đời khác nhau, nên nằm ở chỗ khác nhau. Code là image trên registry, cấu hình là file env, dữ liệu là volume. Nhờ vậy, dọn dẹp image cũ không bao giờ đụng tới database.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán: đường đăng nhập',
      html: `
${head('Đến lượt bạn', 'Đăng nhập: mỗi chặng nói giao thức gì?')}
${box(40, 175, 190, 120, '<span class="big">🧑‍💻</span><b>Trình duyệt</b><small>gửi mật khẩu</small>', { in: 0, tone: 'blue' })}
${box(380, 175, 180, 120, '<span class="big">🚦</span><b>Nginx</b>', { in: 0, tone: 'violet' })}
${box(710, 175, 170, 120, '<span class="big">⚙️</span><b>API</b>', { in: 0, tone: 'teal' })}
${box(1040, 175, 190, 120, '<span class="big">🐘</span><b>DB</b>', { in: 0, tone: 'amber' })}
${arrow(235, 235, 375, 235, { in: 1, label: '🔒 HTTPS', labelDy: -20, tone: 'green' })}
${text(230, 252, '① :443', { in: 1, size: 16, w: 150, align: 'center', tone: 'muted' })}
${arrow(565, 235, 705, 235, { in: 2, label: 'HTTP', labelDy: -20 })}
${text(560, 252, '② :8080', { in: 2, size: 16, w: 150, align: 'center', tone: 'muted' })}
${arrow(885, 235, 1035, 235, { in: 3, label: 'PostgreSQL', labelDy: -20, tone: 'amber' })}
${text(885, 252, '③ TCP :5432', { in: 3, size: 16, w: 150, align: 'center', tone: 'muted' })}
${text(40, 320, '<code>POST /api/v1/auth/login</code>', { in: 0, size: 22, w: 1190, align: 'center' })}
${table(40, 375, 1190, [['Chặng', 'Nói bằng giao thức', 'Mã hóa?'], ['① Trình duyệt → Nginx · qua Internet', '<b>HTTPS</b> = HTTP bọc trong TLS · cổng 443', '🔒 có'], ['② Nginx → API · loopback trong VPS', '<b>HTTP</b> thường · <code>127.0.0.1:8080</code>', 'không · trong máy bạn kiểm soát'], ['③ API → DB · mạng Docker', '<b>giao thức PostgreSQL</b> qua TCP · <code>db:5432</code> · <b>không phải HTTP</b>', 'không · trong máy bạn kiểm soát']], { in: 1, size: 18, rowIn: [1, 2, 3] })}
${box(40, 600, 1190, 85, '🧭 Dời DB sang máy khác → chặng ③ đi qua mạng: phải bật TLS có kiểm chứng chỉ, không mở 5432 ra Internet', { in: 4, tone: 'violet', style: 'font-size:20px' })}`,
      say: [
        'Đến lượt bạn. Khách bấm đăng nhập, trình duyệt gửi mật khẩu tới đường dẫn auth login. Request đi qua Nginx, rồi API, rồi tới database. Mỗi chặng nói chuyện bằng giao thức gì, và chặng nào được mã hóa?',
        'Chặng một, từ trình duyệt tới Nginx, là HTTPS qua cổng 443. HTTPS chính là HTTP bọc trong TLS, nên mật khẩu được mã hóa khi đi qua Internet.',
        'Chặng hai, từ Nginx vào API, là HTTP thường qua cổng 8080, trên loopback của chính VPS.',
        'Chặng ba, từ API tới database, không phải HTTP. API nói chuyện với PostgreSQL bằng giao thức riêng của PostgreSQL, chạy trên TCP, cổng 5432 trong mạng Docker.',
        'Hai chặng sau không mã hóa, nhưng cả hai nằm trong một máy mà bạn kiểm soát. Nếu sau này dời database sang máy khác, chặng ba sẽ đi qua mạng, lúc đó phải bật TLS và không mở cổng 5432 ra Internet. Bạn tự vẽ lại sơ đồ ra giấy, ghi giao thức cạnh từng mũi tên nhé.',
      ].map((t, i) => (i === 0 ? { t, pause: 'Mỗi chặng nói bằng giao thức gì? Chặng nào được mã hóa?' } : t)),
    },
    // ================================================================ 11
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '5 ý mang theo')}
${bullets(70, 165, 1140, [
  [1, '🏚️ <b>VPS</b> = máy chủ ảo bạn tự quản · <b>Cloud</b> = mô hình · <b>Render</b> = PaaS'],
  [2, '🧰 Lên VPS bạn tự lo: cài đặt, biến môi trường, log, DNS/HTTPS, deploy/rollback'],
  [3, '🏢 IP tìm máy · 🚪 cổng tìm chương trình · 🙋 đường dẫn do app xử lý'],
  [4, '🌍 Chỉ 22 / 80 / 443 ra Internet · 8080 loopback · 5432 nội bộ Docker'],
  [5, '🔍 Giao diện có, dữ liệu không → xem request API trong tab Network trước'],
], { size: 23 })}
${box(70, 540, 1140, 100, '📝 Quiz → liệt kê việc Render đã làm cho dự án của bạn → so sánh 2 nhà cung cấp VPS → <b>Bài 5:</b> DNS, HTTPS, reverse proxy', { in: 6, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại năm ý của bài này.',
        'Một: VPS là máy chủ ảo bạn tự quản lý. Cloud là một mô hình cung cấp tài nguyên. Còn Render là PaaS.',
        'Hai: lên VPS, những việc Render từng làm thay, giờ bạn tự lo: cài đặt, biến môi trường, log, DNS và HTTPS, deploy và rollback.',
        'Ba: IP tìm máy, cổng tìm chương trình, đường dẫn do app xử lý.',
        'Bốn: chỉ ba cổng 22, 80, 443 mở ra Internet. Cổng 8080 chỉ qua loopback, cổng 5432 chỉ trong mạng Docker.',
        'Năm: giao diện có mà dữ liệu không, thì xem request API trong tab Network trước. Làm quiz và bài tập nhé, bài sau mình nói về DNS, HTTPS và reverse proxy.',
      ],
    },
  ],
};
