using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;

namespace MySystem.API.Features;

public record LoginInput(string? Email, string? Password);

public static class Auth
{
    public static void MapAuth(this WebApplication app)
    {
        var g = app.MapGroup("/api/v1/auth");

        // Bản mẫu không có đăng ký công khai: chỉ admin đăng nhập để quản lý hàng.
        // (Ondo-Shop thật có đăng ký; khi đó đăng ký công khai chỉ được tạo Customer.)
        g.MapPost("/login", async (LoginInput input, AppDbContext db, HttpContext http, CancellationToken ct) =>
        {
            var email = input.Email?.Trim().ToLowerInvariant() ?? "";
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);
            if (user is null || string.IsNullOrEmpty(input.Password) ||
                new PasswordHasher<User>().VerifyHashedPassword(user, user.PasswordHash, input.Password) == PasswordVerificationResult.Failed)
            {
                return Results.Json(new { success = false, message = "Sai email hoặc mật khẩu." }, statusCode: 401);
            }

            var identity = new ClaimsIdentity(
                [new Claim(ClaimTypes.Name, user.Email), new Claim(ClaimTypes.Role, user.Role)],
                CookieAuthenticationDefaults.AuthenticationScheme);
            await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
            return Results.Ok(new { success = true, data = new { user.Email, user.Role } });
        }).RequireRateLimiting("login");

        g.MapPost("/logout", async (HttpContext http) =>
        {
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { success = true });
        });

        g.MapGet("/me", (ClaimsPrincipal user) =>
            user.Identity?.IsAuthenticated == true
                ? Results.Ok(new { success = true, data = new { email = user.Identity.Name, role = user.FindFirstValue(ClaimTypes.Role) } })
                : Results.Json(new { success = false }, statusCode: 401));
    }
}
