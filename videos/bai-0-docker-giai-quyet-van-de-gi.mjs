// Video bài giảng: Bài 0 - Docker giải quyết vấn đề gì
// Giọng giảng viên: xưng "mình", gọi "bạn"; giải thích bằng ví dụ đời thường, không đọc lại bài.
// Bao gồm khái niệm: Image, Container, Dockerfile, Volume, Bind mount (+ giới thiệu Registry, Tag/digest, Layer cache).
// Mỗi cảnh: title (tên chương), html (hình), say (câu thứ k = nhịp k). { t, s?, pause? }: s = cách đọc khác phụ đề.
import { head, box, text, icon, arrow, packet, term, bullets, pill, table, code, kw } from './lib.mjs';

export default {
  lesson: 'Bài 0 - Docker giải quyết vấn đề gì',
  scenes: [
    // ================================================================ 1
    {
      title: 'Mở đầu',
      html: `
${text(80, 120, 'Chặng 1 · Bài 0', { size: 26, tone: 'teal', style: 'font-weight:800;letter-spacing:.08em' })}
${text(80, 165, 'Docker giải quyết<br>vấn đề gì?', { size: 66, style: 'font-weight:800;line-height:1.08' })}
${text(82, 340, 'Hiểu <b>vì sao</b> trước khi gõ lệnh', { size: 26, tone: 'muted' })}
${box(80, 410, 560, 250, '', { in: 3, tone: 'muted', center: false })}
${text(105, 425, 'Hôm nay bạn sẽ nắm được', { in: 3, size: 22, tone: 'teal', style: 'font-weight:700' })}
${bullets(105, 470, 520, [[3, '<b>Dockerfile · Image · Container · Volume</b>'], [3, 'Docker chạy ở đâu, ai điều khiển'], [3, 'Những hiểu lầm gần như ai cũng dính']], { size: 21 })}
${text(760, 120, 'Lộ trình khóa học', { in: 1, size: 20, tone: 'muted', style: 'font-weight:700' })}
${box(760, 160, 360, 70, '<b>1 · Docker nền tảng</b>', { in: 1, tone: 'teal', hl: '1+' })}
${box(760, 245, 360, 70, '2 · VPS và mạng', { in: 1, tone: 'muted' })}
${box(760, 330, 360, 70, '3 · Sẵn sàng phát hành (CI)', { in: 1, tone: 'muted' })}
${box(760, 415, 360, 70, '4 · Deploy từ registry (CD)', { in: 1, tone: 'muted' })}
${box(760, 500, 360, 70, '5 · Vận hành: backup, rollback', { in: 1, tone: 'muted' })}
${pill(760, 595, '🎯 Đích: shop của bạn chạy HTTPS, tự deploy', { in: 0, tone: 'amber', style: 'font-size:17px' })}
${text(1130, 182, '◀ bạn<br>ở đây', { in: 1, size: 16, tone: 'teal', style: 'font-weight:700' })}`,
      say: [
        'Chào bạn, mình sẽ đồng hành cùng bạn trong suốt khóa học này. Đích đến cuối cùng: tự tay đưa một dự án thật như Ondo-Shop lên mạng, có tên miền, có HTTPS, push code lên là tự deploy.',
        'Con đường đó có năm chặng. Hôm nay mình bắt đầu ở chặng một, viên gạch đầu tiên: Docker.',
        'Nhưng khoan gõ lệnh đã. Bài này mình chỉ muốn bạn trả lời được một câu: Docker sinh ra để làm gì? Hiểu được cái vì sao, thì mấy bài sau học lệnh sẽ nhẹ hơn rất nhiều.',
        'Học xong bài này, bạn sẽ nắm chắc bốn khái niệm: Dockerfile, image, container và volume. Thêm nữa là Docker thật ra chạy ở đâu trên máy bạn, và mấy cái hiểu lầm mà gần như ai mới học cũng dính.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Máy tôi chạy được mà!',
      html: `
${head('Chuyện quen thuộc', '“Máy tôi chạy được mà!”')}
${box(70, 160, 360, 300, '', { in: 0, tone: 'blue', center: false })}
${text(92, 172, '💻 Máy bạn', { in: 0, size: 24, style: 'font-weight:700' })}
${table(92, 215, 320, [['', ''], ['.NET', '10'], ['PostgreSQL', '17 + pgvector'], ['Node', '22']], { in: 0, size: 18 })}
${pill(130, 405, '✅ chạy ngon', { in: 0, tone: 'green', style: 'font-size:18px' })}
${arrow(435, 285, 520, 285, { in: 0, label: 'gửi code' })}
${box(525, 160, 360, 300, '', { in: 0, tone: 'red', center: false })}
${text(547, 172, '💻 Máy đồng nghiệp', { in: 0, size: 24, style: 'font-weight:700' })}
${table(547, 215, 320, [['', ''], ['.NET', '<span class="t-red" style="color:#f87171">8 ✗</span>'], ['PostgreSQL', '<span style="color:#f87171">15 ✗</span>'], ['Node', '<span style="color:#f87171">18 ✗</span>']], { in: 1, size: 18 })}
${pill(585, 405, '❌ lỗi đỏ màn hình', { in: 0, tone: 'red', style: 'font-size:18px' })}
${box(70, 478, 815, 100, '📄 README 10 trang: cài cái này, gỡ cái kia… gỡ PostgreSQL 15 thì <b>dự án khác của đồng nghiệp chết</b>. Mất cả buổi chiều chỉ để chạy được code.', { in: 2, tone: 'amber', style: 'font-size:20px' })}
${box(930, 160, 290, 300, '<span class="big">🖥️</span><b>Server mới thuê</b><small>Ubuntu trắng trơn</small><small style="margin-top:10px">chép <code>publish/</code> lên…</small><small style="color:#f87171;margin-top:6px">❌ You must install .NET</small>', { in: 3, tone: 'muted' })}
${pill(120, 590, '😩 “Máy tôi chạy được mà!”', { in: 4, tone: 'amber', style: 'font-size:23px' })}
${pill(640, 590, '😩 “Mấy dự án giành nhau một máy”', { in: 4, tone: 'amber', style: 'font-size:23px' })}`,
      say: [
        'Bắt đầu bằng một chuyện chắc bạn từng gặp. Bạn viết xong Ondo-Shop, chạy ngon lành trên laptop. Gửi cho bạn cùng nhóm, máy nó báo lỗi đỏ cả màn hình.',
        'Lý do thường lãng xẹt lắm: máy bạn .NET 10, máy nó .NET 8. Bạn dùng PostgreSQL 17 có pgvector, máy nó đang cài bản 15 cho một dự án khác.',
        'Thế là hai đứa ngồi dò từng dòng README, cài cái này, gỡ cái kia. Gỡ PostgreSQL 15 đi thì dự án kia của nó lại chết. Mất cả buổi chiều chỉ để chạy được code.',
        'Lên server còn mệt hơn. Server mới thuê về trắng trơn. Bạn chép thư mục publish lên, chạy thử, nó báo ngay: máy chưa cài .NET.',
        'Hai nỗi khổ này dân lập trình hay gọi vui là: máy tôi chạy được mà! Và: mấy dự án giành nhau một cái máy. Docker sinh ra để dẹp đúng hai chuyện đó.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Bài học từ bến cảng',
      html: `
${head('Ý tưởng gốc', 'Bài học từ bến cảng')}
${icon(1100, 40, '🐳', { size: 90, in: 0 })}
${text(890, 140, 'Docker = công nhân bốc xếp ở cảng', { in: 0, size: 19, tone: 'muted', w: 330, align: 'right' })}
${box(70, 190, 520, 300, '', { in: 1, tone: 'red', center: false })}
${text(92, 202, 'Ngày xưa: hàng đủ kiểu', { in: 1, size: 23, style: 'font-weight:700' })}
${icon(110, 260, '🛢️', { in: 1, size: 56 })}${icon(200, 280, '🌾', { in: 1, size: 50 })}${icon(290, 250, '🍌', { in: 1, size: 56 })}${icon(380, 285, '🪑', { in: 1, size: 52 })}${icon(470, 255, '📺', { in: 1, size: 50 })}
${icon(110, 360, '🧍', { in: 1, size: 54 })}
${text(180, 370, 'Mỗi loại một cách bốc, một cách xếp.<br>Chậm, dễ đổ vỡ.', { in: 1, size: 19, tone: 'muted', w: 390 })}
${arrow(595, 340, 680, 340, { in: 2 })}
${box(685, 190, 525, 300, '', { in: 2, tone: 'teal', center: false })}
${text(707, 202, 'Thùng container tiêu chuẩn', { in: 2, size: 23, style: 'font-weight:700' })}
${box(715, 255, 140, 70, '📦', { in: 2, tone: 'blue' })}${box(870, 255, 140, 70, '📦', { in: 2, tone: 'blue' })}${box(1025, 255, 140, 70, '📦', { in: 2, tone: 'blue' })}
${text(707, 340, 'Bên trong chứa gì cũng được.<br>Bên ngoài cái nào cũng giống cái nào.', { in: 2, size: 19, tone: 'muted', w: 480 })}
${text(707, 420, '🏗️ cẩu nào cũng bốc · 🚚 xe nào cũng chở · 🚢 tàu nào cũng xếp', { in: 3, size: 19, tone: 'green', w: 490 })}
${box(70, 530, 1140, 130, '<b style="font-size:24px">Docker làm y vậy với phần mềm</b><small style="font-size:19px">App .NET, Node hay Python đều đóng vào một khuôn chung → máy nào có Docker là chạy được, không cần biết bên trong là gì.</small>', { in: 4, tone: 'violet' })}`,
      say: [
        'Để hiểu ý tưởng của Docker, mình kể bạn nghe chuyện ở bến cảng. Cái tên Docker nghĩa là công nhân bốc xếp ở cảng đó.',
        'Ngày xưa, hàng lên tàu đủ thứ hình dạng: thùng dầu, bao gạo, nải chuối, bàn ghế, tivi. Mỗi loại một cách bốc, một cách xếp. Vừa chậm vừa dễ đổ vỡ.',
        'Rồi người ta nghĩ ra cái thùng container tiêu chuẩn. Bên trong chứa gì cũng được, nhưng bên ngoài thì cái nào cũng giống cái nào.',
        'Thế là cần cẩu nào cũng bốc được, xe tải nào cũng chở được, tàu nào cũng xếp được. Không ai cần quan tâm bên trong là chuối hay bàn ghế.',
        'Docker làm y như vậy với phần mềm. App của bạn viết bằng .NET, Node hay Python cũng được, cứ đóng vào một khuôn chung. Máy nào có Docker là chạy được, không cần biết bên trong là gì.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Cá và nước',
      html: `
${head('Phần 1', 'Đóng gói cả “con cá” lẫn “nước”')}
${box(70, 165, 330, 200, '<span class="big">🐟</span><b>Kết quả build</b><small>thư mục <code>publish/</code></small><small><code>MySystem.API.dll</code>, <code>*.dll</code>…</small>', { in: 0, tone: 'blue' })}
${box(70, 385, 330, 200, '<span class="big">💧</span><b>“Nước” để cá sống</b><small>.NET runtime</small><small>thư viện hệ thống (libc, ICU…)</small><small>chứng chỉ để gọi HTTPS</small>', { in: 1, tone: 'teal' })}
${box(450, 230, 330, 130, '<b>Cách cũ</b><small>chỉ chép 🐟 lên server,<br>cầu trời server có đúng 💧</small>', { in: 2, tone: 'red' })}
${box(450, 390, 330, 150, '<span class="big">🐟💧📦</span><b>Cách Docker</b><small>bỏ cả cá lẫn nước vào bể,<br>mang nguyên bể đi</small>', { in: 2, tone: 'violet' })}
${text(830, 165, 'Làm ra “bể cá” = <b>image</b>', { in: 3, size: 24, tone: 'violet' })}
${box(830, 215, 380, 100, '<b>① Chọn bể có sẵn nước</b><small>image nền <code>aspnet:10.0</code> của Microsoft (đã có runtime)</small>', { in: 3, tone: 'muted', hl: '3' })}
${box(830, 330, 380, 90, '<b>② Thả cá vào</b><small>chép kết quả build của bạn</small>', { in: 4, tone: 'muted', hl: '4' })}
${box(830, 435, 380, 100, '<b>③ Dán nhãn hướng dẫn</b><small>“mở bể ra thì chạy lệnh này”</small>', { in: 4, tone: 'muted', hl: '4' })}`,
      say: [
        'Vậy cụ thể là đóng gói cái gì? Khi bạn chạy dotnet publish, bạn nhận được một thư mục toàn file dll. Mình hay ví nó như con cá vừa vớt lên.',
        'Cá muốn sống thì cần nước. Mấy file dll đó muốn chạy được thì cần .NET runtime, cần thư viện hệ thống, cần cả chứng chỉ để gọi HTTPS. Mấy thứ đó chính là nước.',
        'Cách cũ là chỉ chép con cá lên server, rồi cầu trời server có sẵn đúng loại nước. Docker thì khác: bỏ cả cá lẫn nước vào chung một cái bể, rồi mang nguyên cái bể đi.',
        'Cái bể đó chính là image. Làm ra nó có ba bước. Một, chọn một cái bể có sẵn nước: ví dụ image aspnet của Microsoft, trong đó cài sẵn runtime rồi.',
        'Hai, thả con cá vào, tức là chép kết quả build của bạn vào. Ba, dán cái nhãn hướng dẫn kiểu: mở bể ra thì chạy lệnh này để khởi động.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Dockerfile: tờ công thức',
      html: `
${head('Khái niệm 1', 'Dockerfile: tờ công thức')}
${code(70, 165, 700, [
  { t: `${kw('FROM')} mcr.microsoft.com/dotnet/aspnet:10.0`, in: 1, hl: '1' },
  { t: `${kw('WORKDIR')} /app`, in: 2, hl: '2' },
  { t: `${kw('COPY')} ./publish .`, in: 2, hl: '2' },
  { t: `${kw('USER')} $APP_UID`, in: 3, hl: '3' },
  { t: `${kw('EXPOSE')} 8080        <span class="c"># chỉ là ghi chú</span>`, in: 4, hl: '4' },
  { t: `${kw('ENTRYPOINT')} [<span class="s">"dotnet"</span>, <span class="s">"MySystem.API.dll"</span>]`, in: 5, hl: '5' },
])}
${box(800, 165, 410, 80, '🪣 chọn bể có sẵn nước (image nền)', { in: 1, tone: 'blue', hl: '1', style: 'font-size:20px' })}
${box(800, 260, 410, 80, '🐟 thả cá vào <code>/app</code>', { in: 2, tone: 'blue', hl: '2', style: 'font-size:20px' })}
${box(800, 355, 410, 80, '🔒 chạy bằng user thường, không phải root', { in: 3, tone: 'green', hl: '3', style: 'font-size:20px' })}
${box(800, 450, 410, 80, '⚠️ KHÔNG tự mở cổng nào cả', { in: 4, tone: 'amber', hl: '4', style: 'font-size:20px' })}
${box(800, 545, 410, 80, '🏷️ nhãn: khởi động thì chạy lệnh này', { in: 5, tone: 'blue', hl: '5', style: 'font-size:20px' })}
${box(70, 470, 700, 155, '<b>💡 Ghi nhớ cho Bài 1</b><small>Mỗi lệnh <code>COPY</code> / <code>RUN</code> tạo ra <b>một lớp</b>. Thứ tự các dòng quyết định Docker có <b>dùng lại lớp cũ</b> (layer cache) hay phải làm lại → build nhanh hay chậm.</small>', { in: 6, tone: 'violet' })}`,
      say: [
        'Ba bước vừa rồi, bạn không làm bằng tay. Bạn viết nó ra một file văn bản tên là Dockerfile. Nó giống tờ công thức nấu ăn: lấy nguyên liệu gì, làm bước nào trước, bước nào sau.',
        'Dòng FROM là chọn cái bể có sẵn nước, tức là image nền.',
        'WORKDIR là chọn thư mục làm việc bên trong. COPY là thả cá vào: chép kết quả publish vào thư mục đó.',
        'Dòng USER bảo app chạy bằng một tài khoản thường, không phải root. Ondo-Shop làm vậy để lỡ app có lỗ hổng, kẻ xấu cũng không có toàn quyền.',
        { t: 'EXPOSE 8080 thì bạn để ý nha: nó chỉ là ghi chú cho người đọc biết app nghe cổng nào. Nó không tự mở cổng gì hết. Chỗ này nhiều người hiểu nhầm lắm.', s: 'EXPOSE tám không tám không thì bạn để ý nha: nó chỉ là ghi chú cho người đọc biết app nghe cổng nào. Nó không tự mở cổng gì hết. Chỗ này nhiều người hiểu nhầm lắm.' },
        'Cuối cùng, ENTRYPOINT là cái nhãn hướng dẫn: khởi động thì chạy dotnet với file dll này.',
        'Một chi tiết để dành cho bài sau: mỗi lệnh COPY hay RUN tạo ra một lớp. Thứ tự các dòng quyết định Docker có dùng lại được lớp cũ hay không, nên build nhanh hay chậm là do đây. Bài 1 mình sẽ đào sâu chỗ này.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Build ra image, cất vào kho',
      html: `
${head('Khái niệm 2', 'docker build → image → registry')}
${box(70, 175, 230, 110, '📜 <b>Dockerfile</b>', { in: 0, tone: 'violet' })}
${box(70, 300, 230, 110, '📁 <b>publish/</b>', { in: 0, tone: 'blue' })}
${arrow(305, 290, 420, 290, { in: 0, label: 'docker build' })}
${text(430, 160, '📦 image <code>ondo-shop-api:v1</code>', { in: 1, size: 21 })}
${box(430, 200, 330, 62, 'lớp: <b>MySystem.API.dll</b>', { in: 1, tone: 'violet' })}
${box(430, 268, 330, 62, 'lớp: <b>runtime ASP.NET</b>', { in: 1, tone: 'blue' })}
${box(430, 336, 330, 62, 'lớp: <b>hệ điều hành gọn</b>', { in: 1, tone: 'muted' })}
${pill(470, 412, '🔒 chỉ đọc · build xong là đóng băng', { in: 1, tone: 'muted', style: 'font-size:17px' })}
${arrow(765, 300, 880, 300, { in: 2, label: 'docker push' })}
${box(885, 200, 325, 200, '<span class="big">🏬</span><b>Registry (GHCR)</b><small>kho chứa image</small><small>giống NuGet / npm, nhưng cho image</small>', { in: 2, tone: 'teal' })}
${box(70, 480, 560, 170, '<b>🏷️ Tag</b> <code>:v1</code><small>Như <b>tên gọi ở nhà</b>: dễ nhớ, nhưng có thể bị gán lại cho image khác.</small>', { in: 3, tone: 'amber' })}
${box(650, 480, 560, 170, '<b>🪪 Digest</b> <code>@sha256:9f…</code><small>Như <b>số căn cước</b>: tính từ nội dung, không đổi, không trùng. Deploy thật sẽ dùng cái này.</small>', { in: 4, tone: 'green' })}`,
      say: [
        'Có công thức rồi, bạn chạy lệnh docker build. Docker đọc từng dòng, làm từng bước, và cho ra một image.',
        'Image này gồm nhiều lớp chồng lên nhau: lớp hệ điều hành gọn nhẹ, lớp runtime, rồi lớp code của bạn trên cùng. Và nó chỉ đọc: build xong là đóng băng, không ai sửa được nữa.',
        'Image nằm ngay trên máy bạn. Muốn mang sang máy khác, bạn đẩy nó lên một cái kho gọi là registry. Hiểu đơn giản là giống NuGet hay npm, nhưng chứa image. Khóa này mình dùng GHCR của GitHub.',
        { t: 'Mỗi image có tên để gọi. Phần sau dấu hai chấm là tag, ví dụ v1. Tag giống tên gọi ở nhà: dễ nhớ, nhưng ai có quyền cũng có thể gán lại cho một image khác.', s: 'Mỗi image có tên để gọi. Phần sau dấu hai chấm là tag, ví dụ vê một. Tag giống tên gọi ở nhà: dễ nhớ, nhưng ai có quyền cũng có thể gán lại cho một image khác.' },
        'Còn digest là một chuỗi mã băm dài, tính từ chính nội dung image. Nó giống số căn cước: không đổi, không trùng. Về sau khi deploy thật, mình sẽ dùng digest để chắc chắn server chạy đúng cái bản đã được kiểm tra.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Trong image có gì?',
      html: `
${head('Khái niệm 2 · soi bên trong', 'Image ondo-shop-api chứa gì?')}
${text(70, 160, '✅ Có', { in: 1, size: 28, tone: 'green', style: 'font-weight:800' })}
${bullets(70, 210, 540, [[1, 'Runtime ASP.NET Core'], [1, '<code>MySystem.API.dll</code> đã publish'], [1, 'Thư viện hệ thống'], [1, 'Cấu hình mặc định']], { size: 23 })}
${text(670, 160, '❌ Không có', { in: 2, size: 28, tone: 'red', style: 'font-weight:800' })}
${bullets(670, 210, 540, [[2, '.NET SDK <small style="color:#94a3b8">(chỉ cần lúc build)</small>'], [2, 'Mã nguồn <code>.cs</code>'], [4, '<b>Dữ liệu database</b>']], { size: 23, tone: 'red' })}
${box(70, 450, 540, 190, '<b>⚠️ Không có .cs ≠ code an toàn</b><small>File .dll vẫn dịch ngược được. <b>Không bao giờ</b> nhét mật khẩu hay khóa bí mật vào image.</small>', { in: 3, tone: 'amber' })}
${box(670, 450, 540, 190, '<b>⚠️ Image không chứa dữ liệu</b><small>Quay về image cũ <b>không</b> lấy lại được đơn hàng đã mất. Dữ liệu nằm ở chỗ khác (volume, backup).</small>', { in: 4, tone: 'red' })}`,
      say: [
        'Giờ mình soi vào bên trong image ondo shop api xem có gì nhé.',
        'Có runtime ASP.NET Core, có file MySystem.API.dll đã publish, có thư viện hệ thống và vài file cấu hình mặc định. Đủ để chạy, không thừa thứ gì.',
        'Không có .NET SDK, vì SDK chỉ cần lúc build. Cũng không có mã nguồn chấm cs.',
        'Nhưng đừng vì vậy mà tưởng code được giấu kín. File dll vẫn dịch ngược ra được. Nên tuyệt đối không nhét mật khẩu hay khóa bí mật vào image.',
        'Và điều này rất quan trọng: image không chứa dữ liệu database. Đơn hàng của khách nằm ở chỗ khác. Nên khi có sự cố, quay về image cũ không lấy lại được dữ liệu đã mất. Bạn nhớ giùm mình câu này, tới chặng năm sẽ cần.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Container: image đang chạy',
      html: `
${head('Khái niệm 3', 'Container: “cái máy” chạy từ bản ghost')}
${box(70, 165, 250, 150, '<span class="big">💿</span><b>File ghost</b><small>nằm im trong USB</small>', { in: 1, tone: 'muted' })}
${arrow(325, 240, 420, 240, { in: 1, label: 'bung ra' })}
${box(425, 165, 250, 150, '<span class="big">🖥️</span><b>Máy đang chạy</b>', { in: 1, tone: 'muted' })}
${text(70, 330, '<b>image</b> ≈ file ghost', { in: 2, size: 22, tone: 'violet' })}
${text(425, 330, '<b>container</b> ≈ máy đang chạy', { in: 2, size: 22, tone: 'teal' })}
${text(70, 375, '😴 Image tự nó: không nghe cổng, không nhận request, không tốn CPU.', { in: 0, size: 19, tone: 'muted', w: 610 })}
${box(720, 160, 490, 480, '', { in: 3, tone: 'teal', center: false })}
${text(742, 172, '▶️ Một container gồm', { in: 3, size: 23, style: 'font-weight:700' })}
${box(745, 225, 440, 70, '③ Cấu hình lúc tạo: biến môi trường · cổng · thư mục gắn vào', { in: 5, tone: 'blue', hl: '5-6', style: 'font-size:18px' })}
${box(745, 310, 440, 70, '② ✏️ Lớp ghi mỏng (tấm kính)', { in: 4, tone: 'amber', hl: '4' })}
${box(745, 395, 440, 190, '① Các lớp của image (chỉ đọc)<small>🖼️ bức tranh gốc, không bị bẩn</small>', { in: 3, tone: 'muted', hl: '3' })}
${box(70, 450, 610, 190, '<b>⚠️ Cấu hình chốt lúc tạo</b><small>Đổi mật khẩu trong biến môi trường rồi <code>restart</code> → container <b>vẫn dùng mật khẩu cũ</b>.<br>Đổi image hay biến môi trường → phải <b>tạo lại</b> container.</small>', { in: 6, tone: 'red' })}`,
      say: [
        'Có image rồi thì sao? Image tự nó không làm gì cả. Nó nằm im như một file: không nghe cổng, không nhận request, không tốn tí CPU nào.',
        'Bạn nào từng cài Win bằng bản ghost sẽ thấy quen: file ghost nằm trong USB thì chẳng làm gì. Phải bung nó ra một cái máy, máy đó mới chạy.',
        'Image giống file ghost. Container giống cái máy đang chạy từ bản ghost đó. Khách vào shop là nói chuyện với container, chứ không bao giờ nói chuyện với image.',
        'Vậy một container gồm những gì? Thứ nhất, các lớp của image, dùng nguyên như cũ, chỉ đọc.',
        'Thứ hai, một lớp ghi mỏng đặt lên trên. Bạn tưởng tượng một tấm kính trong đặt lên bức tranh. Container viết gì, sửa gì, là vẽ lên tấm kính. Bức tranh gốc, tức là image, vẫn sạch nguyên.',
        'Thứ ba, cấu hình được gắn vào lúc tạo container: biến môi trường, cổng mở ra ngoài, thư mục được gắn vào.',
        'Chỗ này hay gây lỗi nè: cấu hình được chốt lúc tạo. Bạn đổi mật khẩu trong biến môi trường rồi bấm restart, container vẫn xài mật khẩu cũ. Muốn đổi image hay đổi biến môi trường, phải tạo lại container.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Một image, nhiều container',
      html: `
${head('Khái niệm 3', 'Một image, nhiều container')}
${box(70, 165, 340, 160, '<span class="big">📦</span><b>image ondo-shop-api</b><small>dùng chung, không chép</small>', { in: 1, tone: 'violet' })}
${arrow(415, 215, 520, 190, { in: 1 })}
${arrow(415, 275, 520, 300, { in: 1 })}
${box(525, 150, 330, 90, '▶️ <b>api</b><small>phục vụ khách, chạy suốt</small>', { in: 1, tone: 'teal' })}
${box(525, 260, 330, 90, '▶️ <b>migrate</b><small>cập nhật cấu trúc DB rồi tắt</small>', { in: 1, tone: 'teal' })}
${box(880, 150, 330, 90, '✏️ tấm kính riêng của api', { in: 2, tone: 'amber', style: 'font-size:19px' })}
${box(880, 260, 330, 90, '✏️ tấm kính riêng của migrate', { in: 2, tone: 'amber', style: 'font-size:19px' })}
${text(880, 360, 'File cái này tạo, cái kia <b>không thấy</b>.', { in: 2, size: 18, tone: 'muted' })}
${box(70, 420, 340, 130, '<span class="big">📦</span><b>postgres:17</b>', { in: 3, tone: 'blue' })}
${arrow(415, 470, 520, 450, { in: 3 })}
${arrow(415, 500, 520, 560, { in: 3 })}
${box(525, 410, 685, 80, '▶️ <b>db Ondo-Shop</b> · cổng 5432 · kho dữ liệu riêng', { in: 3, tone: 'teal', style: 'font-size:20px' })}
${box(525, 520, 685, 80, '▶️ <b>db dự án khác</b> · cổng 5433 · kho dữ liệu riêng', { in: 3, tone: 'teal', style: 'font-size:20px' })}
${pill(70, 625, '✅ Hết cảnh giành nhau một bản PostgreSQL', { in: 4, tone: 'green' })}
${pill(640, 625, '🧠 image = class · container = object', { in: 4, tone: 'violet' })}`,
      say: [
        'Vì container chỉ thêm một tấm kính mỏng chứ không chép cả image, nên tạo thêm container vừa rẻ vừa nhanh.',
        'Ondo-Shop tận dụng đúng điều đó. Cùng một image api, mình chạy hai container: một cái tên api để phục vụ khách, một cái tên migrate chỉ để cập nhật cấu trúc database rồi tắt.',
        'Hai container dùng chung các lớp của image, nhưng mỗi cái có tấm kính riêng. File cái này tạo ra, cái kia không thấy.',
        { t: 'Tương tự, từ một image postgres 17, bạn chạy một container cho Ondo-Shop ở cổng 5432, một container cho dự án khác ở cổng 5433. Mỗi cái một kho dữ liệu riêng.', s: 'Tương tự, từ một image postgres mười bảy, bạn chạy một container cho Ondo-Shop ở cổng năm bốn ba hai, một container cho dự án khác ở cổng năm bốn ba ba. Mỗi cái một kho dữ liệu riêng.' },
        'Vậy là hết cảnh hai dự án giành nhau một bản PostgreSQL, nỗi khổ thứ hai được giải quyết. Nếu bạn quen lập trình hướng đối tượng thì nhớ gọn: image là class, container là object.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Thử đoán: build xong v2',
      html: `
${head('Đến lượt bạn', 'Build xong v2, shop đang chạy bản nào?')}
${box(70, 175, 260, 110, '<span class="big">📦</span><b>image v1</b>', { in: 0, tone: 'blue' })}
${arrow(335, 230, 470, 230, { in: 0, label: 'đã tạo từ' , labelDy: -18 })}
${box(475, 165, 330, 130, '<b>▶️ container api</b><small>đang chạy: <b data-out="2" class="sw">v1</b><b data-in="2" class="sw" style="color:#4ade80">v2 ✓</b></small>', { in: 0, tone: 'teal', hl: '1' })}
${box(70, 320, 260, 110, '<span class="big">📦</span><b>image v2</b><small>vừa build xong</small>', { in: 0, tone: 'violet' })}
${arrow(335, 375, 470, 280, { in: 2, label: 'tạo container mới', labelDy: 34, tone: 'green' })}
${text(850, 175, 'Build <b>chỉ</b> làm ra image mới.<br>Container đang chạy <b>không tự đổi</b>.', { in: 1, size: 24, w: 370 })}
${text(850, 290, '💿 Làm bản ghost mới, máy đang chạy bản cũ đâu có tự đổi!', { in: 1, size: 19, tone: 'muted', w: 370 })}
${box(70, 470, 1140, 170, '<b>🚚 Bản chất của một lần deploy</b><small style="font-size:20px">Không sửa container cũ, mà <b>thay bằng container mới</b>. Thứ được chuyển lên VPS là <b>image</b> (qua registry); container luôn được <b>tạo tại chỗ</b> trên VPS.</small>', { in: 2, tone: 'blue' })}`,
      say: [
        { t: 'Giờ tới lượt bạn. Container api đang chạy từ image v1. Bạn sửa code, build ra image v2. Hỏi nhanh: lúc này shop đang chạy bản nào?', s: 'Giờ tới lượt bạn. Container api đang chạy từ image vê một. Bạn sửa code, build ra image vê hai. Hỏi nhanh: lúc này shop đang chạy bản nào?', pause: 'Shop đang chạy v1 hay v2? Tự trả lời trước khi xem tiếp.' },
        { t: 'Vẫn là v1 nhé. Build chỉ làm ra một image mới, nó không đụng gì tới container đang chạy. Giống như bạn làm ra bản ghost mới, mấy cái máy đang chạy bản ghost cũ đâu có tự đổi.', s: 'Vẫn là vê một nhé. Build chỉ làm ra một image mới, nó không đụng gì tới container đang chạy. Giống như bạn làm ra bản ghost mới, mấy cái máy đang chạy bản ghost cũ đâu có tự đổi.' },
        { t: 'Muốn shop lên v2, bạn phải tạo một container mới từ image v2, rồi bỏ container cũ. Đây chính là bản chất của một lần deploy: không sửa container cũ, mà thay bằng container mới. Và thứ được chuyển lên VPS là image, còn container luôn được tạo ngay tại VPS.', s: 'Muốn shop lên vê hai, bạn phải tạo một container mới từ image vê hai, rồi bỏ container cũ. Đây chính là bản chất của một lần deploy: không sửa container cũ, mà thay bằng container mới. Và thứ được chuyển lên VPS là image, còn container luôn được tạo ngay tại VPS.' },
      ],
    },
    // ================================================================ 11
    {
      title: 'Container ≠ máy ảo',
      html: `
${head('Hiểu cho đúng', 'Container không phải máy ảo')}
${text(70, 155, '🏠🏠 Máy ảo: mỗi nhà một mảnh đất', { in: 1, size: 23, style: 'font-weight:700' })}
${box(70, 200, 250, 210, '<b>VM 1</b><small>App</small><small>Hệ điều hành đầy đủ</small><small style="color:#f87171">Kernel riêng</small>', { in: 1, tone: 'muted' })}
${box(340, 200, 250, 210, '<b>VM 2</b><small>App</small><small>Hệ điều hành đầy đủ</small><small style="color:#f87171">Kernel riêng</small>', { in: 1, tone: 'muted' })}
${box(70, 425, 520, 55, 'Hypervisor', { in: 1, tone: 'muted' })}
${text(70, 490, 'Chắc chắn, nhưng nặng và khởi động lâu', { in: 1, size: 18, tone: 'muted' })}
${text(690, 155, '🏢 Container: phòng trong một dãy trọ', { in: 2, size: 23, style: 'font-weight:700' })}
${box(690, 255, 160, 155, '🔒<b>api</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(870, 255, 160, 155, '🔒<b>db</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(1050, 255, 160, 155, '🔒<b>web</b><small>tiến trình</small>', { in: 2, tone: 'teal' })}
${box(690, 425, 520, 55, '<b>Kernel của host: chung “móng”</b>', { in: 2, tone: 'green', hl: '2' })}
${text(690, 490, 'Nhẹ, bật trong vài giây', { in: 2, size: 18, tone: 'muted' })}
${box(70, 540, 560, 120, '<b>⚡ Ở chung thì cũng phiền</b><small>Vẫn chia CPU, RAM. Gắn nhầm thư mục hay cấp quyền đặc biệt vẫn đụng tới máy host.</small>', { in: 3, tone: 'amber' })}
${box(650, 540, 560, 120, '<b>🧩 Giống nhau hơn, không phải 100%</b><small>Chip Intel (amd64) ≠ chip ARM (Mac M1), cấu hình, secret khác → vẫn lệch.</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Nhiều người nghe container cứ tưởng là máy ảo loại nhẹ. Không phải đâu, khác nhau khá căn bản đó.',
        'Máy ảo giống mỗi nhà một mảnh đất: móng riêng, đồng hồ điện nước riêng. Mỗi máy ảo khởi động nguyên một hệ điều hành với kernel riêng. Chắc chắn, nhưng nặng và bật lên lâu.',
        'Container thì giống các phòng trong một dãy trọ: chung móng, chung đường điện, tức là dùng chung kernel của máy host. Mỗi phòng có khóa riêng, đồ đạc riêng. Bản chất nó chỉ là một tiến trình được cách ly.',
        'Nhưng ở chung thì cũng có cái phiền. Một phòng xài điện quá tay thì cả dãy bị ảnh hưởng. Container cũng vậy: vẫn chia nhau CPU, RAM. Gắn nhầm thư mục hay cấp quyền đặc biệt thì vẫn đụng tới máy host.',
        'Thêm một chú ý: Docker giúp các máy giống nhau hơn rất nhiều, nhưng không phải trăm phần trăm. Máy chip Intel với máy chip ARM như Mac M1, cấu hình hay secret khác nhau, thì vẫn có thể lệch. Docker giảm khác biệt, chứ không xóa sạch.',
      ],
    },
    // ================================================================ 12
    {
      title: 'Thí nghiệm: restart hay xóa?',
      html: `
${head('Thí nghiệm', 'Restart thì giữ, xóa thì mất')}
${term(50, 150, 700, 470, [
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
${box(790, 150, 430, 200, '', { in: 1, tone: 'teal', center: false, cls: '4:gone' })}
${text(810, 160, '▶️ container #1', { in: 1, size: 21 })}
${pill(1080, 162, '🔄 restart', { in: 2, out: 4, tone: 'blue', style: 'font-size:16px' })}
${box(810, 205, 390, 65, '✏️ tấm kính: 📄 /tmp/proof', { in: 1, tone: 'amber', cls: '4:gone', style: 'font-size:19px' })}
${text(810, 290, '🖼️ image alpine:3.22 (chỉ đọc)', { in: 1, size: 16, tone: 'muted' })}
${box(790, 380, 430, 200, '', { in: 4, tone: 'teal', center: false })}
${text(810, 390, '▶️ container #2 (mới)', { in: 4, size: 21 })}
${box(810, 435, 390, 65, '✏️ tấm kính: <i>trắng trơn</i>', { in: 4, tone: 'muted', style: 'font-size:19px' })}
${text(810, 520, '🖼️ image alpine:3.22 (chỉ đọc)', { in: 4, size: 16, tone: 'muted' })}
${box(50, 635, 1170, 60, '⚠️ Deploy = xóa container cũ, tạo mới → ảnh khách upload nằm trong container sẽ <b>bay màu</b>', { in: 6, tone: 'red', style: 'font-size:19px' })}`,
      say: [
        'Tiếp theo là một hiểu lầm hơi nguy hiểm: nhiều người nghĩ cứ restart container là mất hết dữ liệu. Mình làm thí nghiệm cho chắc nha.',
        'Mình chạy một container alpine tên là life proof, rồi ghi chữ retained vào một file trong thư mục tmp. File này nằm trên tấm kính, tức là lớp ghi của container.',
        { t: 'Giờ mình restart container, rồi đọc lại file. Bạn đoán xem: file còn hay mất?', pause: 'Sau khi restart, lệnh cat in ra gì? Ghi dự đoán của bạn.' },
        'Còn nguyên nhé. Restart chỉ là tắt rồi bật lại đúng cái container đó. Tấm kính vẫn ở đó, nét vẽ vẫn ở đó.',
        { t: 'Lần này mình xóa hẳn container, rồi tạo container mới cùng tên, từ cùng image. Đọc file lần nữa thì sao?', pause: 'Container mới có file /tmp/proof không? Ghi dự đoán.' },
        'Báo không có file. Container mới thì tấm kính mới tinh, trắng trơn.',
        'Vậy nhớ giùm mình: restart thì giữ, xóa thì mất. Mà deploy bản mới chính là xóa container cũ, tạo container mới. Nên ảnh sản phẩm khách upload, nếu cứ để trong container, sẽ bay màu ngay lần deploy đầu tiên.',
        'Vậy dữ liệu cần giữ thì để ở đâu? Đó là lúc volume xuất hiện.',
      ],
    },
    // ================================================================ 13
    {
      title: 'Volume: cái USB của container',
      html: `
${head('Khái niệm 4', 'Volume: cái “USB” cắm vào container')}
${box(70, 170, 330, 170, '', { in: 1, tone: 'teal', center: false, cls: '2:gone' })}
${text(92, 182, '▶️ container db (cũ)', { in: 1, size: 21 })}
${text(92, 225, 'ghi vào<br><code>/var/lib/postgresql/data</code>', { in: 1, size: 17, tone: 'muted' })}
${box(70, 370, 330, 140, '▶️ <b>container db (mới)</b>', { in: 2, tone: 'teal' })}
${arrow(405, 255, 520, 330, { in: 1, label: 'gắn vào', tone: 'amber' })}
${arrow(405, 440, 520, 370, { in: 2, label: 'cắm lại', tone: 'green', labelDy: 22 })}
${box(525, 270, 280, 150, '<span class="big">💾</span><b>volume pgdata</b><small>Docker quản lý, nằm ngoài container</small>', { in: 0, tone: 'amber' })}
${text(525, 435, 'Container chết, dữ liệu <b>vẫn còn</b>', { in: 2, size: 19, tone: 'green', w: 300 })}
${table(850, 170, 370, [['Lệnh', 'Volume'], ['<code>compose down</code>', '<span style="color:#4ade80">giữ ✓</span>'], ['<code>compose down -v</code>', '<span style="color:#f87171">XÓA ✗</span>']], { in: 3, size: 19 })}
${text(850, 330, '“-v” chỉ hai ký tự, nhưng với DB thật là mất trắng.', { in: 3, size: 17, tone: 'red', w: 370 })}
${box(70, 550, 1140, 100, '<b>⚠️ Volume ≠ backup.</b> Ổ đĩa hỏng hay lỡ tay xóa là mất. Backup thật sự là chuyện của Chặng 5.', { in: 4, tone: 'red', style: 'font-size:21px' })}`,
      say: [
        'Volume là một vùng lưu trữ do Docker quản lý, nằm ngoài container. Bạn cứ hình dung nó như một cái USB cắm vào container.',
        'Container PostgreSQL của Ondo-Shop ghi dữ liệu vào thư mục var lib postgresql data. Mình gắn volume tên pgdata vào đúng thư mục đó. Mọi dữ liệu thật sự nằm trên cái USB này.',
        'Giờ container có bị xóa, rút USB ra cắm vào container mới, dữ liệu vẫn còn nguyên. Vòng đời của volume tách hẳn khỏi vòng đời container.',
        'Nhưng cẩn thận với một cờ nhỏ. Lệnh docker compose down xóa container nhưng giữ volume. Còn down trừ v, thêm đúng hai ký tự, là xóa luôn volume. Với database thật, đó là mất trắng.',
        'Và nhớ: volume giữ dữ liệu qua các lần tạo lại container, chứ volume không phải bản backup. Ổ đĩa hỏng, hay lỡ tay xóa, là mất. Backup thật sự là chuyện của chặng năm.',
      ],
    },
    // ================================================================ 14
    {
      title: 'Hai cái bẫy & bind mount',
      html: `
${head('Khái niệm 4 · bẫy hay gặp', 'Hai cái bẫy về volume, và bind mount')}
${box(70, 160, 560, 200, '<b style="font-size:24px">🪤 Bẫy 1: đổi tên thư mục</b><small>Tên volume có tiền tố tên project Compose: <code>ondo-lab_pgdata</code>. Đổi thư mục → project “mới” → volume <b>mới, trống trơn</b>. Dữ liệu cũ vẫn nằm ở volume cũ.</small>', { in: 1, tone: 'amber', center: false })}
${box(650, 160, 560, 200, '<b>🪤 Bẫy 2: đổi mật khẩu PostgreSQL</b><small>Image postgres chỉ đọc <code>POSTGRES_PASSWORD</code> và chạy script khởi tạo khi volume <b>còn trống</b>. Đổi sau đó → không có tác dụng → app báo sai mật khẩu.</small>', { in: 2, tone: 'amber', center: false })}
${table(70, 400, 1140, [['', '💾 Volume', '📂 Bind mount'], ['Là gì', 'Vùng lưu trữ Docker quản lý', 'Một thư mục / file <b>có sẵn trên máy bạn</b>'], ['Hợp với', '<b>Dữ liệu database</b>', 'File cấu hình bạn tự viết (Nginx, init-db.sh), thêm <code>:ro</code>'], ['Lưu ý', 'Không phải backup', 'Trên Windows dễ lỗi quyền, chậm → đừng dùng cho DB']], { in: 3, size: 19, rowIn: [3, 3, 4] })}`,
      say: [
        'Thêm hai cái bẫy về volume mà người mới hay dính.',
        'Bẫy thứ nhất: tên volume có gắn tên project Compose phía trước. Bạn đổi tên thư mục chứa file compose, Compose tưởng đây là project mới, tạo volume mới. Mở web lên thấy database trống trơn, tưởng mất hết. Thật ra dữ liệu vẫn nằm yên ở volume cũ.',
        'Bẫy thứ hai: image PostgreSQL chỉ đọc mật khẩu và chạy script khởi tạo khi volume còn trống, tức là lần đầu tiên. Lần sau bạn đổi mật khẩu trong cấu hình, nó không thèm đọc nữa, và app báo sai mật khẩu.',
        'Còn một kiểu gắn khác tên là bind mount: gắn thẳng một thư mục có sẵn trên máy bạn vào container. Hợp với file cấu hình bạn tự viết, như cấu hình Nginx hay script khởi tạo database. Thêm đuôi ro để container chỉ được đọc.',
        'Còn dữ liệu database thì dùng volume. Nhất là trên Windows, bind mount cho database dễ dính lỗi phân quyền và chạy chậm.',
      ],
    },
    // ================================================================ 15
    {
      title: 'Remote và tivi',
      html: `
${head('Docker chạy ở đâu?', 'CLI là cái remote, Engine là cái tivi')}
${box(70, 160, 300, 130, '<span class="big">🎮</span><b>Docker CLI</b><small>lệnh <code>docker …</code> bạn gõ</small>', { in: 1, tone: 'blue' })}
${arrow(375, 225, 500, 225, { in: 1, label: 'gửi lệnh' })}
${box(505, 160, 330, 130, '<span class="big">📺</span><b>Docker Engine</b><small>chạy image, container, mạng, volume</small>', { in: 1, tone: 'teal' })}
${text(70, 315, 'Windows', { in: 2, size: 20, tone: 'muted', style: 'font-weight:800' })}
${box(70, 345, 190, 70, 'PowerShell', { in: 2, tone: 'muted' })}${arrow(262, 380, 300, 380, { in: 2 })}
${box(303, 345, 190, 70, 'Docker CLI', { in: 2, tone: 'blue' })}${arrow(495, 380, 533, 380, { in: 2 })}
${box(536, 345, 330, 70, '<b>Docker Desktop</b><small>Engine trong Linux nhỏ (WSL 2)</small>', { in: 2, tone: 'teal' })}${arrow(868, 380, 906, 380, { in: 2 })}
${box(909, 345, 300, 70, 'container Linux', { in: 2, tone: 'violet' })}
${text(70, 440, 'VPS Ubuntu', { in: 3, size: 20, tone: 'muted', style: 'font-weight:800' })}
${box(70, 470, 190, 70, 'SSH', { in: 3, tone: 'muted' })}${arrow(262, 505, 300, 505, { in: 3 })}
${box(303, 470, 190, 70, 'Docker CLI', { in: 3, tone: 'blue' })}${arrow(495, 505, 533, 505, { in: 3 })}
${box(536, 470, 330, 70, '<b>Docker Engine</b><small>chạy thẳng, không cần Desktop</small>', { in: 3, tone: 'teal' })}${arrow(868, 505, 906, 505, { in: 3 })}
${box(909, 470, 300, 70, 'container', { in: 3, tone: 'violet' })}
${term(880, 130, 330, 175, [{ cmd: 'docker version', in: 4, prompt: '&gt;' }, { out: 'Client: 29.x  ✓', in: 4, tone: 'green' }, { out: 'Server: error  ✗', in: 4, tone: 'red' }], { in: 4, title: 'bắt bệnh nhanh' })}
${box(70, 570, 1140, 80, '🔌 Client có, Server lỗi = cầm remote mà tivi chưa cắm điện → trên Windows: <b>mở Docker Desktop</b>', { in: 4, tone: 'amber', style: 'font-size:20px' })}`,
      say: [
        'Giờ mình nói chuyện Docker thật ra chạy ở đâu.',
        'Lệnh docker bạn gõ chỉ là cái remote, tên là Docker CLI. Cái tivi thật sự làm việc là Docker Engine: nó mới là thứ chạy image, container, mạng và volume.',
        'Trên Windows, đường đi là: bạn gõ trong PowerShell, CLI gửi lệnh sang Docker Desktop. Engine thật ra chạy trong một máy Linux nhỏ bên trong WSL 2, và container Linux chạy ở đó.',
        'Trên VPS Ubuntu thì gọn hơn nhiều: SSH vào, gõ lệnh, Engine chạy thẳng trên máy. VPS không cần Docker Desktop, chỉ cần Engine và plugin Compose.',
        'Mẹo bắt bệnh nhanh: gõ docker version. Thấy phần Client mà phần Server báo lỗi, thì giống cầm remote mà tivi chưa cắm điện. Trên Windows, chín phần mười là bạn quên mở Docker Desktop.',
      ],
    },
    // ================================================================ 16
    {
      title: 'Quyền Docker ≈ chìa khóa cả nhà',
      html: `
${head('Bảo mật', 'Quyền Docker ≈ chìa khóa cả căn nhà')}
${box(70, 200, 260, 150, '<span class="big">👤</span><b>user trong nhóm docker</b>', { in: 1, tone: 'blue' })}
${arrow(335, 275, 460, 275, { in: 1, label: 'ra lệnh' })}
${box(465, 200, 300, 150, '<span class="big">⚙️</span><b>Docker Engine</b><small>chạy bằng root</small>', { in: 1, tone: 'teal' })}
${arrow(770, 275, 895, 275, { in: 1, label: 'gắn cả ổ đĩa' })}
${box(900, 200, 310, 150, '<span class="big">🔓</span><b>Toàn bộ máy host</b><small>đọc, sửa mọi file, kể cả mật khẩu hệ thống</small>', { in: 1, tone: 'red' })}
${text(335, 370, '<code>docker run -v /:/host …</code>', { in: 1, size: 20, w: 430, align: 'center' })}
${box(170, 460, 940, 170, '<span class="big">🔑🏠</span><b>Thêm user vào nhóm docker ≈ đưa chìa khóa cả căn nhà</b><small>Không phải “chìa khóa cái kho cho tiện”. Chỉ cấp khi thật sự cần, và cho đúng người.</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Một chuyện bảo mật mình muốn bạn nhớ thật kỹ.',
        'Ai ra lệnh được cho Docker Engine thì có thể chạy một container, gắn nguyên ổ đĩa của máy host vào trong, rồi đọc sửa bất cứ file nào, kể cả file mật khẩu của hệ thống.',
        'Nên thêm một user vào nhóm docker, gần như là đưa luôn chìa khóa cả căn nhà, chứ không phải chìa khóa cái kho. Chỉ cấp khi thật sự cần, và cho đúng người.',
      ],
    },
    // ================================================================ 17
    {
      title: 'Làm được, không làm được',
      html: `
${head('Nhìn lại', 'Docker giúp gì, không giúp gì')}
${text(70, 165, '✅ Giúp bạn', { in: 0, size: 28, tone: 'green', style: 'font-weight:800' })}
${bullets(70, 215, 560, [[1, 'Định nghĩa môi trường <b>một lần</b>, chạy giống nhau ở laptop, CI, VPS'], [1, 'Nhiều dự án một máy, <b>không giành phiên bản</b>'], [2, 'Người mới: một lệnh <code>docker compose up</code>'], [2, 'App chết → <b>tự bật lại</b> (restart policy)']], { size: 22 })}
${text(690, 165, '❌ Không làm thay bạn', { in: 3, size: 28, tone: 'red', style: 'font-weight:800' })}
${bullets(690, 215, 530, [[3, '<b>Backup</b> dữ liệu'], [3, '<b>HTTPS</b>: cần reverse proxy + chứng chỉ (Chặng 2)'], [4, 'Sửa <b>lỗi cấu hình</b> hay <b>lỗi logic</b>']], { size: 22, tone: 'red' })}
${box(690, 520, 520, 120, '📦 Docker là cái thùng chứa tốt.<br>Bên trong đúng hay sai vẫn là việc của mình.', { in: 4, tone: 'violet', style: 'font-size:20px' })}`,
      say: [
        'Tổng kết lại cho gọn: Docker giúp bạn được gì?',
        'Môi trường được định nghĩa một lần trong Dockerfile, chạy giống nhau ở laptop, ở máy CI và ở VPS. Nhiều dự án trên một máy không còn giành phiên bản.',
        'Người mới vào nhóm chỉ cần một lệnh docker compose up, thay vì ngồi đọc mười trang hướng dẫn. Và app lỡ chết thì Docker tự bật lại, nhờ restart policy.',
        'Nhưng có mấy việc Docker không làm thay bạn. Không tự backup dữ liệu. Không tự có HTTPS, cái đó cần reverse proxy và chứng chỉ, mình học ở chặng hai.',
        'Và không tự sửa lỗi cấu hình hay lỗi logic của bạn. Docker là cái thùng chứa tốt, còn bên trong đúng hay sai vẫn là việc của mình.',
      ],
    },
    // ================================================================ 18
    {
      title: 'Chốt bài & bài tập',
      html: `
${head('Chốt lại', '5 ý mang theo')}
${box(70, 160, 270, 150, '<span class="big">📜</span><b>Dockerfile</b><small>tờ công thức</small>', { in: 1, tone: 'violet' })}
${box(355, 160, 270, 150, '<span class="big">📦</span><b>Image</b><small>bể cá đóng gói, chỉ đọc</small>', { in: 1, tone: 'blue' })}
${box(640, 160, 270, 150, '<span class="big">▶️</span><b>Container</b><small>bể cá đang chạy + tấm kính</small>', { in: 1, tone: 'teal' })}
${box(925, 160, 285, 150, '<span class="big">💾</span><b>Volume</b><small>cái USB giữ dữ liệu</small>', { in: 1, tone: 'amber' })}
${bullets(70, 340, 1140, [[2, 'Image được <b>chép đi</b>; container luôn <b>tạo tại chỗ</b>. Một image → nhiều container'], [3, '<b>Restart giữ</b> lớp ghi, <b>xóa thì mất</b> → dữ liệu quan trọng để trong volume'], [4, 'Container = <b>phòng trọ chung móng</b>, không phải nhà riêng · CLI = remote, Engine = tivi · quyền Docker ≈ root']], { size: 22 })}
${box(70, 560, 1140, 95, '📝 <b>Bài tập:</b> làm 6 câu Kiểm tra nhanh ngay dưới video → mở Docker Desktop, tự chạy lại thí nghiệm restart (<b>ghi dự đoán trước!</b>) → Bài 1: tự viết Dockerfile cho Ondo-Shop', { in: 5, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Trước khi chia tay, mình chốt lại mấy ý chính.',
        'Một: Dockerfile là tờ công thức, image là bể cá đóng gói sẵn, container là bể cá đang chạy với tấm kính riêng, còn volume là cái USB giữ dữ liệu.',
        'Hai: image được chép đi, container luôn được tạo tại chỗ. Một image chạy được nhiều container.',
        'Ba: restart thì giữ lớp ghi, xóa container thì mất. Dữ liệu quan trọng phải nằm trong volume.',
        'Bốn: container là phòng trọ chung móng, không phải nhà riêng. Và năm: CLI là remote, Engine là tivi, quyền điều khiển Docker gần như quyền root.',
        'Bài tập cho bạn: làm sáu câu kiểm tra nhanh ngay dưới video, rồi mở Docker Desktop tự chạy lại thí nghiệm restart. Nhớ ghi dự đoán trước khi chạy nha. Hẹn gặp bạn ở bài 1, nơi mình sẽ tự tay viết Dockerfile cho Ondo-Shop.',
      ],
    },
  ],
};
