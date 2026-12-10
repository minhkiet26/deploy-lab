# Ghi chú kiểm tra video Bài 0–16

Làm theo thứ tự từ trên xuống. Trang chủ: http://127.0.0.1:4321/

## Bước 0: Chuẩn bị (2 phút)
1. Nếu trang không mở được, mở terminal ở thư mục dự án và chạy `npm run serve`.
2. Xem âm thanh đã thu đủ chưa:
   ```powershell
   node -e "import('./scripts/video-lib.mjs').then(async m=>{const fs=await import('node:fs');for(const v of await m.loadVideos('.')){const s=m.segmentsOf(v);console.log(v.slug.slice(0,7),s.filter(x=>fs.existsSync('videos/audio/'+x.file)).length+'/'+s.length)}})"
   ```
   - **Đủ hết:** chạy `npm run build`, rồi sang Bước 1.
   - **Còn thiếu:** chạy `npm run voice` (chạy lại được nhiều lần, chỉ đọc câu còn thiếu), rồi `npm run build`.
   - Trước khi build, bài nào thiếu âm thanh thì trang của bài đó báo lỗi. Bài đã đủ thì xem bình thường.
3. Chạy `node scripts/audio-check.mjs`. Lệnh này liệt kê những câu có độ dài bất thường, thường là do cắt lệch. Câu ngắn kiểu "Chốt lại bảy ý." bị báo cũng không sao.
4. **Tắt vòng thu âm chạy nền** (nếu nó còn chạy): `New-Item "$env:TEMP\voice-loop.stop"`. Vòng này nằm trong cửa sổ Claude Code, đóng phiên là nó dừng theo.

## Bước 1: Xem từng bài, theo thứ tự 0 → 16
Ghi lại theo mẫu `Bài N · cảnh X · vấn đề`. Có ba loại vấn đề cần để ý:
- **Đọc sai thuật ngữ.** Ghi lại từ đó và cách bạn muốn nó được đọc. Mình sửa trong `videos/thuat-ngu.json` và chỉ thu lại những câu có từ đó.
- **Giảng chưa dễ hiểu hoặc sai kiến thức.** Ghi cảnh và câu.
- **Hình bị chồng, tràn chữ hoặc khó đọc.** Ghi cảnh. Máy kiểm tra bố cục đã báo "OK" cho cả 17 bài, nhưng máy không phát hiện được hình xuất hiện sai thời điểm so với lời giảng.

Mẹo: bật tốc độ phát 1.5× để nghe nhanh. Ưu tiên nghe kỹ **Bài 0, 1, 7, 12**, vì đây là các bài dày thuật ngữ nhất.

## Bước 2: Những điểm cần bạn quyết hoặc soát kỹ (theo thứ tự)

| # | Ở đâu | Cần bạn làm gì |
|---|---|---|
| 1 | Mọi bài, đầu và cuối câu | Để thu âm kịp trong đêm, từ Bài 2 trở đi máy đọc **cả cảnh một lần rồi tự cắt ra từng câu**. Có kiểm tra tự động: đoạn nào có độ dài bất thường thì cả cảnh được đọc lại từng câu. Nghe xem có câu nào **bị cụt chữ đầu hoặc cuối**, hay **dính chữ của câu bên cạnh**. Nếu gặp, ghi bài và cảnh lại. |
| 2 | Giọng giữa các câu | Câu thu theo cảnh có thể có ngữ điệu "liền mạch" hơn câu thu riêng lẻ (Bài 0, 1). Nghe xem có câu nào lệch giọng rõ so với câu bên cạnh không. |
| 3 | Bài 0 | 25 câu của Bài 0 đã được **thu lại**, vì từ điển phát âm có thêm từ (app, up, db, RAM…). Nghe lại Bài 0 một lượt nhanh. |
| 4 | Bài 1 · cảnh ".dockerignore" | "bin" (tên thư mục) và "build" đều được đọc là **"bin"**. Nghe xem có gây hiểu nhầm không. Nếu có, mình đổi "build" thành "biu". |
| 5 | Các phiên âm có thể nghe lạ | Mình đoán cách đọc cho khoảng 400 thuật ngữ. Nhóm dễ nghe lạ nhất: **deploy → "đi ploi"**, **image → "im mịch"**, **restore → "ri sto"**, **cache → "két"**, **app → "áp"**, **Let's Encrypt**, **Kubernetes → "cu bơ nét tịt"**, **nginx → "en gin ích"**, **SignalR**, **Ollama**, **Groq → "gờ róc"**. Ghi lại từ nào muốn đổi. |
| 6 | Chữ viết tắt đọc từng chữ cái | CI, CD, PR, TTL, SPF, DKIM, DMARC, RPO, RTO được đọc theo kiểu Anh: "xi ai", "xi đi", "pi a"… Nếu bạn quen đọc theo kiểu Việt ("xê i", "xê đê"…), báo mình để đổi cả loạt một lần. |
| 7 | Số và đường dẫn | Ở một số chỗ, mình cho đọc chữ khác với chữ trên phụ đề, ví dụ "127.0.0.1:8080" đọc thành "một hai bảy chấm không…", "/api" đọc thành "gạch chéo api". Phần lớn số khác được đọc thẳng (8080, 443, 502…). Nghe xem có số nào đọc khó hiểu không. |
| 8 | Câu hỏi dừng (pause) | Mỗi bài có một cảnh **"Đến lượt bạn"**: video dừng lại chờ bạn bấm tiếp. Xem câu hỏi có vừa sức không, và đáp án có hiện ra **sau khi** bấm tiếp không (không được lộ trước). |
| 9 | Bài 5 · cảnh "Let's Encrypt và HTTP-01" và Bài 11 · cảnh "HTTPS bằng Certbot" | Lời đọc dùng "Let's Encrypt" theo từ điển ("lét s en críp"). Nghe xem có tự nhiên không. |
| 10 | Bài 9 · cảnh "Bốn chiến lược deploy" | Mình thêm một ý ngoài bài gốc: nguồn gốc cái tên Canary (chim hoàng yến trong hầm mỏ). Nếu bạn muốn bám sát bài gốc, mình bỏ câu đó đi. |
| 11 | Bài 16 · cảnh cuối | Lời chào kết khóa ("Chúc bạn deploy suôn sẻ!") do mình viết thêm. Bạn muốn giữ hay đổi? |
| 12 | Chưa commit lên remote | Mọi thay đổi mới chỉ **commit trên máy** (Bài 4–16, cách thu âm mới). Mình **chưa push**. Bạn duyệt xong thì báo mình để push. |

## ⚠️ Cập nhật: thu âm nền đã bị dừng giữa chừng
Máy báo **thiếu RAM**, nên Claude Code tự dừng ba tiến trình nền: vòng thu âm, server xem trang (`npm run serve`) và tiến trình chờ. Đếm lại lúc 10/12 sáng: đã có **629/887 câu**. Đủ: Bài 0–3, 10–16. Còn thiếu: Bài 4 (20/56), Bài 5–9 (gần như chưa có). Sau đó terminal của mình cũng không chạy được lệnh nữa. Mình **không** tự bật lại khi máy đang thiếu RAM. Sáng mai, trước Bước 0, bạn làm như sau:
1. Đóng bớt ứng dụng nặng (trình duyệt nhiều tab…).
2. Mở terminal ở thư mục dự án, chạy `npm run voice`. Lệnh này chỉ đọc những câu còn thiếu, mất khoảng 2 giờ. Đọc lỗi giữa chừng thì cứ chạy lại.
3. Chạy `npm run build`, rồi `npm run serve`, sau đó làm tiếp từ Bước 0.
Trong lúc chờ thu âm, bạn vẫn xem được **Bài 0–3 và Bài 10–16**: các bài này đã có đủ âm thanh.

## Tình trạng lúc mình viết file này (01:35)
- Kịch bản: đủ 17 bài (0–16), cả 17 đều qua kiểm tra bố cục tự động, `npm run check` báo hợp lệ.
- Âm thanh: Bài 0, 1 đủ; các bài còn lại đang được thu nền (khoảng 5 câu/phút, tổng khoảng 890 câu). Xem Bước 0.2 để biết số mới nhất.
- File liên quan:
  - `scripts/tts_batch.py`: đọc cả cảnh rồi cắt ra từng câu.
  - `scripts/audio-check.mjs`: rà độ dài từng câu.
  - `scripts/terms-check.mjs`: liệt kê những từ tiếng Anh chưa có trong từ điển.
