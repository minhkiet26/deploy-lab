// Video bài giảng: Bài 15 - Quan sát, bảo mật và xử lý sự cố
// Khái niệm: Liveness và readiness, Firewall, Biến môi trường và secret
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

export default {
  lesson: 'Bài 15 - Quan sát, bảo mật và xử lý sự cố',
  scenes: [
    // ================================================================ 1
    {
      title: 'Sáng thứ Hai',
      html: `
${head('Chặng 5 · Bài 15', 'Quan sát, bảo mật và xử lý sự cố')}
${box(70, 160, 1140, 90, '📱 Sáng thứ Hai: <i>“Shop của bạn không vào được từ tối qua.”</i>', { in: 0, tone: 'muted', style: 'font-size:22px' })}
${pill(70, 285, '💽 ổ đĩa đầy 100% vì log', { in: 1, tone: 'red', style: 'font-size:20px' })}
${arrow(385, 307, 430, 307, { in: 1 })}
${pill(440, 285, '🗄️ PostgreSQL không ghi được', { in: 1, tone: 'red', style: 'font-size:20px' })}
${arrow(790, 307, 835, 307, { in: 1 })}
${pill(845, 285, '⚙️ API trả 500', { in: 1, tone: 'red', style: 'font-size:20px' })}
${box(70, 370, 360, 160, '📜 <b>Log không giới hạn</b>', { in: 2, tone: 'amber' })}
${box(460, 370, 360, 160, '📊 <b>Không ai theo dõi dung lượng</b>', { in: 2, tone: 'amber' })}
${box(850, 370, 360, 160, '🌐 <b>Không kiểm tra từ ngoài</b>', { in: 2, tone: 'amber' })}
${box(70, 555, 1140, 75, '🎯 Biết production khỏe hay không <b>trước</b> khi khách báo', { in: 3, tone: 'teal', style: 'font-size:22px' })}`,
      say: [
        'Chào bạn. Sáng thứ Hai, bạn bè nhắn tin: shop của bạn không vào được từ tối qua.',
        'Bạn SSH vào: ổ đĩa đầy một trăm phần trăm vì log. PostgreSQL không ghi được nữa, API trả 500. Và nó đã như vậy cả đêm.',
        'Điều đáng tiếc là mọi thứ đều có thể biết trước: log không có giới hạn, không ai theo dõi dung lượng, không có gì kiểm tra từ bên ngoài.',
        'Bài này trả lời: làm sao biết production khỏe hay không trước khi khách báo, chẩn đoán thế nào khi có lỗi, và giữ bảo mật theo thời gian.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Ba nguồn tín hiệu',
      html: `
${head('Phần 1 · Quan sát', 'Ba nguồn tín hiệu')}
${box(50, 150, 380, 260, '<span class="big">📜</span><b>Log</b><small><code>docker compose logs --since 1h api</code> · <code>/var/log/nginx/*.log</code> · <code>journalctl -u ssh</code></small><small style="margin-top:6px"><b>chuyện gì đã xảy ra</b></small>', { in: 1, tone: 'blue' })}
${box(450, 150, 380, 260, '<span class="big">📊</span><b>Chỉ số</b><small><code>df -h</code> · <code>free -h</code> · <code>docker stats</code> · <code>uptime</code></small><small style="margin-top:6px"><b>tài nguyên có sắp cạn</b></small>', { in: 2, tone: 'amber' })}
${box(850, 150, 380, 260, '<span class="big">🌐</span><b>Kiểm tra từ ngoài</b><small>dịch vụ uptime gọi <code>/api/v1/product</code> mỗi vài phút</small><small style="margin-top:6px"><b>khách có dùng được không</b></small>', { in: 3, tone: 'green' })}
${pill(905, 425, '⭐ quan trọng nhất ở quy mô nhỏ', { in: 3, tone: 'green', style: 'font-size:16px' })}
${box(50, 480, 1180, 150, '<b>📝 Log tốt cho vận hành</b><small style="font-size:19px">có thời gian, mức độ, <b>request id</b> nối Nginx với API (request lỗi <b>500/502 cũng có mã</b>) · <b>không</b> chứa mật khẩu, token, chuỗi kết nối, toàn bộ body · có <b>giới hạn</b>: <code>max-size</code>/<code>max-file</code> (Bài 3), logrotate cho Nginx</small>', { in: 4, tone: 'muted' })}`,
      say: [
        'Phần một: ba nguồn tín hiệu. Log cho biết chuyện gì đã xảy ra, lỗi cụ thể là gì. Xem bằng docker compose logs, log của Nginx, và journalctl.',
        'Chỉ số cho biết tài nguyên có sắp cạn không: df trừ h cho ổ đĩa, free trừ h cho RAM, docker stats cho từng container.',
        'Và kiểm tra từ ngoài: một dịch vụ uptime gọi API của bạn mỗi vài phút, lỗi thì báo qua email hay Telegram. Ở quy mô nhỏ đây là thứ quan trọng nhất, vì nó trả lời đúng câu hỏi của khách: có dùng được không. Nhớ kiểm tra một request nghiệp vụ, không chỉ trang chủ. Trang chủ là file tĩnh, API chết rồi nó vẫn lên.',
        'Log tốt cho vận hành thì có thời gian, mức độ, và request id để nối log Nginx với log API. Không chứa mật khẩu, token, hay toàn bộ dữ liệu khách gửi. Và có giới hạn kích thước, như bài 3, để không bao giờ lặp lại sáng thứ Hai đó. Request lỗi 500 hay 502 cũng có mã: khách thấy nó trong header X Request ID, với lỗi 500 còn có trong JSON trả về. Khách gửi mã đó, bạn tìm ra đúng dòng log.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Chẩn đoán từ ngoài vào',
      html: `
${head('Phần 2 · Chẩn đoán', 'Đi từ ngoài vào, mỗi bước một bằng chứng')}
${pill(50, 160, '📖 DNS đúng IP?', { in: 1, tone: 'blue', style: 'font-size:19px' })}
${arrow(245, 182, 275, 182, { in: 1 })}
${pill(285, 160, '🔌 cổng 443 mở?', { in: 2, tone: 'blue', style: 'font-size:19px' })}
${arrow(470, 182, 500, 182, { in: 2 })}
${pill(510, 160, '🔒 TLS ổn, có mã?', { in: 3, tone: 'blue', style: 'font-size:19px' })}
${arrow(710, 182, 740, 182, { in: 3 })}
${pill(750, 160, '🏠 loopback 8080?', { in: 4, tone: 'blue', style: 'font-size:19px' })}
${arrow(955, 182, 985, 182, { in: 4 })}
${pill(995, 160, '🗄️ DB ready?', { in: 5, tone: 'blue', style: 'font-size:19px' })}
${table(50, 240, 1180, [['Lệnh trên VPS', 'Tìm gì'], ['<code>df -h</code>, <code>docker system df</code>', 'ổ đầy: log, image cũ, backup'], ['<code>free -h</code>, <code>docker stats --no-stream</code>', 'hết RAM, container nào ăn nhiều'], ['<code>docker compose ps -a</code>', 'container thoát, exit code (137 = có thể OOM)'], ['<code>docker compose logs --tail=100 api</code>', 'exception, lỗi kết nối DB'], ['<code>tail /var/log/nginx/error.log</code>', '<code>connect() failed</code>, <code>upstream timed out</code>'], ['<code>sudo certbot certificates</code>', 'ngày hết hạn chứng chỉ'], ['<code>cat current-release.json</code>', 'vừa deploy gì?']], { in: 6, size: 16 })}`,
      say: [
        'Phần hai, quy trình chẩn đoán. Khi website không vào được, đi từ ngoài vào, mỗi bước một bằng chứng.',
        'DNS có ra đúng IP không? Sai thì xem bản ghi, nameserver, TTL như bài 5.',
        'Cổng 443 có mở không? Không thì xem firewall của nhà cung cấp, UFW, Nginx có chết không, VPS có tắt không.',
        'Curl https có ra mã HTTP không? Lỗi TLS thì chứng chỉ hết hạn hoặc sai tên.',
        'Ra 502, 504, hoặc trang chủ lên mà API lỗi, thì vào VPS curl thẳng cổng 8080. Không trả lời: xem docker compose ps và log của api.',
        'Health ready trả 503: nhìn database, log của db, ổ đĩa, quyền của ondo app.',
        'Bảng này là bộ lệnh trên VPS. Df cho ổ đầy. Free và docker stats cho RAM. Compose ps trừ a cho container đã thoát, exit 137 là có thể hết bộ nhớ. Log api cho exception. Error log của Nginx cho lỗi kết nối upstream. Certbot certificates cho ngày hết hạn. Và current release json cho biết vừa deploy gì.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Vừa thay đổi gì',
      html: `
${head('Phần 2 · Câu hỏi đầu tiên', '“Vừa thay đổi gì?”')}
${box(70, 160, 1140, 160, '<span class="big">🕵️</span><b>Phần lớn sự cố đến sau một thay đổi</b><small style="font-size:20px">deploy · sửa cấu hình · cập nhật hệ điều hành · gia hạn chứng chỉ → <code>deploy-history.log</code> và <code>git log</code> trả lời nhanh nhất</small>', { in: 0, tone: 'blue' })}
${box(70, 350, 560, 280, '<span class="big">✅</span><b>Dọn ổ an toàn</b><small><code>docker image prune</code></small><small>xóa image không còn container nào dùng</small>', { in: 1, tone: 'green' })}
${box(650, 350, 560, 280, '<span class="big">☠️</span><b>KHÔNG trên production</b><small><code>docker system prune --volumes</code></small><small>có thể xóa <b>volume database</b></small>', { in: 2, tone: 'red' })}`,
      say: [
        'Và câu hỏi đầu tiên khi có sự cố luôn là: vừa thay đổi gì? Phần lớn sự cố đến ngay sau một thay đổi: một lần deploy, sửa cấu hình, cập nhật hệ điều hành, gia hạn chứng chỉ. Lịch sử deploy và git log trả lời nhanh nhất.',
        'Khi ổ đầy, dọn an toàn bằng docker image prune: chỉ xóa image không còn container nào dùng.',
        'Và tuyệt đối không dùng docker system prune kèm volumes trên production. Lệnh đó có thể xóa luôn volume của database. Dọn ổ mà mất sạch dữ liệu thì còn tệ hơn ổ đầy.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Bảo mật theo thời gian',
      html: `
${head('Phần 3 · Bảo mật', 'Bảo mật không xong sau Bài 6')}
${table(50, 150, 1180, [['Tần suất', 'Việc'], ['🤖 Tự động', '<code>unattended-upgrades</code> cho bản vá Ubuntu · Dependabot cho NuGet, npm, Docker, Actions'], ['🔁 Mỗi lần CI', 'quét secret, thư viện lỗ hổng, image (Trivy)'], ['📅 Hằng tháng', 'build lại image lấy base image vá mới · xem <code>last</code>, <code>journalctl -u ssh</code> có đăng nhập lạ'], ['🚪 Khi người rời nhóm / nghi lộ', 'xoay vòng: khóa SSH, token GHCR, mật khẩu DB, key Groq, khóa cookie, SMTP']], { in: 1, size: 18, rowIn: [1, 2, 3, 4] })}
${box(50, 445, 1180, 185, '<b>🚨 Lộ secret trên GitHub</b><small style="font-size:20px">xóa commit <b>không</b> đủ → coi như đã lộ · <b>thu hồi và tạo mới trước</b>, rồi mới dọn lịch sử · secret scanning của GitHub có thể đã báo cho nhà cung cấp</small>', { in: 5, tone: 'red' })}`,
      say: [
        'Phần ba: bảo mật không phải làm xong một lần ở bài 6 là thôi. Đây là lịch tối thiểu.',
        'Tự động: bật unattended upgrades để Ubuntu tự cài bản vá bảo mật. Bật Dependabot để GitHub tự mở PR khi thư viện NuGet, npm, Docker hay Actions có bản mới.',
        'Mỗi lần CI: quét secret, quét thư viện có lỗ hổng, quét image bằng Trivy.',
        'Hằng tháng: build lại image để lấy base image đã được vá, kể cả khi code không đổi. Và xem lịch sử đăng nhập SSH có gì lạ không.',
        'Khi có người rời nhóm, hoặc nghi bị lộ: xoay vòng hết, khóa SSH, token GHCR, mật khẩu database, key Groq, khóa ký cookie đăng nhập, chấp nhận mọi người bị đăng xuất, và mật khẩu email.',
        'Và nếu lỡ đẩy secret lên GitHub: xóa commit không đủ, coi như nó đã lộ. Việc đầu tiên là thu hồi và tạo secret mới, rồi mới dọn lịch sử. Có khi GitHub đã tự báo cho nhà cung cấp trước cả bạn.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Sau sự cố',
      html: `
${head('Phần 4 · Sau sự cố', 'Năm dòng, không đổ lỗi cho người')}
${bullets(70, 165, 1140, [[1, '① Triệu chứng và thời điểm phát hiện · ai / cái gì phát hiện?'], [1, '② Nguyên nhân gốc'], [1, '③ Cách khắc phục và thời gian khôi phục'], [1, '④ Vì sao không phát hiện sớm hơn?'], [2, '⑤ <b>Một kiểm tra tự động</b> sẽ bắt được lần sau']], { size: 23 })}
${box(70, 470, 1140, 160, '<b>🔁 Mục ⑤ biến kinh nghiệm thành hệ thống</b><small style="font-size:20px">giống lỗi <code>localhost</code> thành bước grep trong CI (Bài 10) · ổ đầy vì log → giới hạn log + cảnh báo dung lượng</small>', { in: 3, tone: 'green' })}`,
      say: [
        'Phần bốn: sự cố xong rồi thì sao? Viết vào sổ vận hành năm dòng, và không đổ lỗi cho người.',
        'Một: triệu chứng và thời điểm phát hiện, ai hay cái gì phát hiện ra. Hai: nguyên nhân gốc. Ba: cách khắc phục, mất bao lâu. Bốn: vì sao không phát hiện sớm hơn.',
        'Và năm, quan trọng nhất: một kiểm tra tự động sẽ bắt được lần sau. Một bước CI, một cảnh báo, hay một giới hạn.',
        'Mục năm là thứ biến kinh nghiệm thành hệ thống. Giống cách lỗi localhost ở bài 7 thành một bước grep trong CI ở bài 10. Sáng thứ Hai đầu bài thì sinh ra giới hạn log và cảnh báo dung lượng ổ đĩa. Mỗi sự cố là một lần hệ thống của bạn khôn hơn.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Bước chẩn đoán tiếp theo?')}
${table(70, 160, 1140, [['Quan sát', 'Bước tiếp theo'], ['<code>Resolve-DnsName</code> đúng IP, <code>Test-NetConnection 443</code> thất bại', '<span data-in="1">🧱 firewall nhà cung cấp / UFW / Nginx / VPS tắt</span>'], ['Trang chủ 200 nhưng API 502', '<span data-in="1">🏠 curl 127.0.0.1:8080 trên VPS, rồi <code>compose ps</code>, logs api</span>'], ['<code>compose ps -a</code>: api Exited (137)', '<span data-in="1">🧠 có thể hết RAM · <code>docker stats</code>, <code>free -h</code></span>'], ['Lỗi bắt đầu đúng 14:05 hôm qua', '<span data-in="1">🕵️ <code>deploy-history.log</code>: deploy lúc 14:03?</span>'], ['curl báo “certificate has expired”', '<span data-in="1">🔒 <code>certbot certificates</code>, timer gia hạn có chạy?</span>']], { in: 0, size: 18 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm quan sát, bước chẩn đoán tiếp theo là gì?', pause: 'Chọn bước tiếp theo cho 5 quan sát rồi xem tiếp.' },
        'Đáp án. DNS đúng mà cổng 443 không mở: firewall, Nginx, hoặc VPS tắt. Trang chủ ổn mà API 502: vào VPS curl cổng 8080, rồi xem compose ps và log api. Api thoát mã 137: có thể hết RAM. Lỗi bắt đầu đúng một giờ cụ thể: mở lịch sử deploy, hỏi vừa thay đổi gì. Chứng chỉ hết hạn: xem certbot certificates và timer gia hạn có chạy không.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '7 ý mang theo')}
${bullets(70, 150, 1140, [
  [1, '📜📊🌐 Log + chỉ số + kiểm tra từ ngoài · kiểm tra request nghiệp vụ, có cảnh báo'],
  [2, '🔒 Log có giới hạn, không chứa bí mật'],
  [3, '🪜 DNS → TCP → TLS → mã HTTP → loopback → container → DB'],
  [4, '🕵️ “Vừa thay đổi gì?” là câu hỏi đầu tiên'],
  [5, '☠️ Không <code>prune --volumes</code> trên production'],
  [6, '🔁 Cập nhật tự động, build lại image định kỳ, xoay vòng secret khi cần'],
  [7, '✅ Mỗi sự cố sinh ra một kiểm tra tự động mới'],
], { size: 21 })}
${box(70, 560, 1140, 80, '📝 Quiz → đặt một dịch vụ uptime cho shop → <b>Bài 16:</b> khi một VPS không còn đủ', { in: 8, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại bảy ý.',
        'Một: log, chỉ số và kiểm tra từ ngoài, kiểm tra request nghiệp vụ, có cảnh báo.',
        'Hai: log có giới hạn và không chứa bí mật.',
        'Ba: chẩn đoán từ ngoài vào: DNS, TCP, TLS, mã HTTP, loopback, container, database.',
        'Bốn: câu hỏi đầu tiên luôn là vừa thay đổi gì.',
        'Năm: không prune volumes trên production.',
        'Sáu: cập nhật tự động, build lại image định kỳ, xoay vòng secret khi cần.',
        'Bảy: mỗi sự cố sinh ra một kiểm tra tự động mới. Bài cuối cùng, mình bàn chuyện khi một VPS không còn đủ.',
      ],
    },
  ],
};
