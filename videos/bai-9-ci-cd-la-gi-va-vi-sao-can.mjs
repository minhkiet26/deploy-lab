// Video bài giảng: Bài 9 - CI/CD là gì và vì sao cần
// Khái niệm: Continuous Integration, Continuous Delivery, Chiến lược deploy, Rollback
import { head, box, text, icon, arrow, bullets, pill, table, code, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;

export default {
  lesson: 'Bài 9 - CI-CD là gì và vì sao cần',
  scenes: [
    // ================================================================ 1
    {
      title: 'Phiên bản mới đi bằng cách nào',
      html: `
${head('Chặng 3 · Bài 9', 'CI/CD là gì và vì sao cần')}
${box(70, 170, 330, 200, '<span class="big">💻</span><b>Máy bạn</b><small>code mới</small>', { in: 0, tone: 'blue' })}
${arrow(405, 270, 875, 270, { in: 0, label: '❓ bằng cách nào', labelDy: -18 })}
${box(880, 170, 330, 200, '<span class="big">🖥️</span><b>VPS</b><small>đã dựng xong</small>', { in: 0, tone: 'green' })}
${box(70, 410, 360, 220, '<span class="big">📅</span><b>Mỗi ngày</b><small>build, chép, chạy lệnh…</small>', { in: 1, tone: 'amber' })}
${box(460, 410, 360, 220, '<span class="big">👥</span><b>Thêm hai bạn cùng code</b><small>ai deploy bản nào?</small>', { in: 1, tone: 'amber' })}
${box(850, 410, 360, 220, '<span class="big">🏖️</span><b>Người duy nhất biết deploy</b><small>đi nghỉ phép</small>', { in: 1, tone: 'red' })}`,
      say: [
        'Chào bạn, mình đi tiếp chặng ba. Đến giờ Ondo-Shop đã sẵn sàng: cấu hình tách khỏi code, migration là bước riêng, VPS đã dựng xong. Câu hỏi tiếp theo: phiên bản mới đi từ máy bạn tới VPS bằng cách nào?',
        'Cách truyền thống là deploy tay: build trên máy, chép file lên server, chạy lệnh. Giờ tưởng tượng làm việc đó mỗi ngày, có thêm hai bạn cùng code, và một hôm người duy nhất biết deploy lại đi nghỉ phép. Bài này giải thích vì sao khóa học không đi đường đó, mà dựng CI CD ngay từ đầu.',
      ],
    },
    // ================================================================ 2
    {
      title: '11 bước deploy tay',
      html: `
${head('Phần 1 · Deploy tay', '11 bước = 11 chỗ có thể quên')}
${bullets(70, 150, 560, [[0, '① Lấy source mới nhất'], [0, '② Chạy test'], [0, '③ Build bản Release'], [1, '④ Sửa config cho môi trường'], [0, '⑤ Remote vào server, copy file'], [1, '⑥ Backup bản cũ']], { size: 20 })}
${bullets(660, 150, 560, [[1, '⑦ Dừng app (file đang chạy bị lock)'], [0, '⑧ Ghi đè file mới'], [0, '⑨ Chạy migration nếu đổi schema'], [0, '⑩ Khởi động lại app'], [0, '⑪ Kiểm tra log, lỗi thì restore']], { size: 20 })}
${box(70, 440, 360, 190, '⚙️ <b>Sửa config tay</b><small>production trỏ nhầm vào DB dev</small>', { in: 1, tone: 'red' })}
${box(460, 440, 360, 190, '🗑️ <b>Quên backup</b><small>lỗi là không có đường lùi</small>', { in: 1, tone: 'red' })}
${box(850, 440, 360, 190, '❓ <b>Không ai biết</b><small>production đang chạy commit nào, ai deploy lúc mấy giờ</small>', { in: 2, tone: 'red' })}`,
      say: [
        'Đây là mười một bước deploy tay điển hình: lấy source, chạy test, build bản Release, sửa config, remote vào server chép file, backup bản cũ, dừng app vì file đang chạy bị khóa, ghi đè, chạy migration, khởi động lại, rồi kiểm tra log, lỗi thì khôi phục.',
        'Mỗi bước là một chỗ con người có thể quên hoặc làm sai. Sửa config bằng tay, rồi production trỏ nhầm vào database dev. Quên backup, lỗi là không còn đường lùi. Dừng app để ghi đè, khách đang thanh toán bị lỗi giữa chừng.',
        'Và tệ nhất: không ai biết production đang chạy commit nào, ai deploy, lúc mấy giờ. Có sự cố là bắt đầu đoán mò.',
      ],
    },
    // ================================================================ 3
    {
      title: 'CI: không conflict mà vẫn vỡ',
      html: `
${head('Phần 2 · CI', 'Hai mảnh ghép đúng, ghép lại sai')}
${code(50, 150, 580, [{ t: c('// PR #1 · ProductService.cs (Ondo-Shop thật)'), in: 0 }, { t: 'Task&lt;List&lt;Product&gt;&gt; <b>GetAllAsync(int page, int size)</b>', in: 0, hl: '0' }], { title: 'Bạn A refactor', size: 16 })}
${code(650, 150, 580, [{ t: c('// PR #2 · ProductController.cs'), in: 0 }, { t: 'var products = _productService.<b>GetAll()</b>;', in: 0, hl: '0' }], { title: 'Bạn B viết theo bản cũ', size: 16 })}
${box(50, 290, 1180, 100, '🔀 Sửa <b>hai file khác nhau</b> → Git <b>không</b> báo conflict → merge xong <code>main</code> không build được', { in: 1, tone: 'red', style: 'font-size:20px' })}
${pill(50, 420, '9h B pull, test ổn', { in: 2, tone: 'blue', style: 'font-size:20px' })}
${arrow(290, 442, 340, 442, { in: 2 })}
${pill(350, 420, '10h A merge', { in: 2, tone: 'amber', style: 'font-size:20px' })}
${arrow(520, 442, 570, 442, { in: 2 })}
${pill(580, 420, '11h B merge dựa trên kết quả lúc 9h 💥', { in: 2, tone: 'red', style: 'font-size:20px' })}
${box(50, 500, 1180, 130, '<b>✅ CI: kiểm tra ngay trên kết quả ghép, mỗi lần, tự động</b><small style="font-size:19px">Git chỉ biết “hai người có sửa cùng dòng không”, không biết “ghép xong có chạy không”</small>', { in: 3, tone: 'green' })}`,
      say: [
        'Phần hai, CI, viết tắt của Continuous Integration, tích hợp liên tục. Xem ví dụ này. Bạn A refactor hàm GetAll thành GetAllAsync có phân trang, trong file ProductService của Ondo-Shop thật. Bạn B, cùng lúc, viết controller gọi hàm GetAll cũ.',
        'Hai người sửa hai file khác nhau, nên Git không hề báo conflict. Merge xong, nhánh main không build được nữa. Không ai sai, nhưng kết quả ghép lại thì sai.',
        'Bạn nói: thì pull main trước khi merge là xong. Vẫn lệch thời gian: chín giờ B pull và test ổn. Mười giờ A merge. Mười một giờ B merge, dựa trên kết quả kiểm tra lúc chín giờ, đã cũ rồi.',
        'Git chỉ biết hai người có sửa cùng dòng không, chứ không biết ghép xong có chạy không. Nên kiểm tra phải chạy ngay trên kết quả ghép, mỗi lần, tự động, không dựa vào trí nhớ con người. Đó là việc của CI.',
      ],
    },
    // ================================================================ 4
    {
      title: 'CI làm những gì',
      html: `
${head('Phần 2 · CI làm gì', 'Ba nhóm việc')}
${box(70, 150, 360, 290, '<span class="big">✅</span><b>Code có đúng?</b><small>build · unit test · integration test với DB thật trong container · coverage</small>', { in: 1, tone: 'green' })}
${box(460, 150, 360, 290, '<span class="big">🧹</span><b>Có sạch, an toàn?</b><small>format · lint · quét secret · quét thư viện lỗ hổng · SAST · quét image</small>', { in: 2, tone: 'blue' })}
${box(850, 150, 360, 290, '<span class="big">📦</span><b>Đóng gói giao cho CD</b><small>build image · push registry (thường chỉ khi merge vào <code>main</code>)</small>', { in: 3, tone: 'violet' })}
${box(70, 470, 560, 160, '<b>🚧 CI đỏ → branch protection chặn merge</b><small>không ai “lỡ tay” đưa code vỡ vào main</small>', { in: 4, tone: 'red' })}
${box(650, 470, 560, 160, '<b>⚠️ CI xanh ≠ code tốt</b><small>chỉ là qua mọi kiểm tra team đặt ra · test sơ sài thì xanh vẫn sai · thiết kế là việc của code review</small>', { in: 5, tone: 'amber' })}`,
      say: [
        'CI làm ba nhóm việc.',
        'Nhóm một trả lời câu hỏi code có đúng không: build, chạy unit test, integration test với database thật dựng bằng container, và đo coverage.',
        'Nhóm hai: code có sạch và an toàn không. Kiểm tra định dạng, lint, quét xem có lỡ commit secret không, quét thư viện có lỗ hổng đã biết, phân tích mã nguồn, và quét image.',
        'Nhóm ba: đóng gói giao cho CD. Build image và đẩy lên registry, thường chỉ khi merge vào main.',
        'CI đỏ thì branch protection chặn merge. Không ai lỡ tay đưa code vỡ vào main được.',
        'Nhưng đừng hiểu nhầm: CI xanh không có nghĩa code tốt. Nó chỉ có nghĩa code qua được mọi kiểm tra mà team đặt ra. Test sơ sài thì CI xanh vẫn sai. Thiết kế và logic vẫn là việc của người review.',
      ],
    },
    // ================================================================ 5
    {
      title: 'CD: Delivery hay Deployment',
      html: `
${head('Phần 3 · CD', 'Delivery hay Deployment?')}
${table(70, 150, 1140, [['', 'Continuous <b>Delivery</b>', 'Continuous <b>Deployment</b>'], ['Lên staging', 'tự động', 'tự động'], ['Lên production', '<b>👤 người bấm duyệt</b>', '🤖 tự động hoàn toàn'], ['Hợp với', 'đa số team, cần kiểm soát', 'test rất mạnh, giám sát + rollback tự động']], { in: 1, size: 19, rowIn: [1, 2, 2] })}
${box(70, 385, 1140, 90, '🎭 <b>Staging</b> = bản sao production, DB và secret riêng · khóa này: <b>không</b> dựng staging, production có người duyệt (Bài 12)', { in: 3, tone: 'green', style: 'font-size:20px' })}
${box(70, 500, 1140, 135, '<b>💬 “Em có deploy.sh rồi, cần gì CD?”</b><small style="font-size:19px">chạy từ laptop = khóa SSH production nằm trên laptop · phải nhớ đúng commit · không lịch sử → CD là <b>đem script đó lên hệ thống tự động</b>: secret tập trung, log, người duyệt, rollback</small>', { in: 5, tone: 'blue' })}`,
      say: [
        'Phần ba, CD. CD lấy sản phẩm đã qua CI, tức là image, và đưa lên server tự động, lần nào cũng giống nhau, có kiểm tra, có đường lùi.',
        'Nhưng chữ D có hai nghĩa. Continuous Delivery: lên staging tự động, nhưng lên production cần một người bấm duyệt. Continuous Deployment: tự động hoàn toàn, merge xong là lên production.',
        'Deployment hoàn toàn hợp với team có bộ test rất mạnh, giám sát và rollback tự động. Đa số team, và những hệ thống cần kiểm soát, chọn Delivery.',
        'Chữ staging xuất hiện ở đây là gì? Staging là một bản sao của production, chạy đúng image sẽ lên production, nhưng database và bí mật riêng, dữ liệu giả. Giống buổi tổng duyệt trước đêm diễn: cùng sân khấu, cùng kịch bản, khán giả là người nhà.',
        'Có staging thì tốn thêm một VPS, hoặc thêm RAM, thêm công. Khóa này không dựng staging: merge xong, một người bấm duyệt, rồi lên production. Vẫn là Continuous Delivery. Bài 12 mình dựng nó, và nói khi nào nên thêm staging.',
        'Có bạn sẽ hỏi: em có script deploy chấm sh rồi, cần gì CD? Script là bước tiến tốt. Nhưng chạy từ máy cá nhân nghĩa là khóa SSH vào production nằm trên laptop, vẫn phải nhớ chạy đúng commit, và không có lịch sử. CD chính là đem cái script đó lên một hệ thống tự động: secret tập trung một chỗ, mỗi lần có log, có người duyệt, có rollback.',
      ],
    },
    // ================================================================ 6
    {
      title: 'CD thay 11 bước tay',
      html: `
${head('Phần 3 · CD làm thay', 'Từng bước tay được ai làm thay?')}
${table(70, 150, 1140, [['Bước tay', 'CD làm thay'], ['④ Sửa config', 'secret theo môi trường (GitHub Environments)'], ['⑤ Copy file', 'pull image từ registry · <b>cùng một image</b> cho staging và production'], ['⑥ Backup bản cũ', 'image cũ vẫn trên registry · backup DB trước migration'], ['⑦⑧⑩ Dừng, ghi đè, khởi động', 'thay container theo chiến lược deploy'], ['⑨ Migration', 'bước migration tự động, trước app mới'], ['⑪ Kiểm tra, lỗi thì restore', 'health check + rollback']], { in: 0, size: 19, rowIn: [0, 1, 2, 3, 3, 3] })}
${box(70, 520, 1140, 110, '🍞 <b>Build một lần, deploy nhiều nơi</b><small style="font-size:19px">staging thử đúng cái image sẽ lên production · không build lại “cho production”</small>', { in: 1, tone: 'green' })}`,
      say: [
        'Ghép lại với mười một bước tay. Bước sửa config được thay bằng secret theo từng môi trường, trên GitHub Environments.',
        'Bước chép file được thay bằng kéo image từ registry. Và quan trọng: staging và production dùng cùng một image. Build một lần, deploy nhiều nơi. Cái bạn đã thử trên staging chính xác là cái lên production, không build lại lần nữa.',
        'Backup bản cũ thì image cũ vẫn nằm trên registry, còn database được backup trước khi migration.',
        'Dừng, ghi đè, khởi động được thay bằng thay container theo một chiến lược deploy. Migration là bước tự động, chạy trước app mới. Và bước kiểm tra cuối được thay bằng health check cùng rollback.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Bốn chiến lược deploy',
      html: `
${head('Phần 4 · Chiến lược deploy', 'Thay app đang chạy bằng cách nào?')}
${box(50, 150, 280, 300, '<span class="big">🔁</span><b>Recreate</b><small>tắt cũ, bật mới</small><small style="margin-top:8px">✅ đơn giản</small><small>❌ có downtime</small>', { in: 0, tone: 'blue' })}
${box(350, 150, 280, 300, '<span class="big">🔄</span><b>Rolling</b><small>thay dần từng instance</small><small style="margin-top:8px">✅ không downtime</small><small>❌ hai phiên bản chạy song song</small>', { in: 1, tone: 'teal' })}
${box(650, 150, 280, 300, '<span class="big">🔵🟢</span><b>Blue-Green</b><small>dựng mới song song, xong thì chuyển traffic</small><small style="margin-top:8px">✅ rollback tức thì</small><small>❌ gấp đôi tài nguyên</small>', { in: 2, tone: 'green' })}
${box(950, 150, 280, 300, '<span class="big">🐤</span><b>Canary</b><small>5–10% người dùng thử trước</small><small style="margin-top:8px">✅ lỗi ảnh hưởng ít người</small><small>❌ cần giám sát tốt</small>', { in: 3, tone: 'amber' })}
${box(50, 475, 580, 160, '<b>🎯 Ondo-Shop: Recreate</b><small>một VPS, một container API · vài giây gián đoạn khi thay · chấp nhận được ở quy mô này (Bài 16)</small>', { in: 4, tone: 'blue' })}
${box(650, 475, 580, 160, '<b>⚠️ Rolling / Canary: hai bản cùng một DB</b><small>schema phải dùng được cho <b>cả hai</b> → lý do của expand–contract ở Bài 8</small>', { in: 5, tone: 'red' })}`,
      say: [
        'Phần bốn: bốn chiến lược thay app đang chạy. Recreate: tắt bản cũ, bật bản mới. Đơn giản nhất, nhưng có vài giây không phục vụ được, gọi là downtime.',
        'Rolling: có nhiều bản sao, thay dần từng cái một. Không downtime, nhưng có lúc hai phiên bản chạy song song.',
        'Blue Green: dựng nguyên bản mới bên cạnh bản cũ, xong thì chuyển toàn bộ lưu lượng sang. Rollback tức thì, chỉ cần chuyển lại. Đổi lại là tốn gấp đôi tài nguyên.',
        'Canary, tên lấy từ con chim hoàng yến thợ mỏ mang xuống hầm để phát hiện khí độc: cho năm đến mười phần trăm người dùng dùng bản mới trước. Lỗi chỉ ảnh hưởng ít người, nhưng cần giám sát tốt và khá phức tạp.',
        'Ondo-Shop chạy một VPS, một container API, nên chọn Recreate: vài giây gián đoạn khi thay container. Ở quy mô này là chấp nhận được. Bài 16 sẽ bàn khi nào cần hơn.',
        'Một lưu ý: với Rolling và Canary, hai phiên bản cùng dùng một database. Schema phải hợp với cả hai. Đó chính là lý do của expand contract ở bài 8.',
      ],
    },
    // ================================================================ 8
    {
      title: 'Thử đoán',
      html: `
${head('Đến lượt bạn', 'Chọn đúng khái niệm')}
${table(70, 160, 1140, [['Tình huống', 'Đáp án'], ['Hai PR sửa hai file, không conflict, merge xong main không build', '<span data-in="1">CI chạy trên kết quả ghép</span>'], ['Merge xong lên staging tự động, production chờ người bấm', '<span data-in="1">Continuous <b>Delivery</b></span>'], ['Cửa hàng muốn 5% khách thử tính năng mới trước', '<span data-in="1">Canary</span>'], ['Muốn rollback tức thì, chấp nhận tốn gấp đôi máy', '<span data-in="1">Blue-Green</span>'], ['CI xanh nhưng tính sai tiền giảm giá', '<span data-in="1">test thiếu / code review · CI xanh ≠ code đúng</span>']], { in: 0, size: 19 })}`,
      say: [
        { t: 'Đến lượt bạn. Năm tình huống, chọn khái niệm đúng cho từng cái.', pause: 'Chọn đáp án cho 5 tình huống rồi xem tiếp.' },
        'Đáp án. Không conflict mà main vỡ: cần CI chạy trên kết quả ghép. Staging tự động, production chờ người bấm: Continuous Delivery. Năm phần trăm khách thử trước: Canary. Rollback tức thì, chấp nhận gấp đôi máy: Blue Green. Còn CI xanh mà tính sai tiền giảm giá: test còn thiếu, và đó là việc của code review. CI xanh không có nghĩa code đúng.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '6 ý mang theo')}
${bullets(70, 160, 1140, [
  [1, '📋 11 bước tay = 11 chỗ quên · không biết production chạy commit nào'],
  [2, '🔀 CI kiểm tra code <b>sau khi ghép</b>, mỗi lần, tự động · đỏ thì chặn merge'],
  [3, '⚠️ CI xanh ≠ code tốt: chỉ là qua mọi kiểm tra team đặt ra'],
  [4, '👤 Delivery: production có người duyệt · 🤖 Deployment: tự động hết'],
  [5, '🍞 Build một lần, deploy nhiều nơi: staging và production cùng image'],
  [6, '🔁 Recreate đơn giản, có downtime ngắn · rolling/canary cần schema tương thích'],
], { size: 22 })}
${box(70, 550, 1140, 90, '📝 Quiz → <b>Bài 10:</b> dựng CI với GitHub Actions và đẩy image lên GHCR', { in: 7, tone: 'teal', style: 'font-size:20px' })}`,
      say: [
        'Chốt lại sáu ý.',
        'Một: mười một bước tay là mười một chỗ có thể quên, và không ai biết production đang chạy commit nào.',
        'Hai: CI kiểm tra code sau khi ghép, mỗi lần, tự động. Đỏ thì chặn merge.',
        'Ba: CI xanh không có nghĩa code tốt.',
        'Bốn: Delivery có người duyệt lên production, Deployment thì tự động hết.',
        'Năm: build một lần, deploy nhiều nơi.',
        'Sáu: Recreate đơn giản nhưng có downtime ngắn, còn rolling và canary cần schema tương thích. Làm quiz nhé, bài sau mình bắt tay dựng CI thật với GitHub Actions.',
      ],
    },
  ],
};
