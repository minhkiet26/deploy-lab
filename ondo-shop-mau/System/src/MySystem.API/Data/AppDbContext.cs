using Microsoft.EntityFrameworkCore;

namespace MySystem.API.Data;

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public decimal Price { get; set; }
    /// <summary>Link ảnh ở dịch vụ lưu ảnh bên ngoài (ví dụ Cloudinary). Ảnh không nằm trong container.</summary>
    public string? ImageUrl { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    /// <summary>Vector của sản phẩm cho tìm kiếm AI. Null = chưa reindex. Cột là real[] nên không có "số chiều" cố định ở database.</summary>
    public float[]? Embedding { get; set; }
}

public class User
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    /// <summary>"Admin" hoặc "Customer". Không bao giờ lấy từ dữ liệu client gửi lên.</summary>
    public string Role { get; set; } = Roles.Customer;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public static class Roles
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
}

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Product>(e =>
        {
            e.Property(p => p.Name).HasMaxLength(200).IsRequired();
            e.Property(p => p.Description).HasMaxLength(2000);
            e.Property(p => p.Price).HasPrecision(12, 2);
            e.Property(p => p.ImageUrl).HasMaxLength(500);
        });
        b.Entity<User>(e =>
        {
            e.Property(u => u.Email).HasMaxLength(200).IsRequired();
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.Role).HasMaxLength(20).IsRequired();
        });
    }
}
