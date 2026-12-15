---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 14: Đưa phần AI của Ondo-Shop lên production

> [!abstract] Mục tiêu bài
> Đọc source để biết phần chat AI của Ondo-Shop **thật sự gọi gì**, chọn cách chạy hợp với một VPS vài GB RAM (Groq, Ollama, hay kết hợp), thêm Ollama vào Compose **không mở cổng ra Internet**, chặn lạm dụng trước khi công khai, và biết app phản ứng ra sao khi nhà cung cấp AI lỗi.
> **Thời gian:** khoảng 90 phút · **Cần:** [[Bài 13 - Rollback, backup và khôi phục|Bài 13]], VPS đang chạy từ [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Vector embedding của sản phẩm nằm ở đâu, và có nằm trong `pg_dump` không?
> 2. `proxy_buffering off` trong `location /api/` để làm gì?
> 3. Vì sao `/health/ready` **không** gọi Ollama hay SMTP ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]])?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Hành vi của Ondo-Shop đọc từ source (`Program.cs`, `RagService.cs`, `EmbeddingService.cs`, `RagChatController.cs`) ngày 09/12/2026. Thông tin Ollama/Groq theo tài liệu chính thức được dẫn link. **Chưa chạy trên VPS thật**; làm cùng [[Lab 6 - Bật chat AI trên VPS|Lab 6]].

## Vấn đề mở đầu

Trên laptop 16 GB, chat tư vấn chạy mượt: Ollama nạp model 8B, trả lời sau vài giây. Lên VPS 4 GB với cùng cấu hình thì có thể gặp: container Ollama bị kill vì hết RAM (exit 137) kéo theo PostgreSQL chậm; câu trả lời mất hơn một phút rồi bị cắt; hoặc ai đó gửi 10.000 câu hỏi trong một đêm và tiêu hết hạn mức Groq của bạn.

Phần AI khác phần còn lại ở ba điểm: **tốn tài nguyên** hơn hẳn, **phụ thuộc dịch vụ ngoài**, và **mỗi request tốn tiền hoặc RAM**. Bài này xử lý cả ba.

---

## Phần 1. Đọc source: chat AI thật sự gọi gì

| Việc | Gọi ai | Model mặc định trong code | Khóa cấu hình |
|---|---|---|---|
| Tạo **embedding** (sản phẩm và câu hỏi) | **Luôn là Ollama**, `POST /api/embed` | `nomic-embed-text` (vector 768 chiều, khớp cột `vector(768)`) | `Ollama__BaseUrl`, `Ollama__EmbeddingModel` |
| Tạo câu trả lời | **Groq** nếu `Groq__ApiKey` khác rỗng, ngược lại Ollama | Groq `llama-3.3-70b-versatile`, Ollama `qwen3:8b` | `Groq__ApiKey`, `Groq__Model`, `Ollama__ChatModel` |
| Groq lỗi | **Tự chuyển sang Ollama** với `Ollama__ChatModel` | | |
| Tìm sản phẩm gần nhất | Tính cosine **trong bộ nhớ API** trên mọi sản phẩm, lấy 5 | | `Ollama__SimilarityThreshold` |
| Tạo lại vector mọi sản phẩm | `POST /api/v1/RagAdmin/ReindexProducts` | | |

Ba kết luận rút ra từ bảng:

1. **Dùng Groq vẫn phải có Ollama.** Groq không có model embedding nào **[Chính thức]** ([Groq models](https://console.groq.com/docs/models)), và code luôn gọi Ollama để embedding.
2. **Fallback có thể là cái bẫy.** Groq lỗi → app gọi `qwen3:8b` trên Ollama. Trên VPS nhỏ, model đó hoặc chưa được tải (lỗi ngay), hoặc tải được nhưng ngốn hết RAM.
3. **Tìm kiếm chưa dùng index của pgvector.** API đọc mọi vector rồi tự tính khoảng cách. Vài trăm hay vài nghìn sản phẩm thì ổn; lớn hơn nhiều thì nên chuyển phép tính xuống PostgreSQL. Đó là việc của code, không phải của deploy, nên bài này chỉ ghi nhận.

> [!tip] Cách đọc source cho dự án AI bất kỳ
> Tìm `AddHttpClient`, `BaseUrl`, `ApiKey`, tên model, và các đường `/api/embed`, `/chat/completions` trong code `.cs`. Lập bảng như trên **trước khi** chọn máy.

## Phần 2. Chọn cách chạy

| Tuyến | Embedding | Trả lời | RAM trên VPS | Hợp khi |
|---|---|---|---|---|
| **A. Groq + Ollama nhỏ** [Đề xuất cho Ondo-Shop] | Ollama `nomic-embed-text` trên VPS | Groq | Thấp: model embedding 137M tham số, file khoảng 274 MB **[Chính thức]** ([nomic-embed-text](https://ollama.com/library/nomic-embed-text)) | VPS 2–4 GB, chấp nhận gửi câu hỏi ra dịch vụ ngoài |
| B. Toàn bộ Ollama trên VPS | Ollama | Ollama | Cao. README cũ của Ollama khuyên khoảng 8 GB RAM cho model 7B, 16 GB cho 13B; docs hiện tại **không còn** ghi con số này, chỉ dùng để ước lượng **[Chính thức, bản cũ]** ([README v0.6.3](https://pkg.go.dev/github.com/ollama/ollama@v0.6.3)) | VPS nhiều RAM, không muốn dữ liệu ra ngoài |
| C. Ollama trên máy riêng | Máy khác | Máy khác | Không tốn RAM VPS | Đã có máy GPU; cần mạng riêng (VPN) giữa hai máy |

Với tuyến A còn một quyết định: **khi Groq lỗi thì sao?** Hai lựa chọn **[Đề xuất]**:

- Tải một model chat **nhỏ** làm dự phòng (ví dụ một bản 1–2B tham số; xem các tag trên [thư viện Ollama](https://ollama.com/library)) và đặt `Ollama__ChatModel` trỏ tới nó. Chậm, kém hơn, nhưng vẫn trả lời.
- Không tải model chat. Khi Groq lỗi, khách nhận thông báo lỗi. Đơn giản, ít RAM; cần app hiển thị lỗi gọn (Phần 5).

## Phần 3. Thêm Ollama vào Compose

Thêm vào `compose.yaml` trong `/opt/ondo-shop/run` ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS#Phần 2. Thư mục chạy trên VPS|Bài 11 Phần 2]]):

```yaml
services:
  ollama:
    image: ollama/ollama:${OLLAMA_VERSION:?Set OLLAMA_VERSION}   # ghim phiên bản đã thử
    restart: unless-stopped
    volumes: [ollama-models:/root/.ollama]
    environment:
      OLLAMA_KEEP_ALIVE: "24h"         # giữ model trong RAM, tránh nạp lại mỗi câu hỏi
      OLLAMA_NUM_PARALLEL: "1"         # mỗi model xử lý 1 request một lúc
      OLLAMA_MAX_LOADED_MODELS: "1"    # tuyến A: chỉ cần model embedding
    deploy:
      resources:
        limits: { memory: 1g }         # tuyến A; tuyến B đặt theo model
    networks: [appnet]
    # KHÔNG có ports: chỉ api gọi được qua mạng nội bộ

  api:                                 # thêm vào khối api sẵn có
    environment:
      Ollama__BaseUrl: http://ollama:11434
      Ollama__EmbeddingModel: nomic-embed-text
      Groq__ApiKey: ${GROQ_API_KEY:-}
      # Ollama__ChatModel: model dự phòng nếu bạn chọn tải

volumes:                               # thêm cạnh volume của db
  ollama-models:
```

| Dòng | Vì sao |
|---|---|
| Image `ollama/ollama`, volume `/root/.ollama` | Image và đường dẫn model chính thức; chạy CPU không cần GPU **[Chính thức]** ([Ollama Docker](https://docs.ollama.com/docker)) |
| Không có `ports:` | Ollama **không có xác thực** cho API. Ví dụ trong docs dùng `-p 11434:11434`, publish trên **mọi** interface và có thể vượt UFW ([[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]]). Trong Compose, api gọi `http://ollama:11434` qua mạng nội bộ là đủ **[Chính thức]** ([Ollama FAQ](https://docs.ollama.com/faq)) |
| `OLLAMA_KEEP_ALIVE` | Mặc định model rời RAM sau 5 phút rảnh; câu hỏi sau đó phải chờ nạp lại **[Chính thức]** |
| `OLLAMA_NUM_PARALLEL`, `OLLAMA_MAX_LOADED_MODELS` | Mỗi request song song và mỗi model nạp thêm đều tốn RAM. Trên VPS nhỏ, giữ ở 1 **[Chính thức]** cho ý nghĩa, **[Đề xuất]** cho con số |
| `limits.memory` | Ollama vượt giới hạn thì **chỉ container Ollama** bị kill, không kéo PostgreSQL theo **[Đề xuất]** |
| `GROQ_API_KEY` trong `.env` | Bí mật như mật khẩu DB: `.env` quyền 600, không commit, mỗi môi trường một key |

Model **không** nằm trong image Ollama. Tải một lần, lưu trong volume:

```bash
docker compose up -d ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec ollama ollama list
docker compose up -d --no-deps api           # api nhận biến môi trường mới
```

Model là thứ **tải lại được**: không cần backup volume `ollama-models` ([[Bài 13 - Rollback, backup và khôi phục#Backup những gì?|Bài 13]]). Vector của sản phẩm thì nằm trong PostgreSQL, đã có trong `pg_dump`.

> [!warning] Đổi model embedding = phải reindex
> Vector từ hai model khác nhau không so sánh được với nhau, và số chiều có thể khác cột `vector(768)`. Đổi `Ollama__EmbeddingModel` thì phải đổi schema nếu cần, rồi gọi `ReindexProducts`.

## Phần 4. Chặn lạm dụng trước khi công khai

Hiện tại `ReindexProducts` và hai endpoint chat **không yêu cầu đăng nhập**, và chỉ bị giới hạn chung 250 request/giây cho mỗi IP. Mỗi câu hỏi tốn một lần embedding + một lần gọi model. Sửa trong source, qua PR, để pipeline deploy **[Đề xuất]**:

```csharp
// RagAdminController.cs: chỉ admin được reindex
[Authorize(Policy = JwtExtensions.AdminPolicy)]
[ApiController]
[Route("api/v1/[controller]")]
public class RagAdminController : ControllerBase { ... }
```

```csharp
// RateLimitExtensions.cs: thêm cạnh policy "login" sẵn có
options.AddPolicy("ai", context =>
    RateLimitPartition.GetFixedWindowLimiter(
        context.User.Identity?.Name ?? context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

// RagChatController.cs
[EnableRateLimiting("ai")]
public class RagChatController : ControllerBase { ... }
```

- Giới hạn theo IP chỉ đúng khi API thấy **IP thật của khách**, tức forwarded headers phải cấu hình đúng ([[Forwarded headers]]). Sai chỗ này thì mọi khách chung một IP của Nginx và bị chặn cùng lúc.
- Giới hạn **độ dài câu hỏi** (ví dụ 500 ký tự) bằng validator: câu dài = nhiều token = nhiều tiền.
- Trong console của Groq, xem **giới hạn của tổ chức**. Rate limit của Groq tính **theo organization**, không theo từng user của bạn; vượt thì nhận `429` kèm `retry-after` **[Chính thức]** ([Groq rate limits](https://console.groq.com/docs/rate-limits)). Con số thay đổi theo model và gói, nên không ghi cứng ở đây.

> [!info] Dữ liệu đi đâu?
> Tuyến A gửi **câu hỏi của khách** và **mô tả sản phẩm** sang Groq. Với shop thì thường chấp nhận được; nếu câu hỏi có thể chứa thông tin cá nhân, ghi rõ trong chính sách riêng tư hoặc chọn tuyến B/C.

## Phần 5. Khi nhà cung cấp AI lỗi

| Sự cố | App làm gì (theo source) | Khách thấy gì |
|---|---|---|
| Groq trả 429 hoặc sập | Ghi log cảnh báo, gọi Ollama với `Ollama__ChatModel` | Câu trả lời chậm hơn, hoặc lỗi nếu không có model dự phòng |
| Ollama dừng (stream) | Embedding lỗi → ghi log lỗi, gửi một dòng `Lỗi: Không thể xử lý câu hỏi lúc này.` | Thông báo lỗi gọn |
| Ollama dừng (`Ask`, không stream) | Exception đi ra middleware xử lý lỗi | Mã 500 |
| Model trả lời quá lâu | `HttpClient` mặc định hết giờ sau **100 giây** **[Chính thức]** ([HttpClient.Timeout](https://learn.microsoft.com/en-us/dotnet/api/system.net.http.httpclient.timeout)) | Lỗi sau khi chờ lâu |
| Luồng SSE im lặng quá lâu | Nginx cắt khi **giữa hai lần đọc** quá `proxy_read_timeout` (mặc định 60s; [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] đặt 300s) **[Chính thức]** ([ngx_http_proxy_module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout)) | Câu trả lời đứt giữa chừng |

Nguyên tắc: **AI lỗi không được kéo cả shop sập theo.** Readiness không gọi AI (Bài 7), Ollama bị giới hạn RAM riêng, và khách xem hàng, đặt hàng bình thường dù chat không trả lời.

## Phần 6. Đo trước khi tin

App đã ghi sẵn log thời gian. Sau vài câu hỏi:

```bash
docker compose logs api --since 10m | grep 'RAG latency'     # thời gian từng bước và provider đã dùng
docker stats --no-stream                                   # RAM của ollama, api, db
free -h
```

Ghi ba con số vào sổ vận hành: **RAM** của Ollama khi rảnh và khi đang trả lời, **thời gian** trả lời của Groq và của dự phòng (nếu có), **provider** thật sự được dùng (dòng log ghi `Groq` hay `Ollama (Fallback from Groq)`).

## Tóm tắt nhớ nhanh

- Ondo-Shop **luôn** cần Ollama cho embedding; Groq chỉ thay phần trả lời và không có embedding.
- VPS nhỏ: tuyến A (Groq + `nomic-embed-text`). Quyết định trước khi Groq lỗi thì dự phòng thế nào.
- Ollama không có xác thực: **không** `ports:`, chỉ mạng nội bộ; giới hạn RAM riêng.
- Model tải lại được, không backup; vector nằm trong PostgreSQL. Đổi model embedding = reindex.
- Trước khi công khai: reindex chỉ cho admin, rate limit riêng cho chat, giới hạn độ dài câu hỏi.
- AI lỗi không được làm shop sập; đo RAM, thời gian và provider bằng log có sẵn.

## Nguồn chính nên đọc
- [Ollama FAQ](https://docs.ollama.com/faq): mục biến môi trường và cách mở Ollama ra mạng.
- [Groq rate limits](https://console.groq.com/docs/rate-limits): đọc phần header và mã 429.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: `docker stats --no-stream` xem RAM của `ollama`; log API có dòng `Groq answered ...` hay `AI ask failed` cho biết lỗi nằm ở đâu. Tắt Ollama và xem shop vẫn trả 200.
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
> > Code luôn gọi Ollama `/api/embed` để biến câu hỏi thành vector, và Groq không có model embedding.

> [!question] 2. Vì sao service `ollama` trong Compose **không** có `ports:`?
> - A. Ollama chỉ chạy được khi không publish cổng nào
> - B. Docker cấm publish cổng 11434 trên Ubuntu
> - C. API Ollama không xác thực; chỉ api cần gọi, qua mạng nội bộ
> - D. Để Nginx tự chuyển `/ollama` vào container đó
>
> > [!success]- Đáp án: C
> > Ai tới được cổng 11434 là dùng được model của bạn. Cổng publish còn có thể vượt UFW.

> [!question] 3. Groq bị 429 cả buổi tối. Log ghi `Ollama (Fallback from Groq)` và container `ollama` thoát với mã 137. Chuyện gì xảy ra?
> - A. Ollama tải model dự phòng quá lớn và bị kill vì hết RAM
> - B. Groq khóa key nên Ollama cũng bị chặn theo
> - C. PostgreSQL chiếm cổng 11434 của Ollama
> - D. Nginx cắt luồng SSE nên container tự thoát
>
> > [!success]- Đáp án: A
> > 137 thường là bị kill do OOM. Model chat dự phòng phải vừa với `limits.memory`, hoặc đừng tải.

> [!question] 4. Bạn đổi `Ollama__EmbeddingModel` sang một model khác. Bước bắt buộc tiếp theo?
> - A. Xóa volume `ollama-models` rồi tải lại toàn bộ
> - B. Restore backup PostgreSQL bản đêm qua
> - C. Không cần gì, vector cũ vẫn so sánh được
> - D. Kiểm tra số chiều với cột `vector(768)`, rồi reindex sản phẩm
>
> > [!success]- Đáp án: D
> > Vector của hai model khác nhau không so sánh được, và số chiều phải khớp cột.

> [!question] 5. Sau khi thêm rate limit "ai" 10 request/phút theo IP, **mọi** khách bị 429 cùng lúc. Nguyên nhân khả dĩ nhất?
> - A. Groq áp giới hạn theo tổ chức lên shop của bạn
> - B. API không thấy IP thật, mọi request mang IP của Nginx
> - C. Ollama chỉ xử lý được một request mỗi lần
> - D. `OLLAMA_KEEP_ALIVE` quá dài nên request bị dồn
>
> > [!success]- Đáp án: B
> > Forwarded headers chưa đúng thì mọi khách chung một "IP" và chung một hạn mức ([[Forwarded headers]]).

## Thực hành

Phần thực hành chính là [[Lab 6 - Bật chat AI trên VPS]].

### Bài tập 1: Bảng AI cho dự án của bạn
Lập bảng Phần 1 cho một dự án khác có AI (của bạn hoặc mã nguồn mở): gọi ai, model nào, khóa cấu hình nào, lỗi thì fallback đi đâu.

### Bài tập 2: Ước lượng chi phí
Với tuyến A, ước lượng số câu hỏi mỗi ngày và số token mỗi câu (ngữ cảnh 5 sản phẩm + câu hỏi + trả lời). Đối chiếu với giới hạn trên console Groq: hạn mức đủ cho bao nhiêu khách?

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được vì sao dùng Groq vẫn cần Ollama.
> - [ ] Đã chọn tuyến và cách xử lý khi Groq lỗi, có lý do bằng con số RAM.
> - [ ] Kể được ba thay đổi source cần có trước khi công khai chat.

## Liên quan
- Bài trước: [[Bài 13 - Rollback, backup và khôi phục]] · Thực hành: [[Lab 6 - Bật chat AI trên VPS]] · Tiếp theo: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]]
- Khái niệm: [[Forwarded headers]] · [[Reverse proxy]]
- [[00 - Mục lục]]
