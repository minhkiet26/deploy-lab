---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 2: CI đầu tiên và image trên GHCR

> [!abstract] Bạn sẽ làm gì
> Đưa CI vào repo của bạn (dự án mẫu `ondo-shop-mau` hoặc dự án thật): mỗi PR chạy build, test, quét secret; CI đỏ thì **không merge được**; merge vào `main` thì hai image `api` và `web` xuất hiện trên GHCR, kèm digest. Cuối lab, bạn kéo đúng các image đó về **máy cá nhân** và chạy bằng Compose của Lab 1: chứng minh thứ CI đóng gói chạy được trước khi chạm tới VPS.
>
> **Học sau:** [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] · **Cần:** [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]] đã chạy, tài khoản GitHub, Docker Desktop · **Thời gian:** 1–2 buổi

> [!warning] Mức kiểm chứng
> Các file (`ci.yml`, Dockerfile, `compose.yaml`) đều là file thật của dự án mẫu, đã chạy ở Bài 10. Các bước trên giao diện GitHub làm theo tài liệu chính thức được dẫn link. Chuỗi token giả ở Mốc 3 khớp đúng định dạng rule `github-pat` của gitleaks (`ghp_` + 36 ký tự) **[Đề xuất]**.

> [!danger] Repo phải **công khai** (public)
> Branch protection trên repo **riêng tư** cần gói trả phí; với tài khoản Free chỉ repo công khai dùng được **[Chính thức]** ([About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)). Dự án mẫu không có bí mật nào trong Git (`.env` bị `.gitignore`), nên để public được. Repo của **tài khoản cá nhân**, không phải organization: gitleaks-action cần license cho organization.

## Mốc 1: Chuẩn bị repo

Dự án mẫu đã có đủ: `global.json`, `dotnet-tools.json`, `packages.lock.json`, `frontend/.nvmrc`, `frontend/package-lock.json`, `deploy/Dockerfile`, `frontend/Dockerfile`, `frontend/web.conf`, `.github/workflows/ci.yml`. Dự án của bạn thì đối chiếu bảng "file cần chuẩn bị" ở [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]. Dùng `pnpm`/`yarn` thay npm: sửa dòng cài gói trong `frontend/Dockerfile` và `ci.yml` như ghi chú ở Bài 10 Phần 2.

Tạo repo **public** trống trên GitHub tên `ondo-shop`, rồi đẩy code lên:

```powershell
# Máy cá nhân · PowerShell, đứng trong ondo-shop-mau
git init -b main; git add .; git commit -m "Khởi tạo"
git remote add origin https://github.com/TEN_GITHUB_CUA_BAN/ondo-shop.git
git push -u origin main
```

> [!success]- Xong khi
> `docker compose build` (Lab 1) thành công, và tab **Actions** của repo có lượt chạy đầu tiên của `ci`. Vì đây là một lần **push vào `main`**, job `publish` cũng chạy: trang **Packages** đã có `ondo-shop/api` và `ondo-shop/web` ngay từ mốc này (Mốc 4 sẽ tạo bản mới). Job `deploy-production` hiện **skipped** vì chưa đặt `DEPLOY_ENABLED`: đúng.

## Mốc 2: CI trên PR

```powershell
git switch -c thu-ci
# sửa một dòng chữ bất kỳ trong frontend/index.html
git commit -am "Thử CI"; git push -u origin thu-ci
```

Mở PR từ `thu-ci` vào `main`, xem tab **Checks**.

> [!success]- Xong khi
> PR có 3 check `backend`, `frontend`, `secrets` đều xanh. `publish` không chạy trên PR; nó chỉ chạy trên `main` (sau merge, theo lịch đầu tháng, hoặc khi bạn bấm chạy tay).

## Mốc 3: Cổng chặn merge

1. Bật branch protection cho `main` theo [[Bài 10 - CI với GitHub Actions và GHCR#Phần 5. Đặt cổng: branch protection|Bài 10 Phần 5]]: bắt buộc PR, bắt buộc 3 check trên, tích **Require branches to be up to date before merging**. **Quan trọng:** để danh sách **bypass trống** (ruleset) hoặc bật *Do not allow bypassing the above settings* (branch protection cổ điển). Không làm vậy thì bạn, chủ repo, vẫn push thẳng được và tưởng mình cấu hình sai.
2. Thử từng lỗi, mỗi lần **một** commit, đợi CI, rồi revert. Hai lỗi đầu làm trên nhánh `thu-ci`. Lỗi **lộ secret** làm trên một nhánh **riêng** (bước 3), vì lý do ghi ngay dưới bảng.

| Lỗi cố tình | Sửa gì | Job đỏ |
|---|---|---|
| Code không biên dịch | Trong `System/src/MySystem.API/Features/Products.cs`, xóa một dấu `;` | `backend` |
| Quên migration | Thêm `public string? Material { get; set; }` vào entity sản phẩm (như Bài 8) | `backend`, bước `has-pending-model-changes` |
| Lộ secret (nhánh riêng, bước 3) | Thêm dòng `const key = "ghp_8fK2mQx7Lr4Tz9Wb1Yc6Nd3Hs5Pv0Ja2Ue7G";` vào `frontend/src/main.ts` (token **giả**, đúng định dạng) | `secrets` |

3. Lỗi lộ secret: trên PR, gitleaks quét **mọi commit của PR**, không chỉ trạng thái cuối. Revert xong thì commit chứa token vẫn nằm trong PR, nên `secrets` **đỏ mãi** và PR không merge được. Vì vậy làm trên nhánh bỏ đi:
   ```powershell
   # Máy cá nhân · PowerShell, đứng trong ondo-shop-mau
   git switch main; git pull
   git switch -c thu-secret
   # thêm dòng token giả vào frontend/src/main.ts
   git commit -am "Thử lộ secret"; git push -u origin thu-secret
   ```
   Mở PR `thu-secret` → `main`, thấy `secrets` đỏ, rồi bấm **Close pull request** (không merge) và **Delete branch**. Trên máy: `git switch thu-ci; git branch -D thu-secret`. Với token **thật** thì đóng PR chưa đủ: thu hồi token trước ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]).
4. Thử push thẳng: `git switch main`, sửa một dòng, `git commit -am x; git push`.

> [!success]- Kết quả mong đợi
> Mỗi lỗi làm đúng job trong bảng đỏ, nút merge bị khóa. Push thẳng bị từ chối với thông báo có `protected branch`. Sau đó `git reset --hard origin/main` trên máy để bỏ commit thử. PR `thu-secret` đã đóng, không có gì của nó vào `main`.

## Mốc 4: Image lên GHCR

Trên `thu-ci`, hai lỗi (biên dịch, migration) đã được revert ở Mốc 3, **không** revert thêm. Kiểm PR đang có 3 check xanh trên commit cuối, rồi merge PR. Lượt chạy trên `main` có thêm job `publish`, tạo bản image **mới** (SHA của commit merge).

> [!success]- Xong khi
> - Trang **Packages** của tài khoản có `ondo-shop/api` và `ondo-shop/web` với một tag **mới** `sha-` + SHA commit merge (tag của Mốc 1 vẫn còn bên cạnh).
> - Trang tóm tắt lượt chạy in hai digest `sha256:...`. **Chép hai digest này vào sổ vận hành.**

## Mốc 5: Kéo image về máy và chạy thử

Image mới trên GHCR mặc định **riêng tư**. Tạo **personal access token (classic)** chỉ quyền `read:packages` (dùng lại trên VPS ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]). Không sửa `compose.yaml` nào cả: ta gắn tên image lab cho image vừa kéo, rồi bảo Compose **không build**.

```powershell
# Máy cá nhân · PowerShell, đứng trong ondo-shop-mau
docker login ghcr.io -u TEN_GITHUB_CUA_BAN       # dán token khi được hỏi mật khẩu
$api = "ghcr.io/ten_github_cua_ban/ondo-shop/api@sha256:DIGEST_API"   # chữ thường
$web = "ghcr.io/ten_github_cua_ban/ondo-shop/web@sha256:DIGEST_WEB"
docker pull $api; docker pull $web
docker image inspect $api --format '{{index .Config.Labels "org.opencontainers.image.revision"}}'
docker tag $api ondo-shop-api:lab
docker tag $web ondo-shop-web:lab
```

Database của Lab 1 đã được tạo bằng chính các migration này, nên **không cần** `down -v`. Chạy migrate (phải báo không còn migration nào), rồi bật lại app:

```powershell
docker compose run --rm migrate
$LASTEXITCODE                       # phải là 0; khác 0 thì DỪNG, đọc log
docker compose up -d --no-build --force-recreate --wait api web proxy
curl.exe -s "http://localhost:8000/api/v1/product?pageSize=1"
```

> [!info] Repo của bạn đã từng tạo bảng bằng `EnsureCreated`?
> Migration sẽ cố tạo lại bảng đã có và lỗi `relation ... already exists` ([[Bài 8 - Database, migration và seed|Bài 8]] Quiz 1). Với dữ liệu lab, xóa hẳn và làm lại: `docker compose down -v`, rồi làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy#Dựng lại nhanh|Lab 1 "Dựng lại nhanh"]]. Image `ondo-shop-api:lab` lúc này là image vừa kéo từ GHCR; Compose chỉ build khi image chưa có, nên khối đó chạy đúng image của CI.

> [!success]- Kết quả mong đợi
> Label `revision` khớp SHA commit đã merge. Migrate thoát `0`, API trả `"success":true`, `http://localhost:8000` hiện giao diện và đăng nhập admin được. `docker compose images` cho thấy `api`, `web` dùng đúng image vừa kéo. Bạn vừa chạy **đúng image** mà VPS sẽ chạy, không build gì trên máy. Muốn quay lại image tự build: `docker compose build`.

> [!todo] Tiêu chí hoàn thành
> - [ ] Repo public, PR có 3 check; ba loại lỗi cố tình đều bị chặn; push thẳng bị từ chối.
> - [ ] Merge vào `main` tự sinh hai image trên GHCR, có digest trong sổ vận hành.
> - [ ] Kéo image theo digest về máy và chạy được, label khớp commit.
> - [ ] Token GHCR chỉ có `read:packages`, không nằm trong Git.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** repo có CI trên PR, cổng chặn merge, image lên GHCR theo digest.
> - **Giải thích được:** vì sao commit lộ secret đã revert mà job `secrets` vẫn đỏ mãi trên PR đó.
> - **Làm được:** kéo image theo digest về máy, chạy được, nhãn `revision` khớp SHA commit.
> - **Sửa được:** mỗi lỗi cố tình ở Mốc 3: đọc log job đỏ, chỉ ra dòng lỗi, sửa cho xanh.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** làm xong phần tự đánh giá A–F cuối trang [[Diễn tập sự cố và tự đánh giá - Chặng 3|Diễn tập Chặng 3]].

## Liên quan
- Bài học: [[Bài 9 - CI-CD là gì và vì sao cần]] · [[Bài 10 - CI với GitHub Actions và GHCR]]
- Tiếp theo: [[Diễn tập sự cố và tự đánh giá - Chặng 3]] (ngay sau lab này, trước khi thuê VPS), rồi [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- [[00 - Mục lục]]
