// Video bài giảng: Bài 13 - Rollback, backup và khôi phục
// Khái niệm: Rollback, Backup và restore, RPO và RTO, Release
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 13 - Rollback, backup và khôi phục',
  scenes: [
    // ================================================================ 1
    {
      title: '“Có backup mà”',
      html: `
${head('Chặng 5 · Bài 13', 'Rollback, backup và khôi phục')}
${box(70, 160, 1140, 80, '💬 “Có backup mà” = câu nói phổ biến nhất <b>trước</b> một sự cố mất dữ liệu', { in: 0, tone: 'muted', style: 'font-size:21px' })}
${box(70, 270, 270, 220, '<span class="big">💽</span><b>Backup nằm trên chính VPS</b><small>vừa hỏng ổ</small>', { in: 1, tone: 'red' })}
${box(360, 270, 270, 220, '<span class="big">0️⃣</span><b>Chạy mỗi đêm</b><small>3 tháng nay đều ra file 0 byte</small>', { in: 1, tone: 'red' })}
${box(650, 270, 270, 220, '<span class="big">🔑</span><b>Restore được</b><small>nhưng không ai biết mật khẩu role</small>', { in: 1, tone: 'red' })}
${box(940, 270, 270, 220, '<span class="big">↩️</span><b>Rollback image</b><small>rồi mới thấy migration đã xóa cột</small>', { in: 1, tone: 'red' })}
${box(70, 525, 1140, 105, '🧪 Backup chỉ có giá trị khi <b>đã restore thử thành công</b>', { in: 2, tone: 'green', style: 'font-size:24px' })}`,
      say: [
        'Chào bạn. Có một câu nói rất phổ biến ngay trước mỗi sự cố mất dữ liệu: có backup mà.',
        'Và đây là những dạng hay gặp. File backup nằm trên chính VPS vừa hỏng ổ. Backup chạy mỗi đêm, nhưng ba tháng nay toàn ra file không byte mà không ai biết. Restore được, nhưng không ai nhớ mật khẩu của role. Hay rollback image xong mới nhận ra migration đã xóa mất cột.',
        'Bài này chỉ có một câu cần nhớ: backup chỉ có giá trị khi đã restore thử thành công. Chưa restore thử thì chỉ là hy vọng.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Ba loại quay lại',
      html: `
${head('Phần 1 · Ba loại quay lại', 'Đổi xe, đổi lốp, hay tua lại thời gian')}
${table(70, 155, 1140, [['Loại', 'Làm gì', 'Nhanh?', 'Mất gì?'], ['<b>Rollback app</b>', 'chạy lại digest API cũ', 'vài phút', 'không, <b>nếu schema tương thích</b>'], ['<b>Rollback frontend</b>', 'chạy lại digest web cũ', 'vài giây', 'không'], ['<b>Khôi phục dữ liệu</b>', 'restore từ backup', 'lâu hơn', '<b>mọi dữ liệu sau lúc backup</b>']], { in: 1, size: 19, rowIn: [1, 2, 3] })}
${box(70, 390, 560, 240, '<span class="big">🐞</span><b>Lỗi chỉ ở code</b><small>→ rollback app</small><small style="margin-top:8px">migration làm hỏng dữ liệu → <b>phải</b> khôi phục, chấp nhận mất phần dữ liệu từ lúc backup · vì vậy deploy backup <b>ngay trước</b> migration</small>', { in: 4, tone: 'blue' })}
${box(650, 390, 560, 240, '<span class="big">↩️</span><b>sudo ondo-rollback</b><small>đọc <code>deploy-history.log</code> · chọn bản · chạy lại đủ 7 pha · hỏi <b>yes</b> và nhắc: migration <b>không</b> được hoàn tác → lý do của expand–contract</small>', { in: 5, tone: 'amber' })}`,
      say: [
        'Phần một: có ba loại quay lại, và người ta hay gộp chúng làm một.',
        'Rollback app: chạy lại digest API cũ. Mất vài phút, không mất dữ liệu, nhưng có điều kiện: schema phải còn tương thích với bản cũ.',
        'Rollback frontend: chạy lại digest web cũ. Vài giây, không mất gì.',
        'Khôi phục dữ liệu: restore từ backup. Lâu hơn, và mất toàn bộ dữ liệu phát sinh sau thời điểm backup. Đây là tua lại thời gian thật sự.',
        'Nên nếu lỗi chỉ nằm ở code, rollback app là đủ. Nếu migration đã làm hỏng dữ liệu thì bắt buộc phải khôi phục, và chấp nhận mất phần dữ liệu từ lúc backup tới giờ. Đó là lý do script deploy ở bài 12 backup ngay trước migration, để phần mất đi ít nhất có thể.',
        'Rollback app làm bằng lệnh ondo rollback trên VPS. Nó đọc lịch sử deploy, cho bạn chọn một bản đã từng chạy tốt, rồi gọi lại chính script deploy với mã commit và digest của bản đó, đủ bảy pha. Trước khi chạy, nó hỏi bạn gõ yes, và nhắc rằng migration đã chạy thì không được hoàn tác. Bản cũ phải chạy được với schema hiện tại. Lại thêm một lý do để làm expand contract.',
      ],
    },
    // ================================================================ 3
    {
      title: 'pg_dump đúng cách',
      html: `
${head('Phần 2 · pg_dump', 'Chụp ảnh nhất quán khi DB đang chạy')}
${term(50, 150, 1180, 180, [{ cmd: 'f="/var/backups/ondo-shop/$(date -u +%Y%m%dT%H%M%SZ).dump"', in: 0 }, { cmd: 'docker compose exec <b>-T</b> db pg_dump -U postgres -d ondo_shop <b>-Fc</b> &gt; "$f"', in: 0 }, { cmd: 'docker compose exec -T db pg_restore --list &lt; "$f" &gt; /dev/null &amp;&amp; echo "dump đọc được"', in: 1 }], { title: 'VPS · deploy' })}
${box(50, 355, 380, 140, '<b>📸 Nhất quán</b><small>một bản chụp của <b>một</b> database, kể cả khi app đang ghi</small>', { in: 0, tone: 'green' })}
${box(450, 355, 380, 140, '<b>🗜️ -Fc custom format</b><small>nén sẵn · pg_restore chọn lọc được</small>', { in: 0, tone: 'blue' })}
${box(850, 355, 380, 140, '<b>📺 -T</b><small>tắt TTY để luồng nhị phân không hỏng</small>', { in: 0, tone: 'violet' })}
${box(50, 515, 580, 120, '<b>👤 pg_dump không chứa role</b><small>giữ <code>init-db.sh</code> + mật khẩu trong kho bí mật, hoặc <code>pg_dumpall --globals-only</code></small>', { in: 2, tone: 'amber' })}
${box(650, 515, 580, 120, '<b>🚫 Không chép thẳng thư mục volume</b><small>DB đang chạy → có thể không nhất quán · snapshot ổ đĩa chỉ là lớp <b>bổ sung</b></small>', { in: 3, tone: 'red' })}`,
      say: [
        'Phần hai: backup PostgreSQL bằng pg dump. Lệnh chạy pg dump bên trong container db, định dạng trừ Fc, đổ ra một file có dấu thời gian. Rồi dùng pg restore trừ trừ list đọc thử mục lục của file. Đọc được nghĩa là file không hỏng.',
        'Mấy chi tiết: pg dump tạo một bản chụp nhất quán, kể cả khi app đang ghi. Định dạng trừ Fc nén sẵn và cho phép restore chọn lọc. Còn trừ T tắt terminal ảo, để luồng dữ liệu nhị phân không bị biến dạng.',
        'Một điều hay bị quên: pg dump chỉ chứa dữ liệu của một database, không chứa role như ondo app. Giữ script init db cùng mật khẩu trong kho bí mật, hoặc dùng pg dumpall globals only.',
        'Và đừng chép thẳng thư mục volume khi PostgreSQL đang chạy, bản chép có thể không nhất quán. Snapshot ổ đĩa của nhà cung cấp là một lớp bổ sung, không thay được pg dump.',
      ],
    },
    // ================================================================ 4
    {
      title: '3-2-1 và backup những gì',
      html: `
${head('Phần 3 · Quy tắc 3-2-1', 'Đừng để mọi trứng trong một giỏ')}
${box(70, 150, 360, 170, '<span class="big">3️⃣</span><b>3 bản sao</b><small>VPS · object storage · snapshot</small>', { in: 0, tone: 'blue' })}
${box(460, 150, 360, 170, '<span class="big">2️⃣</span><b>2 loại lưu trữ</b><small>đĩa VPS + object storage</small>', { in: 0, tone: 'blue' })}
${box(850, 150, 360, 170, '<span class="big">1️⃣</span><b>1 bản ở nơi khác</b><small>khác nhà cung cấp / khác tài khoản</small>', { in: 0, tone: 'green' })}
${table(70, 350, 1140, [['Thứ', 'Cách giữ'], ['Dữ liệu PostgreSQL (đơn, user, embedding)', '<code>pg_dump</code> tự động'], ['Mật khẩu DB, key Groq, token', 'trình quản lý mật khẩu, <b>không</b> chép theo lịch'], ['Ảnh sản phẩm', 'Ondo-Shop thật: Cloudinary · dự án mẫu: chỉ lưu link'], ['Image api, web', 'GHCR theo digest · không cần'], ['Model Ollama', 'không backup · <code>ollama pull</code> lại']], { in: 2, size: 17, rowIn: [2, 2, 3, 3, 3] })}`,
      say: [
        'Phần ba, quy tắc ba hai một. Ba bản sao, trên hai loại lưu trữ, một bản ở nơi khác. Đừng để mọi quả trứng trong một giỏ.',
        'Với Ondo-Shop tối thiểu: một bản trên VPS để restore nhanh. Một bản ở object storage, khác nhà cung cấp VPS hoặc ít nhất khác tài khoản, để sống sót khi mất cả VPS. Tùy chọn thêm snapshot của nhà cung cấp. Bản đưa ra ngoài phải được mã hóa, và có thời gian lưu, tự xóa bản cũ.',
        'Backup những gì? Dữ liệu PostgreSQL: sản phẩm, user, vector embedding, dùng pg dump tự động. Mật khẩu database, key Groq, token thì cất trong trình quản lý mật khẩu, không chép theo lịch.',
        'Ảnh sản phẩm: Ondo-Shop thật đẩy thẳng lên Cloudinary, một dịch vụ lưu ảnh, nên đã nằm ngoài VPS sẵn. Dự án mẫu chỉ lưu đường link ảnh. Image thì đã có trên GHCR theo digest. Model Ollama ở bài 14 không cần backup, tải lại được.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Tự động hóa: bức tranh',
      html: `
${head('Phần 4 · Tự động', 'Mỗi đêm, mã hóa, ra ngoài, có người canh')}
${pill(50, 165, '⏰ systemd timer', { in: 0, tone: 'blue', style: 'font-size:20px' })}
${arrow(240, 187, 285, 187, { in: 0 })}
${pill(295, 165, '🗄️ pg_dump + kiểm tra', { in: 0, tone: 'green', style: 'font-size:20px' })}
${arrow(545, 187, 590, 187, { in: 0 })}
${pill(600, 165, '🔐 age mã hóa', { in: 1, tone: 'violet', style: 'font-size:20px' })}
${arrow(770, 187, 815, 187, { in: 1 })}
${pill(825, 165, '☁️ rclone → object storage', { in: 1, tone: 'teal', style: 'font-size:20px' })}
${box(50, 250, 1180, 100, '🐕 Mỗi bước ping <b>dịch vụ giám sát</b> · quá hạn không có ping → email / Telegram cho bạn (dead man’s switch)', { in: 2, tone: 'amber', style: 'font-size:20px' })}
${box(50, 380, 580, 250, '<span class="big">📬</span><b>Public key trên VPS</b><small><code>age-keygen</code> trên <b>máy cá nhân</b> · chỉ <code>age1…</code> lên VPS</small><small style="margin-top:6px">như hòm thư: ai cũng bỏ thư vào được, chỉ chủ có chìa mở</small>', { in: 3, tone: 'blue' })}
${box(650, 380, 580, 250, '<span class="big">🔑</span><b>Private key ở hai nơi</b><small>máy bạn + trình quản lý mật khẩu · kẻ chiếm VPS lấy file cũng không đọc được</small><small style="margin-top:6px"><b>mất private key = mất backup</b></small>', { in: 4, tone: 'red' })}`,
      say: [
        'Phần bốn: tự động hóa, vì backup bằng tay là backup sẽ bị quên. Mục tiêu: mỗi đêm có một bản dump đã mã hóa nằm ngoài VPS, bản cũ tự xóa, và bạn được cảnh báo khi đêm nào đó backup không chạy.',
        'Luồng là: systemd timer kích hoạt mỗi đêm, chạy pg dump kèm kiểm tra. Mã hóa bằng công cụ age, rồi dùng rclone đẩy lên object storage.',
        'Song song, mỗi bước gửi một tín hiệu tới dịch vụ giám sát. Quá hạn mà không nhận được tín hiệu, nó báo cho bạn qua email hay Telegram.',
        'Về khóa mã hóa: tạo cặp khóa bằng age keygen trên máy cá nhân, không phải trên VPS. Chỉ public key được đưa lên VPS. Như một hòm thư: ai cũng bỏ thư vào được, chỉ chủ có chìa mở ra.',
        'Private key cất ở hai nơi: máy bạn và trình quản lý mật khẩu. Kẻ chiếm được VPS lấy được file backup cũng không đọc được. Nhưng nhớ chiều ngược lại: mất private key là mất luôn toàn bộ backup.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Script ondo-backup',
      html: `
${head('Phần 4 · Script', 'ondo-backup, từng dòng có lý do')}
${code(50, 145, 720, [
  { t: "trap 'ping_hc /fail' ERR; ping_hc /start", in: 0, hl: '0' },
  { t: 'exec 9&gt;/var/lock/ondo-deploy.lock; <b>flock -w 900 9</b>', in: 1, hl: '1' },
  { t: 'dc exec -T db psql … &lt;&lt;SQL ' + c('# 1 snapshot: số đối chứng + pg_dump --snapshot'), in: 2, hl: '2' },
  { t: 'dc exec -T db pg_restore --list &lt; "$plain" &gt; /dev/null', in: 2, hl: '2' },
  { t: 'age -r "$AGE_RECIPIENT" -o "$out" "$plain"', in: 3, hl: '3' },
  { t: '[[ -s $out ]]; rm -f "$plain"', in: 3, hl: '3' },
  { t: 'rclone … <b>copy</b> "$out" "$RCLONE_REMOTE/"', in: 4, hl: '4' },
  { t: "find … -name 'nightly-*.dump.age' -mtime +7 -delete", in: 4 },
  { t: 'ping_hc "" ' + c('# báo thành công'), in: 0 },
], { title: '/usr/local/sbin/ondo-backup', size: 15 })}
${table(800, 145, 430, [['Dòng', 'Vì sao'], ['<code>trap ERR</code>', 'lỗi bất kỳ → báo fail, dừng'], ['<code>flock</code> cùng file', 'không dump giữa migration'], ['<code>--list</code>', 'đọc được mục lục: file không cụt'], ['<code>age -r</code> + <code>-s</code>', 'mã hóa, không rỗng, xóa bản thô'], ['<code>copy</code>, không xóa', 'VPS chỉ cần key <b>ghi</b>']], { in: 0, size: 15, rowIn: [0, 1, 2, 3, 4] })}
${box(50, 545, 1180, 90, '🗑️ Bản cũ ngoài VPS do <b>lifecycle rule</b> của bucket tự xóa (ví dụ 30 ngày) · ai chiếm VPS cũng không xóa được backup ngoài', { in: 5, tone: 'green', style: 'font-size:18px' })}`,
      say: [
        'Đây là script backup. Dòng đầu đặt trap: bất kỳ lệnh nào lỗi thì gửi tín hiệu fail cho dịch vụ giám sát rồi dừng. Dòng sau báo start, để dịch vụ đo được thời gian chạy và phát hiện script bị treo.',
        'Rồi lấy cùng file khóa với script deploy, chờ tối đa mười lăm phút. Để không bao giờ dump giữa lúc migration đang đổi schema.',
        'Rồi dump. Script mở một ảnh chụp của database, tính số dòng và checksum từng bảng trong ảnh chụp đó, rồi cho pg dump đọc đúng ảnh chụp ấy. Nhờ vậy số đối chứng khớp từng giá trị với file dump, dù shop vẫn ghi trong lúc backup. Dump xong, cho pg restore đọc mục lục của file, bắt đúng lỗi file cụt hay file không byte kể ở đầu bài.',
        'Mã hóa bằng age với public key của bạn, kiểm tra file mã hóa không rỗng, rồi xóa ngay bản chưa mã hóa. Bản thô chỉ tồn tại vài giây.',
        'Rồi rclone chép lên object storage, chỉ chép, không xóa gì ở đó. Trên VPS thì giữ bảy ngày. Xong hết mới báo thành công.',
        'Vì sao không xóa bản cũ ngoài VPS từ script? Vì ai chiếm được VPS cũng có file cấu hình rclone. Nếu key trên VPS có quyền xóa, kẻ đó xóa luôn backup ngoài. Nên key trên VPS chỉ được ghi, còn bản cũ do quy tắc vòng đời của bucket tự xóa, ví dụ sau ba mươi ngày.',
      ],
    },
    // ================================================================ 7
    {
      title: 'systemd timer và dead man’s switch',
      html: `
${head('Phần 4 · Lịch chạy', 'systemd timer và người gác cổng')}
${code(50, 150, 560, [{ t: '[Timer]', in: 0 }, { t: c('# 02:30 theo giờ của VPS (timedatectl)'), in: 0 }, { t: 'OnCalendar=*-*-* 02:30:00', in: 0, hl: '0' }, { t: 'RandomizedDelaySec=10m', in: 1 }, { t: '<b>Persistent=true</b>', in: 1, hl: '1' }], { title: '/etc/systemd/system/ondo-backup.timer', size: 17 })}
${term(50, 370, 560, 265, [{ cmd: 'sudo systemctl enable --now ondo-backup.timer', in: 2 }, { cmd: 'systemctl list-timers ondo-backup.timer', in: 2 }, { cmd: 'sudo systemctl start ondo-backup.service', in: 2 }, { cmd: 'journalctl -u ondo-backup.service -n 50', in: 2 }], { title: 'VPS · Bash' })}
${box(640, 150, 590, 180, '<b>⏰ Vì sao timer, không cron</b><small><code>Persistent</code>: VPS tắt đúng giờ thì <b>chạy bù</b> khi bật lại · log sẵn trong journalctl · <code>list-timers</code> cho thấy lần trước và lần tới</small>', { in: 1, tone: 'blue' })}
${box(640, 350, 590, 280, '<span class="big">🐕</span><b>Dead man’s switch</b><small>script chỉ báo lỗi khi <b>được chạy</b> · timer tắt, VPS chết, ổ đầy → im lặng</small><small style="margin-top:6px">dịch vụ chờ ping mỗi ngày · <b>quá hạn + grace time</b> mà không có ping → báo bạn · URL ping cất quyền 600</small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Chạy theo lịch bằng systemd timer. OnCalendar hai giờ ba mươi, theo giờ của VPS. VPS thường để giờ UTC, tức chín giờ rưỡi sáng ở Việt Nam. Muốn đúng hai giờ rưỡi đêm Việt Nam thì đổi thành mười chín giờ ba mươi, hoặc đặt múi giờ cho VPS.',
        'RandomizedDelaySec lệch ngẫu nhiên tối đa mười phút, tránh mọi máy cùng đổ dữ liệu một lúc. Và Persistent bằng true: nếu VPS tắt đúng lúc giờ backup, bật lại nó sẽ chạy bù ngay. Đây là lý do mình chọn timer thay cho cron, cộng thêm log có sẵn trong journalctl.',
        'Bật timer, xem lịch bằng list timers, chạy thử ngay bằng systemctl start chứ không chờ tới đêm, và đọc log bằng journalctl.',
        'Còn một lỗ hổng: script chỉ báo lỗi khi nó được chạy. Timer bị tắt, VPS chết, ổ đầy làm script không khởi động được, thì tất cả im lặng. Nên dùng dead man’s switch, tạm dịch là công tắc người chết: dịch vụ giám sát chờ tín hiệu mỗi ngày, quá hạn cộng thêm thời gian ân hạn mà không nhận được, nó tự báo cho bạn. Im lặng cũng là một tín hiệu.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Restore thử',
      html: `
${head('Phần 5 · Restore thử', 'Bằng chứng duy nhất')}
${term(50, 150, 1180, 230, [{ cmd: 'docker compose exec -T db createdb -U postgres <b>ondo_restore_test</b>', in: 0 }, { cmd: 'docker compose exec -T db pg_restore -U postgres -d ondo_restore_test --no-owner &lt; "$f"', in: 0 }, { cmd: 'docker compose exec -T db psql … ' + c('# số dòng + md5 từng bảng'), in: 1 }, { cmd: c('# so với nightly-….doi-chung.txt · KHÔNG so với ondo_shop đang chạy'), in: 1 }, { cmd: 'docker compose exec -T db dropdb -U postgres ondo_restore_test', in: 2 }], { title: 'VPS · deploy' })}
${table(50, 410, 1180, [['Bao lâu', 'Diễn tập gì'], ['Mỗi tháng', 'tải 1 bản + số đối chứng về máy <b>khác</b>, giải mã, restore vào DB tạm, so với số đối chứng, ghi thời gian'], ['Mỗi quý', 'diễn tập mất VPS: dựng máy mới, restore, trỏ DNS, đo RTO thật'], ['Đổi nhà cung cấp / khóa / script', 'chạy lại diễn tập ngay']], { in: 3, size: 17 })}`,
      say: [
        'Phần năm, restore thử, bằng chứng duy nhất. Restore vào một database tạm, không bao giờ đè lên production. Tạo database ondo restore test, rồi pg restore file dump vào đó.',
        'Rồi tính số dòng và checksum từng bảng trên bản restore, so với file số đối chứng mà script backup ghi cùng lúc. Đừng so với database đang chạy: nó đã có thêm, sửa, xóa sau giờ backup, khác là chuyện thường. Lọc theo ngày tạo cũng không cứu được, vì dòng bị sửa vẫn mang ngày tạo cũ. Khớp số đối chứng thì bản backup đúng từng giá trị. Và bấm giờ cả quá trình, đó là một phần của thời gian khôi phục.',
        'Xong thì xóa database tạm.',
        'Tự động hóa backup chưa phải tự động hóa khôi phục. Nên đặt lịch cố định: mỗi tháng tải một bản từ object storage về một máy khác, giải mã, restore, so số liệu. Mỗi quý diễn tập mất hẳn VPS: dựng máy mới, restore, trỏ DNS, đo thời gian thật. Và mỗi lần đổi nhà cung cấp, khóa hay script, diễn tập lại ngay.',
      ],
    },
    // ================================================================ 9
    {
      title: 'RPO và RTO',
      html: `
${head('Phần 6 · RPO và RTO', 'Đặt mục tiêu bằng con số')}
${box(70, 160, 560, 290, '<span class="big">⏪</span><b>RPO</b><small>Recovery Point Objective</small><small style="margin-top:8px">chấp nhận mất <b>tối đa bao nhiêu dữ liệu</b> (tính bằng thời gian)?</small><small style="margin-top:8px">Ondo-Shop: <b>24 giờ</b> + backup trước mỗi migration</small>', { in: 1, tone: 'blue' })}
${box(650, 160, 560, 290, '<span class="big">⏱️</span><b>RTO</b><small>Recovery Time Objective</small><small style="margin-top:8px">chấp nhận <b>ngừng dịch vụ bao lâu</b>?</small><small style="margin-top:8px">Ondo-Shop: <b>2 giờ</b> cho mất VPS hoàn toàn</small>', { in: 2, tone: 'amber' })}
${box(70, 480, 560, 150, '<b>RPO 24 giờ không chấp nhận được?</b><small>backup dày hơn · WAL archiving / point-in-time recovery · DB dịch vụ quản lý (Bài 16)</small>', { in: 3, tone: 'violet' })}
${box(650, 480, 560, 150, '<b>📝 RTO chỉ là số trên giấy</b><small>cho đến khi bạn <b>diễn tập</b> và đo thời gian thật</small>', { in: 4, tone: 'red' })}`,
      say: [
        'Phần cuối, hai con số đặt mục tiêu. RPO: chấp nhận mất tối đa bao nhiêu dữ liệu, tính bằng thời gian. Với Ondo-Shop: hai mươi tư giờ, vì backup hằng đêm, cộng thêm backup trước mỗi lần migration.',
        'RTO: chấp nhận ngừng dịch vụ bao lâu. Đề xuất cho Ondo-Shop: hai giờ cho trường hợp mất VPS hoàn toàn.',
        'RPO hai mươi tư giờ nghĩa là có thể mất đơn hàng của cả một ngày. Nếu không chấp nhận được, cần backup dày hơn, hoặc kỹ thuật lưu liên tục nhật ký giao dịch để khôi phục tới từng thời điểm, hoặc dùng database dịch vụ quản lý ở bài 16.',
        'Còn RTO thì chỉ là con số trên giấy, cho đến khi bạn thật sự diễn tập và đo thời gian.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Chọn cách quay lại')}
${table(70, 160, 1140, [['Sự cố', 'Cách xử lý'], ['Bản mới làm nút “Đặt hàng” lỗi giao diện', '<span data-in="1">↩️ rollback frontend (digest web cũ)</span>'], ['API mới tính sai phí ship, schema không đổi', '<span data-in="1">↩️ rollback app</span>'], ['Migration xóa nhầm cột số điện thoại', '<span data-in="1">🗄️ khôi phục từ backup trước migration</span>'], ['Healthchecks báo “quá hạn” lúc 4 giờ sáng', '<span data-in="1">🐕 backup không chạy · xem timer, journalctl, ổ đĩa</span>'], ['Restore ra DB nhưng API báo sai mật khẩu', '<span data-in="1">👤 dump không có role · tạo lại <code>ondo_app</code> từ kho bí mật</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm sự cố, chọn cách xử lý.', pause: 'Chọn cách xử lý cho 5 sự cố rồi xem tiếp.' },
        'Đáp án. Nút đặt hàng lỗi giao diện: rollback frontend. API tính sai phí ship mà schema không đổi: rollback app. Migration xóa nhầm cột: khôi phục từ backup ngay trước migration. Dịch vụ giám sát báo quá hạn: backup không chạy, xem timer, log, và ổ đĩa. Restore xong mà API sai mật khẩu: vì dump không chứa role, tạo lại ondo app từ kho bí mật.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 155, 1140, [
  [1, '↩️ Rollback app ≠ khôi phục dữ liệu · schema đổi thì rollback app có thể vỡ'],
  [2, '📸 <code>pg_dump -Fc</code> nhất quán khi DB đang chạy · không chứa role'],
  [3, '3️⃣2️⃣1️⃣ mã hóa bằng public key, private key không nằm trên VPS · tự xóa bản cũ'],
  [4, '⏰ systemd timer <code>Persistent=true</code> · 🐕 dead man’s switch báo khi backup <b>không</b> chạy'],
  [5, '🧪 Restore thử vào DB tạm, so số liệu, bấm giờ'],
  [6, '⏪ RPO = mất bao nhiêu dữ liệu · ⏱️ RTO = ngừng bao lâu · diễn tập mới có số thật'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → Lab 5: backup tự động và diễn tập khôi phục → <b>Bài 14:</b> đưa phần AI lên production', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: rollback app khác khôi phục dữ liệu, và schema đổi thì rollback app có thể vỡ.',
        'Hai: pg dump trừ Fc nhất quán khi database đang chạy, nhưng không chứa role.',
        'Ba: quy tắc ba hai một, mã hóa bằng public key, private key không nằm trên VPS.',
        'Bốn: systemd timer với Persistent, và dead man’s switch để biết khi backup không chạy.',
        'Năm: restore thử vào database tạm, so số liệu, bấm giờ.',
        'Sáu: RPO là mất bao nhiêu dữ liệu, RTO là ngừng bao lâu, và chỉ diễn tập mới cho số thật. Làm Lab 5 nhé. Bài sau mình đưa phần AI của Ondo-Shop lên production.',
      ],
    },
  ],
};
