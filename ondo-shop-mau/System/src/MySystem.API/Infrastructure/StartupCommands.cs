using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;

namespace MySystem.API.Infrastructure;

/// <summary>
/// Các chế độ chạy một lần rồi thoát. Cùng image với API, khác tham số:
///   --migrate          áp migration (chạy bằng tài khoản quản trị DB)
///   --bootstrap-admin  tạo quản trị viên đầu tiên, một lần
///   --seed-demo        thêm sản phẩm demo nếu bảng trống (chỉ để học, không dùng ở production)
/// Mã thoát 0 = thành công. Lỗi thì exception bay ra ngoài → mã khác 0 → pipeline dừng.
/// </summary>
public static class StartupCommands
{
    public static async Task<int> MigrateAsync(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
        app.Logger.LogInformation("Pending migrations: {Count} {List}", pending.Count, string.Join(", ", pending));
        await db.Database.MigrateAsync();   // KHÔNG try/catch: lỗi phải làm tiến trình thoát mã khác 0
        app.Logger.LogInformation("Database migrations completed.");
        return 0;
    }

    public static async Task<int> BootstrapAdminAsync(WebApplication app)
    {
        var email = app.Configuration["Bootstrap:AdminEmail"]?.Trim().ToLowerInvariant();
        var password = app.Configuration["Bootstrap:AdminPassword"];
        var problem = BootstrapRules.Validate(email, password);
        if (problem is not null)
        {
            app.Logger.LogError("Bootstrap admin refused: {Problem}", problem);
            return 2;
        }

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        if (await db.Users.AnyAsync(u => u.Role == Roles.Admin))
        {
            app.Logger.LogInformation("An admin already exists. Nothing to do.");
            return 0;   // chạy lại lần hai: không làm gì, vẫn thành công
        }

        if (await db.Users.AnyAsync(u => u.Email == email))
        {
            // Không nâng quyền một tài khoản đã có: tránh biến lệnh bootstrap thành cửa sau.
            app.Logger.LogError("User {Email} already exists and is not an admin. Refusing to promote.", email);
            return 3;
        }

        var user = new User { Email = email!, Role = Roles.Admin };
        user.PasswordHash = new PasswordHasher<User>().HashPassword(user, password!);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        app.Logger.LogInformation("Admin {Email} created. Now remove ADMIN_PASSWORD from .env.", email);
        return 0;
    }

    public static async Task<int> SeedDemoAsync(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (await db.Products.AnyAsync())
        {
            app.Logger.LogInformation("Products table is not empty. Demo seed skipped.");
            return 0;
        }
        db.Products.AddRange(
            new Product { Name = "Áo thun cotton trắng", Description = "Áo thun 100% cotton, mặc mát, hợp đi học và đi làm.", Price = 159000 },
            new Product { Name = "Nón lá Huế", Description = "Nón lá thủ công, nhẹ, che nắng tốt, làm quà lưu niệm.", Price = 120000 },
            new Product { Name = "Bình giữ nhiệt 500 ml", Description = "Giữ nóng 12 giờ, giữ lạnh 24 giờ, inox 304.", Price = 245000 },
            new Product { Name = "Ba lô chống nước", Description = "Ba lô 20 lít, ngăn laptop 15 inch, vải chống thấm.", Price = 389000 },
            new Product { Name = "Cà phê phin nhôm", Description = "Phin pha cà phê truyền thống, dễ rửa, không gỉ.", Price = 45000 },
            new Product { Name = "Dép quai hậu", Description = "Dép đi mưa, đế cao su chống trơn.", Price = 99000 });
        await db.SaveChangesAsync();
        app.Logger.LogInformation("Demo products added.");
        return 0;
    }
}

public static class BootstrapRules
{
    /// <summary>Trả về lý do từ chối, hoặc null nếu hợp lệ.</summary>
    public static string? Validate(string? email, string? password)
    {
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            return "Bootstrap__AdminEmail (ADMIN_EMAIL) is missing or not an email.";
        if (string.IsNullOrEmpty(password) || password.Length < 16)
            return "Bootstrap__AdminPassword (ADMIN_PASSWORD) must have at least 16 characters.";
        return null;
    }
}
