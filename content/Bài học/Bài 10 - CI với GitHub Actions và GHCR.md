---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 10: CI với GitHub Actions và GHCR

> [!abstract] Mục tiêu bài
> Viết [[Workflow GitHub Actions|workflow]] CI cho Ondo-Shop: backend build + test (có PostgreSQL thật), frontend lint + build, quét secret. Khi merge vào `main`, CI **đóng gói hai image** (`api` và `web`) và đẩy lên **GHCR** ([[Registry]]), ghi lại **[[Tag và digest|digest]]**. Từ đây về sau, VPS **chỉ kéo image về**, không bao giờ nhận file chép tay.
> **Thời gian:** khoảng 100 phút · **Cần:** [[Bài 9 - CI-CD là gì và vì sao cần|Bài 9]], repo Ondo-Shop trên GitHub

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Ba nhóm việc của CI là gì?
> 2. Vì sao "pull main trước khi merge" chưa đủ?
> 3. "Build một lần, deploy nhiều nơi" nghĩa là gì?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Cú pháp và hành vi GHCR theo [GitHub Docs](https://docs.github.com/en/actions) được dẫn link; workflow **chưa chạy** trên repo Ondo-Shop lúc soạn. Phiên bản action (`@v4`, `@v6`...) đổi theo thời gian: kiểm tra trang của action trước khi dùng.

## Vấn đề mở đầu

Bạn đã biết CI cần làm gì. Câu hỏi còn lại: **máy nào** chạy, **khi nào** chạy, **với quyền gì**, làm sao để CI đỏ thật sự **chặn** được merge, và sản phẩm của CI **đi đâu** để VPS lấy về mà không ai phải `scp` file nào.

---

## Phần 1. Bốn khái niệm của GitHub Actions

| Khái niệm | Là gì | Ondo-Shop |
|---|---|---|
| **Event** (`on`) | Sự kiện kích hoạt | `pull_request` vào `main`, `push` lên `main` |
| **Job** | Nhóm bước chạy trên **một** runner; các job mặc định chạy song song | `backend`, `frontend`, `secrets`, `publish` |
| **Step** | Một lệnh (`run`) hoặc một action (`uses`) | `dotnet test`, `actions/checkout` |
| **Runner** | Máy ảo chạy job; GitHub-hosted là máy **mới** mỗi lần | `ubuntu-latest` |

**[Chính thức]** ([Understanding GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions))

Vì runner là máy mới mỗi lần, **không** có gì từ lần trước, trừ những gì bạn cache hoặc upload thành artifact. Job phụ thuộc nhau bằng `needs:`.

## Phần 2. Frontend cũng thành một image

Để VPS không phải nhận thư mục `dist/`, frontend được đóng gói thành image `web`: một Nginx nhỏ chỉ phục vụ file tĩnh **[Đề xuất]**. Bộ `deploy-playbook` của bạn cũng làm vậy.

`frontend/Dockerfile`:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build                 # VITE_API_ORIGIN rỗng → gọi /api cùng origin

FROM nginx:1.27-alpine AS final
COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
```

`frontend/deploy/web.conf`:

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;

    location /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;   # SPA fallback cho React Router
        add_header Cache-Control "no-cache";
    }
}
```

- Đây là [[Multi-stage build]] giống [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]]: Node chỉ có ở giai đoạn build, image cuối chỉ có Nginx + file tĩnh.
- Thêm `frontend/.dockerignore` loại `node_modules`, `dist`, `.env*`.
- `web` **không** gọi API. Nginx trên host chia đường: `/api`, `/hubs` → API; còn lại → `web` ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]).
- Phiên bản Node và Nginx trong ví dụ là mốc gợi ý; dùng đúng phiên bản dự án của bạn.

## Phần 3. Registry, tag và digest

**[[Registry]]** là kho chứa image, giống NuGet/npm nhưng cho image. GitHub Container Registry (GHCR) có địa chỉ `ghcr.io/OWNER/TEN-IMAGE`.

| Cách gọi image | Ví dụ | Đặc điểm |
|---|---|---|
| **Tag** | `ghcr.io/owner/ondo-shop-api:a1b2c3d…` | Tên dễ đọc, **có thể bị đẩy đè** |
| **Digest** | `ghcr.io/owner/ondo-shop-api@sha256:9f…` | Mã băm nội dung, **không đổi** |

Tag `latest` không có nghĩa "mới nhất", chỉ là tag mặc định. VPS chạy image theo **digest**: thứ CI đã test chính xác là thứ VPS chạy **[Chính thức]** ([docker pull: by digest](https://docs.docker.com/reference/cli/docker/image/pull/#pull-an-image-by-digest-immutable-identifier)).

## Phần 4. Workflow CI cho Ondo-Shop

`.github/workflows/ci.yml`:

```yaml
name: ci

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read            # quyền tối thiểu mặc định cho mọi job

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true  # PR push liên tục thì hủy lần chạy cũ

jobs:
  backend:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: pgvector/pgvector:pg17
        env:
          POSTGRES_PASSWORD: ci_only
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s --health-retries 20
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          global-json-file: global.json      # hoặc dotnet-version: '10.0.x'
          cache: true
          cache-dependency-path: '**/packages.lock.json'
      - run: dotnet restore System/MySystem.slnx --locked-mode
      - run: dotnet build System/MySystem.slnx -c Release --no-restore
      - run: dotnet test System/MySystem.slnx -c Release --no-build
        env:
          ConnectionStrings__PostgresSql: Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=ci_only
      - run: dotnet ef migrations has-pending-model-changes --project System/src/MySystem.Repository --startup-project System/src/MySystem.API
      - run: dotnet list System/MySystem.slnx package --vulnerable --include-transitive

  frontend:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: frontend/.nvmrc
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npm run build
      - run: "! grep -rq 'localhost:5000' dist/assets"   # chặn bundle còn localhost

  secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gitleaks/gitleaks-action@v2
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

  publish:
    needs: [backend, frontend, secrets]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                       # chỉ job này được đẩy image
    outputs:                                # Bài 12 dùng hai digest này để deploy
      api_digest: ${{ steps.api.outputs.digest }}
      web_digest: ${{ steps.web.outputs.digest }}
    env:
      PREFIX: ghcr.io/${{ github.repository_owner }}/ondo-shop
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/setup-buildx-action@v3
      - id: api
        uses: docker/build-push-action@v6
        with:
          context: .
          file: deploy/Dockerfile
          push: true
          tags: ${{ env.PREFIX }}-api:${{ github.sha }}
          labels: org.opencontainers.image.revision=${{ github.sha }}
          cache-from: type=gha,scope=api
          cache-to: type=gha,mode=max,scope=api
      - id: web
        uses: docker/build-push-action@v6
        with:
          context: frontend
          file: frontend/Dockerfile
          push: true
          tags: ${{ env.PREFIX }}-web:${{ github.sha }}
          labels: org.opencontainers.image.revision=${{ github.sha }}
          cache-from: type=gha,scope=web
          cache-to: type=gha,mode=max,scope=web
      - run: |
          echo "api digest = ${{ steps.api.outputs.digest }}" >> "$GITHUB_STEP_SUMMARY"
          echo "web digest = ${{ steps.web.outputs.digest }}" >> "$GITHUB_STEP_SUMMARY"
```

| Khối | Vì sao |
|---|---|
| `permissions: contents: read` ở đầu | `GITHUB_TOKEN` chỉ đọc repo; job nào cần hơn thì xin riêng **[Chính thức]** ([Controlling permissions for GITHUB_TOKEN](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/controlling-permissions-for-github_token)) |
| `services: postgres` | Integration test chạy với **PostgreSQL thật** (cùng image production), xóa khi job xong |
| `--locked-mode`, `npm ci` | Cài **đúng** phiên bản trong lockfile; lockfile lệch là lỗi, không tự "sửa" |
| `has-pending-model-changes` | Bắt drift schema ([[Bài 8 - Database, migration và seed#Phần 4. Drift: build xanh chưa chắc schema khớp|Bài 8]]) |
| `grep localhost` | Biến bài học [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]] thành **cổng kiểm tra** tự động |
| `publish` chỉ khi `push` lên `main` | PR chỉ kiểm tra; image chỉ sinh ra từ code **đã merge** |
| `needs` ở `publish` | Không có image nào lên registry nếu một kiểm tra đỏ |
| `packages: write` chỉ ở `publish` | Đẩy GHCR bằng `GITHUB_TOKEN`, không cần token cá nhân **[Chính thức]** ([Publishing Docker images](https://docs.github.com/en/actions/use-cases-and-examples/publishing-packages/publishing-docker-images)) |
| `outputs` `api_digest`, `web_digest` | Job deploy ở [[Bài 12 - CD tự động qua SSH\|Bài 12]] nhận đúng hai digest vừa đẩy |
| Label `revision` | Sau này kiểm tra container đang chạy đúng commit nào ([[Bài 12 - CD tự động qua SSH|Bài 12]]) |
| `GITHUB_STEP_SUMMARY` | Digest hiện ngay trên trang kết quả workflow, để bạn chép dùng ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]] |

> [!info] Cần chuẩn bị trong repo
> `global.json` (khóa phiên bản SDK), `packages.lock.json` (bật `RestorePackagesWithLockFile` trong `Directory.Build.props`), `frontend/.nvmrc`, script `lint` trong `package.json`, và hai Dockerfile. Thiếu cái nào thì sửa workflow theo repo thật, đừng xóa bước kiểm tra cho xanh.

> [!tip] Tên image phải chữ thường
> GHCR yêu cầu tên owner và image viết thường. Nếu tên tài khoản GitHub có chữ hoa, đổi `github.repository_owner` thành chuỗi chữ thường cố định.

## Phần 5. Đặt cổng: branch protection

CI đỏ mà vẫn merge được thì CI chỉ là trang trí. Vào **Settings → Branches** (hoặc **Rules → Rulesets**) cho `main`:

- Bắt buộc qua pull request.
- **Require status checks to pass**: chọn `backend`, `frontend`, `secrets`.
- Yêu cầu nhánh cập nhật với `main` trước khi merge.
- Không cho force push, không cho xóa nhánh.

**[Chính thức]** ([About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

`publish` không nằm trong danh sách bắt buộc vì nó không chạy trên PR.

## Phần 6. Secret và PR từ fork

- Secret khai báo ở **Settings → Secrets and variables → Actions**, đọc bằng `${{ secrets.TEN }}`. GitHub che giá trị trong log, nhưng **đừng** `echo` hay ghi ra file artifact.
- Workflow `pull_request` từ **fork** không nhận secret và `GITHUB_TOKEN` chỉ đọc **[Chính thức]** ([Using secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)). Đó là lý do CI của PR **không** đẩy image.
- Không dùng `pull_request_target` để "lấy được secret cho PR fork" khi chưa hiểu rủi ro: nó chạy với quyền của repo gốc.
- Ghim action bên thứ ba theo **commit SHA** khi muốn chặt hơn: tag `@v2` có thể bị dời.

## Phần 7. Workflow dùng lại (`workflow_call`)

Khi có nhiều repo (hoặc nhiều app) cùng cách build image, tách thành workflow dùng lại:

```yaml
# .github/workflows/build-image.yaml
on:
  workflow_call:
    inputs:
      dockerfile: { type: string, required: true }
      image-name: { type: string, required: true }
    outputs:
      digest:
        value: ${{ jobs.build.outputs.digest }}
```

```yaml
# .github/workflows/main.yaml
jobs:
  api-image:
    uses: ./.github/workflows/build-image.yaml
    with:
      dockerfile: deploy/Dockerfile
      image-name: ondo-shop-api
    secrets: inherit
```

Job gọi workflow dùng lại **không** được có `runs-on`, `steps` hay `environment` của riêng nó **[Chính thức]** ([Reusing workflows](https://docs.github.com/en/actions/sharing-automations/reusing-workflows)). Bộ `workflow-framework` trong [[Nguồn đã kiểm chứng#Tài liệu gốc|tài liệu gốc]] của bạn đi theo kiểu này.

## Tóm tắt nhớ nhanh

- Event → job (song song, runner mới) → step. Phụ thuộc bằng `needs`.
- `permissions: contents: read` mặc định; `packages: write` chỉ ở job đẩy image.
- Test với PostgreSQL thật qua `services`, cùng image production.
- Frontend là image `web` (Nginx + `dist`), backend là image `api`.
- Chỉ code đã merge mới thành image; image gọi bằng **digest**.
- Branch protection mới làm CI đỏ chặn được merge.
- PR từ fork không có secret; CI của PR không đẩy image.

## Nguồn chính nên đọc
- [Understanding GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions) rồi [Workflow syntax](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions) (tra khi gặp khóa lạ).
- [Working with the Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: job đỏ thì mở log, tìm **dòng lỗi đầu tiên** (không phải dòng cuối), xem nó nằm ở step nào. So tên step đó với file `.github/workflows/ci.yml`.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Job `backend` và `frontend` không có `needs`. Chúng chạy thế nào?
> - A. Tuần tự theo thứ tự viết trong file
> - B. Song song trên hai runner khác nhau
> - C. Trên cùng một runner, dùng chung thư mục
> - D. Chỉ job đầu tiên chạy, job sau bị bỏ qua
>
> > [!success]- Đáp án: B
> > Job mặc định song song, mỗi job một runner mới. Muốn tuần tự dùng `needs`.

> [!question] 2. CI đỏ nhưng thành viên vẫn bấm merge được. Thiếu gì?
> - A. Thiếu `permissions: contents: write`
> - B. Thiếu `cancel-in-progress: true`
> - C. Thiếu branch protection bắt buộc status check
> - D. Thiếu secret `GITHUB_TOKEN` trong repo
>
> > [!success]- Đáp án: C
> > Workflow chỉ báo kết quả. Rule trên nhánh `main` mới biến kết quả thành cổng chặn.

> [!question] 3. Vì sao VPS nên chạy image theo digest thay vì tag `:main`?
> - A. Digest gắn với đúng nội dung đã được kiểm tra
> - B. Digest giúp image tải về nhanh hơn nhiều
> - C. Tag không dùng được với GitHub Container Registry
> - D. Tag làm container tốn nhiều RAM hơn khi chạy
>
> > [!success]- Đáp án: A
> > Tag có thể bị đẩy đè; digest là mã băm nội dung, không đổi.

> [!question] 4. Một PR từ fork chạy workflow này. Job `publish` có đẩy image lên GHCR không?
> - A. Có, giống như PR từ nhánh trong repo
> - B. Có, nhưng chỉ đẩy image `web` lên
> - C. Có, nếu mọi job kiểm tra đều xanh
> - D. Không, `publish` chỉ chạy khi push lên `main`
>
> > [!success]- Đáp án: D
> > Điều kiện `if` chỉ cho phép sau merge. Ngoài ra PR từ fork cũng không có quyền ghi package.

> [!question] 5. Vì sao frontend được đóng gói thành image `web` thay vì chép thư mục `dist/` lên VPS?
> - A. Vì Nginx trên host không đọc được file tĩnh
> - B. Để VPS chỉ kéo image, không nhận file chép tay
> - C. Vì Vite chỉ build được bên trong container
> - D. Vì React bắt buộc phải chạy bằng Node trên VPS
>
> > [!success]- Đáp án: B
> > Frontend đi cùng đường với API: CI build, GHCR lưu, VPS pull theo digest, rollback bằng digest cũ.

## Thực hành

Phần thực hành chính là [[Lab 2 - CI đầu tiên và image trên GHCR]]. Bài tập nhỏ dưới đây giúp quen với tag và digest trước.

### Bài tập 1: Tag và digest
Trên máy: `docker pull nginx:alpine`, rồi `docker image inspect nginx:alpine --format '{{index .RepoDigests 0}}'`. Chạy `docker run --rm nginx@sha256:...` bằng digest vừa lấy.

### Bài tập 2: Image `web` trên máy
Tạo `frontend/Dockerfile` và `web.conf` (Phần 2). Chạy:

```powershell
docker build -t ondo-shop-web:local frontend
docker run --rm -p 127.0.0.1:8081:80 ondo-shop-web:local
```

Mở `http://127.0.0.1:8081/route-bat-ky`.

> [!success]- Kết quả mong đợi
> Giao diện React hiện ra (danh sách sản phẩm lỗi vì chưa có API là bình thường). Bỏ dòng `try_files` rồi build lại: route con trả 404.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được từng job và vì sao `publish` cần `needs` + `if`.
> - [ ] Image `web` build được trên máy và phục vụ đúng route con.
> - [ ] Phân biệt tag và digest bằng ví dụ đẩy đè.

## Liên quan
- Bài trước: [[Bài 9 - CI-CD là gì và vì sao cần]] · Thực hành: [[Lab 2 - CI đầu tiên và image trên GHCR]] · Tiếp theo: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- Khái niệm: [[Workflow GitHub Actions]] · [[Runner]] · [[Continuous Integration]] · [[Registry]] · [[Tag và digest]]
- [[00 - Mục lục]]
