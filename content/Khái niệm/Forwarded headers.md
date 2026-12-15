---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]"
aliases: ["X-Forwarded-For", "KnownProxies"]
---

# Forwarded headers

**Định nghĩa:** **Forwarded headers** (`X-Forwarded-For`, `X-Forwarded-Proto`) do proxy gửi kèm để app biết IP và giao thức gốc của khách.

> [!tip] Nói bằng lời thường
> Lễ tân (Nginx) chuyển khách vào phòng và ghi kèm tờ giấy "khách thật đến từ đâu, đi đường HTTPS". Phòng trong chỉ tin tờ giấy khi nó đến từ đúng lễ tân đó.

## Giải thích
ASP.NET Core chỉ tin header từ proxy trong `KnownProxies`/`KnownIPNetworks` (mặc định loopback). Nginx trên host gọi container qua gateway mạng Docker nên phải khai báo IP đó. `UseForwardedHeaders()` đặt trước auth, rate limiter, logging.

## Ví dụ Ondo-Shop
`KnownProxies.Add(IPAddress.Parse("172.30.70.1"))`, `ForwardLimit = 1`.

> [!warning] Hiểu sai hay gặp
> `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true` **xóa** danh sách tin cậy: khách tự giả được IP.

## Nguồn
[Proxy and load balancer](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer)

## Liên quan
- [[Reverse proxy]] · [[Origin và CORS]] · [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]