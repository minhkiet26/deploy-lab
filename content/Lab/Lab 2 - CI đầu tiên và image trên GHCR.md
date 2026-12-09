---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 2: CI đầu tiên và image trên GHCR

> [!abstract] Bạn sẽ làm gì
> Đưa CI vào repo Ondo-Shop: mỗi PR chạy build, test, quét; CI đỏ thì **không merge được**; merge vào `main` thì hai image `ondo-shop-api` và `ondo-shop-web` xuất hiện trên GHCR, kèm digest. Cuối lab, bạn kéo đúng các image đó về **máy cá nhân** và chạy thử bằng Compose: chứng minh thứ CI đóng gói chạy được trước khi chạm tới VPS.
>
> **Học sau:** [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] · **Cần:** repo Ondo-Shop trên GitHub, source đã sửa theo [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]] và [[Bài 8 - Database, migration và seed|Bài 8]], Docker Desktop · **Thời gian:** 1–2 buổi

> [!warning] Mức kiểm chứng
> Lab **chưa được chạy** lúc soạn. Làm trên nhánh `hoc-vps`, merge từng bước nhỏ để dễ tìm lỗi.

## Mốc 1: Chuẩn bị repo

- `global.json`, `packages.lock.json` (bật lockfile NuGet), `frontend/.nvmrc`, script `lint`.
- `deploy/Dockerfile` (API, [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]]) và `frontend/Dockerfile` + `frontend/deploy/web.conf` ([[Bài 10 - CI với GitHub Actions và GHCR#Phần 2. Frontend cũng thành một image|Bài 10 Phần 2]]).

> [!success]- Xong khi
> Trên máy, `docker build -f deploy/Dockerfile .` và `docker build frontend` đều thành công.

## Mốc 2: CI trên PR

Thêm `ci.yml` **chưa có** job `publish`. Push nhánh, mở PR, xem tab **Actions**.

> [!success]- Xong khi
> PR có 3 check `backend`, `frontend`, `secrets` đều xanh.

## Mốc 3: Cổng chặn merge

1. Bật branch protection cho `main` ([[Bài 10 - CI với GitHub Actions và GHCR#Phần 5. Đặt cổng: branch protection|Bài 10 Phần 5]]).
2. Lần lượt, mỗi lần một commit trên PR:
   - Đổi tên một method service mà không sửa chỗ gọi.
   - Thêm lại `http://localhost:5000` vào `axiosClient.ts`.
   - Thêm `const key = "ghp_...giả..."` vào một file.
3. Thử push thẳng lên `main`.

> [!success]- Kết quả mong đợi
> Mỗi lỗi làm đúng job tương ứng đỏ (`backend`, `frontend`, `secrets`), nút merge bị khóa. Push thẳng lên `main` bị từ chối. Revert từng commit lỗi.

## Mốc 4: Image lên GHCR

Thêm job `publish`, merge PR.

> [!success]- Xong khi
> - Trang **Packages** của tài khoản có `ondo-shop-api` và `ondo-shop-web`, tag là SHA commit.
> - Trang tóm tắt workflow in hai digest `sha256:...`. **Chép hai digest này vào sổ ghi chép.**

## Mốc 5: Kéo image về máy và chạy thử

Image mới tạo trên GHCR mặc định **riêng tư**. Tạo **personal access token (classic)** chỉ quyền `read:packages` (sẽ dùng lại trên VPS ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]).

```powershell
docker login ghcr.io -u GITHUB_USERNAME     # dán token khi được hỏi mật khẩu
docker pull ghcr.io/OWNER/ondo-shop-api@sha256:DIGEST_API
docker pull ghcr.io/OWNER/ondo-shop-web@sha256:DIGEST_WEB
docker image inspect ghcr.io/OWNER/ondo-shop-api@sha256:DIGEST_API --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'
```

Sửa `compose.yaml` của [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]: `api.image` thành `ghcr.io/OWNER/ondo-shop-api@sha256:DIGEST_API`, thêm service `web` (`image: ...ondo-shop-web@sha256:DIGEST_WEB`, `ports: ["127.0.0.1:8081:80"]`), thêm service `migrate` như [[Bài 3 - Docker Compose và vòng đời container|Bài 3]]. Rồi:

```powershell
docker compose up -d --wait db
docker compose run --rm migrate
docker compose up -d api web
curl.exe -s "http://127.0.0.1:8080/api/v1/product?Paginator.PageSize=1"
```

> [!success]- Kết quả mong đợi
> Label `revision` khớp SHA commit đã merge. Migration thoát mã 0, API trả `success: true`, `http://127.0.0.1:8081` hiện giao diện. Bạn vừa chạy **đúng image** mà VPS sẽ chạy, không build gì trên máy.

> [!info] Vì sao giao diện ở 8081 chưa gọi được API?
> Frontend gọi `/api` cùng origin, còn trên máy API ở cổng khác. Trên VPS, Nginx host gộp cả hai về một tên miền ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]). Ở lab này chỉ cần kiểm tra từng image chạy đúng.

> [!todo] Tiêu chí hoàn thành
> - [ ] PR có CI; ba loại lỗi cố tình đều bị chặn.
> - [ ] Merge vào `main` tự sinh hai image trên GHCR, có digest.
> - [ ] Kéo image theo digest về máy và chạy được, label khớp commit.
> - [ ] Token GHCR chỉ có `read:packages`, không nằm trong Git.

## Liên quan
- Bài học: [[Bài 9 - CI-CD là gì và vì sao cần]] · [[Bài 10 - CI với GitHub Actions và GHCR]]
- Tiếp theo: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- [[00 - Mục lục]]
