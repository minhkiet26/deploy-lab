// Video bài giảng: Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core
// Khái niệm: Multi-stage build, Build context, Layer cache, .dockerignore (+ nhắc lại Dockerfile, Image)
import { head, box, text, icon, arrow, bullets, pill, table, code, kw, term } from './lib.mjs';

const c = (s) => `<span class="c">${s}</span>`;
const s = (x) => `<span class="s">${x}</span>`;

export default {
  lesson: 'Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core',
  scenes: [
    // ================================================================ 1
    {
      title: 'Mở đầu: ba cú vấp',
      html: `
${head('Chặng 1 · Bài 1', 'Dockerfile nhiều giai đoạn')}
${box(70, 170, 360, 260, '<span class="big">🐢</span><b>Sửa 1 dòng code</b><small>build lại → tải lại <b>toàn bộ</b> NuGet</small><small style="color:#f87171">⏱️ 3 phút mỗi lần</small>', { in: 1, tone: 'red' })}
${box(460, 170, 360, 260, '<span class="big">📁</span><b>Build trong deploy/</b><small><code>docker build .</code></small><small style="color:#f87171">❌ not found: System/src/…</small>', { in: 2, tone: 'red' })}
${box(850, 170, 360, 260, '<span class="big">🐘</span><b>Image 900 MB</b><small>chứa luôn cả SDK, source</small><small style="color:#f87171">nặng, nhiều thứ thừa</small>', { in: 3, tone: 'red' })}
${pill(70, 470, '① thứ tự lệnh → layer cache', { in: 4, tone: 'violet', style: 'font-size:20px' })}
${pill(460, 470, '② build context', { in: 4, tone: 'violet', style: 'font-size:20px' })}
${pill(850, 470, '③ tách giai đoạn: multi-stage', { in: 4, tone: 'violet', style: 'font-size:20px' })}
${box(70, 560, 1140, 90, '🎯 Cuối bài: tự viết Dockerfile cho Ondo-Shop: build nhanh, đúng thư mục, image gọn, không lọt bí mật', { in: 5, tone: 'teal', style: 'font-size:21px' })}`,
      say: [
        'Chào bạn. Bài trước mình đã hiểu Docker để làm gì. Bài này mình bắt tay viết Dockerfile thật cho Ondo-Shop.',
        'Trước tiên, kể bạn nghe ba cú vấp mà người mới hay gặp. Cú thứ nhất: bạn sửa đúng một dòng trong file Products chấm cs, build lại image, và ngồi chờ ba phút vì Docker tải lại toàn bộ thư viện NuGet.',
        'Cú thứ hai: đồng nghiệp chép Dockerfile vào thư mục deploy, đứng trong đó chạy docker build chấm. Lỗi ngay: không tìm thấy thư mục System.',
        'Cú thứ ba: build xong thì image nặng chín trăm mê ga, vì nó chứa luôn cả bộ SDK và mã nguồn.',
        'Ba cú vấp này đến từ ba chỗ: thứ tự các lệnh, cái gọi là build context, và việc không tách giai đoạn. Hôm nay mình gỡ từng cái một.',
        'Cuối bài, bạn sẽ tự viết được Dockerfile cho Ondo-Shop: build nhanh, chạy đúng thư mục, image gọn, và không lọt bí mật vào trong.',
      ],
    },
    // ================================================================ 2
    {
      title: 'Xưởng mộc và showroom',
      html: `
${head('Ý tưởng chính', 'Xưởng mộc và showroom')}
${box(70, 165, 520, 330, '', { in: 1, tone: 'amber', center: false })}
${text(92, 178, '🪚 Xưởng mộc = giai đoạn build', { in: 1, size: 24, style: 'font-weight:700' })}
${bullets(92, 230, 480, [[1, 'Máy cưa, máy bào: <b>.NET SDK</b>'], [1, 'Gỗ thô, bản vẽ: <b>mã nguồn .cs</b>'], [1, 'Mạt cưa: <b>obj/, cache NuGet</b>']], { size: 21 })}
${text(92, 410, 'Nặng, bừa bộn, nhưng cần để <b>làm ra</b> sản phẩm', { in: 1, size: 18, tone: 'muted', w: 480 })}
${arrow(595, 330, 685, 330, { in: 2, label: '🚚', tone: 'green' })}
${box(690, 165, 520, 330, '', { in: 2, tone: 'teal', center: false })}
${text(712, 178, '🏬 Showroom = image cuối', { in: 2, size: 24, style: 'font-weight:700' })}
${bullets(712, 230, 480, [[2, 'Đèn, kệ trưng bày: <b>runtime ASP.NET</b>'], [2, 'Cái bàn thành phẩm: <b>các file .dll</b>']], { size: 21 })}
${text(712, 410, 'Gọn, sạch, khách vào là dùng được', { in: 2, size: 18, tone: 'muted', w: 480 })}
${box(70, 530, 1140, 120, '<b>Multi-stage build</b><small style="font-size:20px">Một Dockerfile có nhiều <code>FROM</code>. Giai đoạn sau chỉ <code>COPY --from</code> đúng thứ cần từ giai đoạn trước. SDK và source <b>không</b> vào image cuối.</small>', { in: 3, tone: 'violet' })}`,
      say: [
        'Trước khi đọc code, mình muốn bạn có một hình ảnh trong đầu: xưởng mộc và showroom.',
        'Muốn đóng một cái bàn, bạn cần xưởng mộc: máy cưa, máy bào, gỗ thô, bản vẽ. Xong việc thì đầy mạt cưa. Trong thế giới .NET, xưởng mộc là bộ SDK, mã nguồn, và đống file tạm lúc build.',
        'Nhưng khách mua bàn thì đâu cần vào xưởng. Họ vào showroom, chỉ thấy cái bàn đẹp đặt trên kệ. Showroom của mình là image cuối: chỉ có runtime và mấy file dll đã build xong.',
        'Cách làm này có tên là multi-stage build, tức là build nhiều giai đoạn. Một Dockerfile có nhiều chữ FROM. Giai đoạn sau chỉ bốc đúng thứ nó cần từ giai đoạn trước. SDK với mã nguồn ở lại xưởng, không vào image cuối.',
      ],
    },
    // ================================================================ 3
    {
      title: 'Dockerfile mẫu 4 giai đoạn',
      html: `
${head('Phần 1 · Dockerfile IDE sinh ra', 'Bốn giai đoạn, bốn chữ FROM')}
${code(50, 150, 760, [
  { t: `${kw('FROM')} …/aspnet:10.0 ${kw('AS')} base`, in: 1, hl: '1' },
  { t: `${kw('USER')} $APP_UID · ${kw('WORKDIR')} /app · ${kw('EXPOSE')} 8080`, in: 1, hl: '1' },
  { t: `${kw('FROM')} …/sdk:10.0 ${kw('AS')} build`, in: 2, hl: '2' },
  { t: `${kw('COPY')} *.csproj … ${c('# 3 file project')}`, in: 2, hl: '2' },
  { t: `${kw('RUN')} dotnet restore …`, in: 2, hl: '2' },
  { t: `${kw('COPY')} . .`, in: 2, hl: '2' },
  { t: `${kw('RUN')} dotnet build … -o /app/build`, in: 2, hl: '2' },
  { t: `${kw('FROM')} build ${kw('AS')} publish`, in: 3, hl: '3' },
  { t: `${kw('RUN')} dotnet publish … -o /app/publish`, in: 3, hl: '3' },
  { t: `${kw('FROM')} base ${kw('AS')} final`, in: 4, hl: '4' },
  { t: `${kw('COPY')} --from=publish /app/publish .`, in: 4, hl: '4' },
  { t: `${kw('ENTRYPOINT')} [${s('"dotnet"')}, ${s('"MyApp.Api.dll"')}]`, in: 4, hl: '4' },
], { title: 'Dockerfile (Rider / Visual Studio sinh)', size: 18 })}
${box(840, 150, 380, 100, '🏬 <b>base</b><small>showroom trống: chỉ runtime</small>', { in: 1, tone: 'teal', hl: '1' })}
${box(840, 265, 380, 100, '🪚 <b>build</b><small>xưởng mộc: SDK, restore, build</small>', { in: 2, tone: 'amber', hl: '2' })}
${box(840, 380, 380, 100, '📦 <b>publish</b><small>vẫn trong xưởng: gom bản chạy được</small>', { in: 3, tone: 'amber', hl: '3' })}
${box(840, 495, 380, 120, '✅ <b>final = image cuối</b><small>dựa trên base, chỉ chép /app/publish sang</small>', { in: 4, tone: 'green', hl: '4-5' })}`,
      say: [
        'Giờ mình mở Dockerfile mà IDE, như Rider hay Visual Studio, tự sinh cho một dự án ví dụ tên MyApp, gồm ba project Api, Service và Repository. Đếm thử xem: có bốn chữ FROM, tức là bốn giai đoạn.',
        'Giai đoạn đầu tên là base, dựa trên image aspnet, chỉ có runtime. Bạn cứ coi nó là cái showroom trống, chưa bày gì.',
        'Giai đoạn hai tên build, dựa trên image sdk, có đủ đồ nghề biên dịch. Đây là xưởng mộc: chép file project vào, tải thư viện, chép mã nguồn, rồi build.',
        'Giai đoạn ba tên publish, vẫn ở trong xưởng. Nó gom những gì cần để chạy vào thư mục app publish.',
        'Giai đoạn cuối tên final. Nó lấy showroom base làm nền, rồi chỉ chép đúng thư mục publish từ xưởng sang. Đây mới là image bạn thật sự nhận được.',
        'Nên khi ai hỏi image cuối chứa gì, câu trả lời là: runtime ASP.NET cộng với nội dung thư mục publish. Không SDK, không mã nguồn.',
      ],
    },
    // ================================================================ 4
    {
      title: 'Đọc kỹ dòng FROM',
      html: `
${head('Phần 1 · soi một dòng', 'FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base')}
${box(70, 175, 190, 110, `<b>${'FROM'}</b>`, { in: 1, tone: 'violet', hl: '1' })}
${box(275, 175, 470, 110, '<b>mcr.microsoft.com/dotnet/aspnet</b>', { in: 2, tone: 'blue', hl: '2' })}
${box(760, 175, 180, 110, '<b>:10.0</b>', { in: 3, tone: 'amber', hl: '3' })}
${box(955, 175, 255, 110, '<b>AS base</b>', { in: 4, tone: 'teal', hl: '4' })}
${text(70, 305, 'lấy một image có sẵn làm nền', { in: 1, size: 18, tone: 'muted', w: 190 })}
${text(275, 305, 'kho của Microsoft · image <b>chỉ có runtime</b>: nhẹ, <b>không build được</b>', { in: 2, size: 18, tone: 'muted', w: 470 })}
${text(760, 305, '<b>tag</b> phiên bản', { in: 3, size: 18, tone: 'muted', w: 180 })}
${text(955, 305, 'đặt tên giai đoạn để gọi lại sau', { in: 4, size: 18, tone: 'muted', w: 255 })}
${table(70, 410, 1140, [['Trong dự án (.csproj)', 'Trong Dockerfile'], ['<code>&lt;TargetFramework&gt;net10.0&lt;/TargetFramework&gt;</code>', '<code>sdk:10.0</code> và <code>aspnet:10.0</code>'], ['<code>&lt;AssemblyName&gt;</code> hoặc tên project', 'tên file .dll trong <code>ENTRYPOINT</code>'], ['CI build cho chip x86_64 (amd64)', 'chọn VPS x86_64 (Bài 6) · VPS ARM thì phải build <code>linux/arm64</code>']], { in: 5, size: 17, rowIn: [5, 5, 6] })}`,
      say: [
        'Mình soi kỹ dòng đầu tiên, vì dòng nào bắt đầu bằng FROM cũng theo khuôn này. Chữ FROM nghĩa là: lấy một image có sẵn làm nền.',
        'Phần tiếp theo là địa chỉ image: kho của Microsoft, image aspnet. Image này chỉ có runtime, nên nó nhẹ, nhưng không build code được.',
        'Sau dấu hai chấm là tag phiên bản, ở đây là mười chấm không. Chỗ này phải khớp với phiên bản .NET mà dự án của bạn đang dùng.',
        'Cuối cùng, chữ AS base là đặt tên cho giai đoạn này, để lát nữa giai đoạn khác gọi lại được.',
        'Vậy phải khớp những gì? Dự án ghi net mười thì Dockerfile phải dùng sdk mười và aspnet mười. Tên file dll trong ENTRYPOINT phải đúng tên assembly của project.',
        'Và một cái bẫy nữa: máy bạn và máy CI build image cho chip x tám sáu, loại Intel và AMD. VPS chạy chip ARM sẽ không chạy được image đó, nên khóa này chọn VPS chip x tám sáu, bài 6 sẽ nhắc lại.',
      ],
    },
    // ================================================================ 5
    {
      title: 'Ảo giác đường thẳng',
      html: `
${head('Phần 2 · hiểu cho đúng', '“Ảo giác đường thẳng”')}
${text(70, 150, '❌ Người mới nghĩ:<br>một máy, chạy từ trên xuống', { in: 0, size: 19, tone: 'red', w: 360 })}
${box(70, 205, 260, 70, 'base', { in: 0, tone: 'muted' })}
${arrow(200, 278, 200, 305, { in: 0 })}
${box(70, 305, 260, 70, 'build', { in: 0, tone: 'muted' })}
${arrow(200, 378, 200, 405, { in: 0 })}
${box(70, 405, 260, 70, 'publish', { in: 0, tone: 'muted' })}
${arrow(200, 478, 200, 505, { in: 0 })}
${box(70, 505, 260, 70, 'final', { in: 0, tone: 'muted' })}
${text(470, 155, '✅ Thật ra: mỗi FROM là một “phòng” riêng', { in: 1, size: 22, tone: 'green', w: 740 })}
${box(470, 210, 300, 110, '🏬 <b>base</b><small>aspnet</small>', { in: 1, tone: 'teal' })}
${box(870, 210, 340, 110, '🪚 <b>build</b><small>sdk · không thấy gì của base</small>', { in: 1, tone: 'amber' })}
${arrow(1040, 325, 1040, 385, { in: 2, label: 'FROM build: đi tiếp từ kết quả', labelDy: 0 })}
${box(870, 390, 340, 110, '📦 <b>publish</b><small>còn nguyên thư viện, dll đã build</small>', { in: 2, tone: 'amber' })}
${arrow(620, 325, 620, 385, { in: 3, label: 'FROM base: phòng MỚI', tone: 'green' })}
${box(470, 390, 300, 110, '✅ <b>final</b><small>base không bị sửa</small>', { in: 3, tone: 'green' })}
${arrow(865, 450, 775, 450, { in: 4, label: 'COPY --from', tone: 'violet', labelDy: -16 })}
${box(470, 545, 740, 100, '<b>dotnet publish</b> mặc định <b>có</b> restore và build khi cần · chỉ bỏ khi thêm <code>--no-restore</code> / <code>--no-build</code>', { in: 5, tone: 'blue', style: 'font-size:19px' })}`,
      say: [
        'Nhìn Dockerfile từ trên xuống, người mới hay nghĩ mọi lệnh chạy nối đuôi nhau trên cùng một máy. Mình gọi đó là ảo giác đường thẳng. Thật ra không phải vậy.',
        'Mỗi chữ FROM mở ra một căn phòng mới, dựa trên image hoặc giai đoạn được ghi phía sau. Phòng build dựa trên sdk, nó không nhìn thấy gì của phòng base cả.',
        'Riêng FROM build AS publish thì đặc biệt: nó đi tiếp từ kết quả của build. Thư viện đã tải, dll đã build vẫn còn nguyên, nên publish không phải tải lại gì.',
        'Còn FROM base AS final thì sao? Nhiều tài liệu nói là quay lại sửa phòng base. Không đúng. Final là một phòng mới, xây trên nền base. Phòng base vẫn y nguyên.',
        'Muốn lấy đồ từ phòng khác, bạn phải nói rõ: COPY trừ trừ from bằng tên phòng. Không nói thì không có.',
        'Thêm một chỗ hay bị hiểu sai: lệnh dotnet publish không chỉ gom file. Mặc định nó có restore và build khi cần. Chỉ khi bạn thêm cờ no restore hay no build thì nó mới bỏ qua mấy bước đó.',
      ],
    },
    // ================================================================ 6
    {
      title: 'Layer cache: chồng bánh',
      html: `
${head('Phần 3 · Layer cache', 'Một lớp đổi, mọi lớp phía trên làm lại')}
${text(70, 155, '❌ COPY . . trước', { in: 1, size: 23, tone: 'red', style: 'font-weight:800' })}
${box(70, 470, 450, 70, '① COPY . .  ✏️ <b>đổi</b>', { in: 1, tone: 'red' })}
${box(70, 390, 450, 70, '② RUN dotnet restore  🔁 <b>tải lại 3 phút</b>', { in: 1, tone: 'red' })}
${box(70, 310, 450, 70, '③ RUN dotnet publish  🔁', { in: 1, tone: 'red' })}
${text(70, 560, 'Sửa 1 dòng .cs → lớp ① đổi → mọi thứ phía trên làm lại', { in: 1, size: 18, tone: 'muted', w: 450 })}
${text(690, 155, '✅ Chép .csproj trước', { in: 2, size: 23, tone: 'green', style: 'font-weight:800' })}
${box(690, 470, 520, 70, '① COPY *.csproj  <b>✓ CACHED</b>', { in: 2, tone: 'green' })}
${box(690, 390, 520, 70, '② RUN dotnet restore  <b>✓ CACHED</b>', { in: 2, tone: 'green' })}
${box(690, 310, 520, 70, '③ COPY System/ System/  ✏️ đổi', { in: 3, tone: 'amber' })}
${box(690, 230, 520, 70, '④ RUN dotnet publish  🔁 vài giây', { in: 3, tone: 'amber' })}
${text(690, 560, 'Chỉ từ ③ trở đi chạy lại · NuGet không tải lại', { in: 3, size: 18, tone: 'muted', w: 520 })}
${box(70, 605, 1140, 60, '📌 Chép cả <code>Directory.Build.props</code>, <code>Directory.Packages.props</code>, <code>global.json</code>, <code>NuGet.Config</code> trước bước restore · Base image đã vá: vẫn cần <code>build --pull</code>', { in: 4, tone: 'blue', style: 'font-size:17px' })}`,
      say: [
        'Giờ tới cú vấp thứ nhất: build chậm. Mỗi lệnh trong Dockerfile tạo ra một lớp, và Docker nhớ kết quả của từng lớp. Đầu vào không đổi thì nó dùng lại kết quả cũ. Cái này gọi là layer cache. Nhưng có một luật: một lớp thay đổi thì mọi lớp phía sau nó đều phải làm lại.',
        'Giờ nhìn bên trái. Nếu bạn chép toàn bộ mã nguồn lên trước, rồi mới restore, thì mỗi lần sửa một dòng code, lớp chép đã đổi, kéo theo bước tải NuGet phía sau cũng chạy lại. Ba phút mỗi lần.',
        'Bên phải là cách đúng: chỉ chép mấy file csproj trước, rồi restore. Mấy file này rất ít khi đổi, nên hai lớp đầu được dùng lại, Docker ghi CACHED.',
        'Sau đó mới chép mã nguồn và publish. Sửa code thì chỉ từ bước chép mã nguồn trở đi chạy lại, mất vài giây thay vì vài phút.',
        'Hai lưu ý nhỏ. Dự án có mấy file cấu hình build chung như Directory Build props hay NuGet Config thì cũng chép chúng trước bước restore. Và cache không tự cập nhật image nền đã được vá lỗi, muốn lấy bản mới thì build thêm cờ pull.',
      ],
    },
    // ================================================================ 7
    {
      title: 'Build context: chuyến xe hàng',
      html: `
${head('Phần 4 · Build context', 'Dấu chấm cuối lệnh build')}
${term(70, 150, 1140, 115, [{ cmd: 'docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 <b style="color:#fbbf24;font-size:28px">.</b>', in: 0 }], { title: 'PowerShell · gốc Ondo-Shop' })}
${box(70, 280, 420, 300, '', { in: 1, tone: 'blue', center: false })}
${text(92, 292, '📁 ondo-shop/ (context = .)', { in: 1, size: 21, style: 'font-weight:700' })}
${bullets(92, 340, 380, [[1, '<code>System/src/…</code>'], [1, '<code>deploy/Dockerfile</code>'], [1, '<code>frontend/</code>'], [1, '<code>.git/</code> · <code>bin/</code> · <code>.env</code>']], { size: 19 })}
${arrow(495, 430, 610, 430, { in: 1, label: '🚚 gửi cả thùng', labelDy: -18 })}
${box(615, 330, 250, 200, '<span class="big">🏗️</span><b>Builder</b><small>chỉ thấy những gì được gửi</small>', { in: 1, tone: 'teal' })}
${box(900, 280, 310, 140, '<b>COPY System/ System/</b><small>nguồn tính từ <b>gốc context</b>, không phải chỗ đặt Dockerfile</small>', { in: 2, tone: 'violet' })}
${box(900, 440, 310, 140, '<b>COPY . .</b><small>chấm 1: gốc context<br>chấm 2: WORKDIR trong giai đoạn</small>', { in: 3, tone: 'violet' })}
${box(70, 600, 1140, 65, '❌ Đứng trong <code>deploy/</code> chạy <code>docker build .</code> → context chỉ có Dockerfile → <b>not found: System/</b>', { in: 4, tone: 'red', style: 'font-size:19px' })}`,
      say: [
        'Cú vấp thứ hai: lỗi không tìm thấy thư mục. Bạn để ý cái dấu chấm nhỏ xíu ở cuối lệnh build. Nó quan trọng lắm. Đó là build context.',
        'Hình dung thế này: Docker không tự đi lục lọi máy bạn. Bạn đóng một thùng hàng gửi cho builder, và dấu chấm nghĩa là: gửi nguyên thư mục hiện tại. Builder chỉ thấy đúng những gì có trong thùng.',
        'Vì vậy, đường dẫn nguồn trong COPY luôn tính từ gốc cái thùng đó, chứ không tính từ chỗ đặt Dockerfile. Dockerfile của Ondo-Shop nằm trong thư mục deploy, nhưng cần thư mục System, nên phải đứng ở gốc repo, chỉ Dockerfile bằng cờ trừ f.',
        'Còn trong COPY chấm chấm thì sao? Dấu chấm thứ nhất là gốc của build context. Dấu chấm thứ hai là thư mục làm việc bên trong giai đoạn đang build.',
        'Giờ bạn hiểu lỗi của đồng nghiệp rồi: đứng trong thư mục deploy rồi build chấm, thì thùng hàng chỉ có mỗi Dockerfile. Làm gì có System mà chép.',
      ],
    },
    // ================================================================ 8
    {
      title: '.dockerignore: lọc thùng hàng',
      html: `
${head('Phần 5 · .dockerignore', 'Lọc thùng hàng trước khi gửi')}
${code(70, 150, 480, [
  { t: '**/bin', in: 1 }, { t: '**/obj', in: 1 }, { t: '**/node_modules', in: 1 },
  { t: '**/appsettings.Development.json', in: 2, hl: '2' },
  { t: '**/appsettings.Local*.json', in: 2, hl: '2' },
  { t: '**/.env', in: 2, hl: '2' }, { t: '**/.env.*', in: 2, hl: '2' },
  { t: '.git', in: 1 }, { t: '.vscode', in: 1 }, { t: 'frontend', in: 4, hl: '4' }, { t: 'backups · *.dump', in: 2 },
], { title: '.dockerignore', size: 17 })}
${box(590, 150, 620, 110, '⚡ <b>Build nhanh hơn</b><small>không gửi .git, bin/obj, node_modules hàng trăm MB</small>', { in: 1, tone: 'teal' })}
${box(590, 275, 620, 110, '🔒 <b>Không lọt bí mật</b><small>appsettings.Development.json có mật khẩu, .env thật, file backup DB</small>', { in: 2, tone: 'red' })}
${box(590, 400, 620, 100, '<b>✅ appsettings.json được giữ</b><small>chỉ có giá trị không bí mật · mật khẩu vào bằng biến môi trường</small>', { in: 3, tone: 'green' })}
${box(590, 515, 620, 130, '<b>⚠️ .gitignore ≠ .dockerignore</b><small>hai công cụ khác nhau, có cái này chưa chắc có cái kia · bỏ <code>frontend</code> vì Dockerfile này chỉ build backend</small>', { in: 4, tone: 'amber' })}`,
      say: [
        'Đã nói chuyện thùng hàng thì phải nói chuyện lọc thùng hàng. File dockerignore làm đúng việc đó: liệt kê những thứ không được bỏ vào thùng.',
        'Lý do thứ nhất là cho nhanh. Thư mục git, bin, obj, node modules có khi nặng cả trăm mê ga, gửi đi chỉ tốn thời gian.',
        'Lý do thứ hai quan trọng hơn: không lọt bí mật. File appsettings Development có mật khẩu database, file env thật, file backup, mà lỡ bị COPY chấm chấm bốc vào image thì ai kéo image về cũng đọc được.',
        'Còn file appsettings json thì được giữ lại, vì app cần nó để chạy, và trong dự án mẫu nó chỉ chứa giá trị không bí mật, như mức log hay tên model AI. Mọi mật khẩu đi vào bằng biến môi trường lúc chạy. Dự án của bạn lỡ có mật khẩu trong appsettings json thì chuyển nó ra biến môi trường, đừng chỉ giấu file đi.',
        'Và nhớ giùm mình: gitignore với dockerignore là của hai công cụ khác nhau. Có gitignore không có nghĩa Docker bỏ qua file đó. Thư mục frontend bị loại vì Dockerfile này chỉ build backend thôi.',
      ],
    },
    // ================================================================ 9
    {
      title: 'Dockerfile Ondo-Shop: xưởng',
      html: `
${head('Phần 6 · Ondo-Shop', 'Giai đoạn build: xưởng mộc')}
${code(50, 150, 1180, [
  { t: `${kw('FROM')} mcr.microsoft.com/dotnet/sdk:10.0 ${kw('AS')} build`, in: 0, hl: '0' },
  { t: `${kw('WORKDIR')} /src`, in: 0, hl: '0' },
  { t: `${kw('COPY')} global.json ./`, in: 1, hl: '1' },
  { t: `${kw('COPY')} …/MySystem.API.csproj …/packages.lock.json System/src/MySystem.API/`, in: 1, hl: '1' },
  { t: `${kw('RUN')} dotnet restore System/src/MySystem.API/MySystem.API.csproj <b style="color:#fbbf24">--locked-mode</b>`, in: 1, hl: '1' },
  { t: `${kw('COPY')} System/src/ System/src/`, in: 2, hl: '2' },
  { t: `${kw('RUN')} dotnet publish …/MySystem.API.csproj -c Release <b style="color:#fbbf24">--no-restore</b> -o /out /p:UseAppHost=false`, in: 3, hl: '3' },
], { title: 'deploy/Dockerfile (phần 1)' })}
${pill(70, 520, '🧱 2 giai đoạn thay vì 4: build vừa restore vừa publish', { in: 4, tone: 'violet', style: 'font-size:19px' })}
${pill(70, 590, '📦 kết quả nằm ở /out, chờ chở sang showroom', { in: 4, tone: 'amber', style: 'font-size:19px' })}`,
      say: [
        'Giờ ráp tất cả lại thành Dockerfile cho Ondo-Shop. Giai đoạn đầu là xưởng: dựa trên sdk mười, làm việc trong thư mục src.',
        'Dự án mẫu chỉ có một project, MySystem API. Chép trước ba file nhỏ: global json ghim phiên bản SDK, file csproj, và packages lock json ghi đúng phiên bản từng thư viện. Rồi restore với locked mode: cài đúng phiên bản trong file lock, lệch là báo lỗi. Đúng bài học layer cache vừa rồi.',
        'Sau đó mới chép thư mục System src, tức là toàn bộ mã nguồn.',
        'Rồi publish ra thư mục out. Để ý cờ no restore: mình vừa restore ở trên rồi, khỏi làm lại.',
        'Bạn thấy mình gộp lại thành hai giai đoạn thay vì bốn như bản IDE sinh ra. Ý tưởng vẫn y vậy: xưởng làm hết, rồi chỉ chở thành phẩm sang showroom.',
      ],
    },
    // ================================================================ 10
    {
      title: 'Dockerfile Ondo-Shop: showroom',
      html: `
${head('Phần 6 · Ondo-Shop', 'Giai đoạn final: showroom')}
${code(50, 150, 760, [
  { t: `${kw('FROM')} mcr.microsoft.com/dotnet/aspnet:10.0 ${kw('AS')} final`, in: 0, hl: '0' },
  { t: `${kw('WORKDIR')} /app`, in: 0, hl: '0' },
  { t: `${kw('RUN')} mkdir /keys && chown "$APP_UID" /keys`, in: 2, hl: '2' },
  { t: `${kw('COPY')} --from=build /out/ ./`, in: 1, hl: '1' },
  { t: `${kw('ENV')} ASPNETCORE_HTTP_PORTS=8080 DataProtection__KeysDirectory=/keys`, in: 3, hl: '3' },
  { t: `${kw('USER')} $APP_UID`, in: 4, hl: '4' },
  { t: `${kw('EXPOSE')} 8080`, in: 3, hl: '3' },
  { t: `${kw('ENTRYPOINT')} [${s('"dotnet"')}, ${s('"MySystem.API.dll"')}]`, in: 5, hl: '5-6' },
], { title: 'deploy/Dockerfile (phần 2)', size: 17 })}
${box(840, 150, 380, 85, '🚚 chỉ chở thành phẩm từ xưởng', { in: 1, tone: 'green', hl: '1', style: 'font-size:19px' })}
${box(840, 245, 380, 85, '🔑 <code>/keys</code>: giữ khóa cookie (volume, Bài 3)', { in: 2, tone: 'blue', hl: '2', style: 'font-size:19px' })}
${box(840, 340, 380, 110, '👂 ENV: Kestrel <b>nghe</b> 8080<br>📝 EXPOSE: chỉ ghi chú', { in: 3, tone: 'amber', hl: '3', style: 'font-size:19px' })}
${box(840, 460, 380, 85, '🔒 user thường, không phải root', { in: 4, tone: 'green', hl: '4', style: 'font-size:19px' })}
${box(840, 555, 380, 85, '▶️ khởi động: dotnet + dll', { in: 5, tone: 'blue', hl: '5', style: 'font-size:19px' })}
${term(50, 465, 760, 205, [{ cmd: 'docker run IMAGE --migrate', in: 6 }, { out: '→ dotnet MySystem.API.dll --migrate', in: 6, tone: 'green' }, { cmd: 'docker run --rm -it --entrypoint sh IMAGE', in: 7 }, { out: '→ mở shell để chẩn đoán (có thể không có bash, curl)', in: 7, tone: 'muted' }])}`,
      say: [
        'Giai đoạn hai là showroom: dựa trên aspnet mười, chỉ có runtime.',
        'Dòng quan trọng nhất là COPY trừ trừ from bằng build: chở thư mục out từ xưởng sang. Ngoài cái này ra, không có gì của xưởng lọt qua.',
        'Dòng RUN tạo thư mục keys và giao nó cho tài khoản chạy app. Đây là chỗ giữ khóa mã hóa cookie đăng nhập. Bài 3 sẽ gắn một volume vào đây, để tạo lại container không làm mọi người bị đăng xuất. Còn file appsettings json đã nằm sẵn trong thư mục out, không chứa bí mật nào. Bí mật đưa vào lúc chạy, bài sau mình học.',
        'Dòng ENV đặt biến ASPNETCORE HTTP PORTS bằng tám không tám không, để Kestrel thật sự nghe cổng đó, và chỉ cho app biết thư mục giữ khóa. Còn EXPOSE, như bài trước mình nói, chỉ là ghi chú.',
        'USER APP UID cho app chạy bằng tài khoản thường mà image .NET đã tạo sẵn, không phải root.',
        'ENTRYPOINT viết dạng mảng JSON. Cái hay là tham số bạn thêm lúc chạy sẽ được nối vào sau. Ví dụ chạy với trừ trừ migrate, thì thành dotnet MySystem API dll trừ trừ migrate. Ondo-Shop sẽ dùng chiêu này để chạy migration.',
        'Nhưng cũng vì vậy mà gõ docker run image sh sẽ không mở shell đâu. Muốn vào trong chẩn đoán, phải ghi đè bằng cờ entrypoint sh. Và image tối giản có khi không có cả bash hay curl.',
      ],
    },
    // ================================================================ 11
    {
      title: 'Thử đoán: EXPOSE',
      html: `
${head('Đến lượt bạn', 'Có EXPOSE 8080 nhưng app không nghe cổng nào')}
${box(70, 175, 360, 160, '<span class="big">🌐</span><b>localhost:8080</b>', { in: 0, tone: 'blue' })}
${arrow(435, 255, 560, 255, { in: 0, label: 'gọi', tone: 'red' })}
${box(565, 175, 360, 160, '<b>container</b><small>📝 EXPOSE 8080</small><small style="color:#f87171">👂 app: không nghe cổng nào</small>', { in: 0, tone: 'muted' })}
${text(960, 230, '❓', { in: 0, size: 70 })}
${box(70, 380, 360, 120, '① App phải <b>nghe</b> cổng<small><code>ASPNETCORE_HTTP_PORTS=8080</code></small>', { in: 1, tone: 'green' })}
${box(460, 380, 360, 120, '② Cổng phải được <b>publish</b><small><code>-p 8080:8080</code> hay <code>ports:</code></small>', { in: 1, tone: 'green' })}
${box(850, 380, 360, 120, '📝 EXPOSE<small>chỉ là metadata, không mở gì</small>', { in: 1, tone: 'muted' })}
${pill(70, 560, '❌ Không vào được: thiếu cả ① lẫn ② · Bài 2 học kỹ cổng và mạng', { in: 1, tone: 'red', style: 'font-size:20px' })}`,
      say: [
        { t: 'Kiểm tra nhanh nè. Dockerfile có dòng EXPOSE 8080, nhưng app bên trong không nghe cổng nào cả. Bạn gọi localhost 8080 thì vào được không?', s: 'Kiểm tra nhanh nè. Dockerfile có dòng EXPOSE tám không tám không, nhưng app bên trong không nghe cổng nào cả. Bạn gọi localhost tám không tám không thì vào được không?', pause: 'Vào được hay không? Vì sao?' },
        'Không vào được. Muốn gọi được từ ngoài, cần đủ hai điều: app phải tự nghe cổng, và cổng phải được publish ra máy host bằng cờ trừ p hoặc mục ports trong Compose. EXPOSE chỉ là cái ghi chú, nó không làm được việc nào trong hai việc đó. Bài 2 mình sẽ đi sâu chuyện cổng.',
      ],
    },
    // ================================================================ 12
    {
      title: 'Thực hành: build và soi',
      html: `
${head('Thực hành', 'Build, quan sát cache, soi bí mật')}
${term(50, 150, 720, 490, [
  { cmd: 'docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .', in: 1 },
  { cmd: 'docker image ls ondo-shop-api', in: 1 },
  { out: 'ondo-shop-api  manual-v1  …  vài trăm MB', in: 1, tone: 'green' },
  { out: '# sửa 1 dòng chú thích trong .cs, build lại', in: 2, tone: 'muted' },
  { out: ' => CACHED [build 5/7] RUN dotnet restore …', in: 2, tone: 'green' },
  { out: '# thêm 1 package NuGet vào .csproj, build lại', in: 3, tone: 'muted' },
  { out: ' => [build 5/7] RUN dotnet restore …  (chạy lại)', in: 3, tone: 'amber' },
  { cmd: 'docker run --rm --entrypoint ls ondo-shop-api:manual-v1 -la /app', in: 4 },
  { out: 'MySystem.API.dll  appsettings.json  …', in: 4, tone: 'green' },
])}
${box(800, 150, 420, 130, '<b>Bài tập 1</b><small>build từ <b>gốc repo</b>, ghi lại kích thước image</small>', { in: 1, tone: 'teal' })}
${box(800, 295, 420, 150, '<b>Bài tập 2</b><small>sửa .cs → restore <b>CACHED</b><br>sửa .csproj → restore <b>chạy lại</b></small>', { in: 2, tone: 'teal' })}
${box(800, 460, 420, 180, '<b>Bài tập 3</b><small>liệt kê /app: <b>không được</b> thấy appsettings.Development.json hay .env</small>', { in: 4, tone: 'red' })}`,
      say: [
        'Phần thực hành có ba bài, mình đi nhanh để bạn biết mình sẽ thấy gì.',
        'Bài một: đứng ở gốc Ondo-Shop, build image với tag manual v1, rồi liệt kê image. Bạn ghi lại kích thước, thường cỡ vài trăm mê ga với aspnet.',
        'Bài hai là thí nghiệm cache. Sửa một dòng chú thích trong file cs rồi build lại: bước restore phải hiện chữ CACHED.',
        'Rồi thêm một package NuGet vào file csproj, build tiếp: lần này restore chạy lại, vì đầu vào của nó đã đổi. Bạn tự thấy layer cache hoạt động thế nào.',
        'Bài ba là soi bí mật: chạy lệnh ls trong thư mục app của image. Bạn không được thấy file appsettings Development hay file env nào ở đó. Thấy là dockerignore của bạn có lỗ.',
      ],
    },
    // ================================================================ 13
    {
      title: 'Chốt bài',
      html: `
${head('Chốt lại', '5 ý mang theo')}
${bullets(70, 165, 1140, [
  [1, '🪚🏬 <b>Multi-stage:</b> build bằng SDK nặng, chạy bằng runtime nhẹ, chỉ chép thành phẩm sang'],
  [2, '🚪 Mỗi <code>FROM</code> là một phòng mới · lấy đồ phòng khác bằng <code>COPY --from</code>'],
  [3, '🧁 Chép <code>.csproj</code> + file cấu hình build → <code>restore</code> → rồi mới chép source'],
  [4, '🚚 Nguồn của <code>COPY</code> tính từ <b>build context</b> (dấu chấm cuối lệnh) · <code>.dockerignore</code> lọc thùng hàng'],
  [5, '👂 <code>EXPOSE</code> không mở cổng · Kestrel nghe nhờ <code>ASPNETCORE_HTTP_PORTS</code>'],
], { size: 23 })}
${box(70, 530, 1140, 110, '📝 Làm 5 câu quiz dưới video → làm 3 bài tập → <b>Bài 2:</b> cổng, mạng, dữ liệu và bí mật', { in: 6, tone: 'teal', style: 'font-size:21px' })}`,
      say: [
        'Mình chốt lại năm ý của bài hôm nay.',
        'Một: multi-stage build nghĩa là làm trong xưởng với SDK nặng, rồi chỉ chở thành phẩm sang showroom có runtime nhẹ.',
        'Hai: mỗi chữ FROM mở một phòng mới. Muốn lấy đồ phòng khác, dùng COPY trừ trừ from.',
        'Ba: chép file csproj trước, restore, rồi mới chép mã nguồn. Làm vậy thì sửa code không phải tải lại thư viện.',
        'Bốn: đường dẫn trong COPY tính từ build context, chính là dấu chấm cuối lệnh build. Và dockerignore giúp lọc thùng hàng, vừa nhanh vừa không lọt bí mật.',
        'Năm: EXPOSE không mở cổng. App nghe cổng nhờ biến ASPNETCORE HTTP PORTS.',
        'Giờ bạn làm năm câu quiz ngay dưới video, rồi tự build image Ondo-Shop nhé. Hẹn bạn ở bài 2, nơi mình nói về cổng, mạng, dữ liệu và bí mật.',
      ],
    },
  ],
};
