// Video bài giảng: Bài 6 - SSH và chuẩn bị VPS Ubuntu
// Khái niệm: SSH key, Firewall, Registry (token chỉ đọc), VPS
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 6 - SSH và chuẩn bị VPS Ubuntu',
  scenes: [
    // ================================================================ 1
    {
      title: 'Ba cách tự khóa mình ngoài cửa',
      html: `
${head('Chặng 2 · Bài 6', 'SSH và chuẩn bị VPS Ubuntu')}
${box(70, 165, 360, 220, '<span class="big">🔑❌</span><b>Tắt mật khẩu</b><small>trước khi thử key</small>', { in: 1, tone: 'red' })}
${box(460, 165, 360, 220, '<span class="big">🧱❌</span><b>Bật UFW</b><small>trước khi cho phép SSH</small>', { in: 1, tone: 'red' })}
${box(850, 165, 360, 220, '<span class="big">🚪❌</span><b>Đóng phiên cũ</b><small>trước khi thử phiên mới</small>', { in: 1, tone: 'red' })}
${box(70, 420, 1140, 110, '🧗 Nguyên tắc cả bài: <b>luôn còn một đường lui</b>: phiên SSH đang mở + console cứu hộ của nhà cung cấp', { in: 2, tone: 'green', style: 'font-size:22px' })}
${text(70, 565, '🎯 Cuối bài: đăng nhập bằng key, tài khoản <code>deploy</code>, Docker từ kho chính thức, chỉ mở 22/80/443, VPS kéo image bằng token chỉ đọc', { in: 3, size: 19, tone: 'muted', w: 1140 })}`,
      say: [
        'Chào bạn. Hôm nay mình đụng vào VPS thật. Và mình muốn bắt đầu bằng ba cách phổ biến nhất để tự khóa mình ra khỏi VPS.',
        'Một: tắt đăng nhập bằng mật khẩu trước khi thử xem key đã vào được chưa. Hai: bật firewall UFW trước khi cho phép cổng SSH. Ba: đóng phiên SSH cũ trước khi thử được phiên mới. Làm một trong ba là bạn đứng ngoài cửa nhà mình.',
        'Nên nguyên tắc xuyên suốt bài này là: luôn còn một đường lui. Giống leo núi luôn móc dây an toàn. Dây thứ nhất là một phiên SSH đang mở sẵn. Dây thứ hai là console cứu hộ trên web của nhà cung cấp.',
        'Cuối bài, VPS của bạn sẽ đăng nhập bằng key, có tài khoản deploy riêng, cài Docker từ kho chính thức, chỉ mở ba cổng, và kéo được image bằng một token chỉ có quyền đọc.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Ổ khóa, chìa khóa, biển số nhà',
      html: `
${head('Phần 1 · SSH', 'Ba thứ khác nhau, đừng lẫn')}
${box(70, 165, 360, 250, '<span class="big">🗝️</span><b>Khóa riêng của bạn</b><small>chỉ nằm trên <b>laptop</b></small><small style="margin-top:8px">chứng minh <b>bạn</b> là ai · <i>chìa khóa trong túi</i></small>', { in: 1, tone: 'red' })}
${box(460, 165, 360, 250, '<span class="big">🔒</span><b>Khóa công khai của bạn</b><small><code>~/.ssh/authorized_keys</code> trên VPS</small><small style="margin-top:8px">VPS nhận ra bạn · <i>ổ khóa gắn ở cửa</i></small>', { in: 2, tone: 'green' })}
${box(850, 165, 360, 250, '<span class="big">🏠</span><b>Host key của VPS</b><small><code>/etc/ssh/ssh_host_*</code></small><small style="margin-top:8px">laptop chắc <b>đúng máy</b> · <i>biển số nhà</i></small>', { in: 3, tone: 'blue' })}
${box(70, 450, 1140, 180, '<b>💻 Sau khi SSH vào</b><small style="font-size:20px"><code>ls</code>, <code>mkdir</code> tác động lên <b>VPS</b> · <code>exit</code> trả về máy bạn · đóng cửa sổ SSH <b>không</b> tắt VPS</small>', { in: 4, tone: 'muted' })}`,
      say: [
        'SSH tạo một đường kết nối mã hóa để bạn gõ lệnh trên máy khác. Và có ba thứ mà người mới hay lẫn lộn. Thứ nhất là khóa riêng của bạn, nằm duy nhất trên laptop. Nó chứng minh bạn là ai. Như chìa khóa nằm trong túi bạn.',
        'Thứ hai là khóa công khai của bạn, được dán vào file authorized keys trên VPS. Nhờ nó VPS nhận ra bạn. Như cái ổ khóa gắn ở cửa, khớp với chìa của bạn.',
        'Thứ ba là host key của chính VPS. Nó giúp laptop chắc chắn đang nói chuyện với đúng máy, không phải máy giả. Như biển số nhà.',
        'Và nhớ: sau khi SSH vào, mọi lệnh bạn gõ như ls, mkdir là chạy trên VPS. Gõ exit là về lại máy bạn. Còn đóng cửa sổ SSH thì VPS vẫn chạy bình thường, không tắt.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Đối chiếu fingerprint',
      html: `
${head('Phần 1 · Lần đầu kết nối', 'Đối chiếu “biển số nhà” trước khi gõ yes')}
${term(70, 160, 560, 230, [{ cmd: 'ssh deploy@203.0.113.10', in: 0, prompt: 'PS&gt;' }, { out: 'The authenticity of host … can’t be established.', in: 0, tone: 'muted' }, { out: 'ED25519 key fingerprint is SHA256:<b>9fQ2…xA</b>', in: 0, tone: 'amber' }, { out: 'Are you sure you want to continue (yes/no)?', in: 0 }], { title: 'Máy cá nhân' })}
${term(660, 160, 550, 230, [{ cmd: 'ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256', in: 1 }, { out: '256 SHA256:<b>9fQ2…xA</b> root@vps (ED25519)', in: 1, tone: 'amber' }], { title: 'VPS · console web nhà cung cấp' })}
${pill(560, 410, '✅ khớp mới gõ yes', { in: 2, tone: 'green', style: 'font-size:22px' })}
${box(70, 480, 1140, 150, '<b>⚠️ Sau này SSH báo host key ĐỔI</b><small style="font-size:20px">Dừng lại tìm nguyên nhân: cài lại VPS? nhầm IP? Đừng xóa <code>known_hosts</code> cho hết cảnh báo.</small>', { in: 3, tone: 'red' })}`,
      say: [
        'Lần đầu SSH vào, máy sẽ hỏi: không xác minh được máy này, đây là fingerprint của nó, bạn có tin không? Hầu hết mọi người gõ yes theo phản xạ.',
        'Cách đúng là đối chiếu. Mở console web của nhà cung cấp, đó là kênh bạn chắc chắn đang nói chuyện với đúng máy. Chạy lệnh ssh keygen trừ lf trên file host key, nó in ra fingerprint.',
        'Hai chuỗi khớp nhau thì mới gõ yes. Như kiểm tra biển số nhà trước khi bước vào.',
        'Về sau, nếu có ngày SSH báo host key đã thay đổi, thì dừng lại tìm nguyên nhân. Bạn mới cài lại VPS? Hay gõ nhầm IP? Đừng xóa file known hosts chỉ để hết cảnh báo, vì đó có thể là dấu hiệu bị giả mạo.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Tạo khóa và tài khoản deploy',
      html: `
${head('Phần 2 · Khóa và tài khoản', 'Tạo khóa, tạo deploy, thử ở phiên mới')}
${term(50, 150, 590, 160, [{ cmd: 'ssh-keygen -t ed25519 -f "$env:USERPROFILE\\.ssh\\ondo_vps"', in: 1, prompt: 'PS&gt;' }, { cmd: 'Get-Content "$env:USERPROFILE\\.ssh\\ondo_vps.pub"', in: 1, prompt: 'PS&gt;' }], { title: 'Máy cá nhân · PowerShell' })}
${box(50, 325, 590, 90, '📤 Chỉ dán file <b>.pub</b> · file không đuôi .pub <b>không bao giờ</b> rời laptop · đặt passphrase', { in: 2, tone: 'amber', style: 'font-size:18px' })}
${term(670, 150, 560, 265, [{ cmd: 'sudo adduser deploy', in: 3 }, { cmd: 'sudo usermod -aG sudo deploy', in: 3 }, { cmd: 'sudo install -d -m 700 … /home/deploy/.ssh', in: 4 }, { cmd: 'sudo nano …/authorized_keys', in: 4 }, { cmd: 'sudo chmod 600 …/authorized_keys', in: 4 }], { title: 'VPS · Bash' })}
${box(50, 440, 1180, 90, '🔐 <b>700</b> cho thư mục, <b>600</b> cho file: chỉ chủ đọc được · <b>không</b> dùng 777', { in: 4, tone: 'blue', style: 'font-size:20px' })}
${box(50, 550, 1180, 95, '🧗 <b>Giữ phiên này mở.</b> Mở terminal thứ hai: <code>ssh -i …ondo_vps deploy@IP</code> → <code>whoami</code> ra deploy, <code>sudo -v</code> không lỗi → mới đi tiếp', { in: 5, tone: 'green', style: 'font-size:19px' })}`,
      say: [
        'Phần hai: tạo khóa và tài khoản. Trên máy cá nhân, dùng ssh keygen tạo một cặp khóa kiểu ed25519, đặt tên file riêng là ondo vps, rồi in nội dung file chấm pub ra.',
        'Nhớ kỹ: chỉ có file chấm pub, khóa công khai, là được dán đi đâu đó. File không có đuôi pub là khóa riêng, không bao giờ rời khỏi laptop. Và đặt passphrase cho nó, lỡ mất laptop thì kẻ khác cũng chưa dùng được ngay.',
        'Trên VPS, từ tài khoản ban đầu có quyền sudo, tạo user deploy và cho nó vào nhóm sudo. Mình không làm việc hằng ngày bằng root.',
        'Tạo thư mục chấm ssh cho deploy, dán khóa công khai vào file authorized keys. Quyền bảy không không cho thư mục, sáu không không cho file, nghĩa là chỉ chủ sở hữu đọc được. Đừng bao giờ chmod bảy bảy bảy cho xong.',
        'Rồi đây là bước quan trọng: giữ nguyên phiên SSH hiện tại. Mở một terminal thứ hai, SSH vào bằng user deploy với key mới. Gõ whoami thấy deploy, sudo trừ v không báo lỗi. Chỉ khi đó mới đi tiếp. Phiên cũ chính là sợi dây an toàn của bạn.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Tắt đăng nhập mật khẩu',
      html: `
${head('Phần 3 · Tắt mật khẩu', 'Viết cấu hình, kiểm tra, rồi mới reload')}
${code(50, 150, 560, [{ t: 'PubkeyAuthentication yes', in: 1 }, { t: '<b style="color:#f87171">PasswordAuthentication no</b>', in: 1 }, { t: 'KbdInteractiveAuthentication no', in: 1 }, { t: '<b style="color:#f87171">PermitRootLogin no</b>', in: 1 }], { title: '/etc/ssh/sshd_config.d/00-ondo-shop.conf', size: 18 })}
${box(50, 360, 560, 130, '<b>Vì sao tên 00-…?</b><small>OpenSSH lấy <b>giá trị đầu tiên</b> gặp được → đọc trước file cloud-init (thường <code>50-cloud-init.conf</code>)</small>', { in: 2, tone: 'violet' })}
${term(640, 150, 590, 340, [{ cmd: 'sudo sshd -t', in: 3 }, { out: '(không in gì = cú pháp đúng)', in: 3, tone: 'muted' }, { cmd: 'sudo sshd -T | grep -E \'password…|permitroot…\'', in: 4 }, { out: 'passwordauthentication no', in: 4, tone: 'green' }, { out: 'permitrootlogin no', in: 4, tone: 'green' }, { cmd: 'sudo systemctl reload ssh', in: 5 }], { title: 'VPS · Bash' })}
${box(50, 520, 1180, 110, '🧗 Mở <b>thêm</b> một phiên mới để thử · thử <code>ssh -o PubkeyAuthentication=no deploy@IP</code> phải <b>bị từ chối</b> · rồi mới đóng phiên cũ', { in: 6, tone: 'green', style: 'font-size:20px' })}`,
      say: [
        'Phần ba: tắt đăng nhập bằng mật khẩu. Thay vì sửa file cấu hình chính, mình tạo một file riêng trong thư mục sshd config chấm d.',
        'Bốn dòng: cho phép đăng nhập bằng key, tắt đăng nhập bằng mật khẩu, tắt kiểu nhập tương tác, và cấm root đăng nhập trực tiếp.',
        'Vì sao file tên bắt đầu bằng không không? Vì OpenSSH lấy giá trị đầu tiên nó gặp cho nhiều tùy chọn. Nhiều VPS có sẵn file năm mươi cloud init bật mật khẩu. Đặt tên không không thì file của mình được đọc trước, thắng.',
        'Trước khi áp dụng, chạy sshd trừ t thường để kiểm tra cú pháp. Không in gì là ổn.',
        'Rồi chạy sshd trừ T hoa để in cấu hình đang thật sự có hiệu lực. Đọc nó, đừng đoán. Thấy password authentication no, permit root login no là đúng ý.',
        'Chỉ khi hai bước kiểm tra qua, mới reload dịch vụ ssh.',
        'Và lại sợi dây an toàn: mở thêm một phiên mới để thử. Thử cố tình đăng nhập không dùng key, phải bị từ chối. Mọi thứ ổn rồi mới đóng phiên cũ.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Cài Docker từ kho chính thức',
      html: `
${head('Phần 4 · Cài đặt', 'Docker từ kho chính thức')}
${term(50, 150, 680, 200, [{ cmd: 'cat /etc/os-release && uname -m', in: 1 }, { out: 'Ubuntu 24.04 … x86_64', in: 1, tone: 'muted' }, { cmd: 'sudo apt update && sudo apt upgrade', in: 1 }, { cmd: 'sudo apt install ca-certificates curl git ufw nginx jq …', in: 1 }], { title: 'VPS · Bash' })}
${box(760, 150, 450, 200, '<b>❌ Không dùng</b><small>gói <code>docker.io</code> cũ</small><small>script không rõ nguồn</small><small style="margin-top:8px"><b>✅</b> kho apt của Docker, có chữ ký GPG</small>', { in: 2, tone: 'amber' })}
${term(50, 360, 680, 268, [{ cmd: '… thêm khóa GPG + kho download.docker.com …', in: 2 }, { cmd: 'sudo apt install docker-ce docker-ce-cli containerd.io \\', in: 3 }, { out: '  docker-buildx-plugin docker-compose-plugin', in: 3, tone: 'muted' }, { cmd: 'sudo docker run --rm hello-world', in: 3 }, { cmd: 'sudo systemctl enable --now docker nginx', in: 3 }, { cmd: 'sudo usermod -aG docker deploy', in: 4 }], { title: 'VPS · Bash' })}
${box(760, 370, 450, 200, '<b>⚠️ Nhóm docker ≈ root</b><small><code>deploy</code> chạy <code>docker compose</code> không sudo, để dùng token GHCR trong thư mục nhà của nó · đổi lại: giữ key của <code>deploy</code> cẩn thận như key root</small><small style="margin-top:6px">💡 VPS không cần .NET SDK hay Node</small>', { in: 4, tone: 'amber' })}
${text(50, 640, '📖 Cách khai báo kho apt có thể đổi: đối chiếu trang chính thức trước khi chạy', { in: 2, size: 18, tone: 'muted', w: 1160 })}`,
      say: [
        'Phần bốn, cài đặt. Đầu tiên kiểm tra đúng là Ubuntu 24 chấm 04, chip x86 64. Cập nhật hệ thống, rồi cài mấy công cụ cơ bản: chứng chỉ, curl, git, ufw, nginx, jq.',
        'Riêng Docker, đừng cài gói docker chấm io cũ của Ubuntu, cũng đừng chạy script không rõ nguồn trên mạng. Thêm kho apt chính thức của Docker, có kèm chữ ký GPG để chắc gói không bị sửa. Cách khai báo kho này thỉnh thoảng thay đổi, nên mở trang hướng dẫn chính thức ra đối chiếu trước khi gõ.',
        'Rồi cài Docker Engine, CLI, containerd, cùng hai plugin buildx và compose. Chạy thử hello world, thấy chào là ổn. Cuối cùng bật Docker và Nginx tự khởi động cùng máy.',
        'Cuối cùng cho user deploy vào nhóm docker, để mọi bài sau chạy docker compose không cần sudo. Lý do: token GHCR nằm trong thư mục nhà của deploy, chạy bằng sudo thì Docker đi tìm token trong thư mục của root, và pull báo denied. Nhưng nhớ: ai điều khiển được Docker thì gần như có quyền root, vì gắn được cả ổ đĩa của máy vào container. Nên key SSH của deploy phải giữ cẩn thận như key root. Đăng xuất rồi vào lại để nhóm mới có hiệu lực.',
        'Để ý: VPS không cần cài .NET SDK hay Node. Mấy thứ đó hoặc nằm trong image, hoặc chạy trên máy CI. VPS càng ít đồ, càng ít thứ phải vá.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Firewall: SSH trước, bật sau',
      html: `
${head('Phần 5 · Firewall', 'Cho phép SSH TRƯỚC khi bật')}
${term(50, 150, 620, 330, [
  { cmd: 'sudo ufw default deny incoming', in: 1 },
  { cmd: 'sudo ufw default allow outgoing', in: 1 },
  { cmd: '<b style="color:#4ade80">sudo ufw allow OpenSSH</b>', in: 2 },
  { cmd: 'sudo ufw allow 80/tcp', in: 2 },
  { cmd: 'sudo ufw allow 443/tcp', in: 2 },
  { cmd: '<b style="color:#fbbf24">sudo ufw enable</b>', in: 3 },
  { cmd: 'sudo ufw status verbose', in: 3 },
], { title: 'VPS · Bash' })}
${box(700, 150, 510, 150, '<b>Thứ tự là tất cả</b><small><code>allow OpenSSH</code> phải nằm <b>trước</b> <code>enable</code>, không thì phiên SSH đứt ngay</small>', { in: 2, tone: 'red' })}
${box(700, 320, 510, 160, '<b>Còn hai lớp nữa</b><small>firewall trên dashboard nhà cung cấp · và cổng Docker publish có thể vượt UFW → DB <b>không có</b> <code>ports:</code></small>', { in: 4, tone: 'amber' })}
${term(50, 500, 620, 140, [{ cmd: 'Test-NetConnection 203.0.113.10 -Port 22', in: 5, prompt: 'PS&gt;' }, { out: 'TcpTestSucceeded : True', in: 5, tone: 'green' }], { title: 'Máy cá nhân' })}
${box(700, 500, 510, 140, '🌐 Mở <code>http://IP_VPS</code> thấy <b>“Welcome to nginx!”</b> = Nginx chạy, <b>chưa phải</b> Ondo-Shop', { in: 5, tone: 'blue', style: 'font-size:19px' })}`,
      say: [
        'Phần năm, firewall. Đặt mặc định chặn mọi kết nối đi vào, cho phép mọi kết nối đi ra.',
        'Rồi mở đúng ba cửa: OpenSSH, cổng 80, cổng 443. Dòng allow OpenSSH phải nằm trước lệnh enable. Bật firewall trước khi cho phép SSH là phiên của bạn bị cắt ngay lập tức.',
        'Xong mới enable, và xem lại trạng thái chi tiết.',
        'Nhớ còn hai lớp nữa: firewall trên dashboard của nhà cung cấp, kiểm tra luôn. Và như bài 2, cổng Docker publish có thể vượt qua UFW, nên database không bao giờ có mục ports.',
        'Kiểm tra từ máy cá nhân bằng Test NetConnection tới cổng 22 và 80. Mở trình duyệt gõ IP của VPS, thấy trang Welcome to nginx là Nginx đã chạy. Chưa phải Ondo-Shop đâu, nhưng đường đã thông.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Thư mục và đồng hồ',
      html: `
${head('Phần 6 · Dọn chỗ', 'Thư mục ứng dụng và giờ hệ thống')}
${term(70, 160, 1140, 200, [{ cmd: 'sudo install -d -m 755 -o deploy -g deploy /opt/ondo-shop/run', in: 1 }, { cmd: 'sudo install -d -m 700 -o deploy -g deploy /var/backups/ondo-shop', in: 1 }, { cmd: 'timedatectl status', in: 2 }, { out: 'System clock synchronized: <b style="color:#4ade80">yes</b>', in: 2, tone: 'green' }], { title: 'VPS · Bash' })}
${box(70, 400, 560, 220, '<span class="big">📁</span><b>/opt/ondo-shop/run</b><small>compose, .env, lịch sử deploy · chủ là deploy</small><small><b>/var/backups/ondo-shop</b> quyền 700</small>', { in: 1, tone: 'blue' })}
${box(650, 400, 560, 220, '<span class="big">⏰</span><b>Đồng hồ phải đồng bộ</b><small>TLS, cookie đăng nhập và log đều dựa vào giờ · lệch giờ = chứng chỉ “chưa có hiệu lực”, phiên “hết hạn” vô cớ</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Phần sáu, dọn chỗ cho ứng dụng. Tạo thư mục opt ondo shop run để chứa file compose, file env và lịch sử deploy, chủ sở hữu là deploy. Và thư mục backup với quyền bảy không không.',
        'Một thứ nhỏ mà hay bị quên: đồng hồ. Chạy timedatectl, phải thấy dòng System clock synchronized bằng yes. TLS, hạn của cookie đăng nhập, và log đều dựa vào giờ. Đồng hồ lệch là bạn sẽ gặp những lỗi rất khó hiểu, kiểu chứng chỉ chưa có hiệu lực, hay phiên đăng nhập hết hạn vô cớ.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Token chỉ đọc cho GHCR',
      html: `
${head('Phần 7 · VPS kéo image', 'Thẻ thư viện: chỉ được mượn đọc')}
${table(70, 160, 1140, [['Kết nối', 'Bí mật nằm ở', 'Quyền'], ['Laptop → VPS', 'khóa riêng trên laptop', 'quản trị'], ['VPS → GHCR', 'token trong <code>~/.docker/config.json</code> của deploy', '<b>chỉ</b> kéo image (<code>read:packages</code>)']], { in: 1, size: 20 })}
${box(70, 330, 540, 150, '<b>🎫 Tạo token trên GitHub</b><small>Settings → Developer settings → Tokens (classic) · chỉ tích <code>read:packages</code> · đặt hạn (vd. 90 ngày), ghi vào sổ</small>', { in: 2, tone: 'blue' })}
${term(640, 325, 570, 230, [{ cmd: 'read -rs GHCR_TOKEN', in: 3 }, { cmd: 'printf \'%s\' "$GHCR_TOKEN" | docker login ghcr.io \\', in: 3 }, { out: '    -u GITHUB_USERNAME --password-stdin', in: 3, tone: 'muted' }, { cmd: 'unset GHCR_TOKEN', in: 3 }, { cmd: 'chmod 600 ~/.docker/config.json', in: 4 }], { title: 'VPS · deploy' })}
${box(70, 500, 540, 140, '<b>⚠️ config.json chỉ là base64</b><small>không được mã hóa · quyền 600 là lớp bảo vệ chính</small>', { in: 4, tone: 'amber' })}
${box(640, 565, 570, 75, '🛡️ Lộ token này → kẻ xấu chỉ <b>tải</b> được image, không <b>thay</b> được', { in: 5, tone: 'green', style: 'font-size:19px' })}`,
      say: [
        'Phần bảy, chuẩn bị cho VPS kéo image. Nhớ không, trên VPS không có mã nguồn. Mọi phiên bản Ondo-Shop đến dưới dạng image do CI đẩy lên GitHub Container Registry. Image mới tạo trên đó mặc định là riêng tư, nên VPS cần một thông tin đăng nhập.',
        'Trên GitHub, tạo một personal access token kiểu classic, chỉ tích đúng một quyền read packages, đặt hạn dùng, ví dụ chín mươi ngày, và ghi ngày hết hạn vào sổ vận hành. Như một tấm thẻ thư viện chỉ được mượn đọc.',
        'Trên VPS, đăng nhập qua stdin để token không nằm lại trong lịch sử lệnh: read trừ rs để dán token mà không hiện lên màn hình, đưa nó vào docker login, rồi xóa biến đi.',
        'Docker lưu token trong file config json dưới dạng base64, tức là không được mã hóa gì cả. Nên chmod sáu không không là lớp bảo vệ chính.',
        'Vì sao chỉ quyền đọc? Lỡ token trên VPS bị lộ, kẻ xấu chỉ tải được image về xem, chứ không thay được image bằng bản độc hại. Quyền ghi chỉ nằm trong job CI, tồn tại vài phút rồi hết.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán: thứ tự an toàn',
      html: `
${head('Đến lượt bạn', 'Sắp lại cho đúng thứ tự')}
${box(70, 165, 540, 380, '', { in: 0, tone: 'muted', center: false })}
${text(92, 178, '🔀 Các bước (đang lộn xộn)', { in: 0, size: 21, style: 'font-weight:700' })}
${bullets(92, 225, 500, [[0, 'Tắt PasswordAuthentication'], [0, 'Tạo user deploy + dán .pub'], [0, '<code>sudo sshd -t</code>'], [0, 'Thử SSH bằng deploy ở phiên mới'], [0, '<code>systemctl reload ssh</code>'], [0, 'Thử lại ở một phiên mới nữa']], { size: 20 })}
${box(670, 165, 540, 380, '', { in: 1, tone: 'green', center: false })}
${text(692, 178, '✅ Thứ tự an toàn', { in: 1, size: 21, style: 'font-weight:700' })}
${bullets(692, 225, 500, [[1, '① Tạo user deploy + dán .pub'], [1, '② Thử SSH bằng deploy ở phiên mới'], [1, '③ Tắt PasswordAuthentication'], [1, '④ <code>sudo sshd -t</code>'], [1, '⑤ <code>systemctl reload ssh</code>'], [1, '⑥ Thử lại ở phiên mới · rồi mới đóng phiên cũ']], { size: 20, tone: 'green' })}`,
      say: [
        { t: 'Đến lượt bạn. Sáu bước bên trái đang bị xáo trộn. Sắp lại theo thứ tự an toàn, sao cho lúc nào cũng còn đường lui.', pause: 'Sắp 6 bước theo thứ tự an toàn rồi xem tiếp.' },
        'Đáp án: tạo user deploy và dán khóa công khai. Thử SSH bằng deploy ở phiên mới. Rồi mới tắt mật khẩu. Kiểm tra cú pháp bằng sshd trừ t. Reload ssh. Và thử lại ở một phiên mới nữa, ổn rồi mới đóng phiên cũ. Bạn để ý, mỗi bước nguy hiểm đều có một bước thử ngay sau nó.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '🗝️ Khóa riêng (laptop) · 🔒 khóa công khai (authorized_keys) · 🏠 host key (VPS)'],
  [2, '🔍 Đối chiếu fingerprint qua console trước khi gõ <code>yes</code>'],
  [3, '🧗 deploy → thử phiên mới → tắt mật khẩu → <code>sshd -t</code> → reload → thử phiên mới'],
  [4, '🧱 <code>ufw allow OpenSSH</code> <b>trước</b> <code>ufw enable</code>'],
  [5, '🐳 Docker từ kho chính thức · VPS không cần SDK'],
  [6, '🎫 VPS kéo image bằng token chỉ <code>read:packages</code> · VPS không có source'],
], { size: 22 })}
${box(70, 550, 1140, 90, '📝 Quiz → dựng VPS theo Phần 2–7 → ghi đường vào console cứu hộ vào sổ → <b>Bài 7:</b> chuẩn bị app cho môi trường thật', { in: 7, tone: 'teal', style: 'font-size:19px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: ba thứ khác nhau. Khóa riêng nằm trên laptop, khóa công khai nằm trong authorized keys, và host key là của VPS.',
        'Hai: đối chiếu fingerprint qua console của nhà cung cấp trước khi gõ yes.',
        'Ba: thứ tự an toàn: tạo deploy, thử ở phiên mới, tắt mật khẩu, kiểm tra cú pháp, reload, rồi thử ở phiên mới lần nữa.',
        'Bốn: cho phép OpenSSH trước khi bật UFW.',
        'Năm: Docker cài từ kho chính thức, và VPS không cần SDK.',
        'Sáu: VPS kéo image bằng token chỉ có quyền đọc. Làm quiz, dựng VPS theo bài, và nhớ ghi lại đường vào console cứu hộ. Bài sau mình chuẩn bị chính ứng dụng cho môi trường thật.',
      ],
    },
  ],
};
