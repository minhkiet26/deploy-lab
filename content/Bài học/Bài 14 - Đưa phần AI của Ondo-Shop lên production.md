---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 14: Đưa phần AI của Ondo-Shop lên production

> [!abstract] Mục tiêu bài
> Hiểu trợ lý AI của dự án mẫu **thật sự làm gì** (bằng lời thường, không cần biết AI trước), chọn cách chạy hợp với một VPS vài GB RAM (Groq, Ollama, hay kết hợp), thêm Ollama vào Compose **không mở cổng ra Internet**, chặn lạm dụng trước khi công khai, và biết app phản ứng ra sao khi nhà cung cấp AI lỗi.
> **Thời gian:** khoảng 90 phút · **Cần:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]], lab của Lab 1 đang chạy (cho phần thực hành trên máy)
>
> Phần AI là **tùy chọn**: shop chạy đầy đủ khi AI tắt. Không định làm AI thì đọc Phần 1 và Phần 5 để hiểu, rồi sang Bài 15.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Thứ tự khôi phục database lên một VPS mới là gì?
> 2. `proxy_buffering off` trong `location /api/v1/ai/ask-stream` để làm gì?
> 3. Vì sao `/health/ready` **không** gọi Ollama ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]])?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Hành vi trong bài là của dự án mẫu (`Features/Ai.cs`, `Program.cs`). [Đã chạy] trên lab Docker Desktop với `ollama/ollama:0.40.22` và `nomic-embed-text`: reindex, hỏi, stream, giới hạn 10 câu/phút, tắt Ollama. Chưa thử với một key Groq thật; thông tin Ollama/Groq theo tài liệu chính thức được dẫn link. Ghi chú về Ondo-Shop thật (model 8B, `vector(768)`) là ví dụ minh họa.

## Vấn đề mở đầu

Ondo-Shop thật chạy chat tư vấn trên laptop 16 GB rất mượt: Ollama nạp model 8B, trả lời sau vài giây. Lên VPS 4 GB với cùng cấu hình thì có thể gặp: container Ollama bị kill vì hết RAM (exit 137) kéo theo PostgreSQL chậm; câu trả lời mất hơn một phút rồi bị cắt; hoặc ai đó gửi 10.000 câu hỏi trong một đêm và tiêu hết hạn mức Groq của bạn.

Phần AI khác phần còn lại ở ba điểm: **tốn tài nguyên** hơn hẳn, **phụ thuộc dịch vụ ngoài**, và **mỗi request tốn tiền hoặc RAM**. Bài này xử lý cả ba.

---

## Phần 1. Trợ lý AI làm gì, nói bằng lời thường

Khách gõ "tôi cần đồ uống cà phê". Trợ lý làm 4 bước:

1. **Biến câu hỏi thành một dãy số.** Một model nhỏ (`nomic-embed-text`, chạy trong **Ollama**: chương trình chạy model AI trên máy của bạn) đọc câu và trả ra 768 con số. Dãy số này gọi là **vector** (hay **embedding**). Hai câu nghĩa gần nhau thì dãy số gần nhau. Xem [[Embedding và vector]].
2. **So với dãy số của từng sản phẩm.** Mỗi sản phẩm đã được biến thành vector từ trước (bước **reindex**, admin bấm nút) và lưu trong cột `Embedding` của bảng `Products`. API tính độ giống (cosine, từ 0 đến 1) giữa câu hỏi và từng sản phẩm.
3. **Lấy 5 sản phẩm giống nhất.**
4. **Nhờ một model chat viết câu trả lời** từ 5 sản phẩm đó: **Groq** (dịch vụ AI trên mạng, cần API key) nếu có key; không có thì Ollama với một model chat nếu bạn tải; không có cả hai thì chỉ trả về danh sách 5 sản phẩm.

Cách "tìm trước, rồi mới nhờ model viết" gọi là **RAG**. Model chat chỉ được đọc 5 sản phẩm thật, nên khó bịa ra sản phẩm không có.

[Đã chạy] trên lab, không có Groq hay model chat:

```text
POST /api/v1/ai/ask  {"question":"tôi cần đồ uống cà phê"}
→ "answer":"Đây là các sản phẩm gần với câu hỏi của bạn nhất.","provider":"none",
  "products":[ Cà phê phin nhôm (score 0.81), Dép quai hậu (0.76), Nón lá Huế (0.71), ... ]   (299 ms)
```

Sản phẩm đúng đứng đầu, nhưng "Dép quai hậu" vẫn có điểm 0.76: model nhỏ không hiểu nghĩa sâu, và luôn có 5 kết quả dù chỉ một cái liên quan. Đó là giới hạn bạn cần biết trước khi hứa với khách.

| Việc | Gọi ai | Mặc định | Khóa cấu hình |
|---|---|---|---|
| Tạo vector | **Luôn là Ollama** `POST /api/embed` | `nomic-embed-text`, 768 chiều | `Ollama__BaseUrl`, `Ollama__EmbedModel`, `Ai__EmbeddingDimensions` |
| Viết câu trả lời | Groq nếu `Groq__ApiKey` khác rỗng → Ollama nếu `Ollama__ChatModel` khác rỗng → không ai | Groq `llama-3.1-8b-instant` | `Groq__ApiKey`, `Groq__Model`, `Ollama__ChatModel` |
| Groq lỗi | Ghi log `Groq answered 429. Falling back.`, thử bước sau | | |
| Tìm sản phẩm gần nhất | Cosine **trong RAM của API**, trên mọi sản phẩm có vector | | |
| Tạo lại vector mọi sản phẩm | `POST /api/v1/ai/reindex`, **chỉ Admin** (nút "Cập nhật chỉ mục AI" khi đăng nhập) | | |
| Bật/tắt cả tính năng | | Tắt | `Ai__Enabled` |

Ba kết luận:

1. **Dùng Groq vẫn phải có Ollama.** Groq không có model embedding nào **[Chính thức]** ([Groq models](https://console.groq.com/docs/models)), và code luôn gọi Ollama để tạo vector.
2. **Vector lưu ở cột `real[]`** (mảng số thực thường của PostgreSQL), không cần extension pgvector, nên image `postgres:17` chuẩn là đủ. Cái giá: database không biết vector có bao nhiêu chiều, nên code tự kiểm (`Ai__EmbeddingDimensions`), và **không** có index vector: API đọc mọi vector rồi tự tính. Vài nghìn sản phẩm thì ổn; lớn hơn nhiều thì chuyển sang pgvector ([[Bài 16 - Khi một VPS không còn đủ|Bài 16]]). Ondo-Shop thật dùng cột `vector(768)` của pgvector.
3. **AI lỗi thì shop vẫn chạy.** Khách nhận câu "Trợ lý AI đang tạm nghỉ...", không phải trang lỗi. Câu đó đến bằng **hai cách** tùy đường gọi: mã `503` hoặc một sự kiện `error` trong mã `200` (Phần 5).

> [!tip] Cách đọc source cho dự án AI bất kỳ
> Tìm `AddHttpClient`, `BaseUrl`, `ApiKey`, tên model, và các đường `/api/embed`, `/chat/completions` trong code `.cs`. Lập bảng như trên **trước khi** chọn máy.

## Phần 2. Chọn cách chạy

| Tuyến | Embedding | Trả lời | RAM trên VPS | Hợp khi |
|---|---|---|---|---|
| **A. Groq + Ollama nhỏ** [Đề xuất] | Ollama `nomic-embed-text` trên VPS | Groq | Thấp: model 137M tham số, file khoảng 274 MB **[Chính thức]** ([nomic-embed-text](https://ollama.com/library/nomic-embed-text)). [Đã chạy] container Ollama dùng khoảng **870 MB** RAM sau khi nạp model | VPS 4 GB, chấp nhận gửi câu hỏi ra dịch vụ ngoài |
| **A0. Chỉ Ollama nhỏ, không model chat** | Ollama trên VPS | Không ai: chỉ trả danh sách sản phẩm | Như A | Học, thử nghiệm; không tốn tiền, không gửi dữ liệu ra ngoài |
| B. Toàn bộ Ollama trên VPS | Ollama | Ollama | Cao. README cũ của Ollama khuyên khoảng 8 GB RAM cho model 7B, 16 GB cho 13B; docs hiện tại **không còn** ghi con số này, chỉ dùng để ước lượng **[Chính thức, bản cũ]** ([README v0.6.3](https://pkg.go.dev/github.com/ollama/ollama@v0.6.3)) | VPS nhiều RAM, không muốn dữ liệu ra ngoài |
| C. Ollama trên máy riêng | Máy khác | Máy khác | Không tốn RAM VPS | Đã có máy GPU; cần mạng riêng (VPN) giữa hai máy |

Với tuyến A còn một quyết định: **khi Groq lỗi thì sao?** Hai lựa chọn **[Đề xuất]**:

- Tải một model chat **nhỏ** làm dự phòng (ví dụ một bản 1–2B tham số; xem các tag trên [thư viện Ollama](https://ollama.com/library)) và đặt `OLLAMA_CHAT_MODEL` trỏ tới nó. Chậm, kém hơn, và phải nâng `OLLAMA_MEM_LIMIT`.
- Không tải model chat. Khi Groq lỗi, khách vẫn nhận danh sách 5 sản phẩm, chỉ thiếu câu trả lời viết sẵn. Đơn giản, ít RAM. Dự án mẫu chọn cách này làm mặc định.

## Phần 3. Bật Ollama trong Compose

`compose.yaml` trên VPS ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#`compose.yaml` đầy đủ trên VPS|Bài 11]]) **đã có sẵn** service `ollama` và các biến AI, chỉ chưa bật. Đoạn liên quan:

```yaml
x-api-env: &api-env
  # ...
  Ai__Enabled: ${AI_ENABLED:-false}
  Ollama__BaseUrl: http://ollama:11434
  Ollama__ChatModel: ${OLLAMA_CHAT_MODEL:-}
  Ollama__EmbedModel: ${OLLAMA_EMBED_MODEL:-nomic-embed-text}
  Ai__EmbeddingDimensions: ${AI_EMBEDDING_DIMENSIONS:-768}
  Ai__RequestsPerMinute: ${AI_REQUESTS_PER_MINUTE:-10}
  Ollama__TimeoutSeconds: ${OLLAMA_TIMEOUT_SECONDS:-60}
  Groq__ApiKey: ${GROQ_API_KEY:-}
  Groq__Model: ${GROQ_MODEL:-llama-3.1-8b-instant}

services:
  # Bật bằng COMPOSE_PROFILES=ai trong .env (Bài 14). Không có "ports": chỉ api gọi được.
  ollama:
    image: ollama/ollama:${OLLAMA_VERSION:-0.40.22}
    profiles: [ai]
    restart: unless-stopped
    volumes:
      - ollama:/root/.ollama
    mem_limit: ${OLLAMA_MEM_LIMIT:-1g}
    networks: [appnet]
    logging: *logs
```

| Dòng | Vì sao |
|---|---|
| `profiles: [ai]` | Service chỉ chạy khi `.env` có `COMPOSE_PROFILES=ai`. Không làm AI thì Ollama không tốn chút RAM nào |
| Image ghim phiên bản, volume `/root/.ollama` | Image và đường dẫn model chính thức; chạy CPU không cần GPU **[Chính thức]** ([Ollama Docker](https://docs.ollama.com/docker)) |
| Không có `ports:` | Ollama **không có xác thực**. Ví dụ trong docs dùng `-p 11434:11434`, publish trên **mọi** interface và có thể vượt UFW ([[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]]). `api` gọi `http://ollama:11434` qua mạng nội bộ là đủ **[Chính thức]** ([Ollama FAQ](https://docs.ollama.com/faq)) |
| `mem_limit: 1g` | Ollama vượt giới hạn thì **chỉ container Ollama** bị kill (mã 137, [[Exit code và OOM]]), không kéo PostgreSQL theo. [Đã chạy] `nomic-embed-text` dùng khoảng 870 MB trên 1 GB: vừa đủ, **không** còn chỗ cho model chat |
| `GROQ_API_KEY` trong `.env` | Bí mật như mật khẩu DB: `.env` quyền 600, không commit |

Bật trên VPS:

```bash
# VPS · deploy, /opt/ondo-shop/run
nano .env           # COMPOSE_PROFILES=ai   AI_ENABLED=true   (GROQ_API_KEY=... nếu có)
docker compose up -d ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec ollama ollama list
docker compose up -d --no-deps api           # api nhận biến môi trường mới
curl -fsS http://127.0.0.1:8080/api/v1/ai/status; echo
```

`status` trả `{"enabled":true,"chatProvider":"groq"}` (có key) hoặc `"none"` (không có model chat). Rồi đăng nhập admin trên trang web, bấm **Cập nhật chỉ mục AI** (gọi `reindex`): [Đã chạy] 6 sản phẩm mất khoảng 1,2 giây.

Model **không** nằm trong image Ollama. Nó tải một lần và lưu trong volume `ollama`: tải lại được, không cần backup ([[Bài 13 - Rollback, backup và khôi phục#Backup những gì?|Bài 13]]). Vector của sản phẩm nằm trong PostgreSQL, đã có trong `pg_dump`; mất cũng tạo lại được bằng reindex.

> [!warning] Đổi model embedding = phải reindex
> Vector từ hai model khác nhau không so sánh được, và số chiều có thể khác. Trong `.env` trên VPS, đổi `OLLAMA_EMBED_MODEL` thì đổi cả `AI_EMBEDDING_DIMENSIONS` cho khớp (compose map chúng thành `Ollama__EmbedModel`, `Ai__EmbeddingDimensions`), rồi `ollama pull` model mới, `docker compose up -d --no-deps api`, và reindex. Quên thì mọi câu hỏi báo lỗi `Embedding has N dimensions, expected 768` trong log và khách nhận 503.

> [!question]- Câu hỏi hay gặp
> - **`api` có cần `depends_on: ollama` không?** Không. `api` chỉ gọi Ollama khi có người hỏi; Ollama chưa lên hoặc chưa có model thì câu hỏi đó nhận 503, shop vẫn chạy. Thêm `depends_on` lại làm `api` không lên được khi Ollama hỏng: trái nguyên tắc "AI lỗi không kéo shop sập".
> - **Chọn `OLLAMA_VERSION` thế nào?** Lấy một tag cụ thể trên [trang phát hành của Ollama](https://github.com/ollama/ollama/releases) (dự án mẫu ghim `0.40.22`), thử trên lab, rồi mới đổi trên VPS. Không dùng `latest`: mỗi lần tạo lại container có thể ra bản khác.
> - **Có cần ghim phiên bản model không?** Nên. `ollama pull nomic-embed-text` lấy tag `latest`; nếu tag đó được cập nhật, vector mới có thể lệch vector cũ. Ghim bằng tag cụ thể (ví dụ `nomic-embed-text:v1.5`, xem trên [thư viện Ollama](https://ollama.com/library/nomic-embed-text/tags)), đặt `OLLAMA_EMBED_MODEL=nomic-embed-text:v1.5` trong `.env` cùng tag đó, và reindex sau mỗi lần đổi.
> - **Groq có miễn phí không?** Groq có gói miễn phí với hạn mức theo phút và theo ngày, đủ để học và thử; giá và hạn mức thay đổi, xem trên [console.groq.com](https://console.groq.com). Đăng ký bằng email, tạo API key ở mục *API Keys*.
> - **Tuyến C (Ollama ở máy khác qua VPN)** nằm ngoài phạm vi khóa này.
> - **Sản phẩm nào chưa có vector?** Sản phẩm **mới thêm** và sản phẩm **vừa sửa** tên/mô tả (code đặt `Embedding = null` vì vector cũ không còn đúng) đều chưa có, nên trợ lý chưa tìm thấy chúng cho tới lần reindex sau. Đếm trên VPS:
>   ```bash
>   # VPS · deploy, trong /opt/ondo-shop/run
>   docker compose exec -T db psql -U postgres -d ondo_shop -c 'SELECT count(*) FILTER (WHERE "Embedding" IS NULL) AS chua_co_vector, count(*) AS tong FROM "Products";'
>   ```
>   [Đã chạy] trên lab sau khi reindex: `0 | 6`. Khác 0 thì bấm **Cập nhật chỉ mục AI**. Thay `count(*)` bằng `"Name"` và bỏ `FILTER` để thấy tên từng sản phẩm.
> - **Dựng lại VPS thì sao?** Model và vector đều tạo lại được: `ollama pull` rồi reindex. Có trong [[Dựng lại VPS từ đầu]].

> [!info] Thêm sản phẩm mới thì sao?
> Sản phẩm mới chưa có vector nên **không** xuất hiện trong kết quả AI cho tới khi admin bấm reindex. Dự án thật nên tạo vector ngay khi thêm sản phẩm; dự án mẫu giữ đơn giản.

## Phần 4. Chặn lạm dụng trước khi công khai

Mỗi câu hỏi tốn một lần tạo vector (RAM, CPU của VPS) và có thể một lần gọi Groq (tiền hoặc hạn mức). Dự án mẫu đã có ba lớp chặn; Ondo-Shop thật lúc đầu **không** có lớp nào, nên đây là danh sách cần kiểm cho dự án của bạn:

| Lớp | Trong dự án mẫu | [Đã chạy] |
|---|---|---|
| Việc tốn kém chỉ cho admin | `reindex` có `.RequireAuthorization("Admin")` | Không đăng nhập gọi `reindex` → `401` |
| Giới hạn tần suất | Policy `ai`: 10 câu/phút cho mỗi tài khoản đã đăng nhập, hoặc mỗi IP nếu chưa ([[Rate limit]]). Đổi bằng `Ai__RequestsPerMinute` | 11 câu liền: 9 lần `200` rồi `429 429` (một câu trước đó đã tính vào cùng phút) |
| Giới hạn độ dài | 3–300 ký tự, ngoài khoảng → `400` | |

- Giới hạn theo IP chỉ đúng khi API thấy **IP thật của khách**: `KnownProxy` phải đúng ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật#Phần 5. Tin đúng proxy|Bài 7]]). Sai chỗ này thì mọi khách chung IP của Nginx và cả website chỉ được 10 câu/phút.

> [!warning] Hai loại 429 khác nhau
> | 429 từ đâu | Ai thấy | Nghĩa |
> |---|---|---|
> | **Shop** trả cho khách | Khách, trong trình duyệt | Khách đó hỏi quá 10 câu/phút. Đúng thiết kế |
> | **Groq** trả cho shop | Chỉ log API: `Groq answered 429. Falling back.` | **Cả shop** đã dùng hết hạn mức của tài khoản Groq. Khách vẫn nhận danh sách sản phẩm, thiếu câu trả lời |
>
> Hạn mức của Groq tính **theo tổ chức** (tài khoản Groq của bạn), không theo từng khách; vượt thì Groq trả `429` kèm `retry-after` **[Chính thức]** ([Groq rate limits](https://console.groq.com/docs/rate-limits)). Con số thay đổi theo model và gói, xem trong console của Groq.

> [!info] Dữ liệu đi đâu?
> Tuyến A gửi **câu hỏi của khách** và **mô tả 5 sản phẩm** sang Groq. Với shop thì thường chấp nhận được; nếu câu hỏi có thể chứa thông tin cá nhân, ghi rõ trong chính sách riêng tư hoặc chọn tuyến A0/B.

## Phần 5. Khi nhà cung cấp AI lỗi

| Sự cố | Dự án mẫu làm gì | Khách thấy gì |
|---|---|---|
| Groq trả 429, 5xx hoặc không tới được | Log `Groq answered ... Falling back.`, thử Ollama chat (nếu có), rồi "không ai" | Danh sách sản phẩm; câu trả lời chung chung thay vì câu viết sẵn |
| Ollama dừng hoặc bị kill | Lỗi khi tạo vector → trả câu "tạm nghỉ" (mã HTTP tùy đường, bảng dưới) | Câu "Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường."; cùng lúc `/api/v1/product` vẫn `200`, `/health/ready` vẫn `ready` |
| Ollama trả lời quá lâu | `HttpClient` "ollama" hết giờ sau 60 giây (`Ollama__TimeoutSeconds`) → như dòng trên | Thông báo tạm nghỉ sau khi chờ |
| Groq quá lâu | Hết giờ sau 30 giây → chuyển bước sau | Chờ lâu hơn rồi nhận danh sách |
| Luồng stream im lặng quá lâu | Nginx cắt khi **giữa hai lần nhận dữ liệu** quá `proxy_read_timeout` (mặc định 60s; cấu hình mẫu đặt 300s cho `ask-stream`) **[Chính thức]** ([proxy_read_timeout](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout)) | Câu trả lời đứt giữa chừng |

**Stream** (`/api/v1/ai/ask-stream`) dùng [[SSE và WebSocket|SSE]]: server gửi nhiều "sự kiện" trên cùng một kết nối. [Đã chạy]: `event: products` (5 sản phẩm, gửi ngay khi tìm xong) → `event: answer` → `event: done`. Khách thấy sản phẩm trước, câu trả lời sau; đó là lý do Nginx phải tắt buffering cho đường này.

**Cùng một lỗi Ollama, hai đường trả lời khác nhau.** Ô trợ lý trên trang dùng đường stream (`frontend/src/main.ts` mở `EventSource` tới `ask-stream`). Với stream, server đã gửi mã `200` và header **ngay khi bắt đầu** để mở luồng; lỗi xảy ra sau đó chỉ còn cách báo bằng một **sự kiện** trong luồng. [Đã chạy 16/12/2026] trên lab, bật AI nhưng không có Ollama:

| | `POST /api/v1/ai/ask` (gọi một lần) | `GET /api/v1/ai/ask-stream` (ô trợ lý trên trang) |
|---|---|---|
| Mã HTTP | `503 Service Unavailable` | **`200 OK`**, `Content-Type: text/event-stream` |
| Thân phản hồi | `{"success":false,"message":"Trợ lý AI đang tạm nghỉ..."}` | `event: error` rồi `data: {"message":"Trợ lý AI đang tạm nghỉ..."}` |
| Dòng log lỗi | `fail: ... AI ask failed ... Name or service not known (ollama:11434)` | `fail: ... AI stream failed ... Name or service not known (ollama:11434)` |
| Dòng log request | `rid=... POST /api/v1/ai/ask -> 503 in 3978 ms` | `rid=... GET /api/v1/ai/ask-stream -> 200 in 4131 ms` |

Hệ quả: trong DevTools → Network, request của ô trợ lý hiện **200** dù khách thấy "tạm nghỉ"; muốn thấy lỗi phải mở tab **EventStream** (Chrome) của request đó. Mọi thứ chỉ đếm mã 5xx (log Nginx, dịch vụ uptime) **không thấy** lỗi của đường stream.

> [!tip] Theo dõi lỗi nằm trong luồng SSE
> Đếm theo **dòng log lỗi của app**, không theo mã HTTP. Trên VPS:
> ```bash
> # VPS · deploy, /opt/ondo-shop/run: số câu hỏi lỗi và tổng số câu hỏi trong 1 giờ qua
> docker compose logs api --since 1h | grep -cE 'AI (ask|stream) failed'
> docker compose logs api --since 1h | grep -cE 'ai/ask(-stream)? -> '
> ```
> Tỷ lệ lỗi cao bất thường (ví dụ trên 20% trong một giờ có khách hỏi) nghĩa là Ollama hoặc mạng nội bộ có vấn đề, dù shop vẫn "xanh". Ở quy mô một VPS, ghi hai con số này vào [[Sổ vận hành mẫu|sổ vận hành]] mỗi lần kiểm tra là đủ; muốn được **báo** tự động thì cần gom log về một dịch vụ có cảnh báo theo từ khóa, ngoài phạm vi khóa này.

Nguyên tắc: **AI lỗi không được kéo cả shop sập theo.** Readiness không gọi AI ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]]), Ollama bị giới hạn RAM riêng, và mọi lỗi AI đến tay khách thành một câu dễ hiểu: `503` ở đường gọi một lần, sự kiện `error` (mã `200`) ở đường stream.

## Phần 6. Đo trước khi tin

```bash
# VPS · deploy, /opt/ondo-shop/run, sau vài câu hỏi
docker compose logs api --since 10m | grep -E 'ai/ask|Groq|AI (ask|stream) failed'   # thời gian từng câu, lỗi, fallback
docker stats --no-stream                                                      # RAM của ollama, api, db
free -h
```

Dòng log request có thời gian: `rid=... POST /api/v1/ai/ask -> 200 in 299 ms`. Ghi ba con số vào sổ vận hành: **RAM** của Ollama khi rảnh và sau khi hỏi, **thời gian** trả lời (có Groq và không có), **provider** thật sự được dùng (trường `provider` trong kết quả: `groq`, `ollama` hay `none`).

## Tóm tắt nhớ nhanh

- Trợ lý = câu hỏi → vector (Ollama) → 5 sản phẩm gần nhất → model chat viết trả lời (Groq / Ollama / không ai).
- **Luôn** cần Ollama để tạo vector; Groq chỉ thay phần viết trả lời.
- VPS nhỏ: tuyến A (Groq + `nomic-embed-text`). Quyết định trước khi Groq lỗi thì dự phòng thế nào.
- Ollama không có xác thực: **không** `ports:`, chỉ mạng nội bộ; `mem_limit` riêng; bật bằng `COMPOSE_PROFILES=ai`.
- Model tải lại được, không backup; vector nằm trong PostgreSQL (`real[]`). Đổi model embedding = đổi số chiều + reindex.
- Trước khi công khai: reindex chỉ cho admin, rate limit riêng cho chat, giới hạn độ dài câu hỏi. 429 của shop ≠ 429 của Groq.
- AI lỗi không được làm shop sập; đo RAM, thời gian và provider bằng log có sẵn.

## Nguồn chính nên đọc
- [Ollama FAQ](https://docs.ollama.com/faq): mục biến môi trường và cách mở Ollama ra mạng.
- [Groq rate limits](https://console.groq.com/docs/rate-limits): đọc phần header và mã 429.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: `curl http://127.0.0.1:8080/api/v1/ai/status` xem AI có bật và provider nào; `docker stats --no-stream` xem RAM của `ollama`; log API có dòng `Groq answered ...` hay `AI ask failed` / `AI stream failed` cho biết lỗi nằm ở đâu. Tắt Ollama và xem shop vẫn trả 200.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Bạn đặt `Groq__ApiKey` rồi xóa service `ollama` khỏi Compose cho nhẹ. Chat sẽ ra sao?
> - A. Chạy bình thường vì Groq trả lời thay toàn bộ
> - B. Lỗi, vì embedding câu hỏi vẫn phải gọi Ollama
> - C. Chạy chậm hơn vì Groq phải tự tính embedding
> - D. Chỉ lỗi khi gọi `ReindexProducts`, chat vẫn chạy
>
> > [!success]- Đáp án: B
> > Code luôn gọi Ollama `/api/embed` để biến câu hỏi thành vector, và Groq không có model embedding. Khách nhận câu "Trợ lý AI đang tạm nghỉ" (ô trợ lý: sự kiện `error` trong mã `200`; đường `POST /ask`: mã `503`).

> [!question] 2. Vì sao service `ollama` trong Compose **không** có `ports:`?
> - A. Ollama chỉ chạy được khi không publish cổng nào
> - B. Docker cấm publish cổng 11434 trên Ubuntu
> - C. API Ollama không xác thực; chỉ api cần gọi, qua mạng nội bộ
> - D. Để Nginx tự chuyển `/ollama` vào container đó
>
> > [!success]- Đáp án: C
> > Ai tới được cổng 11434 là dùng được model của bạn. Cổng publish còn có thể vượt UFW.

> [!question] 3. Groq bị 429 cả buổi tối. Bạn đã đặt `OLLAMA_CHAT_MODEL` là một model 3B làm dự phòng. Log có `Groq answered 429. Falling back.` và container `ollama` thoát với mã 137. Chuyện gì xảy ra?
> - A. Ollama tải model dự phòng quá lớn và bị kill vì hết RAM
> - B. Groq khóa key nên Ollama cũng bị chặn theo
> - C. PostgreSQL chiếm cổng 11434 của Ollama
> - D. Nginx cắt luồng SSE nên container tự thoát
>
> > [!success]- Đáp án: A
> > 137 thường là bị kill do hết RAM ([[Exit code và OOM]]). Model chat dự phòng phải vừa với `OLLAMA_MEM_LIMIT`; 1 GB chỉ đủ cho model embedding.

> [!question] 4. Bạn đổi `OLLAMA_EMBED_MODEL` (tức `Ollama__EmbedModel`) sang một model khác. Bước bắt buộc tiếp theo?
> - A. Xóa volume `ollama` rồi tải lại toàn bộ
> - B. Restore backup PostgreSQL bản đêm qua
> - C. Không cần gì, vector cũ vẫn so sánh được
> - D. Sửa `Ai__EmbeddingDimensions` cho khớp, rồi reindex sản phẩm
>
> > [!success]- Đáp án: D
> > Vector của hai model khác nhau không so sánh được. Cột `real[]` không giữ số chiều nên code tự kiểm bằng `Ai__EmbeddingDimensions`.

> [!question] 5. Rate limit "ai" là 10 câu/phút theo IP, nhưng **mọi** khách bị 429 cùng lúc. Nguyên nhân khả dĩ nhất?
> - A. Groq áp giới hạn theo tổ chức lên shop của bạn
> - B. API không thấy IP thật, mọi request mang IP của Nginx
> - C. Ollama chỉ xử lý được một request mỗi lần
> - D. `OLLAMA_KEEP_ALIVE` quá dài nên request bị dồn
>
> > [!success]- Đáp án: B
> > Forwarded headers chưa đúng thì mọi khách chung một "IP" và chung một hạn mức ([[Forwarded headers]]). A sai: 429 của Groq không đến tay khách, shop chỉ chuyển sang bước dự phòng.

> [!question] 6. Bạn thêm 3 sản phẩm mới. Hỏi AI về chúng thì không bao giờ thấy chúng trong kết quả. Vì sao?
> - A. Ollama chưa tải model chat
> - B. Sản phẩm mới chưa có vector, cần reindex
> - C. Rate limit chặn sản phẩm mới
> - D. Groq chưa biết các sản phẩm đó
>
> > [!success]- Đáp án: B
> > Chỉ sản phẩm có `Embedding` mới được so. Admin bấm "Cập nhật chỉ mục AI".

## Thực hành

Phần thực hành chính là [[Lab 6 - Bật chat AI trên VPS]].

### Bài tập 1: Bật AI trên lab
**Máy cá nhân · PowerShell**, thư mục `ondo-shop-mau`. Mở `.env`, đặt `COMPOSE_PROFILES=ai` và `AI_ENABLED=true`, rồi:

```powershell
docker compose up -d --wait ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose up -d --no-deps api
curl.exe -s http://localhost:8000/api/v1/ai/status
```

Mở `http://localhost:8000`, đăng nhập admin, bấm **Cập nhật chỉ mục AI**, rồi hỏi "tôi cần đồ uống cà phê" ở ô trợ lý.

> [!success]- Kết quả [Đã chạy]
> `status`: `{"enabled":true,"chatProvider":"none"}`. Bấm **Cập nhật chỉ mục AI**: "Đã cập nhật 6 sản phẩm." Hỏi: "Cà phê phin nhôm" đứng đầu, kèm câu "Đây là các sản phẩm gần với câu hỏi của bạn nhất. (none)". `docker stats --no-stream`: ollama khoảng 870 MB / 1 GB.

### Bài tập 2: AI hỏng, shop vẫn sống
```powershell
docker compose stop ollama
curl.exe -s http://localhost:8000/api/v1/ai/status
curl.exe -s -o NUL -w "shop: %{http_code}`n" http://localhost:8000/api/v1/product
curl.exe -s http://localhost:8000/health/ready
docker compose logs api --tail 5
docker compose start ollama
```
Rồi hỏi lại trên trang web khi Ollama đang dừng, với DevTools mở ở tab **Network**: bấm vào request `ask-stream`, xem **mã** và tab **EventStream**. **Đoán trước:** mã là bao nhiêu?

> [!success]- Kết quả [Đã chạy]
> Trang web: "Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường." Request `ask-stream` có mã **`200`**, tab EventStream có một sự kiện `error` mang câu đó. Shop `200`, ready `{"status":"ready"}`. Log: `AI stream failed` kèm `Name or service not known (ollama:11434)`, và dòng `rid=... GET /api/v1/ai/ask-stream -> 200`. Đường `POST /api/v1/ai/ask` (không có trên giao diện) mới trả `503` và log `AI ask failed`. Vì sao khác nhau: hộp "Cùng một lỗi Ollama, hai đường trả lời khác nhau" ở Phần 5.

### Bài tập 3: Ước lượng chi phí
Với tuyến A, ước lượng số câu hỏi mỗi ngày và số token mỗi câu (5 sản phẩm + câu hỏi + tối đa 300 token trả lời). Đối chiếu với giới hạn trên console Groq: hạn mức đủ cho bao nhiêu khách?

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Kể lại 4 bước của trợ lý bằng lời thường, không dùng từ "embedding".
> - [ ] Giải thích được vì sao dùng Groq vẫn cần Ollama.
> - [ ] Đã chọn tuyến và cách xử lý khi Groq lỗi, có lý do bằng con số RAM.
> - [ ] Kể được ba lớp chặn lạm dụng và phân biệt hai loại 429.
> - [ ] Đã thấy shop vẫn chạy khi Ollama dừng.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** bốn bước của trợ lý; luôn cần Ollama; tuyến A, B; Ollama không có `ports:`; chặn lạm dụng; AI lỗi không làm shop sập.
> - **Giải thích được:** vì sao dùng Groq vẫn cần Ollama, và vì sao lỗi AI ở ô trợ lý vẫn trả mã `200`.
> - **Làm được:** đếm lỗi `AI (ask|stream) failed` theo giờ trong log.
> - **Sửa được:** AI chết mà shop vẫn phải bán (ca 24, [[Diễn tập sự cố và tự đánh giá - Chặng 5|Diễn tập Chặng 5]]).
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** đã chọn tuyến và cách xử lý khi Groq lỗi, có con số RAM làm lý do.

## Liên quan
- Bài trước: [[Bài 13 - Rollback, backup và khôi phục]] · Thực hành: [[Lab 6 - Bật chat AI trên VPS]] · Tiếp theo: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- Khái niệm: [[Embedding và vector]] · [[Rate limit]] · [[SSE và WebSocket]] · [[Exit code và OOM]] · [[Forwarded headers]]
- [[00 - Mục lục]]
