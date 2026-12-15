using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace MySystem.API.Data;

/// <summary>
/// Chỉ dùng cho công cụ dotnet ef (tạo migration, kiểm tra drift, xuất SQL).
/// Nhờ lớp này, dotnet ef không phải chạy Program.cs nên không cần biến môi trường hay database thật.
/// </summary>
public class DesignTimeFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=design_time_only;Username=none;Password=none")
            .Options);
}
