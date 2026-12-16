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
| 12 | Chưa commit lên remote | Mọi thay đổi mới chỉ **commit trên máy**. Mình **chưa push**. Bạn duyệt xong thì báo mình để push. |

## Cập nhật 15/12/2026: video sửa theo câu hỏi học viên
Kịch bản đã sửa cho khớp bài viết mới và dự án mẫu `ondo-shop-mau`. Chỉ những câu đổi lời mới được thu lại. Nên xem lại các cảnh sau:

| Bài | Cảnh | Đổi gì |
|---|---|---|
| 1 | "Dockerfile IDE sinh ra" | Rider → IDE (Rider hoặc Visual Studio) |
| 2 | "Ba nơi không giữ bí mật" | `.env` chứa hai mật khẩu DB, bỏ JWT |
| 3 | "Đọc compose" phần đầu, db và api | compose của lab (`name: ondo-lab`, `postgres:17`, `dpkeys`), bỏ JWT |
| 5 | **Cảnh mới** "Cookie Secure: vì sao phải có HTTPS" | ba cờ cookie, đăng nhập trên `http://IP` không giữ phiên, ba chỗ xem trong DevTools; `pageSize` |
| 6 | "Cài Docker", "Thư mục và đồng hồ" | cho `deploy` vào nhóm docker và vì sao nhóm này gần như root; bỏ JWT |
| 7 | "Backend: cấu hình", "Thử đoán" | bảng biến của dự án mẫu, AllowedHosts, KnownProxy phải vào container, khóa cookie `dpkeys` |
| 7–10 | nhãn chặng | Bài 7–10 cùng "Chặng 3" |
| 9 | "Bốn chiến lược deploy" | thêm định nghĩa staging, khóa này không dựng staging |
| 10 | workflow | `postgres:17`, `dotnet tool restore`, concurrency chỉ hủy PR |
| 11 | "Bức tranh", "Thư mục chạy" | `postgres:17`, image `ondo-shop/api@`, `ALLOWED_HOSTS` |
| 12 | gần như mọi cảnh | wrapper thật, nhóm docker ≈ root nên bắt buộc `command=`, `sudo -u deploy env`, 7 pha, `release.json`, `ondo-rollback 0`, biến/secret `VPS_SSH_KEY`, `VPS_HOST`, `SITE_HOST`, `DEPLOY_ENABLED` |
| 13 | "Ba loại quay lại", "3-2-1", "Script ondo-backup", "systemd timer", "Restore thử" | `ondo-rollback`, script backup thật (key chỉ ghi, lifecycle rule), giờ chạy theo giờ VPS, lệch tối đa 10 phút |
| 14 | cảnh 2, 4–10 | trợ lý AI nói bằng lời thường (RAG), `real[]` không cần pgvector, `profiles: [ai]`, ba lớp chặn lạm dụng đã thử, Ollama dừng → 503 mà shop vẫn 200 |
| 15 | "Bảo mật theo thời gian" | xoay vòng key Groq, khóa cookie thay cho JWT |

Kiểm tra: `node scripts/audio-check.mjs`, rồi `npm run build`.

## Cập nhật 15/12/2026 (vòng học lại): 8 video còn dạy theo Ondo-Shop cũ

| Bài | Cảnh | Đổi gì |
|---|---|---|
| 0 | "Chạy được trên máy tôi" | PostgreSQL 17, bỏ pgvector |
| 1 | mở đầu, Dockerfile IDE, dòng FROM, `.dockerignore`, xưởng, showroom | `aspnet:10.0`/`sdk:10.0`, `MyApp.Api.dll`, VPS chọn x86_64 thay cho `--platform`, `.dockerignore` thật (giữ `appsettings.json`, bỏ file template), xưởng: `global.json` + `packages.lock.json` + `--locked-mode`, một project; showroom: thư mục `/keys` cho khóa cookie |
| 2 | frontend gọi localhost, volume | bỏ React, `postgres:17` thay pgvector |
| 3 | đọc compose phần đầu, migrate, khởi động | `ReverseProxy__KnownProxy` thay `ASPNETCORE_HTTP_PORTS`, migrate không có `restart`, 6 bước giống bài viết: build → db → migrate → admin → `up --wait api web proxy` |
| 5 | mở đầu, lễ tân | đăng nhập hỏng **khi chưa có** HTTPS (thử trên `http://IP`), hai Nginx, `/api` và `/health` (bỏ `/hubs`, React) |
| 7 | mở đầu, hợp đồng chạy, frontend, danh sách sửa, thử đoán, chốt | "Ondo-Shop thật từng…", cấu trúc dự án mẫu (một project), `real[]`/`postgres:17`, SSE, `dpkeys`, `frontend/src/api.ts`, bỏ Hub/Swagger/JWT |
| 8 | mở đầu, drift, seed | "Ondo-Shop thật từng…", bỏ JSONB/pgvector, 6 sản phẩm của `--seed-demo` |
| 10 | event, runner, image web, tag, ci.yml, publish | event có lịch tháng + chạy tay, `ubuntu-24.04`, `nginx:1.30`, `frontend/web.conf`, bỏ React Router, `/hubs`, bước grep `localhost:5000` và `--vulnerable`; `checkout@v7`, `gitleaks@v3`, tag `…/api:sha-…`, `if: != 'pull_request'`, chữ thường bằng `,,` |
| 11 | bức tranh, `.env`, Nginx, bằng chứng, thử đoán, chốt | `.env` tạo bằng `install -m 600`, Nginx theo file mẫu (`ask-stream`, `/health/`, keepalive), bỏ `/hubs` và 101; `/health/ready` gọi được từ ngoài; F5 vẫn còn đăng nhập |

## Cập nhật 16/12/2026 (Đợt D, kế hoạch cải thiện): 5 video, 23 câu thu mới

Hình và lời sửa cùng nhau, khớp bài viết sau Đợt A–C. Chỉ 23 câu đổi lời được thu lại. Từ điển thêm 7 từ (`failed`, `error`, `EventStream`, `not ready`, `UseExceptionHandler`, `requestId`, `GET`); không câu cũ nào bị đổi cách đọc. Bố cục đã soát bằng `site/video-lint.js` (OK cả 5 bài) và xem tận mắt câu cuối từng cảnh.

| Bài | Cảnh | Đổi gì | Nghe kỹ |
|---|---|---|---|
| 4 | 10 "Thử đoán: đường đăng nhập" | mũi tên ghi ba giao thức (HTTPS, HTTP, PostgreSQL/TCP) + bảng 3 chặng + hộp dời DB; câu dừng "Mỗi chặng nói bằng giao thức gì? Chặng nào được mã hóa?"; lời đáp tách 4 câu | cả cảnh (5 câu mới) |
| 7 | **Cảnh mới** 8 "Ba endpoint khi DB tắt" (sau "Health: live và ready") | live 200 · ready 503 · sản phẩm 500 + JSON `requestId` + header; tra mã trong log; "live xanh không báo động ai"; có câu dừng đoán mã | cả cảnh (7 câu); "not ready", "UseExceptionHandler", "GET" |
| 12 | 8 "Thử đoán" | thêm dòng 6 "đã record, smoke Internet đỏ": kiểm `X-App-Version`, DNS, TLS, Nginx trước; app lỗi → `ondo-rollback 1`; đường vào lỗi → sửa, không rollback. "Năm" → "Sáu" tình huống | câu 1 và câu 3 |
| 14 | 7 "Khi AI lỗi" | bảng "Ollama dừng" ghi mã tùy đường; hai hộp `/ask` 503 + `AI ask failed` và `ask-stream` 200 `text/event-stream` + `event: error` + `AI stream failed`; đếm theo log | câu 3–6; "EventStream", "error", "failed" |
| 14 | 8 "Đo trước khi tin" | grep `AI (ask\|stream) failed`, thêm `grep -cE 'AI (ask\|stream) failed'` | câu 1, 2, 4 |
| 14 | 10 "Chốt bài" | ý 6: `/ask` 503 · `ask-stream` 200 + `event: error`, đếm lỗi theo log | câu 7 |
| 15 | 2 "Ba nguồn tín hiệu" | thêm "request lỗi 500/502 cũng có mã" (hình + một câu) | câu 4 |

Không đổi: Bài 8 (video không có bảng v3).

## File liên quan
- `scripts/tts_batch.py`: đọc cả cảnh rồi cắt ra từng câu.
- `scripts/audio-check.mjs`: rà độ dài từng câu.
- `scripts/terms-check.mjs`: liệt kê những từ tiếng Anh chưa có trong từ điển.
## Cập nhật 15/12/2026 (vòng học lại lần 2)

| Bài | Cảnh | Đổi gì |
|---|---|---|
| 2 | "Ba tin nhắn", "Mật khẩu chỉ đọc lần đầu", chốt | tin nhắn số 2 là `APP_DB_PASSWORD`; tách rõ role `postgres` (POSTGRES_PASSWORD, chỉ `migrate` dùng) và `ondo_app` (APP_DB_PASSWORD, API dùng); sửa đúng: `ALTER ROLE ondo_app` → `.env` → `up -d --no-deps api` |
| 9 | ví dụ `GetAll` | ghi rõ `ProductService.cs` là của Ondo-Shop thật |
| 11 | "Kéo image, khởi động đúng thứ tự" | thêm `run --rm admin` và `nano .env` xóa `ADMIN_PASSWORD`; production không chạy seed |

## Cập nhật 16/12/2026 (góp ý G1–G4 sau khi học xong): KHÔNG thu lại

Bốn trang mới chỉ được trỏ từ phần chữ. Không video nào nói ngược với chúng, nên **không cần thu lại**. Khi nào thu lại các bài dưới đây vì lý do khác, có thể thêm một câu ở cảnh đã ghi:

| Bài | Cảnh | Có thể thêm |
|---|---|---|
| 8 | "Ba vòng đời và expand–contract" | "Bảng hàng triệu dòng thì từng bước có thể khóa bảng: xem trang Migration an toàn trên bảng lớn" |
| 12 | "Staging: có cần không" | "Khi cần làm thật: trang Thêm môi trường staging (VPS riêng, cùng một digest đi qua cả hai)" |
| 16 | chốt "Bạn đã có gì" (câu "không đổi khi bạn chuyển lên nền tảng lớn hơn, kể cả Kubernetes") | "Bảng đối chiếu với AWS, Azure, GitLab CI, Kubernetes ở trang Mang khung này sang dự án của bạn; bài tập tốt nghiệp ở tuần 13+" |