---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 1: Dockerfile nhiều giai đoạn cho ASP.NET Core

> [!abstract] Mục tiêu bài
> Đọc từng dòng một [[Dockerfile]] ASP.NET Core do Rider sinh ra, hiểu vì sao nó có 4 giai đoạn ([[Multi-stage build]]), rồi viết bản cho Ondo-Shop với [[Build context]] đúng, `.dockerignore` an toàn và [[Layer cache]] hiệu quả.
> **Thời gian:** khoảng 60 phút · **Cần:** [[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]], source Ondo-Shop

> [!warning] Mức kiểm chứng
> Cú pháp Dockerfile và hành vi `COPY`, `FROM ... AS`, `--from` **[Chính thức]** theo [Dockerfile reference](https://docs.docker.com/reference/dockerfile/). Lệnh build trong bài **chưa chạy** lúc soạn; Bài tập 1 là lần kiểm chứng đầu tiên.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Image khác container ở chỗ nào? Cho một ví dụ Ondo-Shop.
> 2. `docker restart` có làm mất file ghi trong lớp ghi của container không?
> 3. Vì sao thêm user vào nhóm `docker` là việc cần cân nhắc?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp. Nhớ lại khó một chút mới là lúc trí nhớ được củng cố.

## Vấn đề mở đầu

Bạn sửa một dòng trong `ProductService.cs`, build lại image: Docker tải lại **toàn bộ** NuGet mất 3 phút. Đồng nghiệp chép Dockerfile vào thư mục `deploy/`, chạy `docker build .` ở đó: lỗi "không tìm thấy `System/src/...`". Image cuối nặng 900 MB vì chứa cả SDK.

Ba lỗi này đến từ ba chỗ: thứ tự lệnh, build context, và việc không tách giai đoạn.

---

## Phần 1. Dockerfile mẫu từ Rider: 4 giai đoạn

```dockerfile
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["TetPee.Api/TetPee.Api.csproj", "TetPee.Api/"]
COPY ["TetPee.Service/TetPee.Service.csproj", "TetPee.Service/"]
COPY ["TetPee.Repository/TetPee.Repository.csproj", "TetPee.Repository/"]
RUN dotnet restore "TetPee.Api/TetPee.Api.csproj"
COPY . .
WORKDIR "/src/TetPee.Api"
RUN dotnet build "TetPee.Api.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "TetPee.Api.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "TetPee.Api.dll"]
```

| Giai đoạn | Hình dung | Việc làm | Có vào image cuối? |
|---|---|---|---|
| `base` | Showroom trống | Image `aspnet` chỉ có **runtime**, tạo `/app` rỗng | Có, làm nền |
| `build` | Xưởng mộc | Image `sdk` (có trình biên dịch), restore rồi build vào `/app/build` | Không |
| `publish` | Vẫn trong xưởng | **Kế thừa** `build`, gom bản chạy được vào `/app/publish` | Không |
| `final` | Chốt ở showroom | Quay lại `base`, chỉ chép `/app/publish` sang | **Đây là image cuối** |

Đọc từng phần của dòng đầu tiên:
- `FROM`: lấy một image có sẵn làm nền.
- `mcr.microsoft.com/dotnet/aspnet`: kho Microsoft, image chỉ có ASP.NET Core **runtime** (nhẹ, không build được).
- `:8.0`: **tag** phiên bản. Phải khớp `TargetFramework` của dự án.
- `AS base`: đặt tên giai đoạn để lát nữa `FROM base` gọi lại.

> [!explain]- Cây thư mục qua từng giai đoạn
> ```text
> build:    /src/TetPee.Api/... (toàn bộ source)   /app/build/*.dll (bản nháp)
> publish:  kế thừa hết của build  +  /app/publish/*.dll, appsettings.json, wwwroot/
> final:    /app/*.dll, appsettings.json, wwwroot/   ← chỉ còn thế này
> ```
> Image cuối **không có** `/src` hay SDK nên nhỏ hơn nhiều và ít công cụ cho kẻ tấn công lợi dụng. Nhưng SDK, source và cache vẫn nằm trong **build cache trên máy build**; multi-stage chỉ làm chúng không vào image cuối **[Chính thức]** ([Multi-stage builds](https://docs.docker.com/build/building/multi-stage/)).

## Phần 2. "Ảo giác đường thẳng"

Người mới nhìn Dockerfile từ trên xuống và nghĩ mọi lệnh chạy nối tiếp trên **một máy**. Sai.

Mỗi `FROM` bắt đầu **một giai đoạn mới** dựa trên image hoặc giai đoạn được chỉ ra. `FROM sdk AS build` không nhìn thấy gì của `base`. Muốn lấy file từ giai đoạn khác phải nói rõ: `COPY --from=publish ...`.

Riêng `FROM build AS publish` thì **tiếp tục từ kết quả** của `build`, nên thư viện đã restore và DLL đã build vẫn còn: `publish` không phải tải lại. Có thể gộp `publish` vào `build` cho ngắn, vẫn chạy; tách ra chỉ để mỗi giai đoạn một việc, dễ đọc.

> [!warning] Hai chỗ bản gốc đơn giản hóa quá
> - "`FROM base AS final` là quay lại sửa căn phòng base": không phải. `final` là giai đoạn **mới** dựa trên `base`; `base` không bị sửa.
> - "`dotnet publish` chỉ gom DLL, không build": mặc định `publish` **có** restore và build khi cần. Chỉ khi thêm `--no-restore` / `--no-build` mới bỏ **[Chính thức]** ([dotnet publish](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-publish)).

## Phần 3. Layer cache: vì sao COPY `.csproj` trước

Mỗi lệnh trong Dockerfile tạo một **lớp** có cache. Nếu đầu vào của lệnh không đổi, Docker dùng lại kết quả cũ.

```dockerfile
COPY System/src/MySystem.API/MySystem.API.csproj System/src/MySystem.API/   # (1)
RUN dotnet restore System/src/MySystem.API/MySystem.API.csproj               # (2)
COPY System/ System/                                                          # (3)
```

Sửa `ProductService.cs` → lớp (1) không đổi → lớp (2) (tải NuGet) **dùng lại cache** → chỉ từ (3) trở đi chạy lại. Nếu bạn `COPY . .` trước rồi mới `restore`, mọi lần sửa code đều tải lại toàn bộ thư viện.

Dự án có `Directory.Build.props`, `Directory.Packages.props`, `global.json`, `NuGet.Config` thì phải chép **cả các file đó** trước bước restore.

## Phần 4. Build context: dấu chấm cuối lệnh build

```powershell
docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .
```

Dấu `.` cuối là **[[Build context]]**: thư mục Docker gửi cho builder. Mọi đường dẫn **nguồn** trong `COPY` tính từ context, **không** tính từ nơi đặt Dockerfile **[Chính thức]** ([Build context](https://docs.docker.com/build/concepts/context/)).

Trong `COPY . .`:
- Dấu `.` thứ nhất: gốc **build context** (không phải "thư mục terminal" như bản gốc viết).
- Dấu `.` thứ hai: `WORKDIR` hiện tại **bên trong** giai đoạn đang build.

> [!example] Ondo-Shop
> Dockerfile nằm ở `deploy/`, nhưng cần `System/...`. Vì vậy phải đứng ở **gốc Ondo-Shop** và dùng context `.`. Đứng trong `deploy/` rồi `docker build .` thì context không có `System/` → lỗi "not found".

## Phần 5. `.dockerignore` bảo vệ context

Context không cần `.git`, `bin/obj`, `node_modules`, `.env` thật. Loại chúng giúp build nhanh hơn **và** tránh chép nhầm bí mật vào image. `.gitignore` và `.dockerignore` phục vụ hai công cụ khác nhau; có cái này chưa đủ cái kia.

```text
**/bin
**/obj
**/node_modules
**/dist
**/appsettings*.json
!deploy/appsettings.production-template.json
**/.env
**/.env.*
.git
.vscode
frontend
backups
*.dump
```

Dòng `!deploy/appsettings.production-template.json` **giữ lại** file mẫu không chứa bí mật. `frontend` bị loại vì Dockerfile này chỉ build backend; nếu Dockerfile khác cần frontend thì sửa lại.

## Phần 6. Dockerfile cho Ondo-Shop

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY System/src/MySystem.API/MySystem.API.csproj System/src/MySystem.API/
COPY System/src/MySystem.Service/MySystem.Service.csproj System/src/MySystem.Service/
COPY System/src/MySystem.Repository/MySystem.Repository.csproj System/src/MySystem.Repository/
RUN dotnet restore System/src/MySystem.API/MySystem.API.csproj
COPY System/ System/
RUN dotnet publish System/src/MySystem.API/MySystem.API.csproj -c Release --no-restore -o /out /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /out/ ./
COPY deploy/appsettings.production-template.json ./appsettings.json
ENV ASPNETCORE_HTTP_PORTS=8080
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "MySystem.API.dll"]
```

- Hai giai đoạn thay vì bốn: `build` vừa restore vừa publish. Ý tưởng giữ nguyên.
- `ASPNETCORE_HTTP_PORTS=8080` làm Kestrel **nghe** cổng 8080. `EXPOSE` **chỉ là ghi chú**, không mở cổng nào **[Chính thức]**.
- `USER $APP_UID`: chạy bằng user không phải root mà image .NET cung cấp **[Chính thức]** ([.NET container non-root](https://learn.microsoft.com/en-us/dotnet/core/docker/container-images)).
- `ENTRYPOINT` dạng JSON: tham số thêm vào khi chạy (ví dụ `--migrate`) được nối sau `dotnet MySystem.API.dll`.

> [!tip]- Muốn mở shell để chẩn đoán?
> Với ENTRYPOINT trên, `docker run IMAGE sh` thành `dotnet MySystem.API.dll sh`, **không** mở shell. Dùng `docker run --rm -it --entrypoint sh IMAGE`. Image tối giản có thể không có `bash`, `curl`, `ping`.

> [!csharp] Khớp phiên bản
> | Trong dự án | Trong Dockerfile |
> |---|---|
> | `<TargetFramework>net10.0</TargetFramework>` | `sdk:10.0` và `aspnet:10.0` |
> | `<AssemblyName>` (hoặc tên project) | Tên DLL trong `ENTRYPOINT` |
> | Máy Windows x64 build, VPS ARM chạy | Phải build đúng platform (`--platform linux/arm64`) |
>
> SDK 10 build được target cũ không có nghĩa runtime `aspnet:10.0` chạy được app `net8.0`.

## Tóm tắt nhớ nhanh

- Multi-stage: build bằng image SDK nặng, chạy bằng image runtime nhẹ, chỉ chép kết quả sang.
- Mỗi `FROM` là giai đoạn mới; lấy file giai đoạn khác bằng `COPY --from`.
- Chép `.csproj` và file cấu hình build trước, `restore`, rồi mới chép source → tận dụng cache.
- Nguồn của `COPY` tính từ **build context** (đối số cuối của `docker build`).
- `.dockerignore` loại `bin/obj`, `.git`, `.env`, appsettings có bí mật.
- `EXPOSE` không mở cổng; Kestrel nghe cổng nhờ `ASPNETCORE_HTTP_PORTS`.

## Nguồn chính nên đọc
- [Multi-stage builds](https://docs.docker.com/build/building/multi-stage/) và [Build context](https://docs.docker.com/build/concepts/context/): đọc kỹ ví dụ `COPY --from` và phần `.dockerignore`.

> [!tip] Chỗ nào chưa rõ?
> Hỏi Claude ngay, kèm đoạn bạn đang đọc hoặc output lỗi thật. Đừng để một chỗ mơ hồ trôi sang bài sau.

## Quiz

> [!question] 1. Vì sao Dockerfile chép các file `.csproj` và chạy `dotnet restore` **trước** khi chép toàn bộ source?
> - A. Để Docker dùng lại cache bước tải NuGet
> - B. Vì `dotnet` bắt buộc thứ tự lệnh như vậy
> - C. Để image cuối cùng không chứa file `.csproj`
> - D. Để `restore` kiểm tra chữ ký từng gói NuGet
>
> > [!success]- Đáp án: A
> > Sửa code mà không đổi dependency thì lớp `COPY *.csproj` và `RUN restore` giữ nguyên, Docker bỏ qua bước tải thư viện.

> [!question] 2. Bạn đứng trong `deploy/` chạy `docker build -f Dockerfile .`, Dockerfile có `COPY System/ System/`. Kết quả?
> - A. Build thành công vì Docker tự tìm thư mục cha
> - B. Build thành công nhưng image không có code
> - C. Lỗi vì context `deploy/` không chứa `System/`
> - D. Lỗi vì `-f` phải trỏ tới đường dẫn tuyệt đối
>
> > [!success]- Đáp án: C
> > Nguồn của `COPY` tính từ build context. Context là `deploy/`, trong đó không có `System/`. Đứng ở gốc repo và dùng `-f deploy/Dockerfile .`.

> [!question] 3. Image cuối của Dockerfile 4 giai đoạn chứa gì?
> - A. Source C#, SDK và thư mục `/app/publish`
> - B. Runtime ASP.NET Core và nội dung `/app/publish`
> - C. SDK .NET và các DLL trong `/app/build`
> - D. Chỉ file `TetPee.Api.dll`, không có runtime
>
> > [!success]- Đáp án: B
> > `final` dựa trên `base` (runtime) và chỉ chép `/app/publish` sang. SDK và source ở lại các giai đoạn trung gian.

> [!question] 4. Dockerfile có `EXPOSE 8080` nhưng app không nghe cổng nào. Gọi `localhost:8080` thì sao?
> - A. Vào được vì `EXPOSE` tự mở cổng ra máy host
> - B. Vào được nhưng chỉ khi container chạy bằng root
> - C. Không vào được vì app phải tự nghe cổng 8080
> - D. Không vào được vì 8080 bị Windows giữ sẵn
>
> > [!success]- Đáp án: C
> > `EXPOSE` chỉ là metadata. App phải nghe (`ASPNETCORE_HTTP_PORTS=8080`) **và** cổng phải được publish (`-p` hay `ports:`) thì host mới gọi được.

> [!question] 5. Câu nào về multi-stage build là **sai**?
> - A. Mỗi lệnh `FROM` bắt đầu một giai đoạn mới
> - B. `COPY --from` lấy file từ giai đoạn đã đặt tên
> - C. Image cuối nhỏ hơn vì không chứa SDK build
> - D. SDK và source bị xóa khỏi cả máy build
>
> > [!success]- Đáp án: D
> > Chúng không vào image cuối, nhưng vẫn có trong build cache trên máy build. Máy build cần được quản lý riêng.

## Thực hành

### Bài tập 1: Build image Ondo-Shop
1. Tạo `deploy/Dockerfile` như Phần 6 và `.dockerignore` ở **gốc** Ondo-Shop như Phần 5.
2. Tạo `deploy/appsettings.production-template.json` chỉ chứa giá trị không bí mật (logging, `AllowedHosts`), **không** có connection string thật.
3. **Máy cá nhân · PowerShell**, ở gốc Ondo-Shop:

```powershell
docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .
docker image ls ondo-shop-api
```

> [!success]- Kết quả mong đợi
> Build xong, `docker image ls` thấy tag `manual-v1`. Ghi lại kích thước image (thường vài trăm MB với `aspnet`).

### Bài tập 2: Quan sát cache
Sửa một dòng chú thích trong một file `.cs` bất kỳ, chạy lại lệnh build. Rồi thêm một package NuGet vào `MySystem.Service.csproj` và build lần nữa.

> [!success]- Kết quả mong đợi
> Lần 2: bước `dotnet restore` hiện `CACHED`. Lần 3: `restore` chạy lại vì `.csproj` đổi.

### Bài tập 3: Kiểm tra không lọt bí mật
```powershell
docker run --rm --entrypoint ls ondo-shop-api:manual-v1 -la /app
```
Không được thấy `appsettings.Development.json` hay `.env`.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Image build được từ gốc repo, không cần cài .NET trên máy chạy.
> - [ ] Giải thích được dấu `.` cuối lệnh build và hai dấu `.` của `COPY . .`.
> - [ ] Image không chứa file cấu hình có mật khẩu.

## Liên quan
- Bài trước: [[Bài 0 - Docker giải quyết vấn đề gì]] · Tiếp theo: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]
- Khái niệm: [[Dockerfile]] · [[Multi-stage build]] · [[Build context]] · [[Layer cache]] · [[Image]]
- [[00 - Mục lục]]
