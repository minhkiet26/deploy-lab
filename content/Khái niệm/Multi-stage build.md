---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]"
aliases: ["build nhiều giai đoạn"]
---

# Multi-stage build

**Định nghĩa:** **Multi-stage build** dùng nhiều `FROM` trong một [[Dockerfile]]; giai đoạn sau chỉ `COPY --from` những gì cần từ giai đoạn trước.

> [!tip] Nói bằng lời thường
> Nấu ở bếp có đủ dao thớt (SDK), rồi chỉ bưng đĩa thức ăn ra bàn (runtime). Khách không phải ngồi cạnh đống dao thớt.

## Giải thích
Công cụ build (SDK, Node) nằm ở giai đoạn đầu và **không** đi vào image cuối. Image chạy nhỏ hơn, ít lỗ hổng hơn. Các giai đoạn không phụ thuộc nhau có thể build song song; đây không phải "đường thẳng" từ trên xuống.

## Ví dụ Ondo-Shop
`FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build` → publish ra `/app/publish` → `FROM .../aspnet:10.0` → `COPY --from=build /app/publish .`.

> [!warning] Hiểu sai hay gặp
> Phiên bản SDK và runtime phải khớp major với `TargetFramework`.

## Nguồn
[Multi-stage builds](https://docs.docker.com/build/building/multi-stage/)

## Liên quan
- [[Dockerfile]] · [[Image]] · [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]