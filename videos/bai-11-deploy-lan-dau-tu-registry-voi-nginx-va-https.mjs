// Video bài giảng: Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS
// Khái niệm: Reverse proxy, TLS và HTTPS, Registry, Tag và digest, Liveness và readiness
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS',
  scenes: [
    // ================================================================ 1
    {
      title: 'Hỏng vì sai thứ tự',
      html: `
${head('Chặng 4 · Bài 11', 'Deploy lần đầu từ registry với Nginx và HTTPS')}
${box(70, 165, 360, 200, '<span class="big">🔒❌</span><b>Xin chứng chỉ</b><small>khi DNS chưa trỏ</small>', { in: 1, tone: 'red' })}
${box(460, 165, 360, 200, '<span class="big">⚙️❌</span><b>Bật API</b><small>khi migration chưa chạy</small>', { in: 1, tone: 'red' })}
${box(850, 165, 360, 200, '<span class="big">✅❓</span><b>Khai báo “xong”</b><small>chỉ vì <code>compose ps</code> thấy Up</small>', { in: 1, tone: 'red' })}
${box(70, 400, 1140, 110, '🪜 Mỗi bước có <b>bằng chứng</b> trước khi sang bước sau', { in: 2, tone: 'green', style: 'font-size:24px' })}
${box(70, 535, 1140, 95, '📦 Image đã nằm trên GHCR → <b>không có bước nào</b> là chép file từ máy bạn lên VPS', { in: 3, tone: 'blue', style: 'font-size:21px' })}`,
      say: [
        'Chào bạn. Hôm nay là lần deploy đầu tiên lên VPS thật. Và deploy lần đầu thường hỏng không phải vì thiếu lệnh, mà vì sai thứ tự.',
        'Xin chứng chỉ khi DNS chưa trỏ về VPS. Bật API khi migration chưa chạy. Hay tuyên bố xong rồi, chỉ vì docker compose ps thấy chữ Up.',
        'Nên bài này sắp các bước thành một chuỗi, mỗi bước có bằng chứng rồi mới sang bước sau. Như leo cầu thang, chân này đứng vững mới nhấc chân kia.',
        'Và vì image đã nằm trên GHCR từ bài 10, không có bước nào là chép file từ máy bạn lên VPS. Bạn tự gõ các lệnh này một lần để hiểu từng pha. Từ bài 12, pipeline làm thay.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Bức tranh sau khi deploy',
      html: `
${head('Phần 1 · Bức tranh', 'Mọi thứ nằm ở đâu')}
${box(50, 150, 220, 110, '🌐 <b>Trình duyệt</b>', { in: 0, tone: 'blue' })}
${arrow(275, 205, 345, 205, { in: 0, label: '443', labelDy: -16 })}
${box(350, 150, 260, 110, '🛎️ <b>Nginx (host)</b><small>systemd</small>', { in: 1, tone: 'violet' })}
${arrow(615, 185, 775, 160, { in: 2, label: '/ → 8081', labelDy: -14 })}
${box(780, 130, 180, 80, '📄 <b>web</b>', { in: 2, tone: 'teal' })}
${arrow(615, 230, 775, 265, { in: 2, label: '/api → 8080', labelDy: 26 })}
${box(780, 225, 180, 80, '⚙️ <b>api</b>', { in: 2, tone: 'amber' })}
${arrow(965, 265, 1015, 265, { in: 2 })}
${box(1020, 225, 210, 80, '🗄️ <b>db</b>', { in: 2, tone: 'green' })}
${box(1020, 130, 210, 80, '📦 GHCR', { in: 3, tone: 'muted' })}
${table(50, 340, 1180, [['Thành phần', 'Chạy ở đâu', 'Đến từ đâu', 'Ai bật lại khi reboot'], ['Nginx', 'systemd trên host', '<code>apt</code> (Bài 6)', '<code>systemctl enable nginx</code>'], ['web, api, migrate', 'container', 'GHCR theo <b>digest</b>', 'Docker + <code>unless-stopped</code>'], ['db', 'container', '<code>postgres:17</code>', 'Docker'], ['Chứng chỉ', '<code>/etc/letsencrypt</code>', 'Certbot', 'timer của Certbot']], { in: 3, size: 17 })}`,
      say: [
        'Phần một: bức tranh sau khi deploy xong. Trình duyệt gọi HTTPS cổng 443 tới Nginx chạy trực tiếp trên host.',
        'Vì sao Nginx nằm trên host mà không trong container? Vì Certbot sửa được cấu hình của nó trực tiếp, và nếu Compose có lỗi thì cổng 443 vẫn còn đó.',
        'Nginx chia đường: gạch chéo api và gạch chéo health vào container api ở cổng 8080. Còn lại vào container web ở cổng 8081. API nói chuyện với database qua mạng nội bộ.',
        'Bảng này cho biết từng thứ đến từ đâu, và ai bật nó lại khi VPS khởi động lại. Nginx từ apt, systemd bật lại. Web, api, migrate kéo từ GHCR theo digest, Docker bật lại. Database dùng image postgres mười bảy chuẩn. Chứng chỉ do Certbot cấp, và một timer tự gia hạn.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Thư mục chạy trên VPS',
      html: `
${head('Phần 2 · Thư mục chạy', 'Ba file, không có source')}
${table(50, 150, 560, [['File', 'Đến từ đâu', 'Bí mật?'], ['<code>compose.yaml</code>', 'bạn tạo', 'không'], ['<code>init-db.sh</code>', 'Bài 8', 'không'], ['<code>.env</code>', '<b>tạo trên VPS</b>', '🔒 quyền 600']], { in: 0, size: 18 })}
${code(640, 150, 590, [{ t: 'api:', in: 1 }, { t: '  image: <b>${API_IMAGE:?Set API_IMAGE}</b>', in: 1, hl: '1' }, { t: '  ports: ["127.0.0.1:8080:8080"]', in: 1 }, { t: 'web:', in: 1 }, { t: '  image: ${WEB_IMAGE:?Set WEB_IMAGE}', in: 1, hl: '1' }, { t: '  ports: ["127.0.0.1:8081:80"]', in: 1 }, { t: 'networks: appnet: … subnet: 172.30.70.0/24', in: 2, hl: '2' }], { title: 'compose.yaml (phần khác Bài 3)', size: 16 })}
${code(50, 350, 560, [{ t: 'API_IMAGE=ghcr.io/owner/ondo-shop/api<b>@sha256:…</b>', in: 3, hl: '3' }, { t: 'WEB_IMAGE=ghcr.io/owner/ondo-shop/web@sha256:…', in: 3, hl: '3' }, { t: 'POSTGRES_PASSWORD=…', in: 3 }, { t: 'APP_DB_PASSWORD=…', in: 3 }, { t: 'ALLOWED_HOSTS=shop.example.com;localhost;127.0.0.1', in: 3 }], { title: '.env (install -m 600, rồi nano)', size: 15 })}
${box(640, 420, 590, 100, '🏗️ Không còn khối <code>build:</code> · <code>:?</code> = thiếu biến thì <b>dừng</b>, không chạy bừa', { in: 1, tone: 'blue', style: 'font-size:18px' })}
${box(640, 540, 590, 95, '🛎️ Subnet cố định → gateway <code>172.30.70.1</code> cho KnownProxy (Bài 7)', { in: 2, tone: 'violet', style: 'font-size:18px' })}`,
      say: [
        'Phần hai: thư mục chạy trên VPS chỉ có ba file. Compose yaml do bạn tạo, init db sh từ bài 8, cả hai không bí mật. Và file env, tạo trực tiếp trên VPS, quyền sáu không không, không bao giờ qua Git.',
        'File compose khác bài 3 ở chỗ: không còn khối build nữa. Image đọc từ biến API IMAGE. Dấu hai chấm hỏi nghĩa là thiếu biến thì dừng ngay với thông báo, không chạy bừa. Cổng chỉ mở trên 127.0.0.1, người ngoài không vào thẳng được.',
        'Mạng được đặt subnet cố định, để gateway luôn là 172 chấm 30 chấm 70 chấm 1. Đó chính là IP bạn khai báo cho KnownProxy ở bài 7.',
        'File env chứa hai image theo digest, chép từ trang tóm tắt của CI ở bài 10, cùng các mật khẩu sinh bằng openssl. Tạo nó bằng lệnh install: một file rỗng, chủ là deploy, quyền sáu không không, rồi mới mở nano điền vào. Như vậy file chưa có lúc nào người khác đọc được. ALLOWED HOSTS gồm tên miền thật cộng localhost, để lệnh kiểm tra trên VPS không bị 400. Dự án mẫu không có khóa JWT nào: khóa cookie nằm trong volume dpkeys.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Kéo image, khởi động đúng thứ tự',
      html: `
${head('Phần 3 · Khởi động', 'Chuỗi của Bài 3: thay build bằng pull, bỏ seed')}
${term(50, 145, 760, 490, [
  { cmd: 'docker compose config --quiet', in: 0 },
  { cmd: 'docker compose pull api web', in: 1 },
  { cmd: 'docker compose up -d --wait db', in: 2 },
  { cmd: 'docker compose run --rm migrate  <span style="color:#86efac"># exit 0 mới đi tiếp</span>', in: 2 },
  { cmd: 'docker compose run --rm admin', in: 3 },
  { cmd: 'nano .env  <span style="color:#fbbf24"># xóa giá trị ADMIN_PASSWORD</span>', in: 3 },
  { cmd: 'docker compose up -d --no-deps api web', in: 4 },
  { cmd: 'curl -fsS http://127.0.0.1:8080/health/ready', in: 5 },
  { out: '{"status":"ready"}', in: 5, tone: 'green' },
  { cmd: 'curl -fsSI http://127.0.0.1:8081/ | head -n 1', in: 5 },
  { out: 'HTTP/1.1 200 OK', in: 5, tone: 'green' },
  { cmd: 'docker inspect --format \'{{index .Config.Labels "…revision"}}\' …', in: 6 },
  { out: 'a1b2c3d… ← đúng SHA commit của Lab 2', in: 6, tone: 'amber' },
], { title: 'VPS · deploy' })}
${box(840, 150, 390, 190, '<b>🔐 Đăng nhập GHCR một lần</b><small>token chỉ <code>read:packages</code> (Bài 6)</small>', { in: 1, tone: 'blue' })}
${box(840, 360, 390, 190, '<b>🏠 Kiểm tra từ trong VPS trước</b><small>8080, 8081 chưa trả đúng thì Nginx, DNS, HTTPS đều <b>chưa liên quan</b></small>', { in: 5, tone: 'green' })}`,
      say: [
        'Phần ba. Đầu tiên kiểm tra cú pháp compose với config quiet.',
        'Rồi pull hai image api và web. Docker kéo đúng digest ghi trong file env, nhờ VPS đã đăng nhập GHCR bằng token chỉ đọc ở bài 6.',
        'Phần còn lại đúng chuỗi bài 3: bật database và chờ healthy. Chạy migrate, phải thoát mã không mới đi tiếp.',
        'Rồi tạo tài khoản admin đầu tiên bằng run admin, đọc email và mật khẩu từ file env. Tạo xong, mở nano xóa giá trị ADMIN PASSWORD khỏi file env, như bài 8 dặn. Production không chạy seed: không có sản phẩm demo, bạn tự thêm bằng tài khoản admin này.',
        'Rồi bật api và web, với no deps để không đụng lại database.',
        'Giờ kiểm tra từ bên trong VPS: curl tới health ready của API phải ra status ready, curl tới web phải ra 200. Nếu hai cái này chưa đúng thì Nginx, DNS hay HTTPS đều chưa liên quan, đừng sửa lung tung ở ngoài.',
        'Dòng cuối đọc nhãn revision trên container api. Nó phải in đúng mã commit đã sinh ra image ở bài 10. Đây là bằng chứng bạn đang chạy đúng thứ CI đã test.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Cấu hình Nginx trên host',
      html: `
${head('Phần 4 · Nginx', 'Ba khối location')}
${code(50, 145, 640, [
  { t: 'upstream ondo_api { server 127.0.0.1:8080; keepalive 16; }', in: 0 },
  { t: 'server { listen 80; server_name <b>shop.example.com</b>;', in: 0 },
  { t: '  proxy_http_version 1.1; proxy_set_header Connection "";', in: 4, hl: '4' },
  { t: '  proxy_set_header X-Forwarded-For …; X-Forwarded-Proto …', in: 1 },
  { t: '  location /api/v1/ai/ask-stream {', in: 2 },
  { t: '    proxy_pass http://ondo_api; proxy_buffering off;', in: 2, hl: '2' },
  { t: '    proxy_read_timeout 300s; }', in: 2, hl: '2' },
  { t: '  location /api/ { proxy_pass http://ondo_api; } ' + c('# không URI'), in: 1, hl: '1' },
  { t: '  location /health/ { proxy_pass http://ondo_api; }', in: 3, hl: '3' },
  { t: '  location / { proxy_pass http://ondo_web; } }', in: 5 },
], { title: '/etc/nginx/sites-available/ondo-shop', size: 14 })}
${table(720, 145, 510, [['Khối', 'Vì sao'], ['<code>proxy_pass</code> không URI', 'giữ nguyên <code>/api/v1/…</code>; thêm <code>/</code> cuối sẽ đổi cách ghép'], ['<code>ask-stream</code>: <code>buffering off</code>', 'AI trả từng phần (SSE), không gom đủ'], ['<code>/health/</code> → API', 'kiểm tra ready được cả từ ngoài'], ['<code>http_version 1.1</code> + <code>Connection ""</code>', 'keepalive tới upstream · mặc định 1.0'], ['<code>/</code> → web', 'SPA fallback nằm sẵn trong image web']], { in: 1, size: 15, rowIn: [1, 2, 3, 4, 5] })}
${box(720, 520, 510, 115, '🛎️ Nginx host chỉ: kết thúc TLS · chọn site theo <code>server_name</code> · chia đường api / web', { in: 6, tone: 'violet', style: 'font-size:18px' })}`,
      say: [
        'Phần bốn, cấu hình Nginx trên host, chép từ file mẫu trong deploy vps. Khai báo upstream ondo api trỏ 127.0.0.1 cổng 8080, và server name là tên miền của shop.',
        'Khối location api: proxy pass tới ondo api, chú ý không có đường dẫn phía sau. Như vậy Nginx chuyển nguyên gạch chéo api gạch chéo v1. Lỡ thêm một dấu gạch chéo ở cuối, cách ghép đường dẫn sẽ đổi, và bạn nhận 404 khó hiểu.',
        'Riêng đường ask stream, nơi AI trả lời từng chữ qua SSE, có khối location của nó: proxy buffering off để từng chữ đi thẳng tới trình duyệt chứ không bị Nginx gom lại. Timeout đọc nâng lên 300 giây vì AI trả lời lâu. Nhớ câu đoán ở bài 5 không: 504 sau đúng 60 giây chính là chỗ này.',
        'Khối health cũng chuyển vào API, nên từ ngoài gọi được health ready để kiểm tra. Ondo-Shop thật còn có SignalR ở gạch chéo hubs, cần thêm header WebSocket. Dự án mẫu không có, file mẫu để sẵn khối đó dạng chú thích để bạn tham khảo.',
        'Hai dòng đặt chung ở đầu server: proxy http version 1.1 và header Connection rỗng. Mặc định Nginx nói HTTP 1.0 với upstream, mỗi request mở một kết nối mới. Hai dòng này cho nó giữ sẵn vài kết nối tới API, gọi là keepalive.',
        'Khối cuối, mọi thứ còn lại chuyển vào container web, nơi đã có sẵn SPA fallback và cache.',
        'Tóm lại Nginx host chỉ làm ba việc: kết thúc TLS, chọn website theo server name, và chia đường giữa api và web.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Bật site, kiểm tra trước khi reload',
      html: `
${head('Phần 4 · Bật site', 'nginx -t trước, reload sau')}
${term(70, 160, 1140, 160, [{ cmd: 'sudo ln -s /etc/nginx/sites-available/ondo-shop /etc/nginx/sites-enabled/ondo-shop', in: 0 }, { cmd: 'sudo rm /etc/nginx/sites-enabled/default', in: 0 }, { cmd: 'sudo nginx -t &amp;&amp; sudo systemctl reload nginx', in: 1 }], { title: 'VPS · Bash' })}
${box(70, 350, 560, 280, '<span class="big">📂</span><b>available vs enabled</b><small><code>sites-available</code>: tủ chứa mọi cấu hình</small><small><code>sites-enabled</code>: những cái đang dùng (symlink)</small><small style="margin-top:6px">gỡ <code>default</code> để hết trang “Welcome to nginx!”</small>', { in: 0, tone: 'blue' })}
${box(650, 350, 560, 280, '<span class="big">🛡️</span><b>nginx -t lỗi → không reload</b><small><code>&amp;&amp;</code>: chỉ reload khi kiểm tra qua · Nginx tiếp tục chạy cấu hình cũ, website không sập</small>', { in: 1, tone: 'green' })}`,
      say: [
        'Bật site bằng cách tạo symlink từ sites available sang sites enabled. Available là tủ chứa mọi cấu hình, enabled là những cái đang dùng. Gỡ site default đi, để hết trang Welcome to nginx.',
        'Rồi nginx trừ t để kiểm tra cấu hình, và hai dấu và để chỉ reload khi kiểm tra qua. Cấu hình lỗi thì Nginx tiếp tục chạy bản cũ, website không sập. Y như sshd trừ t ở bài 6: luôn kiểm tra trước khi áp dụng.',
      ],
    },
    // ================================================================ 7
    {
      title: 'HTTPS bằng Certbot',
      html: `
${head('Phần 5 · HTTPS', 'Certbot sau khi DNS và cổng 80 đúng')}
${bullets(70, 160, 540, [[0, '✅ <code>dig +short shop.example.com</code> ra IP VPS'], [0, '✅ cổng 80 mở'], [0, '✅ Nginx đang phục vụ <code>server_name</code> đó']], { size: 20 })}
${term(640, 150, 590, 210, [{ cmd: 'sudo snap install --classic certbot', in: 1 }, { cmd: 'sudo ln -s /snap/bin/certbot /usr/bin/certbot', in: 1 }, { cmd: 'sudo certbot --nginx -d shop.example.com', in: 1 }, { cmd: 'sudo certbot renew --dry-run', in: 2 }], { title: 'VPS · Bash' })}
${box(70, 390, 560, 240, '<span class="big">🪄</span><b>Certbot tự thêm</b><small>khối <code>listen 443 ssl</code> · đường dẫn chứng chỉ · chuyển hướng 80 → 443</small><small style="margin-top:6px">gia hạn tự động bằng timer · <code>--dry-run</code> chứng minh nó chạy được</small>', { in: 2, tone: 'green' })}
${box(650, 390, 580, 240, '<span class="big">⚠️</span><b>Đừng thử đi thử lại khi lỗi</b><small>Let’s Encrypt <b>giới hạn số lần</b> xin · đọc lỗi, sửa DNS / cổng 80, thử bằng <code>--dry-run</code> hoặc <code>--staging</code> trước</small>', { in: 3, tone: 'red' })}`,
      say: [
        'Phần năm, HTTPS. Nhớ ba điều kiện của bài 5: dig ra đúng IP của VPS, cổng 80 mở, và Nginx đang phục vụ đúng server name.',
        'Cài Certbot qua snap, rồi chạy certbot trừ trừ nginx với tên miền.',
        'Certbot tự thêm khối listen 443, đường dẫn tới chứng chỉ, và chuyển hướng từ http sang https. Việc gia hạn chạy tự động bằng timer. Chạy renew dry run để chứng minh lần gia hạn sau sẽ chạy được, thay vì ba tháng sau mới biết.',
        'Một cảnh báo: Let’s Encrypt giới hạn số lần xin chứng chỉ. Lỗi thì đừng bấm thử lại liên tục. Đọc thông báo, sửa DNS hay cổng 80, thử bằng dry run hoặc môi trường staging trước, rồi mới xin thật.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Kiểm tra theo luồng nghiệp vụ',
      html: `
${head('Phần 6 · Bằng chứng', '“Up” không phải bằng chứng')}
${term(50, 145, 720, 265, [{ cmd: 'Resolve-DnsName shop.example.com -Type A', in: 1 }, { cmd: 'curl.exe -I http://shop.example.com', in: 1 }, { out: 'HTTP/1.1 301 → https', in: 1, tone: 'muted' }, { cmd: 'curl.exe -I https://shop.example.com', in: 1 }, { out: 'HTTP/1.1 200 (index.html từ web)', in: 1, tone: 'green' }, { cmd: 'curl.exe -s "https://…/api/v1/product?pageSize=1"', in: 1 }], { title: 'Máy cá nhân · PowerShell' })}
${box(800, 150, 430, 240, '<b>🪜 Từ ngoài vào, mỗi dòng một tầng</b><small>DNS → chuyển hướng → TLS + web → API + DB</small>', { in: 1, tone: 'blue' })}
${bullets(50, 430, 720, [[2, '🏠 tải trang chủ → danh sách sản phẩm'], [2, '🔑 đăng nhập admin bootstrap, thêm một sản phẩm'], [3, '🍪 F5: <b>vẫn còn đăng nhập</b> (cookie <code>Secure</code> lưu được)'], [3, '🔄 mở thẳng <code>/abc</code> vẫn ra trang chủ, không 404']], { size: 19 })}
${box(800, 420, 430, 210, '<b>💡 /health/ready từ ngoài?</b><small>Gọi được: Nginx chuyển <code>/health/</code> vào API → <code>{"status":"ready"}</code> · nhưng bằng chứng cuối vẫn là request <code>/api/…</code> thật</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Phần sáu: kiểm tra. Nhắc lại lần nữa: docker compose ps thấy Up không phải bằng chứng deploy thành công.',
        'Kiểm tra từ ngoài vào, mỗi dòng một tầng. Resolve DnsName kiểm DNS. Curl http phải ra 301 chuyển sang https. Curl https phải ra 200 với index html từ web, chứng minh TLS và web ổn. Và gọi API danh sách sản phẩm, chứng minh API và database ổn.',
        'Rồi dùng trình duyệt như khách thật: tải trang chủ, xem danh sách sản phẩm, đăng nhập bằng admin vừa bootstrap, thêm một sản phẩm.',
        'Bấm F5: vẫn còn đăng nhập. Nhớ bài 5 không, cookie Secure giờ mới lưu được vì đã có HTTPS. Cuối cùng mở thẳng một đường dẫn lạ như gạch chéo abc, vẫn phải ra trang chủ chứ không phải 404.',
        'Một câu hay bị hỏi: gọi health ready từ ngoài được không? Được, vì Nginx có khối gạch chéo health chuyển vào API, bạn nhận về status ready. Nhưng bằng chứng cuối cùng vẫn là một request api thật, như danh sách sản phẩm.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Thử đoán: hỏng ở bước nào',
      html: `
${head('Đến lượt bạn', 'Hỏng ở bước nào?')}
${table(70, 160, 1140, [['Triệu chứng', 'Bước cần xem lại'], ['<code>compose up</code> báo “Set API_IMAGE”', '<span data-in="1">📄 <code>.env</code> thiếu biến image</span>'], ['curl 127.0.0.1:8080 ổn, https ra 502', '<span data-in="1">🛎️ Nginx: upstream sai cổng / chưa reload</span>'], ['Đăng nhập báo thành công, F5 lại bị đăng xuất', '<span data-in="1">🔒 đang thử trên <code>http://</code>: cookie <code>Secure</code> không lưu · xong Certbot đã?</span>'], ['Mở thẳng <code>/san-pham/12</code> ra 404', '<span data-in="1">📄 image web thiếu <code>try_files … /index.html</code></span>'], ['Certbot lỗi “Timeout during connect”', '<span data-in="1">🧱 cổng 80 đóng / DNS chưa trỏ · thử <code>--dry-run</code></span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm triệu chứng của lần deploy đầu. Mỗi cái hỏng ở bước nào?', pause: 'Đoán bước hỏng cho 5 triệu chứng rồi xem tiếp.' },
        'Đáp án. Báo Set API IMAGE: file env thiếu biến image. Curl nội bộ ổn mà https ra 502: Nginx trỏ sai cổng hoặc chưa reload. Đăng nhập xong F5 lại bị đăng xuất: bạn đang thử trên http, cookie Secure không được lưu, làm xong bước Certbot đã. Mở thẳng trang con ra 404: image web thiếu try files về index html. Certbot timeout: cổng 80 đóng hoặc DNS chưa trỏ, sửa rồi thử dry run.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 155, 1140, [
  [1, '📦 VPS không có source: <code>compose.yaml</code>, <code>init-db.sh</code>, <code>.env</code> + image theo digest'],
  [2, '🔒 <code>.env</code> tạo trên VPS, quyền 600, chứa digest + bí mật'],
  [3, '🪜 pull → DB healthy → migrate exit 0 → api + web → curl loopback → label khớp SHA'],
  [4, '🛎️ Nginx: TLS + <code>/api</code>, <code>/health</code> → 8080, <code>/</code> → 8081 · <code>nginx -t</code> trước reload'],
  [5, '🔐 Certbot sau khi DNS + cổng 80 đúng · luôn <code>renew --dry-run</code>'],
  [6, '🧾 Bằng chứng thật là luồng nghiệp vụ, không phải “Up”'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → làm Lab 3 → <b>Bài 12:</b> để pipeline deploy thay bạn qua SSH', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: VPS không có source, chỉ ba file và image kéo theo digest.',
        'Hai: file env tạo trên VPS, quyền sáu không không.',
        'Ba: thứ tự là pull, database healthy, migrate thoát mã không, bật api và web, curl nội bộ, nhãn khớp mã commit.',
        'Bốn: Nginx kết thúc TLS và chia đường, luôn nginx trừ t trước khi reload.',
        'Năm: Certbot chỉ chạy khi DNS và cổng 80 đúng, và luôn thử renew dry run.',
        'Sáu: bằng chứng thật là luồng nghiệp vụ. Làm Lab 3 nhé. Bài sau, mình để pipeline làm thay toàn bộ chuỗi này qua SSH.',
      ],
    },
  ],
};
