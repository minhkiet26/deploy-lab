---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 6: Bật chat AI trên VPS

> [!abstract] Bạn sẽ làm gì
> Bật trợ lý tìm hàng bằng AI trên production theo tuyến A ở [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]]: Ollama tạo vector trong mạng nội bộ, Groq viết câu trả lời. Đo RAM và thời gian, kiểm các lớp chặn lạm dụng, rồi **cố tình** làm hỏng từng nhà cung cấp AI để xem shop phản ứng ra sao.
>
> **Học sau:** [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]] · **Cần:** VPS **4 GB** và pipeline từ [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]], backup từ [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]], tài khoản Groq (miễn phí, không bắt buộc) · **Thời gian:** 1 buổi

> [!warning] Mức kiểm chứng
> Trên lab đã chạy mọi hành vi được mô tả ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]]): reindex cần admin, 429 sau 10 câu/phút, Ollama dừng → câu "tạm nghỉ" (`503` ở `POST /ask`, sự kiện `error` trong mã `200` ở `ask-stream`; hai lệnh `curl` ở Mốc 5 đã chạy 16/12/2026) nhưng shop vẫn 200. Riêng Groq sai key: log `Groq answered 401. Falling back.`, khách nhận 5 sản phẩm kèm câu chung (`provider` = `none`). Các bước trên VPS thật làm theo đúng các lệnh đó.

## Mốc 0: Đo trước khi thêm

```bash
# VPS · deploy
free -h
docker stats --no-stream
```

Nhìn cột `available` của `free -h`. Cần **ít nhất khoảng 1,5 GB**: 1 GB là trần của Ollama (`OLLAMA_MEM_LIMIT`), còn khoảng 0,5 GB để `api` và `db` có chỗ khi đông khách mà không phải tranh RAM với Ollama. Ít hơn thì dừng: **không bật AI** (để `AI_ENABLED=false`, shop vẫn chạy đủ), hoặc nâng VPS. Không có tuyến nào "chỉ Groq": mọi tuyến ở Bài 14, kể cả A0, đều cần Ollama trên VPS để tạo vector (khoảng 870 MB).

## Mốc 1: Kiểm các lớp chặn lạm dụng

Dự án mẫu đã có sẵn ba lớp ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 4. Chặn lạm dụng trước khi công khai|Bài 14 Phần 4]]). Dự án của bạn chưa có thì thêm bằng một PR qua pipeline **trước** khi bật AI. Kiểm từ máy cá nhân, **trước** khi bật AI (chưa bật thì `reindex` vẫn phải đòi đăng nhập):

```powershell
# Máy cá nhân · PowerShell
curl.exe -s -o NUL -w "%{http_code}`n" -X POST https://shop.TEN_MIEN/api/v1/ai/reindex
```

> [!success]- Xong khi
> In `401`: không đăng nhập thì không gọi được việc tốn tài nguyên.

## Mốc 2: Bật Ollama và Groq

1. (Tùy chọn) Tạo key Groq **riêng cho production** trên [console.groq.com](https://console.groq.com) → *API Keys*.
2. Làm đúng khối lệnh ở [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 3. Bật Ollama trong Compose|Bài 14 Phần 3]]: trong `.env` đặt `COMPOSE_PROFILES=ai`, `AI_ENABLED=true`, `GROQ_API_KEY=...`; rồi `up -d ollama`, `ollama pull`, `up -d --no-deps api`, gọi `status`. **Không** sửa `compose.yaml`: service `ollama` đã có sẵn.

> [!success]- Xong khi
> `ollama list` có `nomic-embed-text`; `status` trả `"enabled":true` và `"chatProvider":"groq"` (hoặc `"none"` nếu không dùng Groq).

> [!info] Ghi vào sổ vận hành
> `.env` vừa có thêm biến, và model nằm trong volume `ollama`. Dựng VPS mới thì phải `ollama pull` và reindex lại: đã có ở bước 10 của [[Dựng lại VPS từ đầu]].

## Mốc 3: Tạo vector cho sản phẩm

Đăng nhập admin trên `https://shop.TEN_MIEN`, bấm nút **Cập nhật chỉ mục AI** (nút chỉ hiện với admin khi AI đã bật).

Không cần chép token nào: dự án mẫu đăng nhập bằng **cookie HttpOnly** (`ondo_auth`, [[Bài 5 - DNS, HTTPS và reverse proxy#Phần 6. Vì sao đăng nhập chỉ chạy sau khi có HTTPS|Bài 5]]); JavaScript không đọc được cookie này, trình duyệt tự gửi nó kèm mỗi request. Cookie hết hạn sau 8 giờ không dùng (mỗi lần bạn thao tác, hạn được gia thêm); hết thì đăng nhập lại.

> [!success]- Kết quả mong đợi
> Nút báo số sản phẩm đã cập nhật. Trong DevTools → Network, request `reindex` trả `{"success":true,"data":{"indexed":N}}` với N = số sản phẩm; log `api` không có `AI ask failed`.

## Mốc 4: Hỏi thử và đo

Hỏi 5 câu trong ô tìm kiếm AI trên trang (ví dụ "có món nào hợp để pha cà phê không?"). Rồi trên VPS, đúng các lệnh ở [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 6. Đo trước khi tin|Bài 14 Phần 6]]. Ghi vào sổ vận hành:

| Đo | Giá trị của bạn | Lab, để so |
|---|---|---|
| RAM `ollama` khi rảnh / sau khi hỏi | | khoảng 870 MB / 1 GB |
| Thời gian `ai/ask` có Groq | | |
| Thời gian `ai/ask` không có Groq | | 299 ms |
| `provider` trong kết quả | | `groq` hoặc `none` |

## Mốc 5: Cố tình làm hỏng

Làm lần lượt, khôi phục sau mỗi lần:

| Thử | Cách gây lỗi | Khách thấy | Trả lại |
|---|---|---|---|
| A. Groq lỗi | Trong `.env`, sửa `GROQ_API_KEY` một ký tự; `docker compose up -d --no-deps api` | Vẫn thấy 5 sản phẩm, câu trả lời là câu chung "Đây là các sản phẩm gần với câu hỏi của bạn nhất."; log có `Groq answered 401. Falling back.` | Sửa key, `up -d --no-deps api` |
| B. Ollama dừng | `docker compose stop ollama` | Thông báo "Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường."; trang sản phẩm vẫn chạy; `/health/ready` vẫn `ready`. DevTools: request `ask-stream` mã **`200`**, tab EventStream có sự kiện `error`. Log: `AI stream failed` | `docker compose start ollama` |
| C. Spam | Hỏi liên tục 11 câu trong một phút từ máy bạn | Từ khoảng câu 10–11 nhận `429` | Chờ 1 phút |

Ở thử C, cùng lúc dùng **điện thoại tắt Wi-Fi, bật 4G** (một IP khác hẳn) mở shop và hỏi một câu: điện thoại vẫn được trả lời. Nếu điện thoại cũng bị `429`, API đang thấy mọi khách chung một IP: kiểm tra `KNOWN_PROXY` ([[Forwarded headers]]).

> [!question]- Dạng thường và dạng stream khác nhau gì khi lỗi?
> Ô tìm kiếm trên trang dùng **stream** (`ask-stream`): sản phẩm hiện ngay, câu trả lời đến sau; lỗi thì nhận một sự kiện `error` với cùng câu "đang tạm nghỉ". Dạng thường (`POST /api/v1/ai/ask`) trả một lần: lỗi Ollama thành mã `503` kèm câu đó. Ở thử A, cả hai đều **không** lỗi: Groq hỏng chỉ làm mất câu viết sẵn, sản phẩm vẫn có.
>
> Ở thử B, tự đặt hai phản hồi cạnh nhau (trong lúc Ollama đang dừng):
> ```bash
> # VPS · deploy, /opt/ondo-shop/run
> curl -s -i -X POST -H 'Content-Type: application/json' -d '{"question":"ca phe phin"}' http://127.0.0.1:8080/api/v1/ai/ask | head -n 1
> curl -s -i -G --data-urlencode 'q=ca phe phin' http://127.0.0.1:8080/api/v1/ai/ask-stream | grep -E '^HTTP/|^event:'
> docker compose logs api --since 5m | grep -E 'AI (ask|stream) failed' | cut -c1-120
> ```
> Mong đợi: dòng đầu `HTTP/1.1 503`; lệnh thứ hai in `HTTP/1.1 200 OK` rồi `event: error`; log có cả `AI ask failed` lẫn `AI stream failed`. Đếm lỗi AI theo **log**, không theo mã 5xx: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 5. Khi nhà cung cấp AI lỗi|Bài 14 Phần 5]].

> [!success]- Xong khi
> Cả ba lần, phần xem hàng và đăng nhập của shop **không** bị ảnh hưởng.

## Mốc 6: Ollama không ra Internet

```powershell
# Máy cá nhân · PowerShell
Test-NetConnection IP_VPS -Port 11434
```

(Muốn dùng curl thì gõ `curl.exe -m 5 http://IP_VPS:11434/api/tags`. Ở Windows PowerShell 5.1, `curl` không có `.exe` là `Invoke-WebRequest`, không hiểu `-m`, báo lỗi ngay, dễ tưởng nhầm là "không kết nối được".)

> [!success]- Kết quả mong đợi
> Sau khoảng 20 giây: `TcpTestSucceeded : False`. Nếu `True`, Ollama đang mở ra Internet: kiểm tra `compose.yaml` có dòng `ports:` nào cho `ollama` không và xóa ngay.

> [!todo] Tiêu chí hoàn thành
> - [ ] Trợ lý AI chạy trên `https://shop.TEN_MIEN`, `provider` đúng tuyến đã chọn.
> - [ ] `reindex` không đăng nhập → `401`; spam → `429`; máy khác vẫn hỏi được.
> - [ ] Cổng 11434 không truy cập được từ ngoài.
> - [ ] Có bảng số đo; đã thử A, B, C và shop vẫn chạy.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** trợ lý AI chạy trên production, không mở cổng Ollama, shop vẫn bán khi AI lỗi.
> - **Giải thích được:** `429` của shop khác `429` của Groq ở đâu, và khách thấy gì trong mỗi trường hợp.
> - **Làm được:** có bảng số đo: RAM, thời gian trả lời, provider.
> - **Sửa được:** ba lỗi cố tình ở Mốc 5: mỗi lỗi chỉ ra dòng log và chứng minh shop vẫn bán.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** đã kiểm cổng 11434 không truy cập được từ ngoài.

## Liên quan
- Bài học: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
- Tiếp theo: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- [[00 - Mục lục]]
