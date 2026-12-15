using MySystem.API.Features;
using MySystem.API.Infrastructure;

namespace MySystem.Tests;

// Test đơn vị: kiểm từng hàm nhỏ, không cần database, chạy trong vài mili giây.
public class UnitTests
{
    [Fact]
    public void Cosine_of_same_vector_is_one() =>
        Assert.Equal(1.0, Vectors.Cosine([1, 2, 3], [1, 2, 3]), 6);

    [Fact]
    public void Cosine_of_different_dimensions_is_zero() =>
        Assert.Equal(0.0, Vectors.Cosine([1, 2, 3], [1, 2]));

    [Theory]
    [InlineData(null, "a-very-long-password-123", false)]
    [InlineData("admin@example.com", "short", false)]
    [InlineData("admin@example.com", "a-very-long-password-123", true)]
    public void Bootstrap_rules(string? email, string? password, bool ok) =>
        Assert.Equal(ok, BootstrapRules.Validate(email, password) is null);

    [Theory]
    [InlineData("", 1000, false)]
    [InlineData("Áo thun", -1, false)]
    [InlineData("Áo thun", 159000, true)]
    public void Product_validation(string name, decimal price, bool ok) =>
        Assert.Equal(ok, Products.Validate(new ProductInput(name, "", price, null)) is null);

    [Fact]
    public void Product_image_must_be_https() =>
        Assert.NotNull(Products.Validate(new ProductInput("Nón", "", 1, "http://insecure.example/a.jpg")));
}
