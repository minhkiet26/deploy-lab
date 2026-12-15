// Video bài giảng: Bài 10 - CI với GitHub Actions và GHCR
// Khái niệm: Workflow GitHub Actions, Runner, Continuous Integration, Registry, Tag và digest
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;
const k = (s) => `<span class="k">${s}</span>`;

export default {
  lesson: 'Bài 10 - CI với GitHub Actions và GHCR',
  scenes: [
    // ================================================================ 1
    {
      title: 'Năm câu hỏi còn lại',
      html: `
${head('Chặng 3 · Bài 10', 'CI với GitHub Actions và GHCR')}
${box(70, 160, 210, 170, '<span class="big">🖥️</span><b>Máy nào</b><small>chạy?</small>', { in: 1, tone: 'blue' })}
${box(300, 160, 210, 170, '<span class="big">⏰</span><b>Khi nào</b><small>chạy?</small>', { in: 1, tone: 'blue' })}
${box(530, 160, 210, 170, '<span class="big">🔐</span><b>Quyền gì</b><small>được cấp?</small>', { in: 1, tone: 'blue' })}
${box(760, 160, 210, 170, '<span class="big">🚧</span><b>Chặn merge</b><small>khi đỏ?</small>', { in: 1, tone: 'blue' })}
${box(990, 160, 220, 170, '<span class="big">📦</span><b>Sản phẩm</b><small>đi đâu?</small>', { in: 1, tone: 'blue' })}
${box(70, 370, 1140, 260, '', { in: 2, tone: 'green', center: false })}
${text(95, 385, '🎯 Cuối bài', { in: 2, size: 22, style: 'font-weight:700' })}
${bullets(95, 430, 1090, [[2, 'Backend build + test với <b>PostgreSQL thật</b> · frontend lint + build · quét secret'], [2, 'Merge vào <code>main</code> → đóng gói <b>hai image</b> <code>api</code> và <code>web</code>, đẩy lên GHCR, ghi lại <b>digest</b>'], [2, 'Từ đây VPS <b>chỉ kéo image</b>, không bao giờ nhận file chép tay']], { size: 20 })}`,
      say: [
        'Chào bạn. Bài trước bạn đã biết CI cần làm gì. Hôm nay mình dựng nó thật.',
        'Còn năm câu hỏi phải trả lời: máy nào chạy CI, khi nào chạy, được cấp quyền gì, làm sao để CI đỏ thật sự chặn được merge, và sản phẩm của CI đi đâu để VPS lấy về.',
        'Cuối bài: backend được build và test với PostgreSQL thật, frontend được lint và build, có quét secret. Merge vào main thì đóng gói hai image api và web, đẩy lên GHCR, ghi lại digest. Từ đây VPS chỉ kéo image về, không bao giờ nhận file chép tay nữa.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Bốn khái niệm của GitHub Actions',
      html: `
${head('Phần 1 · GitHub Actions', 'Event → Job → Step, chạy trên Runner')}
${box(50, 160, 280, 250, '<span class="big">🔔</span><b>Event</b> <code>on</code><small>sự kiện kích hoạt</small><small style="margin-top:6px"><code>pull_request</code>, <code>push</code> main, lịch tháng, chạy tay</small>', { in: 1, tone: 'amber' })}
${arrow(335, 285, 355, 285, { in: 2 })}
${box(360, 160, 280, 250, '<span class="big">👷</span><b>Job</b><small>nhóm bước trên <b>một</b> runner · mặc định chạy <b>song song</b></small><small style="margin-top:6px">backend, frontend, secrets, publish</small>', { in: 2, tone: 'blue' })}
${arrow(645, 285, 665, 285, { in: 3 })}
${box(670, 160, 280, 250, '<span class="big">👣</span><b>Step</b><small>một lệnh <code>run</code> hoặc một action <code>uses</code></small><small style="margin-top:6px"><code>dotnet test</code>, <code>actions/checkout</code></small>', { in: 3, tone: 'green' })}
${box(980, 160, 250, 250, '<span class="big">🖥️</span><b>Runner</b><small>máy ảo chạy job · <b>mới tinh</b> mỗi lần</small><small style="margin-top:6px"><code>ubuntu-24.04</code></small>', { in: 4, tone: 'violet' })}
${box(50, 440, 1180, 190, '<b>🧼 Runner mới mỗi lần = không nhớ gì từ lần trước</b><small style="font-size:20px">trừ thứ bạn <b>cache</b> hoặc upload thành <b>artifact</b> · job phụ thuộc nhau bằng <code>needs:</code></small>', { in: 5, tone: 'muted' })}`,
      say: [
        'Phần một: bốn khái niệm của GitHub Actions. Event là sự kiện kích hoạt, khai báo bằng chữ on. Ondo-Shop chạy khi có pull request, khi push lên main, mỗi tháng một lần theo lịch để build lại với base image đã vá, và khi bạn bấm chạy tay.',
        'Job là một nhóm bước chạy trên cùng một máy. Các job mặc định chạy song song. Bài này có bốn job: backend, frontend, secrets, và publish. Bài 12 thêm job thứ năm để deploy.',
        'Step là từng bước trong job: hoặc một lệnh run, như dotnet test, hoặc dùng một action có sẵn, như actions checkout để lấy code về.',
        'Runner là máy ảo chạy job. Với runner của GitHub, mỗi lần chạy là một máy mới tinh.',
        'Hệ quả quan trọng: runner không nhớ gì từ lần trước, giống phòng khách sạn được dọn sạch sau mỗi khách. Muốn giữ gì thì phải cache, hoặc upload thành artifact. Và job này muốn chờ job kia thì khai báo needs.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Frontend thành image web',
      html: `
${head('Phần 2 · Image web', 'Frontend cũng thành một image')}
${code(50, 150, 600, [
  { t: `${k('FROM')} node:22-alpine ${k('AS')} build`, in: 1 },
  { t: `${k('RUN')} npm ci`, in: 1 },
  { t: `${k('RUN')} npm run build ${c('# VITE_API_ORIGIN rỗng')}`, in: 1 },
  { t: '', in: 1 },
  { t: `${k('FROM')} nginx:1.30-alpine ${k('AS')} final`, in: 2, hl: '2' },
  { t: `${k('COPY')} web.conf …/default.conf`, in: 2 },
  { t: `${k('COPY')} --from=build /src/dist …/html`, in: 2, hl: '2' },
], { title: 'frontend/Dockerfile', size: 17 })}
${code(680, 150, 550, [
  { t: 'location /assets/ {', in: 3 },
  { t: '  try_files $uri =404;', in: 3 },
  { t: '  expires 1y; ' + c('# immutable'), in: 3, hl: '3' },
  { t: '}', in: 3 },
  { t: 'location / {', in: 4 },
  { t: '  try_files $uri $uri/ <b>/index.html</b>;', in: 4, hl: '4' },
  { t: '  add_header Cache-Control "no-cache";', in: 4 },
  { t: '}', in: 4 },
], { title: 'frontend/web.conf', size: 16 })}
${box(50, 480, 580, 150, '<b>🏭 Multi-stage như Bài 1</b><small>Node chỉ ở giai đoạn build · image cuối chỉ có Nginx + file tĩnh</small>', { in: 2, tone: 'blue' })}
${box(650, 480, 580, 150, '<b>🔀 web không gọi API</b><small>Nginx trên host chia đường: <code>/api</code>, <code>/health</code> → API · còn lại → web (Bài 11)</small>', { in: 5, tone: 'violet' })}`,
      say: [
        'Phần hai. Để VPS khỏi phải nhận thư mục dist chép tay, frontend cũng được đóng gói thành một image, tên là web.',
        'Đây là multi stage build y như bài 1. Giai đoạn đầu dùng image Node: cài package, build frontend TypeScript bằng Vite. Biến VITE API ORIGIN để rỗng, nên frontend gọi gạch chéo api cùng origin.',
        'Giai đoạn cuối chỉ là một Nginx nhỏ, chép file cấu hình và thư mục dist vào. Node không có mặt trong image cuối, image nhỏ và ít thứ phải vá.',
        'File cấu hình của Nginx này có hai khối. Thư mục assets chứa file JavaScript có mã băm trong tên, nên cho trình duyệt cache một năm.',
        'Mọi đường dẫn khác, không tìm thấy file thì trả về index html. Nhờ vậy khách bấm F5 ở một đường dẫn con vẫn nhận được app, chứ không phải trang 404. Và index html thì không cache, để mỗi lần deploy khách nhận bản mới.',
        'Lưu ý: image web không tự gọi API. Nginx trên host mới là người chia đường: gạch chéo api và gạch chéo health vào API, còn lại vào web. Bài 11 mình cấu hình nó.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Tag và digest',
      html: `
${head('Phần 3 · Registry', 'Tag là nhãn dán, digest là vân tay')}
${box(70, 155, 1140, 80, '📦 <b>Registry</b> = kho chứa image, như NuGet/npm cho image · GHCR: <code>ghcr.io/OWNER/TEN-IMAGE</code>', { in: 0, tone: 'blue', style: 'font-size:20px' })}
${box(70, 265, 560, 230, '<span class="big">🏷️</span><b>Tag</b><small><code>…/ondo-shop/api:sha-a1b2c3d…</code></small><small style="margin-top:6px">dễ đọc · <b>có thể bị đẩy đè</b> · như nhãn dán, bóc ra dán sang hộp khác được</small>', { in: 1, tone: 'amber' })}
${box(650, 265, 560, 230, '<span class="big">🔏</span><b>Digest</b><small><code>…/ondo-shop/api@sha256:9f…</code></small><small style="margin-top:6px">mã băm nội dung · <b>không đổi</b> · như vân tay</small>', { in: 2, tone: 'green' })}
${box(70, 525, 560, 110, '⚠️ <code>latest</code> <b>không</b> có nghĩa “mới nhất”, chỉ là tag mặc định', { in: 3, tone: 'red', style: 'font-size:19px' })}
${box(650, 525, 560, 110, '🎯 VPS chạy theo <b>digest</b>: thứ CI đã test chính xác là thứ VPS chạy', { in: 4, tone: 'teal', style: 'font-size:19px' })}`,
      say: [
        'Phần ba: registry, kho chứa image, giống NuGet hay npm nhưng dành cho image. GitHub Container Registry, viết tắt GHCR, có địa chỉ dạng ghcr chấm io, tên chủ, tên image.',
        'Có hai cách gọi một image. Tag là cái tên dễ đọc, ví dụ mã commit. Nhưng tag có thể bị đẩy đè: hôm nay tag đó trỏ hộp này, mai có người đẩy hộp khác cũng tên đó. Như nhãn dán, bóc ra dán sang hộp khác được.',
        'Digest là mã băm của chính nội dung image, bắt đầu bằng sha256. Nội dung khác thì digest khác. Nó không đổi được, như vân tay.',
        'Một hiểu lầm phổ biến: tag latest không có nghĩa là mới nhất. Nó chỉ là tag mặc định khi bạn không ghi tag. Có thể cũ rích.',
        'Nên VPS chạy image theo digest. Thứ CI đã test chính xác là thứ VPS chạy, không lệch một byte.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Workflow: đầu file và job backend',
      html: `
${head('Phần 4 · ci.yml', 'Đầu file và job backend')}
${code(50, 145, 560, [
  { t: 'on:', in: 0 },
  { t: '  pull_request:', in: 0 },
  { t: '  push: { branches: [main] }', in: 0 },
  { t: 'permissions:', in: 1, hl: '1' },
  { t: '  contents: read ' + c('# tối thiểu'), in: 1, hl: '1' },
  { t: 'concurrency:', in: 2 },
  { t: '  cancel-in-progress: <i>chỉ khi PR</i>', in: 2 },
], { title: '.github/workflows/ci.yml', size: 16 })}
${code(640, 145, 590, [
  { t: 'backend:', in: 3 },
  { t: '  services:', in: 3, hl: '3' },
  { t: '    postgres: { image: postgres:17 }', in: 3, hl: '3' },
  { t: '  steps:', in: 4 },
  { t: '    - dotnet tool restore ' + c('# dotnet-ef'), in: 5, hl: '5' },
  { t: '    - dotnet restore … --locked-mode', in: 4, hl: '4' },
  { t: '    - dotnet build -c Release', in: 4 },
  { t: '    - dotnet ef migrations has-pending-model-changes', in: 5, hl: '5' },
  { t: '    - dotnet test ' + c('# DB thật'), in: 4 },
], { title: 'job backend', size: 16 })}
${box(50, 420, 560, 210, '<b>🔐 GITHUB_TOKEN chỉ đọc repo</b><small>job nào cần hơn thì xin riêng</small><small style="margin-top:6px">PR push liên tục → hủy lần chạy cũ, đỡ tốn phút</small>', { in: 2, tone: 'blue' })}
${box(640, 450, 590, 180, '<b>🧪 Test với PostgreSQL thật</b><small>cùng image production, xóa khi job xong · <code>--locked-mode</code>: cài <b>đúng</b> phiên bản trong lockfile · bắt drift như Bài 8</small>', { in: 4, tone: 'green' })}`,
      say: [
        'Phần bốn, file workflow thật. Đầu file: chạy khi có pull request, hoặc push lên main. Phần lịch hằng tháng và chạy tay mình lược đi cho gọn.',
        'Rồi permissions contents read. Đây là quyền mặc định cho mọi job: token tự động của GitHub chỉ được đọc repo. Job nào cần nhiều hơn thì xin riêng. Nguyên tắc quyền tối thiểu.',
        'Concurrency với cancel in progress có điều kiện: bạn push liên tục lên một PR thì lần chạy cũ bị hủy, chỉ chạy lần mới nhất, đỡ tốn thời gian. Nhưng trên main thì không hủy, vì lượt cũ có thể đang deploy dở, đang chạy migration.',
        'Job backend có khối services: GitHub dựng sẵn một container PostgreSQL, dùng đúng image postgres mười bảy như production, để integration test chạy với database thật. Job xong là xóa.',
        'Các bước: restore với locked mode, tức là cài đúng phiên bản ghi trong lockfile, lệch là báo lỗi chứ không tự sửa. Rồi build bản Release, chạy test.',
        'Thêm hai bước: đầu job, dotnet tool restore cài công cụ dotnet ef đúng phiên bản đã ghim, vì máy CI mới tinh chưa có. Và trước khi test, kiểm tra drift schema như bài 8. Còn thư viện có lỗ hổng đã biết thì Dependabot báo riêng, workflow này không quét.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Job frontend và secrets',
      html: `
${head('Phần 4 · ci.yml', 'Job frontend và secrets')}
${code(50, 150, 600, [
  { t: 'frontend:', in: 0 },
  { t: '  defaults: { run: { working-directory: frontend } }', in: 0 },
  { t: '  steps:', in: 0 },
  { t: '    - npm ci', in: 0 },
  { t: '    - npm run lint', in: 0 },
  { t: '    - npm run build ' + c('# kiểm cả TypeScript'), in: 1, hl: '1' },
], { title: 'job frontend', size: 16 })}
${code(680, 150, 550, [
  { t: 'secrets:', in: 2 },
  { t: '  steps:', in: 2 },
  { t: '    - uses: actions/checkout@v7', in: 2 },
  { t: '      with: { fetch-depth: 0 }', in: 2, hl: '2' },
  { t: '    - uses: gitleaks/gitleaks-action@v3', in: 2, hl: '2' },
], { title: 'job secrets', size: 16 })}
${box(50, 430, 600, 200, '<b>🚦 Lỗi nào thì đỏ ở đây</b><small>sai kiểu TypeScript, lint báo lỗi, build hỏng → job đỏ · không thành image</small>', { in: 1, tone: 'green' })}
${box(680, 430, 550, 200, '<b>🔍 Quét cả lịch sử</b><small><code>fetch-depth: 0</code> lấy toàn bộ commit · secret đã commit rồi xóa vẫn còn trong lịch sử</small>', { in: 3, tone: 'amber' })}`,
      say: [
        'Job frontend chạy trong thư mục frontend: npm ci để cài đúng lockfile, rồi lint, rồi build.',
        'Bước build chạy cả trình kiểm tra kiểu của TypeScript. Sai kiểu, lint báo lỗi, hay build hỏng là job đỏ, và code đó không bao giờ thành image. Mẹo nhỏ: mỗi lần dính một lỗi lọt lên production, hãy biến nó thành một bước kiểm tra ở đây.',
        'Job secrets dùng gitleaks để quét secret bị lỡ commit. Chú ý fetch depth bằng không, nghĩa là lấy toàn bộ lịch sử.',
        'Vì sao? Vì một secret đã commit rồi xóa ở commit sau vẫn còn nằm trong lịch sử Git. Ai clone repo cũng lấy được. Phải quét cả lịch sử.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Job publish',
      html: `
${head('Phần 4 · ci.yml', 'Job publish: chỉ code đã merge mới thành image')}
${code(50, 145, 680, [
  { t: 'publish:', in: 0 },
  { t: '  needs: [backend, frontend, secrets]', in: 0, hl: '0' },
  { t: "  if: github.event_name != 'pull_request' &amp;&amp;", in: 1, hl: '1' },
  { t: "      github.ref == 'refs/heads/main'", in: 1, hl: '1' },
  { t: '  permissions: { contents: read, <b>packages: write</b> }', in: 2, hl: '2' },
  { t: '  outputs: { api_digest, web_digest }', in: 3, hl: '3' },
  { t: '  steps:', in: 2 },
  { t: '    - PREFIX=ghcr.io/${GITHUB_REPOSITORY_OWNER<b>,,</b>}/ondo-shop', in: 5, hl: '5' },
  { t: '    - docker/login-action → ghcr.io (GITHUB_TOKEN)', in: 2 },
  { t: '    - build-push ×2 · tags: $PREFIX/{api,web}:sha-${{ github.sha }}', in: 3 },
  { t: '      labels: …revision=… · echo digest >> $GITHUB_STEP_SUMMARY', in: 4, hl: '4' },
], { title: 'job publish', size: 15 })}
${table(760, 145, 470, [['Khối', 'Vì sao'], ['<code>needs</code>', 'một kiểm tra đỏ → không có image'], ['<code>if</code> không phải PR, ở main', 'PR chỉ kiểm tra, không đẩy'], ['<code>packages: write</code>', 'chỉ job này được đẩy, không cần token cá nhân'], ['<code>outputs</code>', 'Bài 12 nhận đúng 2 digest'], ['label revision', 'biết container chạy commit nào']], { in: 0, size: 15, rowIn: [0, 1, 2, 3, 4] })}
${box(50, 545, 1180, 90, '🔡 GHCR yêu cầu tên <b>viết thường</b> · <code>${GITHUB_REPOSITORY_OWNER,,}</code>: bash tự đổi tên owner sang chữ thường', { in: 5, tone: 'amber', style: 'font-size:19px' })}`,
      say: [
        'Job publish, đóng gói và đẩy image. Dòng needs: chỉ chạy khi cả backend, frontend và secrets đều xanh. Một kiểm tra đỏ là không có image nào lên registry.',
        'Dòng if: chạy khi không phải pull request và đang ở nhánh main, tức là push lên main, lượt chạy theo lịch, hoặc bấm chạy tay. Pull request chỉ được kiểm tra, không sinh image. Image chỉ sinh ra từ code đã merge.',
        'Chỉ job này xin thêm quyền packages write, để đẩy lên GHCR bằng chính token tự động của GitHub. Không cần tạo token cá nhân nào.',
        'Hai bước build push, một cho api, một cho web, gắn tag sha gạch ngang mã commit. Job khai báo outputs là hai digest vừa đẩy, để bài 12 job deploy nhận đúng hai digest đó.',
        'Image được gắn nhãn revision là mã commit, sau này nhìn container là biết nó chạy commit nào. Digest cũng được ghi ra trang tóm tắt của workflow, để bạn chép dùng ở bài 11.',
        'Một bẫy nhỏ: GHCR yêu cầu tên viết thường, mà tên tài khoản GitHub có thể có chữ hoa. Bước đầu tiên của job lo việc đó: hai dấu phẩy sau tên biến là cú pháp của bash, đổi giá trị sang chữ thường.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Branch protection',
      html: `
${head('Phần 5 · Đặt cổng', 'CI đỏ mà vẫn merge được = trang trí')}
${box(70, 160, 1140, 70, '⚙️ Settings → Branches (hoặc Rules → Rulesets) cho <code>main</code>', { in: 0, tone: 'muted', style: 'font-size:20px' })}
${bullets(90, 255, 1100, [[1, '✅ Bắt buộc qua pull request'], [1, '✅ <b>Require status checks to pass</b>: <code>backend</code>, <code>frontend</code>, <code>secrets</code>'], [2, '✅ Nhánh phải cập nhật với <code>main</code> trước khi merge'], [2, '🚫 Không force push, không xóa nhánh']], { size: 22 })}
${box(70, 500, 1140, 130, '<b>💡 Vì sao không có publish trong danh sách?</b><small style="font-size:19px">publish không chạy trên PR → đưa vào danh sách bắt buộc thì PR chờ mãi không merge được</small>', { in: 3, tone: 'blue' })}`,
      say: [
        'Phần năm, đặt cổng. CI đỏ mà vẫn merge được thì CI chỉ là đồ trang trí. Vào Settings, Branches, hoặc Rulesets, cho nhánh main.',
        'Bật: bắt buộc mọi thay đổi đi qua pull request. Và bắt buộc các kiểm tra phải xanh: chọn backend, frontend, secrets.',
        'Thêm: nhánh phải cập nhật với main trước khi merge, đây chính là chống chuyện lệch thời gian ở bài 9. Và cấm force push, cấm xóa nhánh main.',
        'Để ý publish không nằm trong danh sách. Vì nó không chạy trên PR. Nếu bắt buộc nó, PR sẽ chờ một kiểm tra không bao giờ đến, không merge được.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Secret và PR từ fork',
      html: `
${head('Phần 6 · Secret', 'Secret và PR từ fork')}
${box(70, 155, 560, 210, '<span class="big">🗝️</span><b>Khai báo secret</b><small>Settings → Secrets and variables → Actions · đọc bằng <code>${{ secrets.TEN }}</code></small><small style="margin-top:6px">GitHub che trong log, nhưng <b>đừng</b> echo hay ghi ra artifact</small>', { in: 1, tone: 'blue' })}
${box(650, 155, 560, 210, '<span class="big">🍴</span><b>PR từ fork</b><small><b>không</b> nhận secret · GITHUB_TOKEN chỉ đọc</small><small style="margin-top:6px">→ lý do CI của PR không đẩy image</small>', { in: 2, tone: 'green' })}
${box(70, 395, 560, 235, '<b>⚠️ pull_request_target</b><small>chạy với quyền của repo gốc · đừng dùng để “lấy secret cho PR fork” khi chưa hiểu rủi ro: code lạ chạy với secret của bạn</small>', { in: 3, tone: 'red' })}
${box(650, 395, 560, 235, '<b>📌 Ghim action theo commit SHA</b><small>tag <code>@v2</code> có thể bị dời sang code khác · SHA thì không · dùng khi muốn chặt hơn</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Phần sáu, secret. Khai báo trong Settings, Secrets and variables, Actions, và đọc trong workflow bằng secrets chấm tên. GitHub tự che giá trị trong log, nhưng đừng cố echo nó ra, hay ghi vào file artifact.',
        'Pull request từ một fork, tức là bản sao repo của người lạ, không nhận được secret, và token chỉ có quyền đọc. Đây là lý do CI của PR không đẩy image.',
        'Có một sự kiện tên pull request target, chạy với quyền của repo gốc. Đừng dùng nó chỉ để lấy secret cho PR fork khi chưa hiểu rủi ro: bạn đang cho code của người lạ chạy với secret của mình.',
        'Và nếu muốn chặt hơn, ghim action của bên thứ ba theo mã commit SHA thay vì tag. Tag v2 có thể bị dời sang code khác, kể cả code độc. SHA thì không đổi được.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Workflow dùng lại',
      html: `
${head('Phần 7 · workflow_call', 'Một công thức, nhiều bếp')}
${code(50, 155, 580, [{ t: c('# build-image.yaml'), in: 0 }, { t: 'on:', in: 0 }, { t: '  <b>workflow_call</b>:', in: 0, hl: '0' }, { t: '    inputs: { dockerfile, image-name }', in: 0 }, { t: '    outputs: { digest }', in: 0 }], { title: '.github/workflows/build-image.yaml', size: 17 })}
${code(650, 155, 580, [{ t: c('# main.yaml'), in: 1 }, { t: 'jobs:', in: 1 }, { t: '  api-image:', in: 1 }, { t: '    <b>uses</b>: ./.github/workflows/build-image.yaml', in: 1, hl: '1' }, { t: '    with: { dockerfile: deploy/Dockerfile, … }', in: 1 }, { t: '    secrets: inherit', in: 1 }], { title: '.github/workflows/main.yaml', size: 16 })}
${box(50, 420, 1180, 100, '⚠️ Job gọi workflow dùng lại <b>không</b> được có <code>runs-on</code>, <code>steps</code>, <code>environment</code> riêng', { in: 2, tone: 'amber', style: 'font-size:20px' })}
${box(50, 540, 1180, 90, '🏢 Nhiều repo cùng cách build image → tách một lần, gọi nhiều nơi', { in: 3, tone: 'blue', style: 'font-size:20px' })}`,
      say: [
        'Phần bảy, một kỹ thuật nâng cao. Khi có nhiều repo hay nhiều app cùng một cách build image, tách nó thành workflow dùng lại, khai báo bằng workflow call, với đầu vào là dockerfile và tên image, đầu ra là digest.',
        'Workflow chính chỉ cần gọi uses tới file đó, truyền tham số, và secrets inherit để chuyển secret xuống. Như một công thức nấu dùng cho nhiều bếp.',
        'Lưu ý: job gọi workflow dùng lại không được tự khai báo runs on, steps hay environment, vì những thứ đó nằm trong workflow được gọi.',
        'Ondo-Shop chỉ có một repo nên chưa cần. Nhưng khi tổ chức có nhiều dự án, đây là cách giữ mọi pipeline đồng nhất.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Chuyện gì xảy ra?')}
${table(70, 160, 1140, [['Tình huống', 'Kết quả'], ['PR có test đỏ, branch protection chưa bật', '<span data-in="1">😱 vẫn merge được · CI chỉ là trang trí</span>'], ['Merge vào main, job frontend đỏ', '<span data-in="1">🚫 publish không chạy (<code>needs</code>) · không có image mới</span>'], ['PR từ fork cố đọc <code>secrets.VPS_SSH_KEY</code>', '<span data-in="1">∅ nhận chuỗi rỗng · secret không tới fork</span>'], ['Hai lần chạy push cùng tag <code>latest</code>', '<span data-in="1">🏷️ tag trỏ sang image mới · digest cũ vẫn chỉ đúng bản cũ</span>'], ['Runner lần sau tìm file build lần trước', '<span data-in="1">🧼 không thấy · runner mới tinh, trừ cache / artifact</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm tình huống, đoán xem chuyện gì xảy ra.', pause: 'Đoán kết quả cho cả 5 tình huống rồi xem tiếp.' },
        'Đáp án. Chưa bật branch protection: PR đỏ vẫn merge được. Frontend đỏ sau merge: publish không chạy vì needs, không có image mới. PR từ fork đọc secret: nhận chuỗi rỗng. Hai lần đẩy cùng tag latest: tag trỏ sang image mới, nhưng digest cũ vẫn chỉ đúng bản cũ, đó là lý do dùng digest. Và runner lần sau không thấy file của lần trước, trừ khi bạn cache hoặc lưu artifact.',
      ],
    },
    // ================================================================ 12
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '7 ý mang theo')}
${bullets(70, 155, 1140, [
  [1, '🔔 Event → job (song song, runner mới) → step · phụ thuộc bằng <code>needs</code>'],
  [2, '🔐 <code>contents: read</code> mặc định · <code>packages: write</code> chỉ ở job đẩy image'],
  [3, '🧪 Test với PostgreSQL thật qua <code>services</code>, cùng image production'],
  [4, '📦 Frontend là image <code>web</code> (Nginx + dist), backend là image <code>api</code>'],
  [5, '🔏 Chỉ code đã merge mới thành image · gọi image bằng <b>digest</b>'],
  [6, '🚧 Branch protection mới làm CI đỏ chặn được merge'],
  [7, '🍴 PR từ fork không có secret · CI của PR không đẩy image'],
], { size: 21 })}
${box(70, 560, 1140, 80, '📝 Quiz → đẩy workflow, xem digest trên trang Summary → <b>Bài 11:</b> deploy lần đầu từ registry', { in: 8, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại bảy ý.',
        'Một: event kích hoạt job, job chạy song song trên runner mới, gồm nhiều step, phụ thuộc bằng needs.',
        'Hai: quyền mặc định chỉ đọc, quyền đẩy package chỉ ở job publish.',
        'Ba: test với PostgreSQL thật qua services.',
        'Bốn: frontend là image web, backend là image api.',
        'Năm: chỉ code đã merge mới thành image, và gọi image bằng digest.',
        'Sáu: phải bật branch protection thì CI đỏ mới chặn được merge.',
        'Bảy: PR từ fork không có secret. Làm quiz, đẩy workflow lên và xem digest ở trang tóm tắt nhé. Bài sau mình deploy lần đầu từ registry.',
      ],
    },
  ],
};
