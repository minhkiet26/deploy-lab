using System.Net;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace MySystem.Tests;

/// <summary>
/// Lỗi không ai bắt vẫn phải trả về mã request (header + JSON), để khách báo lỗi kèm mã và
/// người vận hành tìm đúng dòng log. Không cần PostgreSQL: cố tình trỏ vào một cổng không có gì.
/// Cùng collection với IntegrationTests vì cả hai đặt biến môi trường của tiến trình.
/// </summary>
[Collection("api")]
public class ErrorResponseTests
{
    [Fact]
    public async Task Unhandled_error_returns_json_500_with_request_id()
    {
        var old = Environment.GetEnvironmentVariable("ConnectionStrings__PostgresSql");
        Environment.SetEnvironmentVariable("ConnectionStrings__PostgresSql",
            "Host=127.0.0.1;Port=1;Database=khong_co;Username=x;Password=x;Timeout=2");
        try
        {
            await using var factory = new WebApplicationFactory<Program>();
            var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/product");
            req.Headers.Add("X-Request-ID", "thu-loi-500");

            var res = await factory.CreateClient().SendAsync(req, TestContext.Current.CancellationToken);

            Assert.Equal(HttpStatusCode.InternalServerError, res.StatusCode);
            Assert.Equal("thu-loi-500", res.Headers.GetValues("X-Request-ID").Single());
            var json = JsonNode.Parse(await res.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!;
            Assert.False(json["success"]!.GetValue<bool>());
            Assert.Equal("thu-loi-500", json["requestId"]!.GetValue<string>());
        }
        finally
        {
            Environment.SetEnvironmentVariable("ConnectionStrings__PostgresSql", old);
        }
    }
}
