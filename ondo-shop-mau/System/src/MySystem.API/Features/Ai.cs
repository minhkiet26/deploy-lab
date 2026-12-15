using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;

namespace MySystem.API.Features;

/// <summary>
/// Trợ lý tìm hàng bằng AI (tùy chọn, bật bằng Ai__Enabled=true).
/// Luồng: câu hỏi → Ollama biến thành vector → so với vector từng sản phẩm (cosine, tính trong RAM)
/// → lấy 5 sản phẩm gần nhất → nhờ một model chat viết câu trả lời (Groq nếu có key, không thì Ollama).
/// Đây là dạng RAG đơn giản: "tìm trước, rồi mới nhờ model viết".
/// </summary>
public class AiService(IHttpClientFactory http, IConfiguration cfg, ILogger<AiService> log)
{
    public bool Enabled => cfg.GetValue("Ai:Enabled", false);
    string EmbedModel => cfg["Ollama:EmbedModel"] ?? "nomic-embed-text";
    string? OllamaChatModel => NullIfEmpty(cfg["Ollama:ChatModel"]);
    string? GroqKey => NullIfEmpty(cfg["Groq:ApiKey"]);
    string GroqModel => cfg["Groq:Model"] ?? "llama-3.1-8b-instant";
    int Dimensions => cfg.GetValue("Ai:EmbeddingDimensions", 768);

    public string ChatProvider => GroqKey is not null ? "groq" : OllamaChatModel is not null ? "ollama" : "none";

    public async Task<float[]> EmbedAsync(string text, CancellationToken ct)
    {
        var client = http.CreateClient("ollama");
        using var res = await client.PostAsJsonAsync("/api/embed", new { model = EmbedModel, input = text }, ct);
        res.EnsureSuccessStatusCode();
        var json = await res.Content.ReadFromJsonAsync<JsonObject>(ct);
        var vector = json?["embeddings"]?[0]?.AsArray().Select(n => n!.GetValue<float>()).ToArray()
                     ?? throw new InvalidOperationException("Ollama returned no embedding.");
        // Cột database không giữ số chiều, nên code phải tự kiểm: đổi model khác số chiều thì phải reindex hết.
        if (vector.Length != Dimensions)
            throw new InvalidOperationException($"Embedding has {vector.Length} dimensions, expected {Dimensions}. Changed model? Update Ai__EmbeddingDimensions and reindex.");
        return vector;
    }

    /// <summary>Viết câu trả lời. Trả về (câu trả lời, nhà cung cấp đã dùng). Không có model chat thì chỉ liệt kê sản phẩm.</summary>
    public async Task<(string Answer, string Provider)> AnswerAsync(string question, IReadOnlyList<ProductHit> hits, CancellationToken ct)
    {
        if (hits.Count == 0) return ("Mình chưa tìm thấy sản phẩm nào phù hợp.", "none");
        var context = string.Join("\n", hits.Select(h => $"- {h.Name} ({h.Price:N0} đ): {h.Description}"));
        var messages = new object[]
        {
            new { role = "system", content = "Bạn là trợ lý bán hàng của một shop. Chỉ dùng danh sách sản phẩm được cung cấp. Trả lời ngắn gọn bằng tiếng Việt. Không bịa sản phẩm." },
            new { role = "user", content = $"Sản phẩm:\n{context}\n\nCâu hỏi của khách: {question}" },
        };

        if (GroqKey is not null)
        {
            try
            {
                var client = http.CreateClient("groq");
                using var req = new HttpRequestMessage(HttpMethod.Post, "chat/completions")
                {
                    Content = JsonContent.Create(new { model = GroqModel, messages, max_tokens = 300 }),
                };
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", GroqKey);
                using var res = await client.SendAsync(req, ct);
                if (res.IsSuccessStatusCode)
                {
                    var json = await res.Content.ReadFromJsonAsync<JsonObject>(ct);
                    var text = json?["choices"]?[0]?["message"]?["content"]?.GetValue<string>();
                    if (!string.IsNullOrWhiteSpace(text)) return (text.Trim(), "groq");
                }
                // 429 từ Groq = hạn mức của tài khoản Groq, KHÁC 429 do shop tự giới hạn khách.
                log.LogWarning("Groq answered {Status}. Falling back.", (int)res.StatusCode);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
            {
                log.LogWarning(ex, "Groq unreachable. Falling back.");
            }
        }

        if (OllamaChatModel is not null)
        {
            var client = http.CreateClient("ollama");
            using var res = await client.PostAsJsonAsync("/api/chat", new { model = OllamaChatModel, messages, stream = false }, ct);
            res.EnsureSuccessStatusCode();
            var json = await res.Content.ReadFromJsonAsync<JsonObject>(ct);
            var text = json?["message"]?["content"]?.GetValue<string>();
            if (!string.IsNullOrWhiteSpace(text)) return (text.Trim(), "ollama");
        }

        return ("Đây là các sản phẩm gần với câu hỏi của bạn nhất.", "none");
    }

    static string? NullIfEmpty(string? s) => string.IsNullOrWhiteSpace(s) ? null : s;
}

public record ProductHit(int Id, string Name, string Description, decimal Price, string? ImageUrl, double Score);
public record AskInput(string? Question);

public static class Ai
{
    const int MinLength = 3, MaxLength = 300;

    public static void MapAi(this WebApplication app)
    {
        var g = app.MapGroup("/api/v1/ai");

        g.MapGet("/status", (AiService ai) => Results.Ok(new { success = true, data = new { enabled = ai.Enabled, chatProvider = ai.ChatProvider } }));

        // Tốn tài nguyên (gọi Ollama cho từng sản phẩm) nên chỉ Admin được gọi.
        g.MapPost("/reindex", async (AppDbContext db, AiService ai, CancellationToken ct) =>
        {
            if (!ai.Enabled) return Disabled();
            var products = await db.Products.ToListAsync(ct);
            foreach (var p in products)
                p.Embedding = await ai.EmbedAsync($"{p.Name}. {p.Description}", ct);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { success = true, data = new { indexed = products.Count } });
        }).RequireAuthorization("Admin");

        g.MapPost("/ask", async (AskInput input, AppDbContext db, AiService ai, ILogger<AiService> log, CancellationToken ct) =>
        {
            if (!ai.Enabled) return Disabled();
            var q = input.Question?.Trim() ?? "";
            if (q.Length is < MinLength or > MaxLength)
                return Results.BadRequest(new { success = false, message = $"Câu hỏi cần {MinLength}–{MaxLength} ký tự." });
            try
            {
                var hits = await SearchAsync(q, db, ai, ct);
                var (answer, provider) = await ai.AnswerAsync(q, hits, ct);
                return Results.Ok(new { success = true, data = new { answer, provider, products = hits } });
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
            {
                // AI lỗi thì trả 503 có câu báo dễ hiểu, không phải 500. Phần còn lại của shop vẫn chạy.
                log.LogError(ex, "AI ask failed");
                return Results.Json(new { success = false, message = "Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường." }, statusCode: 503);
            }
        }).RequireRateLimiting("ai");

        // Dạng stream (Server-Sent Events): gửi danh sách sản phẩm ngay khi tìm xong, câu trả lời gửi sau.
        // Nginx phải tắt buffering cho đường này, nếu không khách chỉ thấy mọi thứ ở cuối.
        g.MapGet("/ask-stream", async (string? q, HttpContext http, AppDbContext db, AiService ai, ILogger<AiService> log, CancellationToken ct) =>
        {
            http.Response.Headers.ContentType = "text/event-stream";
            http.Response.Headers.CacheControl = "no-cache";
            async Task Send(string evt, object data)
            {
                await http.Response.WriteAsync($"event: {evt}\ndata: {JsonSerializer.Serialize(data, JsonSerializerOptions.Web)}\n\n", ct);
                await http.Response.Body.FlushAsync(ct);
            }

            q = q?.Trim() ?? "";
            if (!ai.Enabled) { await Send("error", new { message = "AI chưa bật." }); return; }
            if (q.Length is < MinLength or > MaxLength) { await Send("error", new { message = $"Câu hỏi cần {MinLength}–{MaxLength} ký tự." }); return; }
            try
            {
                var hits = await SearchAsync(q, db, ai, ct);
                await Send("products", hits);
                var (answer, provider) = await ai.AnswerAsync(q, hits, ct);
                await Send("answer", new { answer, provider });
                await Send("done", new { });
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
            {
                log.LogError(ex, "AI stream failed");
                await Send("error", new { message = "Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường." });
            }
        }).RequireRateLimiting("ai");
    }

    static async Task<List<ProductHit>> SearchAsync(string q, AppDbContext db, AiService ai, CancellationToken ct)
    {
        var qv = await ai.EmbedAsync(q, ct);
        var products = await db.Products.Where(p => p.Embedding != null).ToListAsync(ct);
        return products
            .Select(p => new ProductHit(p.Id, p.Name, p.Description, p.Price, p.ImageUrl, Vectors.Cosine(qv, p.Embedding!)))
            .OrderByDescending(h => h.Score).Take(5).ToList();
    }

    static IResult Disabled() => Results.Json(new { success = false, message = "AI chưa bật trên máy này." }, statusCode: 404);
}

public static class Vectors
{
    /// <summary>Độ giống nhau của hai vector: 1 = cùng hướng, 0 = không liên quan. Hai vector phải cùng số chiều.</summary>
    public static double Cosine(float[] a, float[] b)
    {
        if (a.Length != b.Length) return 0;   // khác số chiều = khác model: không so được
        double dot = 0, na = 0, nb = 0;
        for (var i = 0; i < a.Length; i++)
        {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        return na == 0 || nb == 0 ? 0 : dot / (Math.Sqrt(na) * Math.Sqrt(nb));
    }
}
