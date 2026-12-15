# Image "api". Build từ GỐC repo (dấu chấm cuối lệnh là build context):
#   docker build -f deploy/Dockerfile -t ondo-shop-api:manual-v1 .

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
# $APP_UID có sẵn trong image .NET chính thức (user không phải root, số 1654).
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "MySystem.API.dll"]
