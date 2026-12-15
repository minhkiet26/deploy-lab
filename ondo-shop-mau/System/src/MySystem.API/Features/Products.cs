using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;

namespace MySystem.API.Features;

public record ProductInput(string? Name, string? Description, decimal Price, string? ImageUrl);

public static class Products
{
    public static void MapProducts(this WebApplication app)
    {
        var g = app.MapGroup("/api/v1/product");

        // Công khai: khách xem hàng không cần đăng nhập.
        g.MapGet("/", async (AppDbContext db, int page = 1, int pageSize = 20, CancellationToken ct = default) =>
        {
            page = Math.Max(page, 1);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var total = await db.Products.CountAsync(ct);
            var items = await db.Products.OrderBy(p => p.Id)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(p => new { p.Id, p.Name, p.Description, p.Price, p.ImageUrl })
                .ToListAsync(ct);
            return Results.Ok(new { success = true, data = new { items, page, pageSize, total } });
        });

        g.MapGet("/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var p = await db.Products.Where(x => x.Id == id)
                .Select(x => new { x.Id, x.Name, x.Description, x.Price, x.ImageUrl })
                .FirstOrDefaultAsync(ct);
            return p is null
                ? Results.NotFound(new { success = false, message = "Không có sản phẩm này." })
                : Results.Ok(new { success = true, data = p });
        });

        // Chỉ Admin: kiểm tra quyền ở server, không dựa vào việc giao diện ẩn nút.
        g.MapPost("/", async (ProductInput input, AppDbContext db, CancellationToken ct) =>
        {
            var error = Validate(input);
            if (error is not null) return Results.BadRequest(new { success = false, message = error });
            var p = new Product
            {
                Name = input.Name!.Trim(),
                Description = input.Description?.Trim() ?? "",
                Price = input.Price,
                ImageUrl = string.IsNullOrWhiteSpace(input.ImageUrl) ? null : input.ImageUrl.Trim(),
            };
            db.Products.Add(p);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/v1/product/{p.Id}", new { success = true, data = new { p.Id } });
        }).RequireAuthorization("Admin");

        g.MapPut("/{id:int}", async (int id, ProductInput input, AppDbContext db, CancellationToken ct) =>
        {
            var error = Validate(input);
            if (error is not null) return Results.BadRequest(new { success = false, message = error });
            var p = await db.Products.FindAsync([id], ct);
            if (p is null) return Results.NotFound(new { success = false, message = "Không có sản phẩm này." });
            p.Name = input.Name!.Trim();
            p.Description = input.Description?.Trim() ?? "";
            p.Price = input.Price;
            p.ImageUrl = string.IsNullOrWhiteSpace(input.ImageUrl) ? null : input.ImageUrl.Trim();
            p.Embedding = null;   // nội dung đổi → vector cũ không còn đúng, chờ reindex
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { success = true });
        }).RequireAuthorization("Admin");

        g.MapDelete("/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var deleted = await db.Products.Where(x => x.Id == id).ExecuteDeleteAsync(ct);
            return deleted == 0
                ? Results.NotFound(new { success = false, message = "Không có sản phẩm này." })
                : Results.Ok(new { success = true });
        }).RequireAuthorization("Admin");
    }

    internal static string? Validate(ProductInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 200) return "Tên sản phẩm cần 1–200 ký tự.";
        if (input.Price < 0 || input.Price > 1_000_000_000) return "Giá không hợp lệ.";
        if ((input.Description?.Length ?? 0) > 2000) return "Mô tả tối đa 2000 ký tự.";
        if (!string.IsNullOrWhiteSpace(input.ImageUrl) &&
            !(Uri.TryCreate(input.ImageUrl, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps))
            return "Link ảnh phải là URL https.";
        return null;
    }
}
