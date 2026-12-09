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
| `extra/` | Trang chỉ có trên web: Dự án tốt nghiệp |
| `scripts/build.mjs` | Chuyển Markdown Obsidian (wikilink, callout, mermaid, canvas) thành HTML; quiz → câu hỏi tương tác; `[!question]-` → thẻ ôn tập |
| `site/` | CSS và JS phía trình duyệt (tiến độ, quiz, ôn tập ngắt quãng, tìm kiếm) |
| `Dockerfile`, `deploy/`, `.github/workflows/ci.yml` | Dùng cho Dự án tốt nghiệp: deploy chính trang này lên VPS |

Thứ tự bài lấy từ mục "Thứ tự nên đọc" trong `00 - Mục lục.md`. Tiến độ học lưu trong localStorage của trình duyệt; xuất/nhập ở trang chủ.
