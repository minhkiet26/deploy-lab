using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using MySystem.API.Data;

namespace MySystem.Tests;

/// <summary>
/// Test tích hợp: chạy cả API thật với PostgreSQL thật.
/// Cần biến TEST_DB_CONNECTION (CI đặt sẵn; trên máy bạn có thể bỏ qua → test được đánh dấu Skipped, không phải Passed).
/// Ví dụ: Host=localhost;Port=5432;Database=ondo_test;Username=postgres;Password=postgres
/// </summary>
[Collection("api")]   // không chạy song song với ErrorResponseTests: cả hai đặt biến môi trường
public class IntegrationTests : IAsyncLifetime
{
    static readonly string? Conn = Environment.GetEnvironmentVariable("TEST_DB_CONNECTION");
    WebApplicationFactory<Program>? factory;

    public async ValueTask InitializeAsync()
    {
        if (Conn is null) return;
        Environment.SetEnvironmentVariable("ConnectionStrings__PostgresSql", Conn);
        // Database sạch cho mỗi lần chạy: xóa rồi áp migration từ đầu, giống một VPS mới.
        await using var db = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(Conn).Options);
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        factory = new WebApplicationFactory<Program>();
    }

    public async ValueTask DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
    }

    [Fact]
    public async Task Ready_after_migrations()
    {
        Assert.SkipWhen(Conn is null, "TEST_DB_CONNECTION not set");
        var res = await factory!.CreateClient().GetAsync("/health/ready", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task Empty_database_returns_empty_product_list()
    {
        Assert.SkipWhen(Conn is null, "TEST_DB_CONNECTION not set");
        var json = await factory!.CreateClient().GetFromJsonAsync<JsonObject>("/api/v1/product", TestContext.Current.CancellationToken);
        Assert.True(json!["success"]!.GetValue<bool>());
        Assert.Empty(json["data"]!["items"]!.AsArray());
    }

    [Fact]
    public async Task Creating_product_requires_admin()
    {
        Assert.SkipWhen(Conn is null, "TEST_DB_CONNECTION not set");
        var res = await factory!.CreateClient().PostAsJsonAsync("/api/v1/product",
            new { name = "Thử", description = "", price = 1 }, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }
}
