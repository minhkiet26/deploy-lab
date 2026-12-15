---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 6: Bật chat AI trên VPS

> [!abstract] Bạn sẽ làm gì
> Bật chat tư vấn của Ondo-Shop trên production theo tuyến đã chọn ở [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]]: Ollama chạy embedding trong mạng nội bộ, Groq trả lời (tuyến A). Chặn lạm dụng bằng một PR qua pipeline, đo RAM và thời gian trả lời, rồi **cố tình** làm hỏng từng nhà cung cấp AI để xem shop phản ứng ra sao.
>
> **Học sau:** [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]] · **Cần:** VPS và pipeline từ [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], backup tự động từ [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]], tài khoản Groq · **Thời gian:** 2 buổi

> [!warning] Mức kiểm chứng
> Lab **chưa được chạy** lúc soạn. Hành vi app suy ra từ source ngày 09/12/2026; nếu source đã đổi, tin log hơn tin bài.

## Mốc 0: Đo trước khi thêm

```bash
free -h
docker stats --no-stream
```

Ghi RAM trống **trước** khi có Ollama. Nếu còn dưới khoảng 1,5 GB, dừng lại: nâng VPS hoặc chọn tuyến C trước.

## Mốc 1: Chặn lạm dụng qua PR

Trên nhánh mới trong repo Ondo-Shop, làm ba thay đổi ở [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 4. Chặn lạm dụng trước khi công khai|Bài 14 Phần 4]]:

1. `[Authorize(Policy = JwtExtensions.AdminPolicy)]` cho `RagAdminController`.
2. Policy rate limit `ai` và `[EnableRateLimiting("ai")]` cho `RagChatController`.
3. Giới hạn độ dài câu hỏi.

Mở PR → CI xanh → merge → duyệt deploy ([[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]).

> [!success]- Xong khi
> Gọi `ReindexProducts` **không** kèm token admin thì nhận `401`:
> ```bash
> curl -i -X POST https://shop.TEN_MIEN/api/v1/RagAdmin/ReindexProducts
> ```

## Mốc 2: Thêm Ollama và key Groq

Trên VPS, trong `/opt/ondo-shop/run`:

1. Sửa `compose.yaml` theo [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 3. Bật Ollama trong Compose|Bài 14 Phần 3]].
2. Thêm vào `.env`: `OLLAMA_VERSION=` (một tag cụ thể của `ollama/ollama`) và `GROQ_API_KEY=` (tạo key riêng cho production trên console Groq).

```bash
docker compose config --quiet && echo 'compose hợp lệ'
docker compose up -d ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose up -d --no-deps api
```

> [!warning] Cập nhật script deploy
> Script deploy chỉ `pull`/`up` `api web`, nên không đụng `ollama`. Nhưng `compose.yaml` và `.env` giờ có thêm biến: ghi thay đổi này vào sổ vận hành, để lần dựng VPS mới không quên.

## Mốc 3: Tạo vector cho sản phẩm

Đăng nhập bằng tài khoản admin trên website, lấy access token (DevTools → Network), rồi:

```bash
curl -fsS -X POST https://shop.TEN_MIEN/api/v1/RagAdmin/ReindexProducts -H "Authorization: Bearer TOKEN_ADMIN"
```

> [!success]- Kết quả mong đợi
> Trả về `indexed` bằng số sản phẩm. Log api không có lỗi gọi Ollama.

## Mốc 4: Hỏi thử và đo

Hỏi 5 câu trên website (ví dụ "có áo khoác nào dưới 500 nghìn không?"). Rồi:

```bash
docker compose logs api --since 10m | grep 'RAG latency'
docker stats --no-stream
```

| Đo | Giá trị |
|---|---|
| RAM `ollama` khi rảnh / khi đang trả lời | |
| Thời gian tìm kiếm (embedding + so khớp) | |
| Thời gian Groq trả lời | |
| Provider trong log | |

## Mốc 5: Cố tình làm hỏng

Làm lần lượt, khôi phục sau mỗi lần:

| Thử | Cách gây lỗi | Quan sát |
|---|---|---|
| A. Groq lỗi | Đổi `GROQ_API_KEY` thành chuỗi sai, `up -d --no-deps api` | Log ghi fallback sang Ollama. Có model dự phòng thì vẫn trả lời (chậm bao lâu?); không có thì khách thấy gì? |
| B. Ollama dừng | `docker compose stop ollama` | Chat stream trả `Lỗi: Không thể xử lý câu hỏi lúc này.`; **trang sản phẩm và đặt hàng vẫn chạy**; `/health/ready` vẫn `ready` |
| C. Spam | Gửi 15 câu hỏi trong một phút từ cùng một máy | Từ câu thứ 11 nhận `429`; khách ở máy khác vẫn hỏi được |

> [!success]- Xong khi
> Cả ba lần, phần mua hàng của shop **không** bị ảnh hưởng. Nếu thử C chặn cả máy khác, quay lại [[Forwarded headers]].

## Mốc 6: Kiểm tra từ bên ngoài

Từ **máy cá nhân**:

```bash
curl -m 5 http://IP_VPS:11434/api/tags
```

> [!success]- Kết quả mong đợi
> Không kết nối được (timeout hoặc refused). Nếu nhận được danh sách model, Ollama đang mở ra Internet: xóa `ports:` ngay.

> [!todo] Tiêu chí hoàn thành
> - [ ] Chat AI chạy trên `https://shop.TEN_MIEN`, provider trong log đúng tuyến đã chọn.
> - [ ] Reindex cần quyền admin; chat có rate limit riêng.
> - [ ] Cổng 11434 không truy cập được từ ngoài.
> - [ ] Có bảng số đo RAM, thời gian; đã thử A, B, C và shop vẫn bán hàng được.

## Liên quan
- Bài học: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- Tiếp theo: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- [[00 - Mục lục]]
