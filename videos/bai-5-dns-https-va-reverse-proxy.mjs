// Video bài giảng: Bài 5 - DNS, HTTPS và reverse proxy
// Khái niệm: DNS, TLS và HTTPS, Reverse proxy, Forwarded headers, Origin và CORS
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

export default {
  lesson: 'Bài 5 - DNS, HTTPS và reverse proxy',
  scenes: [
    // ================================================================ 1
    {
      title: 'Bốn lỗi, bốn lớp',
      html: `
${head('Chặng 2 · Bài 5', 'DNS, HTTPS và reverse proxy')}
${box(70, 165, 270, 200, '<span class="big">⏳</span><b>Sửa DNS cả ngày</b><small>vẫn không đổi</small>', { in: 1, tone: 'red' })}
${box(360, 165, 270, 200, '<span class="big">⚠️</span><b>“Not secure”</b><small>trình duyệt cảnh báo</small>', { in: 1, tone: 'red' })}
${box(650, 165, 270, 200, '<span class="big">🍪</span><b>Đăng nhập không giữ</b><small>thử trên http://IP</small>', { in: 1, tone: 'red' })}
${box(940, 165, 270, 200, '<span class="big">🟥</span><b>AllowAnyOrigin()</b><small>vẫn đỏ console</small>', { in: 1, tone: 'red' })}
${box(70, 400, 360, 110, '📖 <b>DNS</b><small>tìm IP</small>', { in: 2, tone: 'blue' })}
${box(460, 400, 360, 110, '🔒 <b>HTTPS</b><small>bảo vệ đường truyền</small>', { in: 2, tone: 'green' })}
${box(850, 400, 360, 110, '🛎️ <b>Reverse proxy</b><small>nhận rồi chuyển đúng chỗ</small>', { in: 2, tone: 'violet' })}
${box(70, 545, 1140, 90, '🎯 Mục tiêu: nhìn triệu chứng là biết <b>đang đứng ở lớp nào</b>', { in: 3, tone: 'teal', style: 'font-size:22px' })}`,
      say: [
        'Chào bạn. Hôm nay mình nói về ba lớp đứng phía trước API của bạn. Mở đầu bằng một chuỗi lỗi rất quen.',
        'Bạn mua tên miền, sửa bản ghi, đợi cả ngày vẫn không đổi. Sửa được rồi thì trình duyệt báo Not secure. Thử đăng nhập trên địa chỉ http và IP thì báo thành công, mà bấm sang trang khác lại bị đăng xuất, vì cookie chỉ chạy trên HTTPS. Thêm AllowAnyOrigin vào API, console vẫn đỏ lòm.',
        'Mỗi lỗi thuộc một lớp khác nhau. Lớp DNS để tìm IP. Lớp HTTPS để bảo vệ đường truyền. Lớp reverse proxy, tức Nginx, để nhận request rồi chuyển đúng chỗ.',
        'Mục tiêu của bài: nhìn triệu chứng là biết mình đang đứng ở lớp nào, khỏi đoán mò.',
      ],
    },
    // ================================================================ 2
    {
      title: 'DNS: cuốn danh bạ',
      html: `
${head('Phần 1 · DNS', 'Cuốn danh bạ của Internet')}
${box(70, 160, 1140, 80, '<code style="font-size:22px">https://<b style="color:#60a5fa">shop.example.com</b>/api/v1/product?pageSize=10</code>', { in: 1, tone: 'muted' })}
${text(70, 250, 'tên miền <code>example.com</code> · tên miền phụ <code>shop.example.com</code> · URL = địa chỉ đầy đủ', { in: 1, size: 18, tone: 'muted', w: 1140, align: 'center' })}
${box(70, 300, 360, 200, '<span class="big">🏪</span><b>Registrar</b><small>nơi đăng ký, gia hạn tên miền</small><small><i>nơi cấp số điện thoại</i></small>', { in: 2, tone: 'blue' })}
${box(460, 300, 360, 200, '<span class="big">☎️</span><b>Nameserver có thẩm quyền</b><small>trả lời <b>chính thức</b> các bản ghi</small><small><i>tổng đài chính chủ</i></small>', { in: 3, tone: 'teal' })}
${box(850, 300, 360, 200, '<span class="big">🙋</span><b>Resolver</b><small>tra hộ người dùng và <b>nhớ</b> kết quả (cache)</small><small><i>người tra danh bạ giùm</i></small>', { in: 4, tone: 'amber' })}
${box(70, 530, 1140, 105, '⚠️ Nameserver đang trỏ sang Cloudflare → sửa bản ghi ở trang bán tên miền <b>không có tác dụng</b> · sửa ở <b>nơi nameserver trỏ tới</b>', { in: 5, tone: 'red', style: 'font-size:20px' })}`,
      say: [
        'DNS giống cuốn danh bạ của Internet. Máy tính gọi nhau bằng số IP, còn con người nhớ tên. DNS đổi tên thành số.',
        'Phân biệt nhanh: example chấm com là tên miền, shop chấm example chấm com là tên miền phụ, còn URL là cả địa chỉ đầy đủ, có giao thức, đường dẫn, tham số. Và nhớ: mua tên miền không kèm VPS, thuê VPS không kèm tên miền. DNS là thứ nối hai cái lại.',
        'Có ba vai trò. Registrar là nơi bạn đăng ký và gia hạn tên miền, như nơi cấp số điện thoại cho bạn.',
        'Nameserver có thẩm quyền là nơi trả lời chính thức các bản ghi của tên miền đó, như tổng đài chính chủ.',
        'Resolver là người tra hộ cho người dùng, và nó nhớ kết quả một thời gian. Ví dụ resolver của nhà mạng, hay của Google.',
        'Cái bẫy kinh điển ở đây: registrar và nhà cung cấp DNS có thể là hai công ty khác nhau. Nếu nameserver đang trỏ sang Cloudflare, bạn sửa ở trang bán tên miền bao lâu cũng vô ích. Phải sửa ở đúng nơi nameserver đang trỏ tới. Xem bản ghi NS là biết.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Bản ghi DNS và TTL',
      html: `
${head('Phần 1 · Bản ghi', 'A, AAAA, CNAME, TXT, NS và TTL')}
${table(70, 160, 1140, [['Bản ghi', 'Dùng cho', 'Ví dụ'], ['<b>A</b>', 'tên → IPv4', '<code>shop</code> → <code>203.0.113.10</code>'], ['<b>AAAA</b>', 'tên → IPv6', 'chỉ tạo khi VPS phục vụ IPv6 đúng'], ['<b>CNAME</b>', 'tên → tên khác', '<code>www</code> → <code>example.com</code>'], ['<b>TXT</b>', 'xác minh, chính sách', 'xác minh quyền sở hữu'], ['<b>NS</b>', 'nameserver của vùng', 'cho biết sửa bản ghi ở đâu']], { in: 1, size: 19, rowIn: [1, 2, 1, 1, 1] })}
${box(70, 470, 370, 165, '<b>❌ A không có</b><small><code>https://</code>, <code>/api</code>, <code>:8080</code> · DNS chỉ đổi tên ra IP</small>', { in: 3, tone: 'red' })}
${box(460, 470, 370, 165, '<b>⏱️ TTL = hạn ghi nhớ</b><small>hạ TTL <b>sau khi</b> đổi IP không xóa cache cũ · chuyển máy: hạ TTL <b>trước</b></small>', { in: 4, tone: 'amber' })}
${box(850, 470, 360, 165, '<b>📱 Điện thoại không vào được?</b><small>AAAA cũ trỏ sai; điện thoại hay ưu tiên IPv6</small>', { in: 2, tone: 'blue' })}`,
      say: [
        'Bản ghi DNS có vài loại hay dùng. A trỏ tên sang địa chỉ IPv4. CNAME trỏ tên sang một tên khác, ví dụ www trỏ về example chấm com. TXT dùng để xác minh quyền sở hữu. NS cho biết nameserver nào đang quản lý.',
        'AAAA trỏ tên sang IPv6. Chỉ tạo khi VPS thật sự phục vụ IPv6. Một bản ghi AAAA cũ trỏ sai là lý do kinh điển của chuyện điện thoại không vào được mà laptop vào được, vì điện thoại hay ưu tiên IPv6.',
        'Lại một hiểu lầm hay gặp: điền vào bản ghi A cả https, cả gạch chéo api, cả cổng 8080. Không được. DNS chỉ đổi tên thành IP. Cổng với đường dẫn là chuyện của HTTP.',
        'Và TTL: thời gian resolver được phép nhớ kết quả. Hạ TTL sau khi đã đổi IP thì vô ích, vì ai đã nhớ kết quả cũ với TTL dài sẽ cứ nhớ tới hết hạn. Muốn chuyển máy êm, hạ TTL trước, đợi hết TTL cũ, rồi mới đổi IP. Đó là lý do bạn sửa rồi mà cả ngày chưa thấy đổi.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Đọc mã trạng thái',
      html: `
${head('Phần 2 · Mã trạng thái', 'Lỗi nằm ở lớp nào?')}
${code(70, 155, 560, [{ t: 'GET /api/v1/product?pageSize=10 HTTP/1.1', in: 0 }, { t: '<b style="color:#fbbf24">Host: shop.example.com</b>', in: 0, hl: '0' }, { t: 'Accept: application/json', in: 0 }], { title: 'request', size: 16 })}
${text(70, 312, '<code>Host</code>: cho Nginx biết bạn muốn <b>website nào</b> trên cùng một IP', { in: 0, size: 18, tone: 'muted', w: 560 })}
${table(660, 155, 550, [['Mã', 'Nghĩ tới'], ['3xx', 'chuyển hướng: đích, vòng lặp'], ['400', 'dữ liệu / Host không hợp lệ'], ['401 / 403', 'chưa xác thực / bị từ chối'], ['404', 'tầng nào trả? Nginx hay API'], ['413', 'body quá lớn'], ['500', 'lỗi trong app'], ['<b style="color:#f87171">502</b>', 'proxy <b>không nhận được</b> phản hồi từ app'], ['503', 'chưa sẵn sàng'], ['<b style="color:#f87171">504</b>', 'proxy <b>chờ</b> app quá hạn']], { in: 1, size: 16, rowIn: [1, 1, 1, 1, 1, 1, 2, 1, 2] })}
${box(70, 385, 560, 255, '<span class="big">🚫</span><b>Không có mã HTTP nào?</b><small>timeout · could not resolve host · lỗi chứng chỉ</small><small style="margin-top:8px">→ chưa tới được tầng HTTP: lỗi ở <b>DNS, TCP, firewall hoặc TLS</b></small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Phần hai là đọc request và mã trạng thái, công cụ gỡ lỗi quan trọng nhất của bạn. Một request có dòng header tên Host, cho Nginx biết bạn muốn website nào, vì nhiều website có thể dùng chung một IP.',
        'Vài mã nên thuộc. Ba trăm mấy là chuyển hướng, nhớ xem có vòng lặp không. Bốn trăm là dữ liệu sai. Bốn trăm lẻ một, bốn trăm lẻ ba là chưa đăng nhập hay bị từ chối. Bốn trăm lẻ bốn thì phải hỏi: tầng nào trả? Nginx hay API? Năm trăm là lỗi trong app.',
        'Hai mã mà bạn sẽ gặp nhiều nhất khi deploy: năm trăm lẻ hai, nghĩa là Nginx không nhận được phản hồi từ app phía sau, thường do app chết hoặc sai cổng. Và năm trăm lẻ bốn: Nginx chờ app quá lâu.',
        'Còn nếu không có mã HTTP nào cả, kiểu timeout, không phân giải được tên, hay lỗi chứng chỉ, thì request chưa tới được tầng HTTP. Lỗi nằm ở DNS, kết nối TCP, firewall hoặc TLS. Có mã hay không có mã, đó là câu hỏi đầu tiên.',
      ],
    },
    // ================================================================ 5
    {
      title: 'HTTPS: phong bì dán kín',
      html: `
${head('Phần 3 · HTTPS', 'Phong bì dán kín có con dấu')}
${box(70, 165, 360, 230, '<span class="big">✉️🔒</span><b>Mã hóa đường truyền</b><small>người giữa đường không đọc được</small>', { in: 1, tone: 'green' })}
${box(460, 165, 360, 230, '<span class="big">🧷</span><b>Phát hiện sửa đổi</b><small>bị bóc ra dán lại là biết</small>', { in: 1, tone: 'green' })}
${box(850, 165, 360, 230, '<span class="big">🪪</span><b>Xác minh máy chủ</b><small>bằng <b>chứng chỉ</b>: đúng là shop thật</small>', { in: 1, tone: 'green' })}
${box(70, 425, 560, 210, '<b>❌ HTTPS không làm</b><small>không sửa lỗi phân quyền · không mã hóa dữ liệu trong database thay bạn</small>', { in: 2, tone: 'red' })}
${box(650, 425, 560, 210, '<b>🔑 Chứng chỉ và khóa riêng</b><small>chứng chỉ gắn tên miền với khóa <b>công khai</b> · <b>khóa riêng</b> phải giữ bí mật trên máy chủ</small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Phần ba, HTTPS. Thật ra HTTPS là HTTP chạy bên trong TLS. Bạn hình dung một phong bì dán kín có đóng dấu. Nó làm ba việc: mã hóa, để người giữa đường không đọc được. Phát hiện sửa đổi, bị bóc ra dán lại là biết ngay. Và xác minh máy chủ bằng chứng chỉ, để chắc đang nói chuyện với shop thật, không phải kẻ giả mạo.',
        'Nhưng HTTPS không làm được mọi thứ. Nó không sửa lỗi phân quyền trong code của bạn, và không mã hóa dữ liệu nằm trong database thay bạn.',
        'Chứng chỉ gắn tên miền của bạn với một khóa công khai. Đi kèm là khóa riêng, phải giữ bí mật trên máy chủ. Lộ khóa riêng là người khác giả được shop của bạn.',
      ],
    },
    // ================================================================ 6
    {
      title: "Let's Encrypt và HTTP-01",
      html: `
${head('Phần 3 · Xin chứng chỉ', 'Let’s Encrypt kiểm tra qua cổng 80')}
${box(70, 175, 300, 180, '<span class="big">🤖</span><b>Certbot</b><small>trên VPS: xin + gia hạn</small>', { in: 1, tone: 'blue' })}
${box(910, 175, 300, 180, '<span class="big">🏛️</span><b>Let’s Encrypt</b><small>CA miễn phí, tự động</small>', { in: 1, tone: 'green' })}
${arrow(375, 230, 905, 230, { in: 1, label: '① xin chứng chỉ cho shop.example.com', labelDy: -18 })}
${arrow(905, 300, 375, 300, { in: 2, label: '② “đưa tôi xem file này qua cổng 80”', labelDy: 26, tone: 'amber' })}
${box(70, 410, 1140, 150, '', { in: 3, tone: 'amber', center: false })}
${text(92, 422, '📋 Trước khi xin chứng chỉ, kiểm tra đủ 3 điều', { in: 3, size: 22, style: 'font-weight:700' })}
${pill(92, 480, '① DNS trỏ đúng IP', { in: 3, tone: 'blue', style: 'font-size:20px' })}
${pill(420, 480, '② cổng 80 mở', { in: 3, tone: 'blue', style: 'font-size:20px' })}
${pill(700, 480, '③ Nginx đang chạy', { in: 3, tone: 'blue', style: 'font-size:20px' })}`,
      say: [
        'Lấy chứng chỉ ở đâu? Let us Encrypt là tổ chức cấp chứng chỉ miễn phí và tự động. Còn Certbot là công cụ chạy trên VPS để xin và tự gia hạn chứng chỉ.',
        'Cách xác minh phổ biến tên là HTTP 01: Let us Encrypt gọi tới cổng 80 của tên miền, đòi xem một file bí mật mà Certbot vừa đặt ở đó. Xem được nghĩa là bạn thật sự kiểm soát tên miền này.',
        'Từ đó suy ra ba điều kiện trước khi xin chứng chỉ: DNS phải trỏ đúng về VPS, cổng 80 phải mở, và Nginx phải đang chạy. Thiếu một cái là certbot báo lỗi.',
        'Đây là lý do cổng 80 vẫn phải mở dù website chạy HTTPS. Nó vừa để xác minh, vừa để chuyển hướng người gõ http sang https.',
      ].map((t) => t.replace('Let us Encrypt', 'Let’s Encrypt')),
    },
    // ================================================================ 7
    {
      title: 'Reverse proxy: lễ tân',
      html: `
${head('Phần 4 · Reverse proxy', 'Nginx: lễ tân đứng trước Kestrel')}
${box(70, 200, 230, 150, '<span class="big">🧑‍💻</span><b>Khách</b><small>HTTPS 443</small>', { in: 0, tone: 'blue' })}
${arrow(305, 275, 420, 275, { in: 0 })}
${box(425, 170, 330, 210, '<span class="big">🛎️</span><b>Nginx</b><small>kết thúc TLS</small><small>chọn website theo <code>server_name</code></small>', { in: 1, tone: 'violet' })}
${arrow(760, 225, 880, 190, { in: 2 })}
${box(885, 150, 325, 100, '📄 <b>container web</b><small>Nginx thứ hai, chỉ trả index.html, assets/*.js</small>', { in: 2, tone: 'teal' })}
${arrow(760, 325, 880, 345, { in: 3, label: '127.0.0.1:8080', labelDy: 24 })}
${box(885, 290, 325, 110, '⚙️ <b>Kestrel</b><small><code>/api/…</code> và <code>/health/…</code></small>', { in: 3, tone: 'amber' })}
${table(70, 430, 1140, [['Thành phần', 'Trách nhiệm'], ['DNS', 'tên → IP'], ['Nginx', 'nhận HTTPS, kết thúc TLS, chọn website, trả file hoặc chuyển tiếp'], ['Kestrel', 'đưa request vào pipeline ASP.NET Core'], ['Controller → Service', 'logic nghiệp vụ như bạn đã viết']], { in: 4, size: 18 })}`,
      say: [
        'Phần bốn, reverse proxy. Hình dung Nginx là cô lễ tân của tòa nhà: mọi khách đều gặp cô trước.',
        'Cô nhận request HTTPS, mở phong bì ra, tức là kết thúc TLS, và nhìn tên website khách hỏi để biết đưa đi đâu, nhờ cấu hình server name.',
        'Với Ondo-Shop, lễ tân chia đường theo đường dẫn. Khách xin trang web thì chuyển vào container web. Trong container đó có một Nginx thứ hai, chỉ làm một việc: trả file tĩnh của frontend, như index html và mấy file JavaScript. Vậy là có hai Nginx: một cái trên VPS làm lễ tân, một cái trong container web làm thủ kho.',
        { t: 'Khách hỏi đường dẫn /api hay /health thì lễ tân chuyển vào Kestrel ở 127.0.0.1:8080.', s: 'Còn khách hỏi đường dẫn gạch chéo api hay gạch chéo health thì lễ tân chuyển vào Kestrel ở một hai bảy chấm không chấm không chấm một, cổng tám không tám không.' },
        'Tóm lại: DNS đổi tên ra IP, Nginx nhận và phân loại, Kestrel đưa request vào pipeline ASP.NET Core, còn controller và service vẫn là logic bạn đã viết. Nhiều website dùng chung một IP được, cũng nhờ lễ tân phân biệt bằng tên.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Forwarded headers',
      html: `
${head('Phần 4 · Forwarded headers', 'API biết khách thật là ai?')}
${box(70, 175, 260, 150, '<span class="big">🧑‍💻</span><b>Khách</b><small>IP 198.51.100.7</small>', { in: 0, tone: 'blue' })}
${arrow(335, 250, 445, 250, { in: 0 })}
${box(450, 175, 300, 150, '<span class="big">🛎️</span><b>Nginx</b><small>ghi chú kèm request</small>', { in: 1, tone: 'violet' })}
${arrow(755, 250, 865, 250, { in: 1 })}
${box(870, 175, 340, 150, '<span class="big">⚙️</span><b>API</b><small>chỉ thấy kết nối từ Nginx</small>', { in: 0, tone: 'teal' })}
${code(450, 345, 760, [{ t: 'X-Forwarded-For: 198.51.100.7', in: 1 }, { t: 'X-Forwarded-Proto: https', in: 1 }], { title: 'Nginx thêm vào', size: 18 })}
${box(70, 480, 1140, 150, '<b>⚠️ Chỉ tin ghi chú từ lễ tân đã khai báo</b><small style="font-size:20px">Tin mọi nguồn → khách tự viết <code>X-Forwarded-For</code> giả để <b>né rate limit</b>. Cấu hình ở Bài 7.</small>', { in: 2, tone: 'red' })}`,
      say: [
        'Có lễ tân thì nảy ra một vấn đề: API giờ chỉ thấy kết nối đến từ Nginx. Nó không biết IP thật của khách, cũng không biết khách vào bằng https hay http.',
        'Nên Nginx gửi kèm một tờ ghi chú: header X Forwarded For ghi IP thật của khách, X Forwarded Proto ghi là https.',
        'Nhưng API chỉ được tin tờ ghi chú khi nó đến từ đúng lễ tân đã khai báo. Nếu tin mọi nguồn, khách có thể tự viết một header giả để đổi IP, né giới hạn số request. Bài 7 mình cấu hình chỗ này.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Origin và CORS',
      html: `
${head('Phần 5 · CORS', 'Origin = giao thức + tên + cổng')}
${box(70, 165, 360, 120, '<code>https://shop.example.com</code>', { in: 1, tone: 'blue' })}
${box(460, 165, 360, 120, '<code>https://api.example.com</code>', { in: 1, tone: 'amber' })}
${box(850, 165, 360, 120, '<code>http://shop.example.com</code>', { in: 1, tone: 'amber' })}
${text(70, 295, '← ba origin khác nhau: khác tên, hay chỉ khác <b>http / https</b> cũng là khác', { in: 1, size: 18, tone: 'muted', w: 1140 })}
${box(70, 350, 560, 170, '<b>CORS là gì</b><small>server <b>cho phép trình duyệt</b> đọc phản hồi khác origin</small><small style="margin-top:8px">❌ không phải xác thực · ❌ không chặn Postman hay script</small>', { in: 2, tone: 'violet' })}
${box(650, 350, 560, 170, '<b>✅ Ondo-Shop chọn cùng origin</b><small>frontend và API cùng <code>shop.example.com</code>, API dưới <code>/api</code> → <b>không cần mở CORS</b></small>', { in: 3, tone: 'green' })}
${box(70, 545, 1140, 90, '🩹 <code>AllowAnyOrigin()</code> không chữa mọi lỗi đỏ: không sửa mixed content, không sửa 502 · nhìn <b>URL, status, response</b> trước', { in: 4, tone: 'red', style: 'font-size:19px' })}`,
      say: [
        'Phần cuối là CORS, thứ làm khổ rất nhiều người. Trước tiên, origin là gì? Origin gồm ba phần: giao thức, tên máy, và cổng.',
        'Nên shop chấm example chấm com và api chấm example chấm com là hai origin. Kể cả cùng tên mà một bên http, một bên https, cũng là hai origin khác nhau.',
        'CORS là cách server cho phép trình duyệt đọc phản hồi từ một origin khác. Chỉ trình duyệt tuân theo nó. CORS không phải cơ chế xác thực, và không chặn được Postman hay một script gọi thẳng vào API.',
        'Ondo-Shop chọn cách đơn giản nhất: frontend và API cùng một origin, API nằm dưới đường dẫn gạch chéo api. Trình duyệt thấy cùng nhà, nên không cần mở CORS gì cả. Nếu sau này tách api ra tên miền riêng, lúc đó mới phải khai báo, và còn phải tính chuyện cookie nữa.',
        'Và đừng coi AllowAnyOrigin là thuốc chữa bách bệnh. Nó không sửa lỗi mixed content, tức trang https gọi API http. Nó cũng không sửa một backend đang trả 502. Luôn nhìn URL, mã trạng thái và nội dung phản hồi của request lỗi trước đã.',
      ],
    },
    // ================================================================ 9b
    {
      title: 'Cookie Secure: vì sao phải có HTTPS',
      html: `
${head('Phần 6 · Cookie', 'Đăng nhập “thành công” mà không giữ được phiên')}
${code(50, 150, 640, [{ t: 'POST /api/v1/auth/login → 200', in: 0 }, { t: 'Set-Cookie: ondo_auth=…; path=/;', in: 0 }, { t: '  <b>secure</b>; samesite=lax; <b>httponly</b>', in: 0, hl: '0' }], { title: 'phản hồi của API', size: 17 })}
${table(50, 330, 640, [['Cờ', 'Nghĩa'], ['<code>HttpOnly</code>', 'JavaScript không đọc được'], ['<code>SameSite=Lax</code>', 'trang khác gửi form tới shop → không kèm cookie'], ['<code>Secure</code>', '<b>chỉ lưu và gửi qua HTTPS</b>']], { in: 1, size: 17, rowIn: [1, 1, 2] })}
${box(720, 150, 510, 230, '<span class="big">🚫</span><b>Trên http://IP_VPS</b><small>trình duyệt <b>từ chối lưu</b> cookie <code>Secure</code> · request <code>me</code> sau đó không có cookie → <b>401</b></small><small style="margin-top:6px">ngoại lệ: <code>localhost</code></small>', { in: 2, tone: 'red' })}
${box(720, 400, 510, 235, '<span class="big">🔍</span><b>Ba chỗ xem trong DevTools</b><small>① Network → <code>login</code> → <code>set-cookie</code> có cảnh báo vàng</small><small>② Application → Cookies: không có <code>ondo_auth</code></small><small>③ request <code>me</code>: không có header <code>cookie</code></small>', { in: 3, tone: 'blue' })}`,
      say: [
        'Còn một lý do nữa khiến HTTPS là bắt buộc, chứ không chỉ để có ổ khóa xanh. Ondo-Shop giữ phiên đăng nhập bằng cookie tên ondo auth. Đăng nhập đúng, API trả header Set Cookie, trình duyệt lưu lại và tự gửi kèm mọi request sau.',
        'Cookie này có ba cờ. HttpOnly: JavaScript không đọc được, nên một đoạn script độc chèn vào trang không lấy được phiên. SameSite Lax: khi một trang web khác gửi form tới shop, trình duyệt không gửi kèm cookie, chặn kiểu tấn công lừa trình duyệt.',
        'Và Secure: cookie chỉ được lưu và gửi qua HTTPS. Nên nếu bạn thử shop trên http và địa chỉ IP, bấm đăng nhập báo thành công, nhưng trình duyệt từ chối lưu cookie. Request tiếp theo không có cookie, API trả 401, và bạn vẫn chưa đăng nhập. Riêng localhost là ngoại lệ, nên trên máy bạn không gặp.',
        'Muốn chắc là do cờ Secure, xem ba chỗ trong DevTools: header set cookie của request login có cảnh báo vàng, tab Application không có cookie ondo auth, và request me không có header cookie. Sửa bằng HTTPS, không bằng cách tắt Secure hay mở CORS.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán: tầng nào lỗi',
      html: `
${head('Đến lượt bạn', 'Triệu chứng này ở tầng nào?')}
${table(70, 160, 1140, [['Triệu chứng', 'Tầng kiểm tra đầu tiên'], ['<code>curl: (6) Could not resolve host</code>', '<span data-in="1" class="x-ans">📖 DNS</span>'], ['<code>curl: (28) Connection timed out</code> cổng 443', '<span data-in="1">🧱 firewall / IP (nhà cung cấp hoặc UFW)</span>'], ['Nginx trả “Welcome to nginx!”', '<span data-in="1">🛎️ <code>server_name</code> sai / site chưa bật</span>'], ['504 sau đúng 60 giây khi hỏi AI chat', '<span data-in="1">⏱️ timeout proxy (<code>proxy_read_timeout</code>, streaming)</span>'], ['Console: “Mixed Content … insecure resource”', '<span data-in="1">🔓 frontend gọi <code>http://</code> trên trang <code>https://</code></span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm triệu chứng trên màn hình, mỗi cái ghi ra tầng đầu tiên bạn sẽ kiểm tra.', pause: 'Ghi tầng lỗi cho cả 5 triệu chứng rồi xem tiếp.' },
        'Đáp án nè. Không phân giải được tên: DNS. Timeout ở cổng 443: firewall hay IP, của nhà cung cấp hoặc UFW. Nginx trả trang chào mặc định: server name sai hoặc site chưa được bật. Năm trăm lẻ bốn sau đúng sáu mươi giây khi chat với AI: timeout của proxy, vì AI trả lời lâu. Còn mixed content: frontend gọi URL http trên một trang https, sửa URL API lúc build.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '📖 DNS chỉ đổi tên thành IP · sửa bản ghi ở nơi <b>nameserver</b> trỏ tới'],
  [2, '⏱️ Bản ghi A không có cổng hay đường dẫn · hạ TTL <b>trước</b> khi chuyển máy'],
  [3, '🚫 Không có mã HTTP → DNS / TCP / firewall / TLS · 502 → proxy không tới được app'],
  [4, '🔒 HTTP-01 cần DNS đúng, cổng 80 mở, Nginx chạy'],
  [5, '🛎️ Nginx kết thúc TLS, chuyển <code>/api</code> tới Kestrel, còn lại tới container <code>web</code>'],
  [6, '🏠 Cùng origin thì không cần CORS · 🍪 cookie <code>Secure</code> cần HTTPS'],
], { size: 22 })}
${box(70, 550, 1140, 90, '📝 Quiz → tra DNS một tên miền thật bằng <code>Resolve-DnsName</code> → <b>Bài 6:</b> SSH và chuẩn bị VPS', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: DNS chỉ đổi tên thành IP, và sửa bản ghi ở đúng nơi nameserver đang trỏ tới.',
        'Hai: bản ghi A không có cổng hay đường dẫn. Hạ TTL trước khi chuyển máy.',
        'Ba: không có mã HTTP nghĩa là lỗi ở DNS, TCP, firewall hoặc TLS. Còn 502 là proxy không tới được app.',
        'Bốn: xin chứng chỉ kiểu HTTP 01 cần DNS đúng, cổng 80 mở và Nginx đang chạy.',
        'Năm: Nginx trên VPS kết thúc TLS, chuyển đường dẫn api vào Kestrel, phần còn lại vào container web.',
        'Sáu: frontend và API cùng origin thì không cần CORS, và cookie Secure chỉ chạy trên HTTPS. Làm quiz và thử tra DNS một tên miền thật nhé. Bài sau mình bắt đầu đụng vào VPS thật, với SSH.',
      ],
    },
  ],
};
