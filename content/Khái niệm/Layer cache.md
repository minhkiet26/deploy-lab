---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]"
aliases: ["build cache"]
---

# Layer cache

**Định nghĩa:** **Layer cache** là việc Docker dùng lại lớp đã build nếu lệnh và file đầu vào của nó không đổi.

> [!tip] Nói bằng lời thường
> Docker nhớ kết quả từng bước của công thức. Bước nào nguyên liệu không đổi thì lấy lại kết quả cũ, không làm lại.

## Giải thích
Một lớp đổi thì **mọi lớp sau** build lại. Vì vậy chép file ít đổi (`*.csproj`, `package-lock.json`) và restore **trước**, chép mã nguồn **sau**. Trên CI, cache lưu bằng `cache-from/cache-to: type=gha`.

## Ví dụ Ondo-Shop
Sửa một controller: chỉ lớp `COPY . .` và `dotnet publish` chạy lại; lớp `dotnet restore` dùng cache.

> [!warning] Hiểu sai hay gặp
> `build --pull` vẫn cần để lấy base image đã vá; cache không tự cập nhật base image.

## Nguồn
[Docker build cache](https://docs.docker.com/build/cache/)

## Liên quan
- [[Dockerfile]] · [[Workflow GitHub Actions]] · [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]