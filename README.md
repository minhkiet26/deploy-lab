# Deploy Lab

Website tự học "Từ laptop đến VPS có CI/CD", sinh ra từ bộ ghi chú Obsidian `Docker CICD VPS`.

## Dùng hằng ngày

```powershell
npm install          # lần đầu
npm run dev          # build + mở http://127.0.0.1:4321
```

Sửa ghi chú trong Obsidian rồi cập nhật web:

```powershell
npm run sync         # chép ghi chú từ vault vào content/ (đổi nguồn bằng biến VAULT_DIR)
npm run build        # sinh dist/
npm run check        # kiểm tra liên kết, anchor, đáp án quiz (CI chạy bước này)
```

## Cấu trúc

| Đường dẫn | Là gì |
|---|---|
| `content/` | Bản sao ghi chú từ vault (được commit để CI build được) |
| `extra/` | Trang chỉ có trên web: Dự án khởi động |
| `scripts/build.mjs` | Chuyển Markdown Obsidian (wikilink, callout, mermaid, canvas) thành HTML; quiz → câu hỏi tương tác; `[!question]-` → thẻ ôn tập |
| `site/` | CSS và JS phía trình duyệt (tiến độ, quiz, ôn tập ngắt quãng, tìm kiếm) |
| `Dockerfile`, `deploy/`, `.github/workflows/ci.yml` | Dùng cho Dự án khởi động: deploy chính trang này lên VPS |
| `ondo-shop-mau/` | Dự án mẫu cho các Lab; `npm run build` đóng gói thành `dist/du-an-mau.zip` |
| `dist/trang-hoc.zip` | Mã nguồn trang này (không kèm âm thanh) cho học viên làm Dự án khởi động |

## Video bài giảng

Mỗi video là một file `videos/<slug-của-bài>.mjs`: danh sách cảnh, mỗi cảnh có hình (`html`, vẽ bằng hàm trong `videos/lib.mjs`) và lời giảng (`say`). Câu thứ k là nhịp k: phần tử có `in: k` hiện ra đúng lúc đọc câu đó. Câu dạng `{ t, pause }` tự dừng video để người học trả lời.

```powershell
pip install edge-tts           # lần đầu
npm run voice                  # đọc lời giảng thành mp3 (chỉ câu mới/đã sửa)
npm run voice -- bai-0         # chỉ một bài
node scripts/audio-check.mjs   # rà câu có độ dài bất thường (cắt lệch)
npm run build
```

- Giọng, tốc độ và cách đọc thuật ngữ đặt trong `videos/giong.json` (đang dùng `vi-VN-HoaiMyNeural`, chế độ `phien-am`).
- Mỗi cảnh được đọc trong **một** lần gọi (`scripts/tts_batch.py`) rồi cắt thành từng câu theo mốc câu của dịch vụ. Đoạn cắt nào có độ dài bất thường thì cảnh đó tự chuyển sang đọc từng câu. Biến môi trường: `WORKERS` (mặc định 2), `PAUSE` (ms), `MAX` (số cảnh mỗi lượt).
- Văn bản lời giảng được gửi tới dịch vụ đọc của Microsoft (qua edge-tts, cách dùng không chính thức). Dịch vụ đôi khi từ chối khi gọi dồn dập: chạy lại `npm run voice` là nó thử tiếp phần còn thiếu.
- Đọc sai từ nào thì sửa cách đọc trong `videos/thuat-ngu.json` (phụ đề vẫn giữ chữ gốc); chỉ câu chứa từ đó được đọc lại.
- Xem trước hình khi chưa có âm thanh: `PREVIEW=1 node scripts/build.mjs`.
- Chỉ sửa hình thì không cần đọc lại; sửa lời thì chỉ câu đó được đọc lại.

Thứ tự bài lấy từ mục "Thứ tự nên đọc" trong `00 - Mục lục.md`. Tiến độ học lưu trong localStorage của trình duyệt; xuất/nhập ở trang chủ.
