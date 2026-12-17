---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 1: Dockerfile nhiều giai đoạn cho ASP.NET Core

> [!abstract] Mục tiêu bài
> Đọc từng dòng một [[Dockerfile]] ASP.NET Core mà IDE (Rider, Visual Studio) tự sinh ra, hiểu vì sao nó có 4 giai đoạn ([[Multi-stage build]]), rồi đọc bản của dự án mẫu Ondo-Shop với [[Build context]] đúng, `.dockerignore` an toàn và [[Layer cache]] hiệu quả.
> **Thời gian:** khoảng 60 phút · **Cần:** [[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]], dự án mẫu ([[Trước khi bắt đầu]]). Không cần biết C#: bạn chỉ đọc Dockerfile.

> [!warning] Mức kiểm chứng
> Cú pháp Dockerfile và hành vi `COPY`, `FROM ... AS`, `--from` **[Chính thức]** theo [Dockerfile reference](https://docs.docker.com/reference/dockerfile/). Các bài tập **[Đã chạy]** với dự án mẫu trên Docker Desktop (12/2026).

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Image khác container ở chỗ nào? Cho một ví dụ Ondo-Shop.
> 2. `docker restart` có làm mất file ghi trong lớp ghi của container không?
> 3. Vì sao thêm user vào nhóm `docker` là việc cần cân nhắc?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp. Nhớ lại khó một chút mới là lúc trí nhớ được củng cố.

## Vấn đề mở đầu

Bạn sửa một dòng trong `Features/Products.cs`, build lại image: Docker tải lại **toàn bộ** NuGet mất 3 phút. Đồng nghiệp chép Dockerfile vào thư mục `deploy/`, chạy `docker build .` ở đó: lỗi "không tìm thấy `System/src/...`". Image cuối nặng 900 MB vì chứa cả SDK.

Ba lỗi này đến từ ba chỗ: thứ tự lệnh, build context, và việc không tách giai đoạn.

---

## Phần 1. Dockerfile mẫu do IDE sinh: 4 giai đoạn

Rider hay Visual Studio có nút "Add Docker support" sinh sẵn một Dockerfile như dưới đây (dự án ví dụ tên `MyApp`, gồm ba project Api, Service, Repository). Bản cụ thể có thể khác vài dòng tùy IDE và phiên bản.

```dockerfile
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["MyApp.Api/MyApp.Api.csproj", "MyApp.Api/"]
COPY ["MyApp.Service/MyApp.Service.csproj", "MyApp.Service/"]
COPY ["MyApp.Repository/MyApp.Repository.csproj", "MyApp.Repository/"]
RUN dotnet restore "MyApp.Api/MyApp.Api.csproj"
COPY . .
WORKDIR "/src/MyApp.Api"
RUN dotnet build "MyApp.Api.csproj" -c $BUILD_CONFIGURATION -o /app/build

FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "MyApp.Api.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "MyApp.Api.dll"]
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
- `:10.0`: **tag** phiên bản. Phải khớp `TargetFramework` của dự án.
- `AS base`: đặt tên giai đoạn để lát nữa `FROM base` gọi lại.

> [!explain]- Cây thư mục qua từng giai đoạn
> ```text
> build:    /src/MyApp.Api/... (toàn bộ source)   /app/build/*.dll (bản nháp)
> publish:  kế thừa hết của build  +  /app/publish/*.dll, appsettings.json, wwwroot/
> final:    /app/*.dll, appsettings.json, wwwroot/   ← chỉ còn thế này
> ```
> Image cuối **không có** `/src` hay SDK nên nhỏ hơn nhiều và ít công cụ cho kẻ tấn công lợi dụng. Nhưng SDK, source và cache vẫn nằm trong **build cache trên máy build**; multi-stage chỉ làm chúng không vào image cuối **[Chính thức]** ([Multi-stage builds](https://docs.docker.com/build/building/multi-stage/)).

## Phần 2. "Ảo giác đường thẳng"

Người mới nhìn Dockerfile từ trên xuống và nghĩ mọi lệnh chạy nối tiếp trên **một máy**. Sai.

Mỗi `FROM` bắt đầu **một giai đoạn mới** dựa trên image hoặc giai đoạn được chỉ ra. `FROM sdk AS build` không nhìn thấy gì của `base`. Muốn lấy file từ giai đoạn khác phải nói rõ: `COPY --from=publish ...`.

Riêng `FROM build AS publish` thì **tiếp tục từ kết quả** của `build`, nên thư viện đã restore và DLL đã build vẫn còn: `publish` không phải tải lại. Có thể gộp `publish` vào `build` cho ngắn, vẫn chạy; tách ra chỉ để mỗi giai đoạn một việc, dễ đọc.

> [!warning] Hai cách hiểu hay gặp nhưng chưa đúng
> - "`FROM base AS final` là quay lại sửa căn phòng base": không phải. `final` là giai đoạn **mới** dựa trên `base`; `base` không bị sửa.
> - "`dotnet publish` chỉ gom DLL, không build": mặc định `publish` **có** restore và build khi cần. Chỉ khi thêm `--no-restore` / `--no-build` mới bỏ **[Chính thức]** ([dotnet publish](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-publish)).

## Phần 3. Layer cache: vì sao COPY `.csproj` trước

Mỗi lệnh trong Dockerfile tạo một **lớp** có cache. Nếu đầu vào của lệnh không đổi, Docker dùng lại kết quả cũ.

```dockerfile
COPY System/src/MySystem.API/MySystem.API.csproj System/src/MySystem.API/   # (1)
RUN dotnet restore System/src/MySystem.API/MySystem.API.csproj               # (2)
COPY System/src/ System/src/                                                  # (3)
```

Sửa `Products.cs` → lớp (1) không đổi → lớp (2) (tải NuGet) **dùng lại cache** → chỉ từ (3) trở đi chạy lại. Nếu bạn `COPY . .` trước rồi mới `restore`, mọi lần sửa code đều tải lại toàn bộ thư viện.

Dự án có `global.json`, `packages.lock.json`, `Directory.Build.props`, `Directory.Packages.props` hay `NuGet.Config` thì phải chép **cả các file đó** trước bước restore, vì chúng quyết định restore tải gì.

## Phần 4. Build context: dấu chấm cuối lệnh build

```powershell
docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .
```

Dấu `.` cuối là **[[Build context]]**: thư mục Docker gửi cho builder. Mọi đường dẫn **nguồn** trong `COPY` tính từ context, **không** tính từ nơi đặt Dockerfile **[Chính thức]** ([Build context](https://docs.docker.com/build/concepts/context/)).

Trong `COPY . .`:
- Dấu `.` thứ nhất: gốc **build context** (không phải "thư mục terminal đang đứng").
- Dấu `.` thứ hai: `WORKDIR` hiện tại **bên trong** giai đoạn đang build.

> [!example] Ondo-Shop
> Dockerfile nằm ở `deploy/`, nhưng cần `System/...`. Vì vậy phải đứng ở **gốc dự án** và dùng context `.`. Đứng trong `deploy/` rồi `docker build .` thì context không có `global.json` hay `System/` → lỗi dạng `failed to calculate checksum of ref ...: "/global.json": not found` [Đã chạy].

## Phần 5. `.dockerignore` bảo vệ context

Context không cần `.git`, `bin/obj`, `node_modules`, `.env` thật. Loại chúng giúp build nhanh hơn **và** tránh chép nhầm bí mật vào image. `.gitignore` và `.dockerignore` phục vụ hai công cụ khác nhau; có cái này chưa đủ cái kia.

File `.dockerignore` ở gốc dự án mẫu:

```text
**/bin
**/obj
**/node_modules
frontend
.git
.github
.vscode
.idea
# Bí mật và cấu hình máy cá nhân
**/.env
**/.env.*
**/appsettings.Development.json
**/appsettings.Local*.json
# Dữ liệu
backups
*.dump
*.dump.age
# File chỉ dùng trên VPS
deploy/vps
```

- `appsettings.json` **được giữ lại**: nó chỉ chứa giá trị không bí mật (mức log, tên model AI) và app cần nó để chạy. Mọi mật khẩu đi vào bằng biến môi trường lúc chạy ([[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]).
- `appsettings.Development.json` bị loại: file cấu hình riêng của máy lập trình, đôi khi chứa chuỗi kết nối thật.
- `frontend` bị loại vì Dockerfile này chỉ build API. Frontend có Dockerfile riêng trong `frontend/` ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]).

> [!warning] Dự án của bạn có mật khẩu trong `appsettings.json`?
> Đừng chỉ thêm nó vào `.dockerignore` rồi coi là xong: app sẽ thiếu cấu hình. Chuyển mật khẩu ra biến môi trường, để `appsettings.json` chỉ còn giá trị không bí mật, rồi đổi mật khẩu đã lỡ commit.

> [!warning] `COPY` báo `not found`: hai nguyên nhân, cùng một thông báo
> File có thật trên máy mà build vẫn báo `"/đường/dẫn": not found`. Có hai nguyên nhân, và thông báo lỗi **giống hệt nhau** [Đã chạy 17/12/2026]:
> ```text
> # 1. Sai context: đứng ở gốc nhưng truyền context là deploy
> ERROR: failed to calculate checksum of ref ...: "/global.json": not found
> # 2. .dockerignore loại nhầm: dòng **/appsettings*.json (viết quá rộng) loại luôn file cần chép
> ERROR: failed to calculate checksum of ref ...: "/config/appsettings.json": not found
> ```
> Phân biệt bằng ba bước, theo thứ tự:
> 1. **Context là thư mục nào?** Là đối số **cuối** của `docker build`. Ghép nó với đường dẫn nguồn của `COPY` rồi kiểm: `Test-Path deploy/global.json` ra `False` thì là nguyên nhân 1.
> 2. **`.dockerignore` có dòng nào khớp file đó không?** Docker đọc `.dockerignore` ở **gốc context**, không phải ở thư mục bạn đang đứng. Tìm các mẫu có `*` hay tên thư mục chứa file.
> 3. **Vẫn chưa ra:** xem builder thực sự nhận được gì, bằng một Dockerfile tạm đọc từ stdin:
>    ```powershell
>    # Máy cá nhân · PowerShell 7, đứng đúng chỗ bạn chạy docker build; dấu . cuối là context đang nghi
>    "FROM alpine:3.22`nCOPY . /ctx`nRUN find /ctx | sort" | docker build --no-cache --progress=plain -f - . 2>&1 | Select-String '/ctx'
>    ```
>    Với nguyên nhân 2, kết quả có thư mục `/ctx/config` nhưng **không có** file `appsettings.json` bên trong: file bị loại trước khi tới builder.
>
> Đừng dựa vào dòng `transferring context: N kB` để đoán context đúng hay sai: BuildKit chỉ gửi phần **thay đổi** so với lần trước, nên context đúng cũng có thể chỉ vài trăm byte.

## Phần 6. Dockerfile của dự án mẫu

File `deploy/Dockerfile` (mở nó trong VS Code để đọc kèm):

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# 1. Chép file mô tả dependency trước → lớp "restore" được cache khi chỉ sửa code.
COPY global.json ./
COPY System/src/MySystem.API/MySystem.API.csproj System/src/MySystem.API/packages.lock.json System/src/MySystem.API/
RUN dotnet restore System/src/MySystem.API/MySystem.API.csproj --locked-mode
# 2. Rồi mới chép source và publish.
COPY System/src/ System/src/
RUN dotnet publish System/src/MySystem.API/MySystem.API.csproj -c Release --no-restore -o /out /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
# Thư mục giữ khóa Data Protection (cookie đăng nhập). Volume gắn vào đây nhận quyền của user app.
RUN mkdir /keys && chown "$APP_UID" /keys
COPY --from=build /out/ ./
ENV ASPNETCORE_HTTP_PORTS=8080 \
    DataProtection__KeysDirectory=/keys
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "MySystem.API.dll"]
```

- Hai giai đoạn thay vì bốn: `build` vừa restore vừa publish. Ý tưởng giữ nguyên.
- `--locked-mode`: restore **đúng** phiên bản ghi trong `packages.lock.json`; lệch thì báo lỗi thay vì lặng lẽ tải bản khác.
- `ASPNETCORE_HTTP_PORTS=8080` làm Kestrel (web server có sẵn trong ASP.NET Core) **nghe** cổng 8080. `EXPOSE` **chỉ là ghi chú**, không mở cổng nào **[Chính thức]**.
- `USER $APP_UID`: chạy bằng user `app` (số 1654) không phải root mà image .NET cung cấp sẵn **[Chính thức]** ([.NET container non-root](https://learn.microsoft.com/en-us/dotnet/core/docker/container-images)).
- `/keys` và `DataProtection__KeysDirectory`: chỗ giữ khóa mã hóa cookie đăng nhập. Bài 2 gắn một volume vào đây để khóa không mất khi tạo lại container.
- `ENTRYPOINT` dạng JSON: tham số thêm vào khi chạy (ví dụ `--migrate`) được nối sau `dotnet MySystem.API.dll`. Compose dùng đúng điều này cho các service `migrate`, `admin`, `seed` ([[Bài 3 - Docker Compose và vòng đời container|Bài 3]]).

> [!tip]- Muốn mở shell để chẩn đoán?
> Với ENTRYPOINT trên, `docker run IMAGE sh` thành `dotnet MySystem.API.dll sh`, **không** mở shell. Dùng `docker run --rm -it --entrypoint sh IMAGE`. Image tối giản có thể không có `bash`, `curl`, `ping`.

> [!csharp] Khớp phiên bản
> | Trong dự án | Trong Dockerfile |
> |---|---|
> | `<TargetFramework>net10.0</TargetFramework>` trong `.csproj` | `sdk:10.0` và `aspnet:10.0` |
> | `<AssemblyName>` (hoặc tên project) | Tên DLL trong `ENTRYPOINT` |
> | Máy Windows x64 build, VPS ARM chạy | Phải build đúng platform (`--platform linux/arm64`) |
>
> SDK 10 build được target cũ không có nghĩa runtime `aspnet:10.0` chạy được app `net8.0`.

> [!info]- Dùng dự án riêng (không phải .NET)?
> Cùng khung hai giai đoạn: Node `FROM node:22-alpine AS build` → `npm ci` → `npm run build`, rồi `FROM node:22-alpine` chỉ chép `dist` và `node_modules` production; Python `FROM python:3.13-slim`, chép `requirements.txt` trước, `pip install`, rồi mới chép code. Nguyên tắc cache và build context giống hệt.

## Tóm tắt nhớ nhanh

- Multi-stage: build bằng image SDK nặng, chạy bằng image runtime nhẹ, chỉ chép kết quả sang.
- Mỗi `FROM` là giai đoạn mới; lấy file giai đoạn khác bằng `COPY --from`.
- Chép `.csproj` và file cấu hình build trước, `restore`, rồi mới chép source → tận dụng cache.
- Nguồn của `COPY` tính từ **build context** (đối số cuối của `docker build`).
- `.dockerignore` loại `bin/obj`, `.git`, `.env`, `appsettings.Development.json`; giữ `appsettings.json` không bí mật.
- `EXPOSE` không mở cổng; Kestrel nghe cổng nhờ `ASPNETCORE_HTTP_PORTS`.

## Nguồn chính nên đọc
- [Multi-stage builds](https://docs.docker.com/build/building/multi-stage/) và [Build context](https://docs.docker.com/build/concepts/context/): đọc kỹ ví dụ `COPY --from` và phần `.dockerignore`.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: che Dockerfile, tự viết lại bốn giai đoạn theo trí nhớ, rồi so với `deploy/Dockerfile` của dự án mẫu. Đọc lại thông báo build: dòng `CACHED` cho biết lớp nào được dùng lại.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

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
> - D. Chỉ file `MyApp.Api.dll`, không có runtime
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

Mọi lệnh: **Máy cá nhân · PowerShell**, ở thư mục gốc dự án mẫu (`ondo-shop-mau`).

### Bài tập 1: Build image API

```powershell
docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .
docker image ls ondo-shop-api
```

> [!success]- Kết quả mong đợi [Đã chạy]
> Lần đầu mất vài phút (tải image SDK hơn 800 MB và các gói NuGet). `docker image ls` thấy tag `manual-v1`, khoảng **350 MB**: runtime ASP.NET Core cộng app, không có SDK.

### Bài tập 2: Quan sát cache

Mở `System/src/MySystem.API/Features/Products.cs`, thêm một dòng chú thích ở cuối file (`// thu cache`), lưu, rồi build lại với `--progress=plain` để thấy từng bước:

```powershell
docker build --progress=plain -f deploy/Dockerfile -t ondo-shop-api:manual-v1 . 2>&1 | Select-String "CACHED|RUN dotnet"
```

Xong thì xóa dòng chú thích đi.

> [!success]- Kết quả mong đợi [Đã chạy]
> Dòng `RUN dotnet restore ...` được theo ngay bởi `CACHED`: không tải lại NuGet. Dòng `RUN dotnet publish ...` **không** có `CACHED`: nó chạy lại vì source đổi.
>
> Muốn thấy `restore` chạy lại: thêm một khoảng trắng vào `MySystem.API.csproj` rồi build. Lớp (1) đổi nên mọi lớp sau nó chạy lại. (Trả file về như cũ sau đó.)

### Bài tập 3: Kiểm tra không lọt bí mật

```powershell
docker run --rm --entrypoint ls ondo-shop-api:manual-v1 -la /app
docker run --rm --entrypoint id ondo-shop-api:manual-v1
```

> [!success]- Kết quả mong đợi [Đã chạy]
> Trong `/app` chỉ có **một** file cấu hình là `appsettings.json` (không có `appsettings.Development.json`, không có `.env`). `id` in `uid=1654(app)`: container không chạy bằng root.

### Bài tập 4: Build sai chỗ (có chủ đích)

```powershell
cd deploy
docker build -f Dockerfile .
cd ..
```

Ghi dự đoán trước. So thông báo lỗi với ví dụ ở Phần 4.

### Bài tập 5: Tự viết phần restore cho hai project (cấp 2)

Dự án của bạn thường không giống hệt mẫu. Đây là một solution nhỏ: API tham chiếu một thư viện dùng chung nằm **bên cạnh** nó.

```text
ten-du-an/
├── .dockerignore          (**/bin, **/obj)
├── Api/
│   ├── Api.csproj         <ProjectReference Include="..\Shared\Shared.csproj" />
│   └── Program.cs
└── Shared/
    ├── Shared.csproj
    └── Gia.cs
```

**Nhiệm vụ:** viết giai đoạn `build` của Dockerfile đặt ở gốc `ten-du-an/`, sao cho sửa `Gia.cs` thì **không** chạy lại `dotnet restore`. Viết ra giấy trước khi mở đáp án. Muốn chạy thử: tạo đúng cây trên (hai file `.csproj` chỉ cần `TargetFramework` `net10.0`, `Program.cs` một `MapGet` gọi `Shared.Gia.Vnd(125000)`).

> [!tip]- Gợi ý
> Lệnh `restore` của `Api.csproj` đi theo `ProjectReference` và cần đọc `Shared.csproj`. Lúc chạy `restore`, file đó đã có trong image chưa?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> ```dockerfile
> FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
> WORKDIR /src
> COPY Api/Api.csproj Api/
> COPY Shared/Shared.csproj Shared/
> RUN dotnet restore Api/Api.csproj
> COPY Api/ Api/
> COPY Shared/ Shared/
> RUN dotnet publish Api/Api.csproj -c Release --no-restore -o /out /p:UseAppHost=false
>
> FROM mcr.microsoft.com/dotnet/aspnet:10.0
> WORKDIR /app
> COPY --from=build /out/ ./
> USER $APP_UID
> ENTRYPOINT ["dotnet", "Api.dll"]
> ```
> ```text
> Restored /src/Shared/Shared.csproj (in 84 ms).
> Restored /src/Api/Api.csproj (in 92 ms).
> Api -> /out/
> PS> curl.exe -s http://127.0.0.1:18099/
> 125,000 đ
> ```
> Sửa `Gia.cs` rồi build lại: bước `RUN dotnet restore Api/Api.csproj` báo `CACHED`, chỉ `publish` chạy lại.
>
> **Bẫy hay gặp:** chỉ chép `Api.csproj` trước `restore`. Khi đó `restore` **vẫn thoát 0**, chỉ in một dòng dễ bỏ qua; lỗi thật nổ ra ở bước sau:
> ```text
> Skipping project "/src/Shared/Shared.csproj" because it was not found.
> error NETSDK1004: Assets file '/src/Shared/obj/project.assets.json' not found. Run a NuGet package restore to generate this file. [/src/Shared/Shared.csproj]
> ```
> Đọc lỗi ở bước `publish` mà sửa bước `publish` là sửa sai chỗ: nguyên nhân nằm ở các dòng `COPY` trước `restore`. Dự án có `Directory.Build.props`, `Directory.Packages.props` hay `NuGet.Config` thì cũng chép chúng ở bước này (Phần 3).

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Image build được từ gốc dự án, máy chạy không cần cài .NET.
> - [ ] Giải thích được dấu `.` cuối lệnh build và hai dấu `.` của `COPY . .`.
> - [ ] Chỉ ra được trong log build bước nào `CACHED` và vì sao.
> - [ ] Image không chứa file cấu hình có mật khẩu.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** Dockerfile nhiều giai đoạn, cache theo thứ tự `COPY`, build context, `.dockerignore`, và `EXPOSE` chỉ là ghi chú.
> - **Giải thích được:** vì sao chép `.csproj` rồi `restore` **trước** khi chép mã nguồn làm lần build sau nhanh hơn.
> - **Làm được:** build image từ gốc dự án, sửa một dòng code, build lại, và chỉ ra bước nào `CACHED`, bước nào chạy lại.
> - **Sửa được:** container build xong mà không chạy (ca 1) và `EXPOSE` đúng mà không gọi được API (ca 3) ở [[Diễn tập sự cố và tự đánh giá - Chặng 1|Diễn tập Chặng 1]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** image của bạn chạy được trên máy không cài .NET, và `docker history --no-trunc` không có mật khẩu nào.

## Liên quan
- Bài trước: [[Bài 0 - Docker giải quyết vấn đề gì]] · Tiếp theo: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]]
- Khái niệm: [[Dockerfile]] · [[Multi-stage build]] · [[Build context]] · [[Layer cache]] · [[Image]]
- [[00 - Mục lục]]
