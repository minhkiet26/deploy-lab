// Video bài giảng: Bài 16 - Khi một VPS không còn đủ
// Khái niệm: VPS, Chiến lược deploy, RPO và RTO
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

export default {
  lesson: 'Bài 16 - Khi một VPS không còn đủ',
  scenes: [
    // ================================================================ 1
    {
      title: 'Chắc phải scale?',
      html: `
${head('Chặng 5 · Bài 16', 'Khi một VPS không còn đủ')}
${box(70, 170, 540, 260, '<span class="big">📰</span><b>Đọc một bài về Kubernetes</b><small>“chắc phải chuẩn bị cho scale”</small>', { in: 0, tone: 'amber' })}
${box(670, 170, 540, 260, '<span class="big">📏</span><b>Câu hỏi đúng</b><small><b>chỉ số nào</b> cho thấy một máy không đủ?</small><small><b>nút thắt nằm ở đâu?</b></small>', { in: 1, tone: 'green' })}
${box(70, 470, 1140, 150, '🎯 Nhận ra <b>dấu hiệu thật</b> · biết các bước tiếp theo <b>theo đúng thứ tự</b> · mỗi bước giải quyết gì, phải trả gì', { in: 2, tone: 'teal', style: 'font-size:22px' })}`,
      say: [
        'Chào bạn, đây là bài cuối của khóa. Ondo-Shop đang chạy ổn. Rồi bạn đọc một bài về Kubernetes, và bắt đầu nghĩ: chắc phải chuẩn bị cho scale.',
        'Trước khi thêm bất kỳ thứ gì, câu hỏi đúng là: chỉ số nào cho thấy một máy không còn đủ? Và nút thắt thật sự nằm ở đâu? Như đi khám bệnh: bác sĩ đo trước rồi mới kê thuốc, chứ không mổ ngay vì bạn thấy hơi mệt.',
        'Bài này giúp bạn nhận ra dấu hiệu thật, biết các bước tiếp theo theo đúng thứ tự, và mỗi bước giải quyết gì, phải trả giá gì.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Dấu hiệu thật',
      html: `
${head('Phần 1 · Dấu hiệu', 'Đo được, không phải cảm giác')}
${table(50, 150, 1180, [['Dấu hiệu (đo được)', 'Nút thắt khả dĩ', 'Bước đầu tiên'], ['CPU API cao liên tục khi đông người', 'code API', 'profile, cache, rồi mới nâng CPU'], ['CPU API thấp, request vẫn chậm', 'truy vấn DB', 'xem query chậm, thêm index'], ['RAM cạn, exit 137', 'API hoặc AI chung máy DB', 'giới hạn RAM, tách Ollama'], ['Downtime khi deploy không chấp nhận được', 'một instance, Recreate', 'nhiều instance + rolling / blue-green'], ['RPO / RTO cần chặt hơn', 'DB tự quản', 'DB dịch vụ quản lý có PITR'], ['Mất VPS = mất tất cả', 'một điểm lỗi', 'tách thành phần, dự phòng']], { in: 0, size: 17, rowIn: [1, 1, 2, 3, 4, 4] })}
${box(50, 545, 1180, 90, '⚠️ Không có dòng nào là “nhiều người dùng hơn” chung chung · đo bằng công cụ Bài 15', { in: 5, tone: 'amber', style: 'font-size:20px' })}`,
      say: [
        'Phần một: dấu hiệu thật, đo được. Nếu CPU của API cao liên tục khi đông người, nút thắt là code API. Profile, thêm cache, rồi mới tính nâng CPU.',
        'Nhưng nếu CPU của API thấp mà request vẫn chậm, thì API đang ngồi chờ database. Xem truy vấn nào chậm, thêm index. Nâng CPU lúc này là phí tiền.',
        'RAM cạn, container bị kill với mã 137: thường do API hoặc model AI ở chung máy với database. Đặt giới hạn RAM, tách Ollama sang máy khác.',
        'Downtime vài giây khi deploy trở thành không chấp nhận được: lúc đó mới cần nhiều instance với rolling hoặc blue green, như bài 9. Còn khi RPO, RTO cần chặt hơn khả năng backup của bạn: chuyển sang database dịch vụ quản lý, có khôi phục tới từng thời điểm.',
        'Và nếu mất VPS là mất tất cả mà doanh nghiệp không chấp nhận được, thì đó là vấn đề một điểm lỗi, cần tách thành phần và có dự phòng.',
        'Để ý: không có dòng nào ghi chung chung là nhiều người dùng hơn. Mỗi dấu hiệu đều đo được bằng công cụ của bài 15.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Bậc thang mở rộng',
      html: `
${head('Phần 2 · Bậc thang', 'Đi từng bậc, có số liệu mới bước lên')}
${pill(50, 165, '① Tối ưu', { in: 0, tone: 'green', style: 'font-size:19px' })}
${arrow(170, 187, 200, 187, { in: 1 })}
${pill(210, 165, '② Nâng VPS', { in: 1, tone: 'green', style: 'font-size:19px' })}
${arrow(355, 187, 385, 187, { in: 2 })}
${pill(395, 165, '③ DB quản lý', { in: 2, tone: 'blue', style: 'font-size:19px' })}
${arrow(560, 187, 590, 187, { in: 3 })}
${pill(600, 165, '④ CDN', { in: 3, tone: 'blue', style: 'font-size:19px' })}
${arrow(700, 187, 730, 187, { in: 4 })}
${pill(740, 165, '⑤ Nhiều instance', { in: 4, tone: 'amber', style: 'font-size:19px' })}
${arrow(950, 187, 980, 187, { in: 5 })}
${pill(990, 165, '⑥ Điều phối', { in: 5, tone: 'red', style: 'font-size:19px' })}
${table(50, 240, 1180, [['Bậc', 'Giải quyết', 'Phải trả'], ['Tối ưu', 'phần lớn vấn đề hiệu năng thật', 'thời gian đo và sửa'], ['Nâng VPS', 'thiếu CPU/RAM, không đổi kiến trúc', 'tiền · vẫn một điểm lỗi · vài phút tắt máy'], ['DB quản lý', 'backup, PITR, vá, failover do nhà cung cấp lo', 'tiền · độ trễ mạng · ít quyền cấu hình'], ['Frontend lên CDN', 'tải trang nhanh khắp nơi, bớt tải VPS', 'cấu hình origin/CORS lại nếu khác tên miền'], ['Nhiều instance API', 'không downtime, chịu lỗi một instance', 'app phải <b>không trạng thái</b>'], ['Điều phối (Kubernetes…)', 'tự lên lịch, tự thay thế, scale tự động', 'độ phức tạp vận hành rất lớn']], { in: 0, size: 16, rowIn: [0, 1, 2, 3, 4, 5] })}`,
      say: [
        'Phần hai: bậc thang mở rộng. Bậc một, tối ưu code và truy vấn. Nó giải quyết phần lớn vấn đề hiệu năng thật, chỉ tốn thời gian đo và sửa.',
        'Bậc hai, nâng VPS lên máy mạnh hơn, gọi là scale up. Không đổi kiến trúc gì cả. Đổi lại là tiền, vẫn một điểm lỗi, và thường vài phút tắt máy khi nâng.',
        'Bậc ba, tách database sang dịch vụ quản lý. Nhà cung cấp lo backup, khôi phục theo thời điểm, vá lỗi, chuyển dự phòng. Đổi lại là tiền, thêm độ trễ mạng, và ít quyền cấu hình hơn.',
        'Bậc bốn, đưa frontend lên CDN, mạng phân phối nội dung. Trang tải nhanh ở khắp nơi, VPS bớt tải. Nhưng nếu khác tên miền thì phải cấu hình lại origin và CORS như bài 5.',
        'Bậc năm, nhiều instance API sau một bộ cân bằng tải. Không downtime khi deploy, một instance lỗi thì vẫn còn cái khác. Điều kiện: app phải không giữ trạng thái, phần sau sẽ nói.',
        'Bậc sáu, nền tảng điều phối như Kubernetes. Tự lên lịch, tự thay container chết, tự scale. Đổi lại là độ phức tạp vận hành rất lớn. Lời khuyên: đi từng bậc, chỉ bước lên khi bậc hiện tại có số liệu cho thấy không đủ.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Nhiều instance: điều kiện trước',
      html: `
${head('Phần 3 · Nhiều instance', 'Thêm một container API không phải việc 5 phút')}
${table(50, 150, 1180, [['Thứ gắn với một tiến trình', 'Vấn đề khi có 2 instance', 'Hướng giải'], ['<code>AddDistributedMemoryCache()</code>', 'OTP lưu ở A, xác minh ở B → thất bại', 'Redis (lúc này mới thật cần)'], ['SignalR <code>/hubs/chat</code>', 'người ở A không nhận tin gửi từ B', 'backplane Redis / SignalR quản lý'], ['Data Protection keys', 'cookie tạo ở A không giải được ở B', 'lưu key chung'], ['Migration lúc khởi động', 'nhiều instance cùng migrate', '✅ đã tách bước riêng (Bài 8)'], ['File upload đĩa local', 'file chỉ có trên một máy', 'object storage (✅ Cloudinary)'], ['Rate limit trong bộ nhớ', 'mỗi instance đếm riêng', 'ở proxy hoặc kho chung']], { in: 0, size: 16, rowIn: [1, 2, 3, 4, 4, 5] })}
${box(50, 525, 1180, 110, '🧱 Migration riêng, cấu hình qua biến môi trường, image theo digest: <b>nền móng đúng</b> cho bước này', { in: 6, tone: 'green', style: 'font-size:20px' })}`,
      say: [
        'Phần ba: chạy nhiều instance API cần điều kiện gì? Ondo-Shop hiện có mấy thứ gắn chặt với một tiến trình.',
        'Cache đang nằm trong RAM của API. Có hai instance, mỗi cái một cache riêng: mã OTP lưu ở instance A, khách xác minh rơi vào instance B, thất bại. Lúc này mới thật sự cần Redis, không phải từ đầu.',
        'SignalR chat: người kết nối vào A không nhận được tin gửi từ B. Cần một backplane Redis, hoặc dịch vụ SignalR được quản lý.',
        'Data Protection keys, khóa ASP.NET dùng để mã hóa cookie: cookie tạo ở A, B không giải được. Cần lưu khóa ở một chỗ chung.',
        'Migration lúc khởi động thì bạn đã tách thành bước riêng ở bài 8 rồi. Ảnh upload thì đã ở Cloudinary.',
        'Còn rate limit trong bộ nhớ: mỗi instance đếm riêng, khách được gấp đôi hạn mức. Chuyển lên proxy hoặc kho chung.',
        'Đó là lý do thêm một container API không phải việc năm phút. Và bạn thấy đấy: migration riêng, cấu hình qua biến môi trường, image theo digest mà bạn đã làm, chính là nền móng đúng cho bước này.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Bạn đã có gì',
      html: `
${head('Phần 4 · Nhìn lại', 'Bạn đã có gì sau khóa học')}
${box(50, 150, 380, 200, '<span class="big">📦</span><b>Image tái tạo được</b><small>chạy ở bất kỳ đâu có Docker</small>', { in: 1, tone: 'blue' })}
${box(450, 150, 380, 200, '<span class="big">🔐</span><b>Cấu hình tách khỏi code</b><small>bí mật ngoài Git</small>', { in: 1, tone: 'blue' })}
${box(850, 150, 380, 200, '<span class="big">🏗️</span><b>Migration là bước riêng</b><small>có backup trước</small>', { in: 1, tone: 'blue' })}
${box(50, 370, 380, 200, '<span class="big">🤖</span><b>CI / CD</b><small>chặn lỗi trước merge · deploy đúng digest · người duyệt · rollback</small>', { in: 2, tone: 'green' })}
${box(450, 370, 380, 200, '<span class="big">🧪</span><b>Backup đã restore thử</b><small>RPO / RTO có con số</small>', { in: 2, tone: 'green' })}
${box(850, 370, 380, 200, '<span class="big">🔭</span><b>Giám sát + chẩn đoán</b><small>kiểm tra từ ngoài · sổ vận hành</small>', { in: 2, tone: 'green' })}
${box(50, 590, 1180, 50, '🚚 Những thứ này <b>không đổi</b> khi lên nền tảng lớn hơn · chỉ có <b>nơi chạy container</b> thay đổi', { in: 3, tone: 'teal', style: 'font-size:19px' })}`,
      say: [
        'Phần cuối, nhìn lại. Sau khóa học bạn đã có gì?',
        'Image tái tạo được, chạy ở bất kỳ đâu có Docker. Cấu hình tách khỏi code, bí mật nằm ngoài Git. Migration là bước riêng, luôn có backup trước.',
        'CI chặn lỗi trước khi merge. CD deploy đúng digest, có người duyệt, có rollback. Backup đã được restore thử, RPO và RTO có con số thật. Và giám sát từ bên ngoài, một quy trình chẩn đoán, một cuốn sổ vận hành.',
        'Những thứ này không đổi khi bạn chuyển lên nền tảng lớn hơn, kể cả Kubernetes. Chỉ có nơi chạy container là thay đổi. Bạn đã xây đúng nền móng.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Bước tiếp theo nên là gì?')}
${table(70, 160, 1140, [['Tình huống', 'Bước hợp lý'], ['API chậm, CPU API 15%, CPU DB 90%', '<span data-in="1">🔎 xem query chậm, thêm index</span>'], ['Ollama làm DB bị OOM mỗi tối', '<span data-in="1">🧱 giới hạn RAM · tách Ollama sang máy khác</span>'], ['Muốn chạy 2 API, OTP thất bại ngẫu nhiên', '<span data-in="1">🗃️ cache chung (Redis) trước đã</span>'], ['Shop 50 đơn/ngày, “nên lên Kubernetes chưa?”', '<span data-in="1">🙅 chưa · không có chỉ số nào cần</span>'], ['Sếp đòi RPO 5 phút', '<span data-in="1">🗄️ DB quản lý có PITR / WAL archiving</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn, lần cuối. Năm tình huống, bước tiếp theo hợp lý là gì?', pause: 'Chọn bước tiếp theo cho 5 tình huống rồi xem tiếp.' },
        'Đáp án. CPU API thấp mà CPU database cao: tối ưu truy vấn, thêm index. Ollama làm database hết RAM: giới hạn RAM, tách Ollama ra. Hai API mà OTP lỗi ngẫu nhiên: cần cache chung trước đã. Shop năm mươi đơn một ngày hỏi có nên lên Kubernetes: chưa, không có chỉ số nào cần cả. Và RPO năm phút: database dịch vụ quản lý có khôi phục theo thời điểm.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Chốt khóa học',
      html: `
${head('Chốt lại', 'Bài cuối, 4 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '📏 Scale theo <b>chỉ số đo được</b>, không theo cảm giác'],
  [2, '🪜 Tối ưu → nâng máy → DB quản lý → CDN → nhiều instance → điều phối'],
  [3, '🧩 Nhiều instance đòi app không trạng thái: cache, SignalR, Data Protection, file, rate limit'],
  [4, '🧱 Nền móng (image, cấu hình, migration riêng, digest, backup) dùng lại ở mọi bậc'],
], { size: 22 })}
${box(70, 450, 1140, 180, '<span class="big">🎓</span><b>Hết khóa học</b><small style="font-size:20px">Làm quiz cuối · ôn lại các Lab · và khi Ondo-Shop của bạn chạy thật, ghi mọi thứ vào sổ vận hành</small>', { in: 5, tone: 'teal' })}`,
      say: [
        'Chốt lại bốn ý của bài cuối.',
        'Một: scale theo chỉ số đo được, không theo cảm giác.',
        'Hai: thứ tự là tối ưu, nâng máy, database quản lý, CDN, nhiều instance, rồi mới đến điều phối.',
        'Ba: nhiều instance đòi app không giữ trạng thái: cache, SignalR, Data Protection, file, rate limit.',
        'Bốn: nền móng bạn đã xây dùng lại được ở mọi bậc.',
        'Vậy là hết khóa học. Từ một Dockerfile ở bài 1, giờ bạn đã có một hệ thống deploy tự động, có backup, có giám sát. Làm quiz cuối, ôn lại các lab, và khi Ondo-Shop của bạn chạy thật, nhớ ghi mọi thứ vào sổ vận hành. Chúc bạn deploy suôn sẻ!',
      ],
    },
  ],
};
