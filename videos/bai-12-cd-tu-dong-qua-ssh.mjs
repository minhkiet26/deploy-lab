// Video bài giảng: Bài 12 - CD tự động qua SSH
// Khái niệm: Release, Continuous Delivery, SSH key, Tag và digest
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 12 - CD tự động qua SSH',
  scenes: [
    // ================================================================ 1
    {
      title: 'CD nhanh nhưng nguy hiểm',
      html: `
${head('Chặng 4 · Bài 12', 'CD tự động qua SSH')}
${box(70, 160, 1140, 90, '⚡ Cách nhanh nhất: bỏ khóa SSH quyền <code>sudo</code> vào GitHub Secrets, workflow SSH vào chạy lệnh tùy ý', { in: 0, tone: 'muted', style: 'font-size:20px' })}
${box(70, 280, 360, 200, '<span class="big">🗝️</span><b>Lộ secret</b><small>= toàn quyền VPS</small>', { in: 1, tone: 'red' })}
${box(460, 280, 360, 200, '<span class="big">💥</span><b>Hai lần push liên tiếp</b><small>hai lần deploy chồng nhau</small>', { in: 1, tone: 'red' })}
${box(850, 280, 360, 200, '<span class="big">❓</span><b>Production chạy gì?</b><small>không ai trả lời được</small>', { in: 1, tone: 'red' })}
${box(70, 515, 1140, 115, '🎯 Bài này: <b>ai</b> được ra lệnh cho VPS, và ra lệnh <b>gì</b> · pipeline chạy đúng chuỗi lệnh Bài 11', { in: 2, tone: 'teal', style: 'font-size:22px' })}`,
      say: [
        'Chào bạn. Cách nhanh nhất để có CD là gì? Bỏ một khóa SSH có quyền sudo vào GitHub Secrets, rồi workflow SSH vào VPS chạy một loạt lệnh tùy ý. Chạy được thật.',
        'Nhưng: ai lấy được secret đó là có toàn quyền VPS. Hai lần push liên tiếp làm hai lần deploy chồng lên nhau. Và vẫn không ai trả lời được production đang chạy commit nào.',
        'Image theo digest thì bạn đã có từ bài 10. Bài này lo phần còn lại: ai được ra lệnh cho VPS, và được ra lệnh gì. Pipeline sẽ chạy đúng chuỗi lệnh bạn đã gõ tay ở bài 11, nhưng an toàn hơn.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Hai khóa, hai mục đích',
      html: `
${head('Phần 1 · Khóa CI', 'Thẻ ra vào chỉ mở đúng một cửa')}
${table(50, 150, 1180, [['Khóa', 'Ai giữ khóa riêng', 'Được làm gì'], ['Khóa quản trị', 'laptop (có passphrase)', 'mọi thứ qua <code>sudo</code>'], ['<b>Khóa CI</b>', 'GitHub Environment secret', '<b>chỉ</b> chạy lệnh deploy']], { in: 0, size: 19 })}
${code(50, 320, 1180, [{ t: '<b>restrict,command="/usr/local/sbin/ondo-deploy-wrapper"</b> ssh-ed25519 AAAA… ondo-ci', in: 1, hl: '1' }], { title: '~deploy/.ssh/authorized_keys', size: 17 })}
${box(50, 425, 380, 210, '<b>🚫 restrict</b><small>tắt forwarding, PTY…</small>', { in: 2, tone: 'blue' })}
${box(450, 425, 380, 210, '<b>🎯 command=</b><small>client gửi lệnh gì cũng chạy <b>đúng wrapper</b> · lệnh gửi nằm trong <code>SSH_ORIGINAL_COMMAND</code></small>', { in: 2, tone: 'violet' })}
${box(850, 425, 380, 210, '<b>🛡️ Lộ khóa CI</b><small>kẻ xấu chỉ deploy được image có digest hợp lệ từ registry của bạn · <b>không mở được shell</b></small>', { in: 3, tone: 'green' })}`,
      say: [
        'Phần một: hai khóa SSH, hai mục đích. Khóa quản trị của bạn nằm trên laptop, có passphrase, làm được mọi thứ. Khóa CI nằm trong secret của GitHub Environment, và chỉ được chạy lệnh deploy.',
        'Giới hạn đó nằm ngay trong file authorized keys của user deploy, đầu dòng khóa CI: restrict, command bằng đường dẫn tới một wrapper.',
        'Restrict tắt hết mấy thứ như chuyển tiếp cổng, terminal. Command nghĩa là: dù client gửi lệnh gì, SSH cũng chỉ chạy đúng wrapper. Lệnh client gửi được chuyển vào biến SSH ORIGINAL COMMAND để wrapper đọc. Như thẻ ra vào chỉ mở được đúng một cửa.',
        'Kết quả: lỡ lộ khóa CI, kẻ xấu chỉ deploy được một image có digest hợp lệ từ registry của chính bạn. Không mở được shell, không đọc được file env.',
        'Và đây không phải chuyện cho chặt hơn mà là bắt buộc. Ở bài 6, user deploy đã vào nhóm docker, tức là gần như có quyền root. Khóa CI mà mở được shell của deploy thì cũng gần như mở được cả máy.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Wrapper và sudoers',
      html: `
${head('Phần 1 · Wrapper', 'Kiểm tra chặt rồi mới gọi script')}
${code(50, 150, 780, [
  { t: 'read -r sha api web actor extra &lt;&lt;&lt; "${SSH_ORIGINAL_COMMAND:-}"', in: 0 },
  { t: '[[ -z ${extra:-} ]] || usage', in: 0 },
  { t: '[[ $sha =~ <b>^[0-9a-f]{40}$</b> ]] || usage', in: 0, hl: '0' },
  { t: '[[ $api =~ <b>^sha256:[0-9a-f]{64}$</b> ]] || usage   # web cũng vậy', in: 0, hl: '0' },
  { t: 'exec sudo -n /usr/local/sbin/ondo-deploy-release "$sha" "$api" "$web" "$actor"', in: 1, hl: '1' },
], { title: '/usr/local/sbin/ondo-deploy-wrapper (root:root 755)', size: 15 })}
${code(50, 370, 780, [{ t: 'deploy ALL=(root) NOPASSWD: /usr/local/sbin/ondo-deploy-release', in: 1, hl: '1' }], { title: '/etc/sudoers.d/ondo-deploy (kiểm bằng visudo -cf)', size: 16 })}
${box(860, 150, 370, 200, '<b>🔍 Chỉ nhận đúng 3 thứ (+ tên người)</b><small>SHA 40 ký tự hex · 2 digest <code>sha256:</code> + 64 hex · tên GitHub tùy chọn · thừa gì là từ chối, mã 2</small>', { in: 0, tone: 'blue' })}
${box(860, 370, 370, 160, '<b>🔐 sudoers</b><small>deploy chỉ được sudo <b>đúng một</b> đường dẫn script</small>', { in: 1, tone: 'violet' })}
${box(50, 550, 1180, 85, '🏠 <code>known_hosts</code> của VPS là variable của workflow → runner <b>kiểm tra host key</b>, không tắt StrictHostKeyChecking', { in: 2, tone: 'amber', style: 'font-size:18px' })}`,
      say: [
        'Wrapper đọc lệnh client gửi, tách thành các phần: mã commit, digest api, digest web, và tên người đã merge để ghi lịch sử. Rồi kiểm tra chặt: mã commit đúng bốn mươi ký tự hex, hai digest đúng dạng sha256 cộng sáu mươi tư ký tự hex, và không được có gì thừa. Sai một ly là từ chối, thoát mã hai.',
        'Qua kiểm tra rồi mới gọi script deploy thật, tên là ondo deploy release, bằng sudo. Và file sudoers chỉ cho user deploy sudo đúng một đường dẫn script đó, không gì khác. Trước khi cài, kiểm cú pháp bằng visudo, vì một file sudoers sai có thể khóa luôn quyền sudo của bạn.',
        'Một chi tiết nữa: known hosts của VPS lưu làm variable của workflow. Runner kiểm tra host key như bạn đối chiếu fingerprint ở bài 6, thay vì tắt kiểm tra cho nhanh.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Script deploy: các pha',
      html: `
${head('Phần 2 · Script deploy', 'Chuỗi Bài 11 + backup, khóa, ghi lịch sử')}
${code(50, 145, 760, [
  { t: 'exec 9&gt;/var/lock/ondo-deploy.lock; <b>flock -n 9</b> || exit 75', in: 0, hl: '0' },
  { t: 'dc() { sudo -u deploy <b>env API_IMAGE=… WEB_IMAGE=…</b> docker compose "$@"; }', in: 0 },
  { t: '<b>prepare</b>   dc config --quiet; config --images chứa image mới?', in: 1, hl: '1' },
  { t: '<b>backup</b>    dc exec -T db pg_dump … -Fc &gt; "$dump"', in: 2, hl: '2' },
  { t: '          dc exec -T db pg_restore --list &lt; "$dump"', in: 2, hl: '2' },
  { t: '<b>pull</b>      dc pull api web', in: 3, hl: '3' },
  { t: '<b>migrate</b>   dc run --rm migrate', in: 3, hl: '3' },
  { t: '<b>rollout</b>   dc up -d --no-deps api web', in: 4, hl: '4' },
  { t: '<b>verify</b>    30 lần × 3s: curl ready · label revision == $sha', in: 4, hl: '4' },
  { t: '<b>record</b>    .env ← digest mới · release.json · deploy-history.log', in: 5, hl: '5' },
], { title: '/usr/local/sbin/ondo-deploy-release', size: 15 })}
${table(840, 145, 390, [['Pha', 'Lỗi ở đây nghĩa là'], ['prepare', 'production <b>chưa bị đụng</b>'], ['backup', 'không điểm khôi phục → <b>dừng</b>'], ['pull / migrate', 'api cũ vẫn chạy · migrate lỗi thì xem DB trước'], ['rollout / verify', 'bản mới đang chạy mà hỏng → <code>ondo-rollback 0</code>'], ['record', 'chỉ chạy khi mọi thứ đúng']], { in: 1, size: 15, rowIn: [1, 2, 3, 4, 5] })}`,
      say: [
        'Phần hai: script deploy trên VPS. Đây chính là chuỗi lệnh bài 11, thêm backup, khóa, và ghi lịch sử. Dòng đầu dùng flock lấy một khóa. Đang có lần deploy khác giữ khóa thì lần này thoát ngay, không bao giờ hai lần chạy cùng lúc.',
        'Script chia thành bảy pha có tên. Pha prepare: kiểm tra cấu hình, và hỏi Compose xem nó có thật sự thấy image mới không. Lỗi ở đây thì production chưa hề bị đụng tới.',
        'Pha backup: dump database, rồi cho pg restore đọc mục lục của file, tức là liệt kê được các bảng bên trong. Đọc được mục lục nghĩa là file không bị cụt, đúng định dạng. Nhưng đó chưa phải bằng chứng khôi phục được, bằng chứng thật là restore thử ở bài 13. Backup lỗi thì dừng, không migrate khi không có điểm khôi phục.',
        'Pha pull kéo image, pha migrate chạy migration. Lỗi ở đây thì api cũ vẫn đang chạy. Riêng migrate lỗi thì schema có thể đã đổi một phần, phải xem database trước khi thử lại.',
        'Pha rollout thay api và web. Pha verify thử ba mươi lần, mỗi lần cách ba giây, gọi health ready. Rồi kiểm nhãn revision trên container phải khớp mã commit. Lỗi ở pha này thì bản mới đang chạy mà hỏng: gõ ondo rollback số không để dựng lại bản tốt gần nhất, bài 13.',
        'Pha cuối, record, chỉ chạy khi mọi thứ đã đúng: ghi digest mới vào file env, lưu release json, và thêm một dòng vào lịch sử deploy, có cả tên người đã merge.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Ba chi tiết tinh tế',
      html: `
${head('Phần 2 · Vì sao viết vậy', 'Ba chi tiết tinh tế')}
${box(70, 160, 360, 400, '<span class="big">📝</span><b>Digest vào .env SAU khi kiểm tra</b><small>deploy lỗi giữa chừng → <code>.env</code> vẫn trỏ bản cũ</small><small style="margin-top:8px">một lần <code>docker compose up -d</code> bằng tay là về bản đang tốt</small>', { in: 0, tone: 'green' })}
${box(460, 160, 360, 400, '<span class="big">🧹</span><b>sudo xóa biến môi trường</b><small><code>export</code> rồi <code>sudo -u deploy docker compose</code> → Compose <b>không thấy</b> digest mới, đọc bản cũ trong <code>.env</code></small><small style="margin-top:8px">cách đúng: <code>sudo -u deploy env API_IMAGE=… docker compose</code></small>', { in: 1, tone: 'red' })}
${box(850, 160, 360, 400, '<span class="big">📒</span><b>release.json</b><small>+ <code>deploy-history.log</code> (có <code>by=</code>)</small><small style="margin-top:8px">trả lời ngay: production đang chạy <b>commit nào, digest nào</b>, ai deploy lúc nào · người duyệt: tab Deployments</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Ba chi tiết tinh tế trong script. Một: digest mới chỉ được ghi vào file env sau khi kiểm tra xong. Nếu deploy lỗi trước pha rollout, file env vẫn trỏ bản cũ và api cũ vẫn chạy.',
        'Hai, một cái bẫy rất dễ dính: hàm dc chạy Compose bằng user deploy, vì token GHCR ở bài 6 lưu trong tài khoản deploy. Nhưng sudo mặc định xóa sạch biến môi trường. Nếu export digest mới rồi mới sudo, Compose bên trong không thấy gì, lặng lẽ đọc digest cũ trong file env, và pha verify báo lệch mà bạn không hiểu vì sao. Cách đúng là truyền biến bằng lệnh env ngay trong câu sudo, như dòng thứ hai của script.',
        'Ba: file release json và lịch sử deploy. Có sự cố, bạn mở ra là biết ngay production đang chạy commit nào, digest nào, ai deploy lúc mấy giờ. Còn ai bấm duyệt thì xem ở tab Deployments trên GitHub. Câu hỏi đầu bài đã có lời đáp.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Job deploy và Environments',
      html: `
${head('Phần 3 · Job deploy', 'Thêm vào ci.yml')}
${code(50, 145, 700, [
  { t: 'deploy-production:', in: 0 },
  { t: '  needs: publish', in: 0 },
  { t: "  if: vars.DEPLOY_ENABLED == 'true'", in: 0 },
  { t: '  environment: <b>production</b>', in: 1, hl: '1' },
  { t: '  concurrency: { group: deploy-…, cancel-in-progress: <b>false</b> }', in: 2, hl: '2' },
  { t: '  steps:', in: 3 },
  { t: '    - KEY: ${{ secrets.VPS_SSH_KEY }}', in: 3 },
  { t: '      ssh -o StrictHostKeyChecking=yes deploy@${{ vars.VPS_HOST }} \\', in: 3, hl: '3' },
  { t: '        "${{ github.sha }} <i>api</i> <i>web</i> ${{ github.actor }}"', in: 3, hl: '3' },
  { t: '    - curl -fsS "https://${{ vars.SITE_HOST }}/api/v1/product"', in: 4, hl: '4' },
], { title: '.github/workflows/ci.yml', size: 15 })}
${box(780, 145, 450, 160, '<b>👤 Environment production</b><small>secret riêng + <b>required reviewers</b>: job dừng chờ người duyệt</small>', { in: 1, tone: 'green' })}
${box(780, 320, 450, 170, '<b>🚦 cancel-in-progress: false</b><small>tối đa 1 đang chạy + 1 đang chờ · lần mới <b>thay</b> lần đang chờ · không hủy giữa migration</small>', { in: 2, tone: 'amber' })}
${box(780, 505, 450, 130, '<b>🌐 Smoke test từ Internet</b><small>DNS, TLS, Nginx cũng nằm trên đường đi</small>', { in: 4, tone: 'blue' })}
${text(50, 500, 'Gói Free: required reviewers chỉ có cho repo công khai · bỏ reviewer = Continuous Deployment', { in: 1, size: 17, tone: 'muted', w: 700 })}`,
      say: [
        'Phần ba: job deploy trong ci yml. Nó chờ publish xong, để có hai digest. Và nó chỉ chạy khi bạn đặt variable DEPLOY ENABLED bằng true, nên trước khi VPS sẵn sàng, job này cứ nằm im.',
        'Dòng environment production. Environment giữ secret riêng của production, và có thể bật required reviewers: job dừng lại chờ một người bấm duyệt. Đây chính là Continuous Delivery ở bài 9. Với gói GitHub miễn phí, tính năng này chỉ có cho repo công khai. Bỏ reviewer đi thì thành Continuous Deployment.',
        'Concurrency với cancel in progress bằng false. Trong nhóm deploy production chỉ có tối đa một lần đang chạy và một lần đang chờ. Lần mới hơn thay thế lần đang chờ cũ, chứ không xếp hàng. Và tuyệt đối không hủy ở đây: hủy giữa pha migration là tình huống tệ nhất có thể. Cũng vì vậy, concurrency ở đầu file ci yml chỉ hủy lượt chạy cũ của pull request, không bao giờ hủy lượt chạy trên nhánh main.',
        'Bước deploy ghi khóa ra file, rồi SSH vào với kiểm tra host key bật, gửi mã commit, hai digest và tên người merge. Wrapper trên VPS lo phần còn lại.',
        'Bước cuối là smoke test từ Internet: gọi API sản phẩm qua tên miền thật. Vì DNS, TLS, Nginx cũng nằm trên đường đi, kiểm tra trong VPS thôi là chưa đủ.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Staging: có cần không',
      html: `
${head('Phần 3 · Staging', 'Diễn tập trước khi lên sân khấu')}
${pill(70, 160, '📦 publish', { in: 0, tone: 'blue', style: 'font-size:20px' })}
${arrow(225, 182, 275, 182, { in: 0 })}
${pill(285, 160, '🧪 deploy-staging (tự động)', { in: 0, tone: 'teal', style: 'font-size:20px' })}
${arrow(625, 182, 675, 182, { in: 0 })}
${pill(685, 160, '🎬 deploy-production (người duyệt)', { in: 0, tone: 'green', style: 'font-size:20px' })}
${table(70, 230, 1140, [['Cách', 'Chi phí', 'Rủi ro'], ['Không có staging', '0', 'lỗi chỉ lộ trên production · bù bằng rollback + backup'], ['Staging cùng VPS', 'thêm RAM', 'staging ăn RAM là production ảnh hưởng · nhầm .env là trỏ DB thật'], ['Staging VPS riêng', 'thêm một VPS', 'cách ly thật · tốn tiền và công']], { in: 1, size: 17 })}
${box(70, 440, 560, 195, '<b>🔒 Nếu làm staging, bắt buộc</b><small>DB riêng · secret riêng · không gửi email thật cho khách · chặn người lạ (basic auth / IP)</small>', { in: 2, tone: 'red' })}
${box(650, 440, 560, 195, '<b>🎯 Ondo-Shop lúc mới lên: chưa cần</b><small>đáng làm khi migration phức tạp, nhiều người merge, hay một lần lỗi đắt hơn một VPS</small>', { in: 3, tone: 'green' })}`,
      say: [
        'Phần này để hiểu, không có lab riêng. Bài 9 đã nói staging là gì: bản sao của production, nhận đúng digest sẽ lên production, để bạn thử trước khi khách thấy. Ở đây mình xem nó gắn vào pipeline thế nào: publish, deploy staging tự động, kiểm tra, rồi deploy production có người duyệt.',
        'Có ba cách. Không có staging: không tốn gì, lỗi chỉ lộ ra trên production, bù lại bằng rollback nhanh và backup. Staging chung VPS: tốn thêm RAM, nhưng staging ăn hết RAM là production bị ảnh hưởng, và nhầm file env là trỏ vào database thật. Staging VPS riêng: cách ly thật, nhưng tốn tiền và công.',
        'Nếu làm staging, mấy điều bắt buộc: database riêng, không bao giờ trỏ vào production. Secret riêng, lộ staging không được lộ production. Không gửi email thật cho khách. Và chặn người lạ bằng mật khẩu hoặc giới hạn IP.',
        'Khi nào đáng làm? Khi migration bắt đầu phức tạp, nhiều người cùng merge, hoặc một lần lỗi trên production đắt hơn tiền một VPS. Ondo-Shop lúc mới lên thì chưa cần. Rollback ở Lab 4 và backup ở Lab 5 là lưới an toàn đủ dùng.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Chuyện gì xảy ra?')}
${table(70, 160, 1140, [['Tình huống', 'Kết quả'], ['Kẻ xấu lấy khóa CI, gửi <code>ssh deploy@VPS "bash"</code>', '<span data-in="1">🛡️ vẫn chạy wrapper · “bash” không qua kiểm tra → exit 2</span>'], ['Push 3 lần liên tiếp trong 1 phút', '<span data-in="1">🚦 1 chạy, 1 chờ; lần 2 bị lần 3 thay thế</span>'], ['Pha backup lỗi vì ổ đầy', '<span data-in="1">🛑 dừng · không migrate · production vẫn bản cũ</span>'], ['Pha verify lỗi', '<span data-in="1">📝 <code>.env</code> vẫn trỏ bản tốt, nhưng container đang chạy bản lỗi → <code>sudo ondo-rollback 0</code></span>'], ['Sếp hỏi “production đang chạy commit nào?”', '<span data-in="1">📒 <code>cat release.json</code></span>'], ['Đã <b>record</b>, smoke test từ Internet đỏ', '<span data-in="2">🔍 kiểm <code>X-App-Version</code> trong VPS, DNS, TLS, Nginx <b>trước</b> · app lỗi → <code>ondo-rollback 1</code> · đường vào lỗi → sửa chỗ đó, <b>không</b> rollback</span>']], { in: 0, size: 17 })}`,
      say: [
        { t: 'Đến lượt bạn. Sáu tình huống. Chuyện gì xảy ra?', pause: 'Đoán kết quả cho cả 6 tình huống rồi xem tiếp.' },
        'Đáp án. Kẻ xấu gửi lệnh bash bằng khóa CI: SSH vẫn chỉ chạy wrapper, chữ bash không qua kiểm tra, thoát mã hai. Push ba lần liền: một lần chạy, một lần chờ, lần hai bị lần ba thay thế. Backup lỗi: dừng, không migrate, production vẫn bản cũ. Verify lỗi: file env vẫn trỏ bản tốt, nhưng container đang chạy bản lỗi, nên gõ ondo rollback số không để dựng lại bản tốt. Và sếp hỏi đang chạy commit nào: mở release json.',
        'Tình huống thứ sáu: deploy đã xanh tới pha record, nhưng smoke test từ Internet đỏ. Đừng vội rollback. Trước hết tách app với đường vào: trên VPS gọi thẳng API ở cổng 8080, xem mã trả về và header X App Version, rồi mới xem DNS, TLS, Nginx. Nếu trong VPS cũng lỗi và đúng là bản mới, lỗi do app: gõ ondo rollback số một, vì dòng số không giờ chính là bản mới. Còn trong VPS trả 200 mà từ Internet lỗi, thì lỗi nằm ở đường vào: sửa chứng chỉ, DNS hay Nginx. Rollback không giúp gì, vì bản cũ cũng đi qua đúng đường đó.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 155, 1140, [
  [1, '🤖 Pipeline chạy đúng chuỗi lệnh Bài 11 · bạn không còn SSH để deploy'],
  [2, '🎯 Khóa CI: <code>restrict,command=</code> → wrapper kiểm tra tham số → sudoers đúng một script'],
  [3, '🪜 Script chia bảy pha · backup lỗi thì không migrate · migrate lỗi thì không rollout'],
  [4, '📝 <code>sudo -u deploy env …</code> truyền digest mới · digest chỉ vào <code>.env</code> sau khi kiểm tra xong'],
  [5, '🔒 <code>flock</code> trên VPS + <code>concurrency</code> không hủy giữa chừng'],
  [6, '👤 Environment production có reviewer · smoke test từ Internet · ghi release.json'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → Lab 4: CD tự động và diễn tập rollback → <b>Bài 13:</b> rollback, backup và khôi phục', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: pipeline chạy đúng chuỗi lệnh bài 11, bạn không còn SSH vào để deploy nữa.',
        'Hai: khóa CI bị giới hạn bằng restrict và command, wrapper kiểm tra tham số, sudoers chỉ cho đúng một script.',
        'Ba: script chia bảy pha, backup lỗi thì không migrate, migrate lỗi thì không rollout.',
        'Bốn: truyền digest mới qua sudo bằng lệnh env, và digest chỉ vào file env sau khi kiểm tra xong.',
        'Năm: flock trên VPS cộng concurrency không hủy giữa chừng trên GitHub.',
        'Sáu: environment production có người duyệt, smoke test từ Internet, và luôn ghi lại đang chạy gì. Bài sau mình tập điều không ai muốn nhưng ai cũng cần: rollback và khôi phục.',
      ],
    },
  ],
};
