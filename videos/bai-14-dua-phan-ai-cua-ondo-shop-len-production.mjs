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
      title: 'Trợ lý AI làm gì',
      html: `
${head('Phần 1 · Nói bằng lời thường', 'Trợ lý AI làm gì')}
${pill(50, 160, '💬 câu hỏi', { in: 1, tone: 'blue', style: 'font-size:19px' })}
${arrow(190, 182, 230, 182, { in: 1 })}
${pill(240, 160, '🔢 vector (Ollama)', { in: 1, tone: 'violet', style: 'font-size:19px' })}
${arrow(450, 182, 490, 182, { in: 2 })}
${pill(500, 160, '📏 so với mọi sản phẩm', { in: 2, tone: 'teal', style: 'font-size:19px' })}
${arrow(770, 182, 810, 182, { in: 2 })}
${pill(820, 160, '🏆 5 gần nhất', { in: 2, tone: 'green', style: 'font-size:19px' })}
${arrow(975, 182, 1015, 182, { in: 3 })}
${pill(1025, 160, '✍️ Groq viết', { in: 3, tone: 'amber', style: 'font-size:19px' })}
${table(50, 240, 1180, [['Việc', 'Ai làm', 'Trong dự án mẫu'], ['Biến chữ thành <b>vector</b> (embedding)', '<b>luôn là Ollama</b>', '<code>nomic-embed-text</code>, 768 số'], ['Tìm sản phẩm gần nhất', 'API tự tính cosine trong RAM', 'vector lưu cột <code>real[]</code>, không cần pgvector'], ['Viết câu trả lời', '<b>Groq</b> có key · không: Ollama chat · không: câu chung', 'Groq <code>llama-3.1-8b-instant</code>']], { in: 4, size: 17, rowIn: [4, 5, 6] })}
${box(50, 525, 560, 110, '<b>① Dùng Groq vẫn phải có Ollama</b><small>Groq không làm embedding · code luôn gọi Ollama cho bước đó</small>', { in: 7, tone: 'blue' })}
${box(650, 525, 580, 110, '<b>② Đây gọi là RAG</b><small>tìm tài liệu liên quan trước (5 sản phẩm), rồi mới nhờ model viết · model không bịa ra sản phẩm không có</small>', { in: 8, tone: 'green' })}`,
      say: [
        'Phần một: trước khi chọn máy, hiểu trợ lý AI của shop làm gì, nói bằng lời thường.',
        'Khách gõ một câu hỏi, ví dụ tôi cần đồ uống cà phê. Bước một: câu hỏi được biến thành một dãy bảy trăm sáu mươi tám con số, gọi là vector, hay embedding. Hai câu có nghĩa gần nhau sẽ cho hai dãy số gần nhau.',
        'Bước hai: API so dãy số đó với vector của từng sản phẩm, bằng một phép đo gọi là cosine, rồi lấy năm sản phẩm gần nhất.',
        'Bước ba: gửi câu hỏi cùng năm sản phẩm đó cho một model ngôn ngữ, ở đây là Groq, để nó viết câu trả lời cho dễ đọc.',
        'Ai làm bước nào? Biến chữ thành vector thì luôn luôn là Ollama, chạy ngay trên VPS, model nomic embed text.',
        'Tìm sản phẩm gần nhất thì API tự tính trong bộ nhớ. Vector lưu trong một cột mảng số thực bình thường của PostgreSQL, nên không cần extension pgvector.',
        'Viết câu trả lời: có key Groq thì gọi Groq. Không có thì dùng model chat của Ollama nếu bạn đặt. Không có cả hai thì khách vẫn nhận năm sản phẩm, kèm một câu chung chung.',
        'Kết luận đầu tiên: dùng Groq vẫn phải có Ollama, vì Groq không làm bước biến chữ thành vector.',
        'Cách làm tìm trước rồi mới nhờ model viết này có tên là RAG. Lợi ích: model chỉ nói về những sản phẩm shop thật sự có, không bịa ra.',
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
      title: 'Bật Ollama trong Compose',
      html: `
${head('Phần 3 · Compose', 'Ollama có sẵn, chỉ chưa bật')}
${code(50, 145, 640, [
  { t: 'ollama:', in: 0 },
  { t: '  image: ollama/ollama:${OLLAMA_VERSION:-0.40.22} ' + c('# ghim'), in: 0 },
  { t: '  <b>profiles: [ai]</b>', in: 0, hl: '0' },
  { t: '  volumes: [ollama:/root/.ollama]', in: 0 },
  { t: '  <b>mem_limit: ${OLLAMA_MEM_LIMIT:-1g}</b>', in: 2, hl: '2' },
  { t: '  networks: [appnet]', in: 1 },
  { t: '  ' + c('# KHÔNG có ports:'), in: 1, hl: '1' },
  { t: c('# x-api-env (đã có):'), in: 3 },
  { t: 'Ai__Enabled: ${AI_ENABLED:-false}', in: 3, hl: '3' },
  { t: 'Ollama__BaseUrl: http://ollama:11434', in: 3 },
  { t: 'Groq__ApiKey: ${GROQ_API_KEY:-}', in: 3 },
], { title: 'deploy/vps/compose.yaml (trích)', size: 15 })}
${box(720, 145, 510, 155, '<b>🎛️ profiles: [ai]</b><small>chỉ chạy khi <code>.env</code> có <code>COMPOSE_PROFILES=ai</code> · không làm AI thì không tốn chút RAM nào</small>', { in: 0, tone: 'blue' })}
${box(720, 315, 510, 155, '<b>🚪 Không có ports</b><small>API của Ollama <b>không có xác thực</b> · <code>-p 11434</code> mở mọi interface, có thể vượt UFW</small>', { in: 1, tone: 'red' })}
${box(720, 485, 510, 150, '<b>🧱 Giới hạn 1 GB</b><small>đo được ~870 MB · vượt thì <b>chỉ Ollama</b> bị kill, PostgreSQL không bị kéo theo</small>', { in: 2, tone: 'green' })}`,
      say: [
        'Phần ba: file compose trên VPS ở bài 11 đã có sẵn service ollama, chỉ chưa bật. Dòng profiles ai nghĩa là service này chỉ chạy khi file env có COMPOSE PROFILES bằng ai. Chưa làm AI thì nó không tốn chút RAM nào.',
        'Điều quan trọng nhất: không có mục ports. API của Ollama không có xác thực gì cả. Ví dụ trong tài liệu dùng trừ p 11434, mở trên mọi interface, và như bài 2, có thể vượt qua UFW. Ai trên Internet cũng gọi được model của bạn. Trong Compose, api gọi ollama qua mạng nội bộ là đủ.',
        'Giới hạn bộ nhớ một gigabyte. Đo thật với model nomic embed text: khoảng tám trăm bảy mươi megabyte, vừa đủ, không còn chỗ cho model chat. Ollama vượt giới hạn thì chỉ riêng container Ollama bị kill, không kéo PostgreSQL chết theo.',
        'Bên api, các biến AI cũng đã có trong khối x api env: bật tắt AI, địa chỉ Ollama là http ollama cổng 11434, và key Groq đọc từ file env, bí mật như mật khẩu database.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Bật lên và tạo vector',
      html: `
${head('Phần 3 · Bật lên', 'Model không nằm trong image')}
${term(70, 145, 1140, 262, [{ cmd: 'nano .env    ' + c('# COMPOSE_PROFILES=ai · AI_ENABLED=true · GROQ_API_KEY=…'), in: 0 }, { cmd: 'docker compose up -d ollama', in: 0 }, { cmd: 'docker compose exec ollama ollama pull nomic-embed-text', in: 0 }, { cmd: 'docker compose up -d --no-deps api', in: 1 }, { cmd: 'curl -fsS http://127.0.0.1:8080/api/v1/ai/status', in: 1 }, { out: '{"enabled":true,"chatProvider":"groq"}', in: 1, tone: 'muted' }], { title: 'VPS · deploy' })}
${box(70, 420, 560, 215, '<span class="big">🔄</span><b>Admin bấm “Cập nhật chỉ mục AI”</b><small>tạo vector cho mọi sản phẩm · 6 sản phẩm ≈ 1,2 giây · sản phẩm mới chưa có vector cho tới lần bấm sau</small><small style="margin-top:6px">model, vector đều tạo lại được → <b>không</b> backup volume <code>ollama</code></small>', { in: 2, tone: 'green' })}
${box(650, 420, 560, 215, '<span class="big">⚠️</span><b>Đổi model embedding = reindex</b><small>vector của hai model không so được với nhau · đổi cả <code>Ai__EmbeddingDimensions</code> cho khớp · ghim tag model, đừng dùng <code>latest</code></small>', { in: 3, tone: 'red' })}`,
      say: [
        'Bật lên: sửa file env, đặt COMPOSE PROFILES bằng ai, AI ENABLED bằng true, và key Groq nếu có. Bật container ollama, rồi exec vào chạy ollama pull nomic embed text, vì model không nằm sẵn trong image.',
        'Rồi bật lại api với no deps để nó nhận biến môi trường mới, và gọi status để chắc AI đã bật. Bật lại api là bước hay quên: sửa biến xong mà không tạo lại container, app vẫn chạy với cấu hình cũ.',
        'Cuối cùng, đăng nhập admin trên trang web, bấm nút cập nhật chỉ mục AI để tạo vector cho mọi sản phẩm. Sáu sản phẩm mất khoảng một giây. Model và vector đều tạo lại được, nên không cần backup volume của Ollama.',
        'Một cảnh báo: đổi model embedding là phải tính lại toàn bộ vector. Vector của hai model khác nhau không so sánh được, giống đo một cái bằng mét, một cái bằng inch. Vì vậy ghim một tag model cụ thể, đừng để latest tự đổi.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Chặn lạm dụng',
      html: `
${head('Phần 4 · Chặn lạm dụng', 'Ba lớp, đã thử thật')}
${table(50, 150, 1180, [['Lớp', 'Trong dự án mẫu', 'Đã chạy'], ['Việc tốn kém chỉ cho admin', '<code>reindex</code> có <code>.RequireAuthorization("Admin")</code>', 'không đăng nhập → <b>401</b>'], ['Giới hạn tần suất', 'policy <code>ai</code>: 10 câu/phút mỗi tài khoản, hoặc mỗi IP', '11 câu liền → <b>429</b>'], ['Giới hạn độ dài', '3–300 ký tự', 'câu 2 ký tự → <b>400</b>']], { in: 0, size: 17, rowIn: [1, 2, 3] })}
${box(50, 375, 580, 125, '<b>🛎️ Theo IP chỉ đúng khi thấy IP thật</b><small><code>KNOWN_PROXY</code> sai → mọi khách chung IP Nginx, cả shop chỉ được 10 câu/phút</small>', { in: 4, tone: 'amber' })}
${box(650, 375, 580, 125, '<b>📊 Hai loại 429</b><small>shop trả cho khách (đúng thiết kế) · Groq trả cho shop (cả shop hết hạn mức, chỉ thấy trong log)</small>', { in: 5, tone: 'violet' })}
${box(50, 520, 1180, 110, '🔐 Tuyến A gửi câu hỏi + mô tả 5 sản phẩm sang Groq → nếu câu hỏi có thể chứa thông tin cá nhân, ghi rõ trong chính sách riêng tư', { in: 6, tone: 'muted', style: 'font-size:18px' })}`,
      say: [
        'Phần bốn: chặn lạm dụng trước khi công khai. Mỗi câu hỏi tốn một lần tạo vector trên VPS, và có thể một lần gọi Groq. Dự án mẫu có ba lớp chặn, mình đã thử cả ba.',
        'Lớp một: việc tốn kém như reindex chỉ admin được gọi. Không đăng nhập mà gọi thì nhận 401.',
        'Lớp hai: policy giới hạn tên ai, mỗi tài khoản, hoặc mỗi IP nếu chưa đăng nhập, tối đa mười câu mỗi phút. Hỏi mười một câu liền thì những câu cuối nhận 429.',
        'Lớp ba: câu hỏi phải từ ba tới ba trăm ký tự. Câu càng dài càng nhiều token, càng nhiều tiền.',
        'Nhưng giới hạn theo IP chỉ đúng khi API thấy IP thật của khách, tức là KNOWN PROXY phải đúng như bài 7. Sai chỗ đó thì mọi khách chung một IP của Nginx, và cả shop chỉ được mười câu mỗi phút.',
        'Và phân biệt hai loại 429. Shop trả 429 cho một khách hỏi quá nhiều: đúng thiết kế. Còn Groq trả 429 cho shop nghĩa là cả tài khoản Groq của bạn đã hết hạn mức, chỉ thấy trong log API.',
        'Cuối cùng về dữ liệu: tuyến A gửi câu hỏi của khách và mô tả năm sản phẩm sang Groq. Nếu câu hỏi có thể chứa thông tin cá nhân, ghi rõ trong chính sách riêng tư, hoặc chọn tuyến B.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Khi AI lỗi',
      html: `
${head('Phần 5 · Khi AI lỗi', 'AI lỗi không được kéo cả shop sập')}
${table(50, 145, 1180, [['Sự cố', 'App làm gì', 'Khách thấy'], ['Groq sai key / 429 / sập', 'log <code>Groq answered 401. Falling back.</code>', '5 sản phẩm + câu chung, không có câu viết sẵn'], ['Ollama dừng', 'không tạo được vector · mã HTTP <b>tùy đường</b> ↓', '“Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường.”'], ['Ollama quá lâu', 'hết giờ sau 60 giây → như dòng trên', 'thông báo tạm nghỉ sau khi chờ'], ['Stream im lặng quá lâu', 'Nginx cắt theo <code>proxy_read_timeout</code> (300s cho <code>ask-stream</code>)', 'câu trả lời đứt giữa chừng']], { in: 1, size: 15, rowIn: [1, 2, 2, 2] })}
${box(50, 378, 580, 180, '<b>POST /api/v1/ai/ask</b> <small>gọi một lần</small><small style="font-size:19px;margin-top:6px">mã <b>503</b> · JSON <code>"success":false</code> + câu “tạm nghỉ”</small><small style="font-size:19px">log: <code>AI ask failed</code></small>', { in: 3, tone: 'amber' })}
${box(650, 378, 580, 180, '<b>GET /api/v1/ai/ask-stream</b> <small>ô trợ lý trên trang</small><small style="font-size:19px;margin-top:6px">mã <b>200</b> <code>text/event-stream</code> · <code>event: error</code> + câu “tạm nghỉ”</small><small style="font-size:19px">log: <code>AI stream failed</code></small>', { in: 4, tone: 'violet' })}
${box(50, 574, 1180, 106, '🛡️ Đã thử: tắt Ollama → <code>/api/v1/product</code> vẫn <b>200</b>, <code>/health/ready</code> vẫn <b>ready</b> · đếm lỗi AI theo <b>dòng log</b>, đếm 5xx sẽ sót đường stream', { in: 5, tone: 'green', style: 'font-size:19px' })}`,
      say: [
        'Phần năm: khi nhà cung cấp AI lỗi, app phản ứng thế nào? Mình đã thử từng trường hợp trên lab.',
        'Groq sai key, hết hạn mức hay sập: app ghi một dòng cảnh báo vào log, rồi bỏ qua bước viết câu trả lời. Khách vẫn nhận năm sản phẩm, chỉ thiếu câu trả lời viết sẵn.',
        'Ollama dừng hoặc quá lâu: không tạo được vector, khách nhận câu: trợ lý AI đang tạm nghỉ, bạn vẫn xem và mua hàng bình thường. Còn luồng stream im lặng quá lâu thì Nginx cắt, câu trả lời đứt giữa chừng.',
        'Nhưng cùng một lỗi Ollama, hai đường trả lời khác nhau. Đường ask, gọi một lần, trả mã 503 kèm JSON có câu tạm nghỉ, và log ghi AI ask failed.',
        'Còn ô trợ lý trên trang dùng đường ask stream. Server đã gửi mã 200 để mở luồng ngay từ đầu, nên lỗi xảy ra sau đó chỉ báo được bằng một sự kiện tên error trong luồng. Log ghi AI stream failed. Trong tab Network bạn thấy 200, phải mở tab EventStream của request đó mới thấy lỗi.',
        'Và điều quan trọng nhất: lúc tắt Ollama, trang sản phẩm vẫn trả 200, health ready vẫn ready. Nguyên tắc chung: AI lỗi thì khách nhận một câu dễ hiểu, shop vẫn chạy. Có điều, nếu chỉ đếm mã 5xx, bạn sẽ bỏ sót mọi lỗi của đường stream, nên phải đếm theo dòng log.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Đo trước khi tin',
      html: `
${head('Phần 6 · Đo', 'Đo trước khi tin')}
${term(70, 150, 1140, 250, [{ cmd: "docker compose logs api --since 10m | grep -E 'ai/ask|Groq|AI (ask|stream) failed'", in: 0 }, { out: 'rid=… POST /api/v1/ai/ask -&gt; 200 in 299 ms from 203.0.113.7 (https)', in: 0, tone: 'muted' }, { cmd: "docker compose logs api --since 1h | grep -cE 'AI (ask|stream) failed'", in: 1 }, { out: '# đếm số câu hỏi lỗi trong 1 giờ: cả /ask (503) lẫn ask-stream (200 + event: error)', in: 1, tone: 'amber' }, { cmd: 'docker stats --no-stream', in: 2 }, { cmd: 'free -h', in: 2 }], { title: 'VPS · deploy' })}
${box(70, 425, 360, 220, '<span class="big">🧠</span><b>RAM của Ollama</b><small>khi rảnh và sau khi hỏi</small>', { in: 3, tone: 'blue' })}
${box(460, 425, 360, 220, '<span class="big">⏱️</span><b>Thời gian trả lời</b><small>có Groq và không có Groq</small>', { in: 3, tone: 'amber' })}
${box(850, 425, 360, 220, '<span class="big">🏷️</span><b>Provider thật sự dùng</b><small>trường <code>provider</code>: <code>groq</code>, <code>ollama</code> hay <code>none</code></small>', { in: 3, tone: 'violet' })}`,
      say: [
        'Phần cuối: đo trước khi tin. Mỗi request có một dòng log kèm thời gian. Lọc log của api theo đường dẫn ai ask, theo chữ Groq, và theo hai dòng lỗi AI ask failed và AI stream failed, bạn thấy từng câu mất bao lâu, có lỗi hay chuyển dự phòng không.',
        'Thêm cờ c cho grep thì nó đếm số dòng khớp thay vì in ra. Đếm hai dòng lỗi đó trong một giờ, bạn có số câu hỏi lỗi, kể cả những lỗi nằm trong luồng stream mà mã HTTP vẫn là 200.',
        'Docker stats cho RAM của từng container: ollama, api, db. Free trừ h cho RAM của cả máy.',
        'Ghi các con số vào sổ vận hành: RAM của Ollama khi rảnh và sau khi hỏi, thời gian trả lời có Groq và không có Groq, provider thật sự được dùng, và số câu hỏi lỗi. Nếu kết quả toàn thấy provider none mà bạn đã đặt key Groq, đó là dấu hiệu Groq đang có vấn đề.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Đúng hay sai?')}
${table(70, 160, 1140, [['Câu', 'Đáp án'], ['① Đã có Groq key thì bỏ Ollama đi cho nhẹ', '<span data-in="1">❌ embedding luôn gọi Ollama</span>'], ['② Mở <code>11434:11434</code> để tiện debug', '<span data-in="1">❌ Ollama không có xác thực · chỉ mạng nội bộ</span>'], ['③ Volume <code>ollama</code> phải backup hằng đêm', '<span data-in="1">❌ tải lại được · vector đã nằm trong PostgreSQL</span>'], ['④ Đổi sang model embedding khác, không cần làm gì thêm', '<span data-in="1">❌ phải reindex, có thể đổi số chiều</span>'], ['⑤ Chat lỗi thì readiness nên trả 503', '<span data-in="1">❌ readiness không gọi AI · shop vẫn bán hàng</span>']], { in: 0, size: 19 })}`,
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
  [1, '🧩 Câu hỏi → vector (Ollama) → 5 sản phẩm gần nhất → Groq viết · <b>luôn</b> cần Ollama'],
  [2, '🅰️ VPS nhỏ: Groq + <code>nomic-embed-text</code> · quyết định trước dự phòng khi Groq lỗi'],
  [3, '🚪 Ollama không có xác thực: <b>không</b> <code>ports:</code> · <code>profiles: [ai]</code> · giới hạn RAM riêng'],
  [4, '📥 Model tải lại được, không backup · đổi model embedding = reindex'],
  [5, '🚦 Reindex chỉ admin · 10 câu/phút · câu hỏi 3–300 ký tự'],
  [6, '🛡️ AI lỗi → câu dễ hiểu (<code>/ask</code> 503 · <code>ask-stream</code> 200 + <code>event: error</code>), shop vẫn chạy · đếm lỗi theo log'],
], { size: 21 })}
${box(70, 550, 1140, 90, '📝 Quiz → Lab 6: bật chat AI trên VPS → <b>Bài 15:</b> quan sát, bảo mật và xử lý sự cố', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: câu hỏi thành vector nhờ Ollama, tìm năm sản phẩm gần nhất, rồi Groq viết câu trả lời. Nên luôn cần Ollama.',
        'Hai: VPS nhỏ thì chọn Groq cộng model embedding nhỏ, và quyết định trước chuyện dự phòng.',
        'Ba: Ollama không có xác thực, không mở cổng, chỉ bật khi cần, và có giới hạn RAM riêng.',
        'Bốn: model tải lại được, không cần backup. Đổi model embedding thì phải reindex.',
        'Năm: reindex chỉ cho admin, mười câu mỗi phút, câu hỏi từ ba tới ba trăm ký tự.',
        'Sáu: AI lỗi thì khách nhận một câu dễ hiểu, shop vẫn chạy. Đường ask trả 503, còn đường stream trả 200 kèm sự kiện error, nên đếm lỗi theo dòng log, và luôn đo trước khi tin. Làm Lab 6 nhé. Bài sau mình học cách quan sát, bảo mật và xử lý sự cố.',
      ],
    },
  ],
};
