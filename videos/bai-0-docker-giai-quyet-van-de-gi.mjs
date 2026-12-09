// Video bài giảng: Bài 0 - Docker giải quyết vấn đề gì
// Mỗi cảnh: title (tên chương), html (hình), say (lời giảng; câu thứ k = nhịp k của hình).
// Câu dạng { t, pause } sẽ tự dừng video sau khi đọc xong để người học tự trả lời.
import { head, box, text, icon, arrow, packet, term, bullets, pill, mark, table, group } from './lib.mjs';

export default {
  lesson: 'Bài 0 - Docker giải quyết vấn đề gì',
  scenes: [
    // ---------------------------------------------------------------- 1
    {
      title: 'Mở đầu',
      html: `
${text(90, 150, 'Bài 0', { size: 34, tone: 'teal', style: 'font-weight:800;letter-spacing:.08em' })}
${text(90, 200, 'Docker giải quyết<br>vấn đề gì?', { size: 72, style: 'font-weight:800;line-height:1.08' })}
${text(92, 395, 'Khóa học: Từ laptop đến VPS có CI/CD', { size: 24, tone: 'muted' })}
${icon(900, 170, '🐳', { size: 190 })}
${pill(92, 480, 'Dockerfile', { in: 2, tone: 'violet' })}
${pill(262, 480, 'Image', { in: 2, tone: 'blue' })}
${pill(382, 480, 'Container', { in: 2, tone: 'teal' })}
${pill(542, 480, 'Volume', { in: 2, tone: 'amber' })}
${text(92, 545, 'Docker chạy ở đâu · ai điều khiển · hiểu sai phổ biến', { in: 2, size: 22, tone: 'muted' })}`,
      say: [
        'Chào bạn. Đây là bài số không của khóa học: từ laptop đến VPS có CI CD.',
        'Trước khi gõ bất kỳ lệnh Docker nào, bài này trả lời một câu hỏi: Docker sinh ra để giải quyết vấn đề gì?',
        'Học xong, bạn sẽ phân biệt được bốn thứ: Dockerfile, image, container và volume. Bạn cũng biết Docker chạy ở đâu, và sửa được vài cách hiểu sai mà người mới rất hay mắc.',
      ],
    },
    // ---------------------------------------------------------------- 2
    {
      title: 'Hai nỗi đau',
      html: `
${head('Vấn đề mở đầu', 'Hai nỗi đau trước khi có Docker')}
${box(70, 170, 520, 390, '', { tone: 'blue', center: false })}
${text(95, 185, '💻 Máy của bạn', { size: 26, style: 'font-weight:700' })}
${box(100, 240, 460, 150, `<div class="v-doc"><b>README.md · 10 trang</b><div data-in="1">1. Cài .NET SDK đúng phiên bản</div><div data-in="1">2. Cài PostgreSQL 17 + pgvector</div><div data-in="1">3. Tạo user, chạy script…</div></div>`, { in: 0, center: false, tone: 'muted' })}
${box(100, 415, 215, 110, '<b>PostgreSQL 15</b><small>dự án khác</small>', { in: 2, tone: 'amber' })}
${box(345, 415, 215, 110, '<b>PostgreSQL 17</b><small>Ondo-Shop cần</small>', { in: 2, tone: 'teal' })}
${icon(305, 440, '⚔️', { in: 2, size: 44 })}
${text(100, 530, 'Gỡ bản này thì dự án kia hỏng', { in: 2, size: 19, tone: 'red' })}
${box(720, 170, 490, 390, '', { in: 3, tone: 'muted', center: false })}
${text(745, 185, '🖥️ Server trắng', { in: 3, size: 26, style: 'font-weight:700' })}
${box(760, 260, 170, 90, '📁 <b>publish/</b><small>MySystem.API.dll</small>', { in: 3, tone: 'blue' })}
${arrow(930, 305, 1030, 305, { in: 3 })}
${box(1035, 250, 150, 110, '<b>Ubuntu</b><small>không có .NET</small>', { in: 3, tone: 'muted' })}
${box(760, 400, 425, 90, '❌ <b>You must install .NET to run this application</b>', { in: 3, tone: 'red', style: 'font-size:18px' })}
${pill(160, 600, '“Máy tôi chạy được”', { in: 4, tone: 'amber', style: 'font-size:24px' })}
${pill(640, 600, '“Nhiều dự án tranh nhau một máy”', { in: 4, tone: 'amber', style: 'font-size:24px' })}`,
      say: [
        'Hãy tưởng tượng bạn vừa vào một dự án mới.',
        'File README dài mười trang: cài .NET SDK đúng phiên bản, cài PostgreSQL mười bảy kèm extension pgvector, tạo user, chạy script.',
        'Mất nửa ngày, build vẫn lỗi, vì máy bạn đang có PostgreSQL mười lăm cho một dự án khác. Gỡ nó đi thì dự án kia hỏng.',
        'Lên server còn tệ hơn. Bạn ném thư mục publish của .NET lên một server trắng, và nhận lại lỗi: máy chưa cài .NET.',
        'Hai nỗi đau này có tên: máy tôi chạy được, và nhiều dự án tranh nhau một máy. Docker sinh ra để giải quyết đúng hai chuyện đó.',
      ],
    },
    // ---------------------------------------------------------------- 3
    {
      title: 'Đóng gói cá lẫn nước',
      html: `
${head('Phần 1 · Ý tưởng', 'Đóng gói cả “con cá” lẫn “nước”')}
${box(70, 175, 300, 150, '<span class="big">🐟</span><b>Kết quả build</b><small>dotnet publish · npm run build</small>', { in: 0, tone: 'blue' })}
${box(70, 350, 300, 150, '<span class="big">💧</span><b>Runtime + thư viện hệ thống</b><small>.NET runtime, libc, chứng chỉ…</small>', { in: 1, tone: 'teal' })}
${arrow(380, 250, 500, 335, { in: 2 })}
${arrow(380, 425, 500, 345, { in: 2 })}
${box(505, 255, 250, 180, '<span class="big">📦</span><b style="font-size:30px">Image</b><small>cá + nước trong một khối</small>', { in: 2, tone: 'violet' })}
${box(820, 175, 390, 85, '<b>① Nền có sẵn runtime</b><small>mcr.microsoft.com/dotnet/aspnet:10.0</small>', { in: 3, tone: 'muted', hl: '3' })}
${box(820, 275, 390, 70, '<b>② Chép kết quả build vào</b>', { in: 4, tone: 'muted', hl: '4' })}
${box(820, 360, 390, 70, '<b>③ Ghi lệnh khởi động</b>', { in: 4, tone: 'muted', hl: '4' })}
${arrow(630, 440, 300, 560, { in: 5, bend: -30 })}
${arrow(630, 440, 630, 560, { in: 5 })}
${arrow(630, 440, 960, 560, { in: 5, bend: 30 })}
${box(190, 565, 220, 90, '💻 Laptop ✅', { in: 5, tone: 'blue' })}
${box(520, 565, 220, 90, '⚙️ Máy CI ✅', { in: 5, tone: 'blue' })}
${box(850, 565, 220, 90, '🖥️ VPS ✅', { in: 5, tone: 'blue' })}`,
      say: [
        'Khi build một ứng dụng .NET hay React, bạn nhận được một thư mục kết quả.',
        'Thư mục đó giống một con cá vừa vớt khỏi ao: phải có nước, tức là runtime và các thư viện hệ thống, thì nó mới sống được.',
        'Ý tưởng của Docker là đóng gói cả cá lẫn nước vào chung một khối. Khối đó gọi là image.',
        'Cách làm gồm ba bước. Bước một: lấy một môi trường nền có sẵn runtime, ví dụ image aspnet mười chấm không của Microsoft.',
        'Bước hai: chép kết quả build của bạn vào. Bước ba: ghi lại lệnh khởi động.',
        'Mang khối đó sang bất kỳ máy nào có Docker Engine, dù là laptop, máy chạy CI hay VPS, nó đều chạy theo cùng một cách.',
      ],
    },
    // ---------------------------------------------------------------- 4
    {
      title: 'Bốn khái niệm',
      html: `
${head('Phần 2', 'Bốn khái niệm cốt lõi')}
${box(60, 190, 330, 190, '<span class="big">📜</span><b style="font-size:28px">Dockerfile</b><small>Tờ công thức: lấy nền gì, chép gì, chạy lệnh gì</small>', { in: 1, tone: 'violet', hl: '1' })}
${arrow(395, 285, 470, 285, { in: 2 })}
${box(475, 190, 330, 190, '<span class="big">📦</span><b style="font-size:28px">Image</b><small>Bản đóng gói bất biến, chia sẻ được</small>', { in: 2, tone: 'blue', hl: '2' })}
${arrow(810, 285, 885, 285, { in: 3, label: 'chạy' })}
${box(890, 190, 330, 190, '<span class="big">▶️</span><b style="font-size:28px">Container</b><small>Một lần <i>chạy</i> image</small>', { in: 3, tone: 'teal', hl: '3' })}
${arrow(1055, 385, 1055, 470, { in: 4, label: 'gắn vào', labelDy: 0 })}
${box(890, 475, 330, 170, '<span class="big">🗄️</span><b style="font-size:28px">Volume</b><small>Dữ liệu sống lâu hơn container</small>', { in: 4, tone: 'amber', hl: '4' })}
${text(60, 400, 'Ondo-Shop: <code>deploy/Dockerfile</code>', { in: 1, size: 19, tone: 'muted', w: 330 })}
${text(475, 400, 'Ondo-Shop: <code>ondo-shop-api:v1</code>', { in: 2, size: 19, tone: 'muted', w: 330 })}
${text(60, 520, 'Container <code>api</code> đang nghe cổng <code>8080</code> →', { in: 3, size: 21, w: 780, align: 'right' })}
${text(60, 580, 'Volume <code>pgdata</code> giữ dữ liệu PostgreSQL →', { in: 4, size: 21, w: 780, align: 'right' })}`,
      say: [
        'Giờ ta đặt tên cho từng thứ. Có bốn khái niệm cốt lõi.',
        'Thứ nhất, Dockerfile: tờ công thức, ghi lấy nền gì, chép gì, chạy lệnh gì. Trong Ondo-Shop, đó là file Dockerfile nằm trong thư mục deploy.',
        'Thứ hai, image: bản đóng gói được tạo ra từ công thức. Image bất biến và chia sẻ được, ví dụ image ondo shop api, phiên bản v một.',
        'Thứ ba, container: một lần chạy image. Container api của Ondo-Shop đang nghe cổng tám không tám không.',
        'Và thứ tư, volume: kho dữ liệu nằm ngoài container, sống lâu hơn container. Dữ liệu PostgreSQL của Ondo-Shop nằm trong volume tên là pgdata.',
      ],
    },
    // ---------------------------------------------------------------- 5
    {
      title: 'Class và object',
      html: `
${head('Phần 2', 'Image giống class, container giống object')}
${box(80, 175, 520, 90, '<code>class Product</code>&nbsp;→&nbsp;<code>new Product()</code>', { in: 0, tone: 'muted' })}
${box(680, 175, 520, 90, '<b style="font-size:24px">image</b>&nbsp;&nbsp;→&nbsp;&nbsp;<b style="font-size:24px">container</b>', { in: 0, tone: 'violet' })}
${box(470, 320, 340, 110, '<span class="big">📦</span><b>postgres:17</b><small>một image</small>', { in: 1, tone: 'blue' })}
${arrow(560, 435, 330, 490, { in: 2 })}
${arrow(720, 435, 950, 490, { in: 2 })}
${box(130, 495, 400, 115, '<b>▶️ container: Ondo-Shop</b><small>cổng 5432 · volume <code>ondo_pgdata</code></small>', { in: 2, tone: 'teal' })}
${box(750, 495, 400, 115, '<b>▶️ container: dự án khác</b><small>cổng 5433 · volume <code>other_pgdata</code></small>', { in: 2, tone: 'teal' })}
${pill(400, 635, '✅ Không còn tranh nhau một bản PostgreSQL', { in: 3, tone: 'green' })}`,
      say: [
        'Nếu bạn quen lập trình hướng đối tượng, hãy nhớ thế này: image giống class, còn container giống object được tạo ra từ class đó.',
        'Từ một image postgres mười bảy, bạn có thể chạy nhiều container.',
        'Một container cho Ondo-Shop, một container cho dự án khác. Mỗi cái một cổng, một volume riêng.',
        'Hai dự án không còn phải tranh nhau một bản PostgreSQL cài thẳng lên máy nữa. Nỗi đau thứ hai đã được giải quyết.',
      ],
    },
    // ---------------------------------------------------------------- 6
    {
      title: 'Image tĩnh, container chạy',
      html: `
${head('Phần 2', 'Có image rồi, container để làm gì?')}
${text(70, 165, 'Image là thứ được <b>chép đi</b>. Container là thứ <b>đang chạy</b>.', { in: 1, size: 28, tone: 'teal' })}
${text(70, 215, 'Image tự nó: không nghe cổng, không nhận request, không tốn CPU (như file .dll nằm im).', { in: 2, size: 20, tone: 'muted' })}
${text(70, 270, '🔒 Image <code>ondo-shop-api</code> (chỉ đọc)', { in: 3, size: 21 })}
${box(70, 310, 380, 70, 'lớp: <b>MySystem.API.dll</b>', { in: 3, tone: 'violet' })}
${box(70, 385, 380, 70, 'lớp: <b>runtime ASP.NET</b>', { in: 3, tone: 'blue' })}
${box(70, 460, 380, 70, 'lớp: <b>hệ điều hành gọn</b>', { in: 3, tone: 'muted' })}
${arrow(455, 420, 700, 360, { in: 4, label: 'dùng chung, không chép' })}
${arrow(455, 420, 700, 560, { in: 5, label: 'dùng chung, không chép', labelDy: 22 })}
${box(705, 290, 400, 150, '', { in: 4, tone: 'teal', center: false, hl: '6' })}
${text(725, 300, '▶️ container <b>api</b>', { in: 4, size: 22 })}
${box(725, 340, 360, 50, '✏️ lớp ghi riêng (mỏng)', { in: 4, tone: 'amber' })}
${text(725, 400, '+ các lớp chỉ đọc của image', { in: 4, size: 17, tone: 'muted' })}
${box(705, 490, 400, 150, '', { in: 5, tone: 'teal', center: false })}
${text(725, 500, '▶️ container <b>migrate</b>', { in: 5, size: 22 })}
${box(725, 540, 360, 50, '✏️ lớp ghi riêng (mỏng)', { in: 5, tone: 'amber' })}
${text(725, 600, '+ các lớp chỉ đọc của image', { in: 5, size: 17, tone: 'muted' })}
${box(1140, 320, 110, 90, '🌐<small>khách</small>', { in: 6, tone: 'blue' })}
${arrow(1138, 365, 1110, 365, { in: 6, tone: 'teal' })}
${packet([[1140, 365], [1108, 365]], { in: 6, tone: 'teal', dur: 1.2 })}
${text(1120, 420, 'request → container,<br>không bao giờ → image', { in: 6, size: 15, tone: 'teal', w: 150, align: 'center' })}`,
      say: [
        'Đến đây, nhiều người hỏi: có image rồi, cần container làm gì nữa?',
        'Câu trả lời ngắn gọn: image là thứ được chép đi, còn container là thứ đang chạy.',
        'Image là một gói tĩnh. Tự nó không nghe cổng nào, không nhận request nào, không tốn CPU, giống như file dll nằm im trong ổ đĩa.',
        'Bên trong, image gồm nhiều lớp chỉ đọc: một hệ điều hành gọn, runtime ASP.NET, rồi tới code của bạn. Build xong thì nó không đổi nữa.',
        'Khi chạy image, Docker tạo ra container: dùng nguyên các lớp đó, và đặt lên trên một lớp ghi mỏng của riêng nó. Mọi file mà container tạo hay sửa đều nằm ở lớp ghi này.',
        'Container không chép image, mà dùng chung các lớp. Vì vậy, tạo thêm container rất rẻ. Ondo-Shop tận dụng đúng điều này: api và migrate chạy từ cùng một image, mỗi container làm một việc.',
        'Và khi khách vào shop, request đi tới container api, chứ không bao giờ đi tới image.',
      ],
    },
    // ---------------------------------------------------------------- 7
    {
      title: 'Ba tình huống',
      html: `
${head('Phần 2 · Thử dự đoán', 'Build xong v2, shop chạy bản nào?')}
${box(70, 180, 260, 110, '<span class="big">📦</span><b>image v1</b>', { in: 0, tone: 'blue' })}
${arrow(335, 235, 470, 235, { in: 0, label: 'đã tạo' })}
${box(475, 170, 330, 130, '<b>▶️ container api</b><small>đang chạy: <b data-out="2" class="sw">v1</b><b data-in="2" class="sw t-green">v2</b></small>', { in: 0, tone: 'teal', hl: '1' })}
${box(70, 320, 260, 110, '<span class="big">📦</span><b>image v2</b><small>vừa build xong</small>', { in: 0, tone: 'violet' })}
${arrow(335, 375, 470, 280, { in: 2, label: 'tạo lại container', labelDy: 30, tone: 'green' })}
${text(860, 190, 'Build <b>chỉ</b> tạo image mới.<br>Container đang chạy <b>không tự đổi</b>.', { in: 1, size: 24, w: 360 })}
${text(860, 300, 'Muốn chạy v2 → tạo container mới từ v2 (Bài 3).', { in: 2, size: 20, tone: 'green', w: 360 })}
${box(70, 470, 540, 190, '<b>🗑️ Xóa container db, tạo lại, KHÔNG có volume</b><small>Dữ liệu nằm trong lớp ghi → mất theo container ❌</small>', { in: 3, tone: 'red' })}
${box(670, 470, 540, 190, '<b>🚚 Deploy lên VPS</b><small>Chỉ chuyển <b>image</b> qua registry GHCR.<br>Container được tạo <b>tại chỗ</b> trên VPS.</small>', { in: 4, tone: 'blue' })}`,
      say: [
        { t: 'Thử dự đoán nhé. Container api đang chạy từ image v một. Bạn vừa build xong image v hai. Vậy shop đang chạy phiên bản nào?', pause: 'Tự trả lời trước khi xem tiếp: shop đang chạy v1 hay v2? Vì sao?' },
        'Đáp án: shop vẫn chạy v một. Build chỉ tạo ra image mới. Container đang chạy được tạo từ v một, và nó không tự đổi.',
        'Muốn dùng v hai, bạn phải tạo một container mới từ image v hai. Bài ba sẽ dạy lệnh để làm việc đó.',
        'Tình huống thứ hai: xóa container database rồi tạo lại, mà không có volume. Dữ liệu mất sạch, vì nó nằm trong lớp ghi, bị xóa cùng container.',
        'Tình huống thứ ba: khi deploy lên VPS, bạn chỉ chuyển image, thông qua registry GHCR. Container luôn được sinh ra tại chỗ, ngay trên VPS.',
      ],
    },
    // ---------------------------------------------------------------- 8
    {
      title: 'Không phải máy ảo',
      html: `
${head('Phần 3 · Hiểu cho đúng', 'Container không phải máy ảo')}
${text(70, 165, 'Máy ảo', { in: 1, size: 26, style: 'font-weight:800' })}
${box(70, 210, 240, 200, '<b>VM 1</b><small>App</small><small>Hệ điều hành đầy đủ</small><small class="t-red">Kernel riêng</small>', { in: 1, tone: 'muted' })}
${box(330, 210, 240, 200, '<b>VM 2</b><small>App</small><small>Hệ điều hành đầy đủ</small><small class="t-red">Kernel riêng</small>', { in: 1, tone: 'muted' })}
${box(70, 425, 500, 60, 'Hypervisor', { in: 1, tone: 'muted' })}
${box(70, 495, 500, 60, 'Phần cứng', { in: 1, tone: 'muted' })}
${text(710, 165, 'Container', { in: 2, size: 26, style: 'font-weight:800' })}
${box(710, 300, 150, 110, '<b>api</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(880, 300, 150, 110, '<b>db</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(1050, 300, 150, 110, '<b>web</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(710, 425, 490, 60, '<b>Kernel Linux của host: dùng chung</b>', { in: 2, tone: 'green', hl: '2' })}
${box(710, 495, 490, 60, 'Phần cứng', { in: 2, tone: 'muted' })}
${text(70, 585, '⚠️ Vẫn chia CPU, RAM, kernel. Mount nhầm hay quyền đặc biệt vẫn ảnh hưởng host.', { in: 3, size: 21, tone: 'amber' })}
${text(70, 630, '⚠️ Kiến trúc CPU (amd64 / arm64), cấu hình, secret, mạng vẫn có thể khác. Docker <b>giảm</b> khác biệt, không xóa hết.', { in: 4, size: 21, tone: 'amber', w: 1140 })}`,
      say: [
        'Bây giờ sửa vài cách hiểu sai. Cách hiểu đầu tiên: container là một máy ảo nhẹ, còn image là một hệ điều hành Linux thu nhỏ.',
        'Máy ảo boot một kernel riêng cho từng máy, và mỗi máy ảo mang theo cả một hệ điều hành đầy đủ.',
        'Container thì khác. Container Linux là một tiến trình bình thường được cô lập, dùng chung kernel của máy host. Không có kernel nào được boot thêm.',
        'Cô lập, nhưng không tuyệt đối: các container vẫn chia nhau CPU, RAM và kernel. Mount nhầm thư mục, hay cấp quyền đặc biệt, vẫn có thể ảnh hưởng tới máy host.',
        'Và chạy được ở máy này không có nghĩa là chạy được ở mọi máy. Kiến trúc CPU, cấu hình, secret và mạng vẫn có thể khác nhau. Docker giảm khác biệt, chứ không xóa hết.',
      ],
    },
    // ---------------------------------------------------------------- 9
    {
      title: 'Thí nghiệm restart',
      html: `
${head('Phần 3 · Thí nghiệm', 'Restart khác với tạo lại container')}
${term(50, 160, 700, 500, [
  { cmd: 'docker run -d --name life-proof alpine:3.22 sleep 3600', in: 1 },
  { cmd: "docker exec life-proof sh -c 'echo retained &gt; /tmp/proof'", in: 1 },
  { cmd: 'docker restart life-proof', in: 2 },
  { cmd: 'docker exec life-proof cat /tmp/proof', in: 2 },
  { out: 'retained', in: 3, tone: 'green' },
  { cmd: 'docker rm -f life-proof', in: 4 },
  { cmd: 'docker run -d --name life-proof alpine:3.22 sleep 3600', in: 4 },
  { cmd: 'docker exec life-proof cat /tmp/proof', in: 4 },
  { out: "cat: can't open '/tmp/proof': No such file or directory", in: 5, tone: 'red' },
])}
${box(800, 170, 420, 200, '', { in: 1, tone: 'teal', center: false, cls: '4:gone' })}
${text(820, 180, '▶️ container #1', { in: 1, size: 22 })}
${pill(1060, 182, '🔄 restart', { in: 2, out: 4, tone: 'blue' })}
${box(820, 225, 380, 70, '✏️ lớp ghi: 📄 /tmp/proof', { in: 1, tone: 'amber', cls: '4:gone' })}
${text(820, 310, 'lớp chỉ đọc: alpine:3.22', { in: 1, size: 17, tone: 'muted' })}
${box(800, 420, 420, 200, '', { in: 4, tone: 'teal', center: false })}
${text(820, 430, '▶️ container #2 (mới)', { in: 4, size: 22 })}
${box(820, 475, 380, 70, '✏️ lớp ghi: <i>trống</i>', { in: 4, tone: 'muted' })}
${text(820, 560, 'lớp chỉ đọc: alpine:3.22', { in: 4, size: 17, tone: 'muted' })}
${text(800, 640, 'Restart giữ lớp ghi · Xóa container thì mất', { in: 6, size: 22, tone: 'teal', style: 'font-weight:700' })}`,
      say: [
        'Cách hiểu sai thứ hai, và khá nguy hiểm: dữ liệu trong container mất sau mỗi lần restart. Ta kiểm chứng bằng một thí nghiệm.',
        'Chạy một container alpine tên là life proof, rồi ghi chữ retained vào một file trong thư mục tmp. File này nằm ở lớp ghi của container.',
        { t: 'Bây giờ restart container, rồi đọc lại file đó. Theo bạn, file còn hay mất?', pause: 'Ghi dự đoán: sau docker restart, lệnh cat in ra gì?' },
        'File vẫn còn. Lệnh cat in ra chữ retained. Restart vẫn dùng đúng container cũ, nên lớp ghi được giữ nguyên.',
        { t: 'Tiếp theo, xóa hẳn container, rồi tạo một container mới cùng tên, từ cùng image. Đọc file lần nữa thì sao?', pause: 'Ghi dự đoán: container mới có file /tmp/proof không?' },
        'Lần này báo không có file. Container mới được tạo từ image sạch, với một lớp ghi mới tinh.',
        'Ghi nhớ: restart giữ lớp ghi, xóa container thì mất. Mà deploy phiên bản mới chính là tạo container mới. Nên ảnh sản phẩm được upload vào trong container cũ sẽ biến mất sau lần deploy đầu tiên, nếu nó không nằm trong volume.',
        'Một cách hiểu sai cuối cùng: trong image không có file mã nguồn thì code an toàn. Không đúng. File dll của .NET vẫn dịch ngược được. Đừng bao giờ dựa vào image để giấu bí mật.',
      ],
    },
    // ---------------------------------------------------------------- 10
    {
      title: 'CLI và Engine',
      html: `
${head('Phần 4', 'Docker chạy ở đâu, ai điều khiển?')}
${box(70, 170, 330, 90, '⌨️ <b>Docker CLI</b><small>lệnh <code>docker …</code> bạn gõ</small>', { in: 1, tone: 'blue' })}
${arrow(405, 215, 560, 215, { in: 1, label: 'gửi yêu cầu' })}
${box(565, 170, 360, 90, '⚙️ <b>Docker Engine</b><small>chạy image, container, network, volume</small>', { in: 1, tone: 'teal' })}
${text(70, 300, 'Windows', { in: 2, size: 22, tone: 'muted', style: 'font-weight:800' })}
${box(70, 335, 200, 80, 'PowerShell', { in: 2, tone: 'muted' })}
${arrow(272, 375, 315, 375, { in: 2 })}
${box(318, 335, 200, 80, 'Docker CLI', { in: 2, tone: 'blue' })}
${arrow(520, 375, 563, 375, { in: 2 })}
${box(566, 335, 330, 80, '<b>Docker Desktop</b><small>Engine trong WSL 2</small>', { in: 2, tone: 'teal' })}
${arrow(898, 375, 941, 375, { in: 2 })}
${box(944, 335, 260, 80, 'container Linux', { in: 2, tone: 'violet' })}
${text(70, 440, 'VPS', { in: 3, size: 22, tone: 'muted', style: 'font-weight:800' })}
${box(70, 475, 200, 80, 'SSH shell', { in: 3, tone: 'muted' })}
${arrow(272, 515, 315, 515, { in: 3 })}
${box(318, 475, 200, 80, 'Docker CLI', { in: 3, tone: 'blue' })}
${arrow(520, 515, 563, 515, { in: 3 })}
${box(566, 475, 330, 80, '<b>Docker Engine</b><small>trên Ubuntu · không cần Desktop</small>', { in: 3, tone: 'teal' })}
${arrow(898, 515, 941, 515, { in: 3 })}
${box(944, 475, 260, 80, 'container', { in: 3, tone: 'violet' })}
${term(960, 150, 260, 150, [
  { cmd: 'docker version', in: 4, prompt: '&gt;' },
  { out: 'Client: 29.x ✓', in: 4, tone: 'green' },
  { out: 'Server: error ✗', in: 4, tone: 'red' },
], { in: 4, title: 'chẩn đoán' })}
${text(70, 600, '“Client có, Server lỗi” = Engine chưa chạy (thường là chưa mở Docker Desktop).', { in: 4, size: 22, tone: 'amber' })}`,
      say: [
        'Tiếp theo: Docker chạy ở đâu, và ai thực sự điều khiển?',
        'Lệnh docker mà bạn gõ chỉ là Docker CLI, một chương trình gửi yêu cầu. Thứ thực sự chạy image, container, network và volume là Docker Engine.',
        'Trên Windows, đường đi là: PowerShell gọi Docker CLI, CLI gửi yêu cầu tới Docker Desktop, nơi Engine chạy bên trong WSL hai, và Engine chạy các container Linux.',
        'Trên VPS thì gọn hơn: bạn SSH vào, gõ lệnh, Docker CLI gửi tới Docker Engine chạy thẳng trên Ubuntu. VPS không cần Docker Desktop, chỉ cần Engine và plugin Compose.',
        'Một mẹo chẩn đoán: lệnh docker version có hai phần, Client và Server. Nếu Client có, còn Server báo lỗi kết nối, nghĩa là Engine chưa chạy. Trên Windows, thường là do bạn chưa mở Docker Desktop.',
      ],
    },
    // ---------------------------------------------------------------- 11
    {
      title: 'Quyền Docker ≈ root',
      html: `
${head('Phần 4 · Bảo mật', 'Quyền điều khiển Docker gần như quyền root')}
${box(70, 230, 260, 130, '<span class="big">👤</span><b>user trong nhóm docker</b>', { in: 1, tone: 'blue' })}
${arrow(335, 295, 460, 295, { in: 1, label: 'ra lệnh' })}
${text(335, 375, '<code>docker run -v /:/host …</code>', { in: 1, size: 20, w: 430, align: 'center' })}
${box(465, 230, 300, 130, '<span class="big">⚙️</span><b>Docker Engine</b><small>chạy bằng root</small>', { in: 1, tone: 'teal' })}
${arrow(770, 295, 895, 295, { in: 1, label: 'mount cả ổ đĩa' })}
${box(900, 230, 310, 130, '<span class="big">🔓</span><b>Toàn bộ máy host</b><small>đọc, sửa mọi file</small>', { in: 1, tone: 'red' })}
${box(170, 450, 940, 140, '⚠️ <b>Thêm user vào nhóm <code>docker</code> ≈ cấp quyền root.</b><small>Không phải “quyền nhỏ cho tiện”. Chỉ cấp khi có lý do rõ ràng.</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Một cảnh báo quan trọng về bảo mật.',
        'Ai điều khiển được Docker Engine thì có thể chạy một container, mount toàn bộ ổ đĩa của máy host vào bên trong, rồi sửa bất cứ file nào.',
        'Vì vậy, thêm một user vào nhóm docker gần như tương đương với cấp quyền root. Đừng coi nhóm docker là một quyền nhỏ cho tiện. Chỉ cấp khi có lý do rõ ràng.',
      ],
    },
    // ---------------------------------------------------------------- 12
    {
      title: 'Làm được / không làm được',
      html: `
${head('Phần 5', 'Docker làm được gì, không làm được gì')}
${text(70, 170, '✅ Làm được', { in: 0, size: 28, tone: 'green', style: 'font-weight:800' })}
${bullets(70, 220, 560, [
  [1, 'Môi trường định nghĩa một lần, chạy giống nhau ở dev, CI, VPS'],
  [1, 'Nhiều dự án trên một máy không xung đột phiên bản'],
  [2, 'Người mới chạy dự án bằng <code>docker compose up</code>'],
  [2, 'Tự khởi động lại khi tiến trình chết (restart policy)'],
], { size: 23 })}
${text(690, 170, '❌ Không tự làm', { in: 3, size: 28, tone: 'red', style: 'font-weight:800' })}
${bullets(690, 220, 540, [
  [3, '<b>Không tự backup.</b> Volume không phải backup'],
  [4, '<b>Không tự có HTTPS.</b> Cần reverse proxy + chứng chỉ (Chặng 2)'],
  [4, '<b>Không tự sửa</b> lỗi cấu hình hay lỗi nghiệp vụ'],
], { size: 23, tone: 'red' })}`,
      say: [
        'Tổng kết lại, Docker làm được gì?',
        'Môi trường được định nghĩa một lần, chạy giống nhau ở máy dev, máy CI và VPS. Nhiều dự án trên cùng một máy không còn xung đột phiên bản.',
        'Người mới chạy dự án bằng một lệnh docker compose up, thay vì đọc mười trang hướng dẫn. Và khi tiến trình chết, Docker tự khởi động lại, nhờ restart policy.',
        'Nhưng có ba việc Docker không tự làm. Thứ nhất, nó không tự backup dữ liệu. Volume không phải là backup.',
        'Thứ hai, không tự có HTTPS: bạn cần reverse proxy và chứng chỉ, sẽ học ở chặng hai. Và thứ ba, Docker không tự sửa lỗi cấu hình hay lỗi nghiệp vụ của bạn.',
      ],
    },
    // ---------------------------------------------------------------- 13
    {
      title: 'Tóm tắt',
      html: `
${head('Tóm tắt nhớ nhanh', 'Mang theo 5 ý này')}
${bullets(70, 175, 1140, [
  [1, '<b>Dockerfile</b> = công thức · <b>Image</b> = bản đóng gói bất biến · <b>Container</b> = một lần chạy image · <b>Volume</b> = dữ liệu sống lâu hơn container'],
  [2, 'Image được <b>chép đi</b>, container <b>chạy tại chỗ</b>. Một image → nhiều container, mỗi cái một lớp ghi riêng'],
  [3, 'Container dùng <b>chung kernel</b> host, không phải máy ảo. <b>Restart giữ</b> lớp ghi, <b>xóa thì mất</b>'],
  [4, '<b>CLI ≠ Engine</b>. Quyền điều khiển Docker <b>≈ root</b>'],
], { size: 25 })}
${box(70, 560, 1140, 100, '👉 <b>Việc tiếp theo:</b> làm 6 câu Kiểm tra nhanh bên dưới · tự chạy lại thí nghiệm restart · rồi sang <b>Bài 1: Dockerfile nhiều giai đoạn</b>', { in: 5, tone: 'teal' })}`,
      say: [
        'Cùng tóm tắt bài hôm nay.',
        'Dockerfile là công thức. Image là bản đóng gói bất biến. Container là một lần chạy image. Volume là dữ liệu sống lâu hơn container.',
        'Image được chép đi, container chạy tại chỗ. Một image chạy được nhiều container, mỗi container có lớp ghi riêng.',
        'Container dùng chung kernel với host, không phải máy ảo. Restart giữ lớp ghi, còn xóa container thì mất.',
        'Docker CLI khác Docker Engine. Và quyền điều khiển Docker gần như quyền root.',
        'Bây giờ, hãy kéo xuống làm sáu câu kiểm tra nhanh ngay bên dưới, rồi mở Docker Desktop và tự chạy lại thí nghiệm restart. Hẹn gặp bạn ở bài một: Dockerfile nhiều giai đoạn cho ASP.NET Core.',
      ],
    },
  ],
};
