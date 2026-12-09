// Video bài giảng: Bài 14 - Đưa phần AI của Ondo-Shop lên production
// Khái niệm: Forwarded headers, Reverse proxy
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 14 - Đưa phần AI của Ondo-Shop lên production',
  scenes: [
    // ================================================================ 1
    {
      title: 'Laptop 16 GB vs VPS 4 GB',
      html: `
${head('Chặng 5 · Bài 14', 'Đưa phần AI của Ondo-Shop lên production')}
${box(70, 160, 1140, 80, '💻 Laptop 16 GB: Ollama nạp model 8B, chat trả lời sau vài giây · 🖥️ VPS 4 GB, cùng cấu hình thì…', { in: 0, tone: 'muted', style: 'font-size:20px' })}
${box(70, 270, 360, 200, '<span class="big">💀</span><b>Ollama bị kill</b><small>exit 137, kéo PostgreSQL chậm theo</small>', { in: 1, tone: 'red' })}
${box(460, 270, 360, 200, '<span class="big">⏳</span><b>Trả lời mất hơn 1 phút</b><small>rồi bị cắt</small>', { in: 1, tone: 'red' })}
${box(850, 270, 360, 200, '<span class="big">💸</span><b>10.000 câu hỏi một đêm</b><small>tiêu hết hạn mức Groq</small>', { in: 1, tone: 'red' })}
${box(70, 500, 360, 130, '🧠 <b>Tốn tài nguyên</b><small>hơn hẳn phần còn lại</small>', { in: 2, tone: 'amber' })}
${box(460, 500, 360, 130, '🔗 <b>Phụ thuộc dịch vụ ngoài</b>', { in: 2, tone: 'amber' })}
${box(850, 500, 360, 130, '🪙 <b>Mỗi request tốn</b><small>tiền hoặc RAM</small>', { in: 2, tone: 'amber' })}`,
      say: [
        'Chào bạn. Trên laptop mười sáu gigabyte, chat tư vấn của Ondo-Shop chạy rất mượt: Ollama nạp model tám tỷ tham số, trả lời sau vài giây. Đưa nguyên cấu hình đó lên VPS bốn gigabyte thì sao?',
        'Có thể container Ollama bị kill vì hết RAM, exit 137 như bài 3, kéo theo PostgreSQL chậm. Câu trả lời mất hơn một phút rồi bị cắt. Hoặc ai đó gửi mười nghìn câu hỏi trong một đêm, tiêu sạch hạn mức Groq của bạn.',
        'Phần AI khác phần còn lại của shop ở ba điểm: tốn tài nguyên hơn hẳn, phụ thuộc dịch vụ bên ngoài, và mỗi request đều tốn tiền hoặc RAM. Bài này xử lý cả ba.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Chat AI thật sự gọi gì',
      html: `
${head('Phần 1 · Đọc source', 'Chat AI thật sự gọi gì')}
${table(50, 150, 1180, [['Việc', 'Gọi ai', 'Model mặc định'], ['Tạo <b>embedding</b> (sản phẩm, câu hỏi)', '<b>luôn là Ollama</b> <code>/api/embed</code>', '<code>nomic-embed-text</code> (768 chiều)'], ['Tạo câu trả lời', '<b>Groq</b> nếu có ApiKey, không thì Ollama', 'Groq <code>llama-3.3-70b</code> · Ollama <code>qwen3:8b</code>'], ['Groq lỗi', '<b>tự chuyển sang Ollama</b>', '<code>Ollama__ChatModel</code>'], ['Tìm sản phẩm gần nhất', 'cosine <b>trong RAM của API</b>, lấy 5', '']], { in: 1, size: 17, rowIn: [1, 2, 3, 4] })}
${box(50, 420, 380, 215, '<b>① Dùng Groq vẫn phải có Ollama</b><small>Groq không có model embedding, code luôn gọi Ollama</small>', { in: 5, tone: 'blue' })}
${box(450, 420, 380, 215, '<b>② Fallback có thể là bẫy</b><small>Groq lỗi → gọi <code>qwen3:8b</code>: chưa tải (lỗi ngay) hoặc ngốn hết RAM</small>', { in: 6, tone: 'red' })}
${box(850, 420, 380, 215, '<b>③ Chưa dùng index pgvector</b><small>vài nghìn sản phẩm thì ổn · lớn hơn → việc của code, không phải deploy</small>', { in: 7, tone: 'amber' })}`,
      say: [
        'Phần một: như bài 7, đọc source trước khi chọn máy. Chat AI của Ondo-Shop làm mấy việc.',
        'Tạo embedding, tức là biến sản phẩm và câu hỏi thành vector số. Việc này luôn luôn gọi Ollama, model nomic embed text, vector bảy trăm sáu mươi tám chiều, khớp với cột vector trong database.',
        'Tạo câu trả lời: nếu có API key của Groq thì gọi Groq, model llama 70 tỷ tham số. Không thì gọi Ollama, model qwen3 tám tỷ.',
        'Nếu Groq lỗi, app tự chuyển sang Ollama với model chat đã cấu hình.',
        'Còn tìm sản phẩm gần nhất thì API tự tính độ tương đồng cosine ngay trong bộ nhớ, trên mọi sản phẩm, lấy năm cái gần nhất.',
        'Ba kết luận. Một: dùng Groq vẫn phải có Ollama, vì Groq không có model embedding, và code luôn gọi Ollama để làm việc đó.',
        'Hai: cơ chế dự phòng có thể là cái bẫy. Groq lỗi, app gọi qwen3 tám tỷ trên VPS nhỏ: hoặc model chưa được tải, lỗi ngay, hoặc tải được nhưng ăn hết RAM.',
        'Ba: tìm kiếm chưa dùng index của pgvector. Vài nghìn sản phẩm thì ổn. Lớn hơn nhiều thì nên chuyển phép tính xuống PostgreSQL. Đó là việc của code, bài này chỉ ghi nhận.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Chọn cách chạy',
      html: `
${head('Phần 2 · Chọn tuyến', 'Ba cách chạy AI')}
${box(50, 150, 380, 300, '<span class="big">🅰️</span><b>Groq + Ollama nhỏ</b><small>embedding: <code>nomic-embed-text</code> trên VPS (~274 MB)</small><small>trả lời: Groq</small><small style="margin-top:6px"><b>RAM thấp</b> · VPS 2–4 GB</small>', { in: 1, tone: 'green' })}
${box(450, 150, 380, 300, '<span class="big">🅱️</span><b>Toàn bộ Ollama</b><small>embedding + trả lời trên VPS</small><small style="margin-top:6px"><b>RAM cao</b>: ước lượng ~8 GB cho model 7B · dữ liệu không ra ngoài</small>', { in: 2, tone: 'amber' })}
${box(850, 150, 380, 300, '<span class="big">🅲</span><b>Ollama máy riêng</b><small>máy có GPU · cần VPN giữa hai máy</small><small style="margin-top:6px">không tốn RAM VPS</small>', { in: 3, tone: 'blue' })}
${pill(140, 470, '⭐ đề xuất cho Ondo-Shop', { in: 1, tone: 'green', style: 'font-size:18px' })}
${box(50, 530, 580, 105, '<b>Groq lỗi thì sao? Cách 1</b><small>tải model chat <b>nhỏ</b> 1–2B làm dự phòng · chậm, kém hơn nhưng vẫn trả lời</small>', { in: 4, tone: 'muted' })}
${box(650, 530, 580, 105, '<b>Cách 2</b><small>không tải model chat · khách nhận thông báo lỗi gọn · ít RAM</small>', { in: 5, tone: 'muted' })}`,
      say: [
        'Phần hai: ba cách chạy. Tuyến A: Groq kết hợp một Ollama nhỏ. Ollama trên VPS chỉ chạy model embedding, khoảng hai trăm bảy mươi tư megabyte, còn trả lời thì để Groq. RAM thấp, hợp VPS hai tới bốn gigabyte. Đây là đề xuất cho Ondo-Shop, nếu bạn chấp nhận gửi câu hỏi ra dịch vụ ngoài.',
        'Tuyến B: chạy toàn bộ trên Ollama. Tốn RAM cao, ước lượng khoảng tám gigabyte cho model bảy tỷ tham số. Bù lại dữ liệu không ra khỏi máy.',
        'Tuyến C: chạy Ollama trên một máy riêng có GPU, nối với VPS qua mạng riêng. Không tốn RAM VPS, nhưng phải lo thêm một máy.',
        'Với tuyến A còn một quyết định: Groq lỗi thì sao? Cách một: tải thêm một model chat nhỏ, một hai tỷ tham số, làm dự phòng. Chậm hơn, kém hơn, nhưng vẫn trả lời.',
        'Cách hai: không tải. Groq lỗi thì khách nhận một thông báo lỗi gọn gàng. Đơn giản, ít RAM. Quan trọng là quyết định trước, đừng để sự cố quyết định giùm.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Thêm Ollama vào Compose',
      html: `
${head('Phần 3 · Compose', 'Ollama chỉ trong mạng nội bộ')}
${code(50, 145, 640, [
  { t: 'ollama:', in: 0 },
  { t: '  image: ollama/ollama:${OLLAMA_VERSION:?…} ' + c('# ghim'), in: 0 },
  { t: '  volumes: [ollama-models:/root/.ollama]', in: 0 },
  { t: '  environment:', in: 2 },
  { t: '    OLLAMA_KEEP_ALIVE: "24h"', in: 2, hl: '2' },
  { t: '    OLLAMA_NUM_PARALLEL: "1"', in: 2, hl: '2' },
  { t: '    OLLAMA_MAX_LOADED_MODELS: "1"', in: 2, hl: '2' },
  { t: '  deploy: { resources: { limits: { <b>memory: 1g</b> } } }', in: 3, hl: '3' },
  { t: '  networks: [appnet]', in: 1 },
  { t: '  ' + c('# KHÔNG có ports:'), in: 1, hl: '1' },
  { t: 'api: environment:', in: 4 },
  { t: '  Ollama__BaseUrl: http://ollama:11434', in: 4, hl: '4' },
  { t: '  Groq__ApiKey: ${GROQ_API_KEY:-}', in: 4 },
], { title: 'compose.yaml', size: 15 })}
${box(720, 145, 510, 155, '<b>🚪 Không có ports</b><small>API của Ollama <b>không có xác thực</b> · <code>-p 11434</code> mở mọi interface, có thể vượt UFW</small>', { in: 1, tone: 'red' })}
${box(720, 315, 510, 155, '<b>🧠 Giữ model trong RAM 24h</b><small>mặc định rời RAM sau 5 phút rảnh · 1 request, 1 model một lúc</small>', { in: 2, tone: 'blue' })}
${box(720, 485, 510, 150, '<b>🧱 Giới hạn 1 GB</b><small>vượt thì <b>chỉ Ollama</b> bị kill, PostgreSQL không bị kéo theo</small>', { in: 3, tone: 'green' })}`,
      say: [
        'Phần ba: thêm Ollama vào compose. Image ollama chính thức, ghim đúng phiên bản đã thử. Model lưu trong volume ollama models.',
        'Điều quan trọng nhất: không có mục ports. API của Ollama không có xác thực gì cả. Ví dụ trong tài liệu dùng trừ p 11434, mở trên mọi interface, và như bài 2, có thể vượt qua UFW. Ai trên Internet cũng gọi được model của bạn. Trong Compose, api gọi ollama qua mạng nội bộ là đủ.',
        'Ba biến môi trường. Keep alive hai mươi tư giờ: giữ model trong RAM, vì mặc định model bị gỡ sau năm phút rảnh, câu hỏi sau phải chờ nạp lại. Num parallel bằng một và max loaded models bằng một: mỗi lúc chỉ một request, một model, vì mỗi thứ thêm vào đều tốn RAM.',
        'Và giới hạn bộ nhớ một gigabyte cho tuyến A. Ollama vượt giới hạn thì chỉ riêng container Ollama bị kill, không kéo PostgreSQL chết theo.',
        'Bên api, thêm địa chỉ Ollama là http ollama cổng 11434, tên service làm tên máy. Và key Groq đọc từ file env, bí mật như mật khẩu database.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Tải model',
      html: `
${head('Phần 3 · Model', 'Model không nằm trong image')}
${term(70, 160, 1140, 200, [{ cmd: 'docker compose up -d ollama', in: 0 }, { cmd: 'docker compose exec ollama ollama pull nomic-embed-text', in: 0 }, { cmd: 'docker compose exec ollama ollama list', in: 0 }, { cmd: 'docker compose up -d --no-deps api', in: 1 }], { title: 'VPS · deploy' })}
${box(70, 390, 560, 240, '<span class="big">📥</span><b>Tải lại được → không backup</b><small>model nằm trong volume <code>ollama-models</code>; mất thì pull lại</small><small style="margin-top:6px">vector sản phẩm nằm trong PostgreSQL, đã có trong pg_dump</small>', { in: 2, tone: 'green' })}
${box(650, 390, 560, 240, '<span class="big">⚠️</span><b>Đổi model embedding = reindex</b><small>vector của hai model không so được với nhau · số chiều có thể khác cột <code>vector(768)</code> → đổi schema nếu cần, rồi gọi <code>ReindexProducts</code></small>', { in: 3, tone: 'red' })}`,
      say: [
        'Model không nằm sẵn trong image Ollama. Bật container ollama, rồi exec vào chạy ollama pull nomic embed text. Ollama list để xem đã có. Rồi bật lại api với no deps để nó nhận biến môi trường mới.',
        'Bật lại api là bước hay quên: sửa biến môi trường xong mà không tạo lại container, app vẫn chạy với cấu hình cũ.',
        'Model là thứ tải lại được, nên không cần backup volume của nó. Vector của sản phẩm thì nằm trong PostgreSQL, đã có trong pg dump rồi.',
        'Và một cảnh báo: đổi model embedding là phải tính lại toàn bộ vector. Vector của hai model khác nhau không so sánh được, giống đo một cái bằng mét, một cái bằng inch. Số chiều cũng có thể khác cột hiện tại. Đổi schema nếu cần, rồi gọi ReindexProducts.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Chặn lạm dụng',
      html: `
${head('Phần 4 · Chặn lạm dụng', 'Trước khi công khai')}
${box(50, 150, 1180, 70, '⚠️ Hiện tại <code>ReindexProducts</code> và chat <b>không cần đăng nhập</b>, giới hạn chung 250 request/giây/IP', { in: 0, tone: 'red', style: 'font-size:19px' })}
${code(50, 240, 600, [{ t: '[Authorize(Policy = JwtExtensions.AdminPolicy)]', in: 1, hl: '1' }, { t: 'public class RagAdminController …', in: 1 }], { title: 'RagAdminController.cs', size: 16 })}
${code(50, 360, 600, [{ t: 'options.AddPolicy(<span class="s">"ai"</span>, context =&gt;', in: 2 }, { t: '  GetFixedWindowLimiter(User ?? IP ?? "anonymous",', in: 2 }, { t: '    <b>PermitLimit = 10, Window = 1 phút</b>));', in: 2, hl: '2' }, { t: '[EnableRateLimiting(<span class="s">"ai"</span>)] RagChatController', in: 2, hl: '2' }], { title: 'RateLimitExtensions.cs', size: 16 })}
${box(680, 240, 550, 120, '<b>🛎️ Theo IP chỉ đúng khi thấy IP thật</b><small>forwarded headers sai → mọi khách chung IP Nginx, bị chặn cùng lúc</small>', { in: 3, tone: 'amber' })}
${box(680, 375, 550, 110, '<b>✂️ Giới hạn độ dài câu hỏi</b><small>vd. 500 ký tự · câu dài = nhiều token = nhiều tiền</small>', { in: 4, tone: 'blue' })}
${box(680, 500, 550, 135, '<b>📊 Groq giới hạn theo tổ chức</b><small>không theo user của bạn · vượt → <code>429</code> + <code>retry-after</code></small>', { in: 5, tone: 'violet' })}
${box(50, 555, 600, 80, '🔐 Tuyến A gửi câu hỏi + mô tả sản phẩm sang Groq → ghi rõ trong chính sách riêng tư', { in: 6, tone: 'muted', style: 'font-size:16px' })}`,
      say: [
        'Phần bốn: chặn lạm dụng trước khi công khai. Hiện tại endpoint ReindexProducts và hai endpoint chat không yêu cầu đăng nhập, chỉ bị giới hạn chung hai trăm năm mươi request mỗi giây cho mỗi IP. Mà mỗi câu hỏi tốn một lần embedding cộng một lần gọi model.',
        'Sửa thứ nhất: gắn Authorize với policy admin cho RagAdminController. Chỉ admin được tính lại vector toàn bộ sản phẩm.',
        'Sửa thứ hai: thêm một policy giới hạn tên ai: mỗi người dùng, hoặc mỗi IP nếu chưa đăng nhập, tối đa mười câu hỏi mỗi phút. Gắn nó lên controller chat.',
        'Nhưng giới hạn theo IP chỉ đúng khi API thấy IP thật của khách, tức là forwarded headers phải cấu hình đúng như bài 7. Sai chỗ đó thì mọi khách chung một IP của Nginx, và bị chặn cùng lúc.',
        'Thêm: giới hạn độ dài câu hỏi, ví dụ năm trăm ký tự. Câu càng dài càng nhiều token, càng nhiều tiền.',
        'Và nhớ rằng Groq giới hạn theo tổ chức của bạn, không theo từng khách. Vượt thì nhận mã 429 kèm thời gian chờ.',
        'Cuối cùng về dữ liệu: tuyến A gửi câu hỏi của khách và mô tả sản phẩm sang Groq. Nếu câu hỏi có thể chứa thông tin cá nhân, ghi rõ trong chính sách riêng tư, hoặc chọn tuyến B, C.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Khi AI lỗi',
      html: `
${head('Phần 5 · Khi AI lỗi', 'AI lỗi không được kéo cả shop sập')}
${table(50, 150, 1180, [['Sự cố', 'App làm gì', 'Khách thấy'], ['Groq 429 / sập', 'log cảnh báo, gọi Ollama dự phòng', 'chậm hơn, hoặc lỗi nếu không có dự phòng'], ['Ollama dừng (stream)', 'embedding lỗi → gửi 1 dòng lỗi', 'thông báo gọn'], ['Ollama dừng (<code>Ask</code>)', 'exception → middleware', 'mã 500'], ['Model trả lời quá lâu', 'HttpClient hết giờ sau <b>100 giây</b>', 'lỗi sau khi chờ lâu'], ['SSE im lặng quá lâu', 'Nginx cắt khi giữa 2 lần đọc quá <code>proxy_read_timeout</code>', 'câu trả lời đứt giữa chừng']], { in: 1, size: 16, rowIn: [1, 2, 2, 3, 3] })}
${box(50, 480, 1180, 150, '<b>🛡️ Ba lớp cách ly</b><small style="font-size:19px">readiness <b>không</b> gọi AI (Bài 7) · Ollama có giới hạn RAM riêng · khách vẫn xem hàng, đặt hàng bình thường dù chat không trả lời</small>', { in: 4, tone: 'green' })}`,
      say: [
        'Phần năm: khi nhà cung cấp AI lỗi, app phản ứng thế nào? Đọc source thì thấy mấy trường hợp.',
        'Groq trả 429 hoặc sập: app ghi log cảnh báo rồi gọi Ollama dự phòng. Khách thấy chậm hơn, hoặc lỗi nếu bạn không tải model dự phòng.',
        'Ollama dừng khi đang trả lời kiểu stream: khách nhận một dòng thông báo lỗi gọn. Nhưng với endpoint Ask không stream, exception đi thẳng ra middleware, khách nhận mã 500.',
        'Model trả lời quá lâu: HttpClient mặc định hết giờ sau một trăm giây. Còn luồng SSE im lặng quá lâu giữa hai lần gửi chữ thì Nginx cắt theo proxy read timeout, câu trả lời đứt giữa chừng.',
        'Nguyên tắc chung: AI lỗi không được kéo cả shop sập theo. Readiness không gọi AI, Ollama có giới hạn RAM riêng, và khách vẫn xem hàng, đặt hàng bình thường dù chat không trả lời. Chat là tính năng phụ, đừng để nó thành điểm chết của cả hệ thống.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Đo trước khi tin',
      html: `
${head('Phần 6 · Đo', 'Đo trước khi tin')}
${term(70, 160, 1140, 190, [{ cmd: "docker compose logs api --since 10m | grep 'RAG latency'", in: 0 }, { out: 'RAG latency embed=180ms search=12ms answer=2.4s provider=Groq', in: 0, tone: 'muted' }, { cmd: 'docker stats --no-stream', in: 1 }, { cmd: 'free -h', in: 1 }], { title: 'VPS · deploy' })}
${box(70, 380, 360, 250, '<span class="big">🧠</span><b>RAM của Ollama</b><small>khi rảnh và khi đang trả lời</small>', { in: 2, tone: 'blue' })}
${box(460, 380, 360, 250, '<span class="big">⏱️</span><b>Thời gian trả lời</b><small>của Groq và của dự phòng</small>', { in: 2, tone: 'amber' })}
${box(850, 380, 360, 250, '<span class="big">🏷️</span><b>Provider thật sự dùng</b><small><code>Groq</code> hay <code>Ollama (Fallback from Groq)</code></small>', { in: 2, tone: 'violet' })}`,
      say: [
        'Phần cuối: đo trước khi tin. App đã ghi sẵn log thời gian cho từng câu hỏi. Lọc log của api theo chữ RAG latency, bạn thấy thời gian từng bước và provider nào đã trả lời.',
        'Docker stats cho RAM của từng container: ollama, api, db. Free trừ h cho RAM của cả máy.',
        'Ghi ba con số vào sổ vận hành: RAM của Ollama khi rảnh và khi đang trả lời, thời gian trả lời của Groq và của dự phòng, và provider thật sự được dùng. Nếu log toàn thấy fallback from Groq mà bạn không biết, đó là dấu hiệu Groq đang có vấn đề.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Đúng hay sai?')}
${table(70, 160, 1140, [['Câu', 'Đáp án'], ['① Đã có Groq key thì bỏ Ollama đi cho nhẹ', '<span data-in="1">❌ embedding luôn gọi Ollama</span>'], ['② Mở <code>11434:11434</code> để tiện debug', '<span data-in="1">❌ Ollama không có xác thực · chỉ mạng nội bộ</span>'], ['③ Volume <code>ollama-models</code> phải backup hằng đêm', '<span data-in="1">❌ tải lại được · vector đã nằm trong PostgreSQL</span>'], ['④ Đổi sang model embedding khác, không cần làm gì thêm', '<span data-in="1">❌ phải reindex, có thể đổi số chiều</span>'], ['⑤ Chat lỗi thì readiness nên trả 503', '<span data-in="1">❌ readiness không gọi AI · shop vẫn bán hàng</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm câu, đúng hay sai?', pause: 'Trả lời đúng/sai cho cả 5 câu rồi xem tiếp.' },
        'Đáp án: lại cả năm đều sai. Có Groq vẫn cần Ollama cho embedding. Không mở cổng Ollama, vì nó không có xác thực. Không cần backup model, tải lại được. Đổi model embedding phải reindex. Và chat lỗi thì readiness vẫn ready, vì shop vẫn bán hàng được.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 155, 1140, [
  [1, '🧩 Ondo-Shop <b>luôn</b> cần Ollama cho embedding · Groq chỉ thay phần trả lời'],
  [2, '🅰️ VPS nhỏ: Groq + <code>nomic-embed-text</code> · quyết định trước dự phòng khi Groq lỗi'],
  [3, '🚪 Ollama không có xác thực: <b>không</b> <code>ports:</code> · giới hạn RAM riêng'],
  [4, '📥 Model tải lại được, không backup · đổi model embedding = reindex'],
  [5, '🚦 Reindex chỉ admin · rate limit riêng cho chat · giới hạn độ dài câu hỏi'],
  [6, '🛡️ AI lỗi không được làm shop sập · đo RAM, thời gian, provider'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → Lab 6: bật chat AI trên VPS → <b>Bài 15:</b> quan sát, bảo mật và xử lý sự cố', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: Ondo-Shop luôn cần Ollama cho embedding, Groq chỉ thay phần trả lời.',
        'Hai: VPS nhỏ thì chọn Groq cộng model embedding nhỏ, và quyết định trước chuyện dự phòng.',
        'Ba: Ollama không có xác thực, không mở cổng, và có giới hạn RAM riêng.',
        'Bốn: model tải lại được, không cần backup. Đổi model embedding thì phải reindex.',
        'Năm: reindex chỉ cho admin, rate limit riêng cho chat, giới hạn độ dài câu hỏi.',
        'Sáu: AI lỗi không được làm shop sập, và luôn đo trước khi tin. Làm Lab 6 nhé. Bài sau mình học cách quan sát, bảo mật và xử lý sự cố.',
      ],
    },
  ],
};
