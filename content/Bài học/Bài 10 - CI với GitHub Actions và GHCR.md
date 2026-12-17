---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 10: CI với GitHub Actions và GHCR

> [!abstract] Mục tiêu bài
> Đọc và chạy [[Workflow GitHub Actions|workflow]] CI của dự án mẫu: backend build + test (có PostgreSQL thật), frontend lint + build, quét secret. Khi merge vào `main`, CI **đóng gói hai image** (`api` và `web`) và đẩy lên **GHCR** ([[Registry]]), ghi lại **[[Tag và digest|digest]]**. Từ đây về sau, VPS **chỉ kéo image về**, không bao giờ nhận file chép tay.
> **Thời gian:** khoảng 100 phút · **Cần:** [[Bài 9 - CI-CD là gì và vì sao cần|Bài 9]], [[Git tối thiểu cho khóa này]], tài khoản GitHub

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Ba nhóm việc của CI là gì?
> 2. Vì sao "pull main trước khi merge" chưa đủ?
> 3. "Build một lần, deploy nhiều nơi" nghĩa là gì?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Workflow trong bài là file `.github/workflows/ci.yml` của dự án mẫu. Các lệnh bên trong (`dotnet tool restore`, `restore --locked-mode`, `build`, `has-pending-model-changes`, 12 test với PostgreSQL thật, `npm run lint`, `npm run build`, build hai image) đã chạy thật trên máy; cú pháp workflow theo [GitHub Docs](https://docs.github.com/en/actions). Phiên bản action (`@v7`...) đổi theo thời gian: lần đầu chạy mà báo không tìm thấy phiên bản, mở trang của action đó trên GitHub xem bản mới nhất.

## Vấn đề mở đầu

Bạn đã biết CI cần làm gì. Câu hỏi còn lại: **máy nào** chạy, **khi nào** chạy, **với quyền gì**, làm sao để CI đỏ thật sự **chặn** được merge, và sản phẩm của CI **đi đâu** để VPS lấy về mà không ai phải `scp` file nào.

---

## Phần 1. Bốn khái niệm của GitHub Actions

| Khái niệm | Là gì | Ondo-Shop |
|---|---|---|
| **Event** (`on`) | Sự kiện kích hoạt | `pull_request` vào `main`, `push` lên `main` |
| **Job** | Nhóm bước chạy trên **một** runner; các job mặc định chạy song song | `backend`, `frontend`, `secrets`, `publish` |
| **Step** | Một lệnh (`run`) hoặc một action (`uses`) | `dotnet test`, `actions/checkout` |
| **Runner** | Máy ảo chạy job; GitHub-hosted là máy **mới** mỗi lần | `ubuntu-24.04` (dự án mẫu ghim bản; `ubuntu-latest` tự đổi sang bản mới theo thời gian) |

**[Chính thức]** ([Understanding GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions))

Vì runner là máy mới mỗi lần, **không** có gì từ lần trước, trừ những gì bạn cache hoặc upload thành artifact. Job phụ thuộc nhau bằng `needs:`.

## Phần 2. Frontend cũng thành một image

Để VPS không phải nhận thư mục `dist/`, frontend được đóng gói thành image `web`: một Nginx nhỏ chỉ phục vụ file tĩnh **[Đề xuất]**. Bạn đã build nó ở [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]] (`ondo-shop-web:lab`).

`frontend/Dockerfile` của dự án mẫu:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Rỗng = gọi API cùng tên miền (/api/...). Giá trị này bị nhúng vào JavaScript lúc build.
ARG VITE_API_ORIGIN=""
ENV VITE_API_ORIGIN=$VITE_API_ORIGIN
RUN npm run build

FROM nginx:1.30-alpine AS final
COPY web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
```

`frontend/web.conf` (đây là bản đầy đủ, dùng đúng bản này):

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;

    # File trong /assets có mã băm trong tên (index-3f9a.js): nội dung đổi thì tên đổi,
    # nên cho trình duyệt giữ 1 năm mà không cần hỏi lại.
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # index.html không được giữ lâu: deploy bản mới thì khách phải nhận index.html mới.
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;   # SPA: đường dẫn lạ vẫn trả index.html
    }
}
```

- Đây là [[Multi-stage build]] giống [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]]: Node chỉ có ở giai đoạn build, image cuối chỉ có Nginx + file tĩnh.
- `frontend/.dockerignore` loại `node_modules`, `dist`, `.env*`.
- `web` **không** gọi API và **không** chia đường. [[Nginx]] trên VPS chia: `/api`, `/health` → API; còn lại → `web` ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]). Vậy có **hai** Nginx: một trên VPS (cổng 80/443, HTTPS, chia đường), một trong image `web` (cổng 80 nội bộ, trả file).
- **SPA** (single-page app): cả website là một file `index.html` + JavaScript; JavaScript tự đổi nội dung theo đường dẫn. Vì vậy đường dẫn lạ như `/san-pham/5` cũng phải trả `index.html` (dòng `try_files ... /index.html`).
- Dự án của bạn dùng `pnpm` hoặc `yarn`: đổi `npm ci` thành `pnpm install --frozen-lockfile` hoặc `yarn install --immutable`, và chép đúng file khóa (`pnpm-lock.yaml`, `yarn.lock`).

## Phần 3. Registry, tag và digest

**[[Registry]]** là kho chứa image, giống NuGet/npm nhưng cho image. GitHub Container Registry (GHCR) có địa chỉ `ghcr.io/OWNER/TEN-IMAGE`.

| Cách gọi image | Ví dụ | Đặc điểm |
|---|---|---|
| **Tag** | `ghcr.io/owner/ondo-shop/api:sha-a1b2c3d…` | Tên dễ đọc, **có thể bị đẩy đè** |
| **Digest** | `ghcr.io/owner/ondo-shop/api@sha256:9f…` | Mã băm nội dung, **không đổi** |

Tag `latest` không có nghĩa "mới nhất", chỉ là tag mặc định. VPS chạy image theo **digest**: thứ CI đã test chính xác là thứ VPS chạy **[Chính thức]** ([docker pull: by digest](https://docs.docker.com/reference/cli/docker/image/pull/#pull-an-image-by-digest-immutable-identifier)).

Một commit có thể sinh **nhiều** digest. Build lại cùng mã nguồn ra một image khác: trên máy, hai lần `docker build --no-cache` cùng một thư mục cho hai ID khác nhau (`4960707a…` và `cc3fc585…`) [Đã chạy 17/12/2026]. Workflow của khóa cố ý làm vậy mỗi tháng: lượt `schedule` ngày 1 build lại commit đang có trên `main` để lấy base image đã vá lỗi bảo mật ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]). Cùng SHA, digest mới, và lượt đó cũng phải qua bước duyệt deploy như mọi lần. Vì thế SHA cho biết **code nào**; chỉ digest cho biết **chính xác thứ gì** đang chạy.

## Phần 4. Workflow CI của dự án mẫu

`.github/workflows/ci.yml`, phần CI (job `deploy-production` ở cuối file để dành cho [[Bài 12 - CD tự động qua SSH|Bài 12]]):

```yaml
# CI/CD của Ondo-Shop mẫu (Bài 10, 12; Lab 2, 4).
# PR: kiểm tra backend, frontend, bí mật. Merge vào main: thêm đóng gói 2 image lên GHCR.
# Deploy production chỉ chạy khi bạn đặt biến repo DEPLOY_ENABLED=true (Lab 4).

name: ci

on:
  pull_request:
  push:
    branches: [main]
  schedule:
    - cron: "17 3 1 * *"    # 03:17 UTC ngày 1 hằng tháng: build lại để lấy base image đã vá (Bài 15)
  workflow_dispatch:

concurrency:
  group: ci-${{ github.ref }}
  # PR: lượt mới hủy lượt cũ cho đỡ tốn phút chạy.
  # main: KHÔNG hủy, vì lượt cũ có thể đang deploy giữa chừng (đang migration).
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

permissions:
  contents: read

jobs:
  backend:
    runs-on: ubuntu-24.04
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: ondo_test
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -h 127.0.0.1 -U postgres"
          --health-interval 5s --health-timeout 3s --health-retries 20
    env:
      # Job chạy thẳng trên máy runner (không nằm trong container), còn service postgres được publish
      # cổng 5432 ra runner. Vì vậy ở ĐÂY "localhost" đúng là nơi có database.
      TEST_DB_CONNECTION: Host=localhost;Port=5432;Database=ondo_test;Username=postgres;Password=postgres
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-dotnet@v6
        with:
          global-json-file: global.json
      - name: Cài công cụ dotnet-ef (khai báo trong dotnet-tools.json)
        run: dotnet tool restore
      - name: Restore đúng phiên bản đã khóa
        run: dotnet restore System/MySystem.slnx --locked-mode
      - run: dotnet build System/MySystem.slnx -c Release --no-restore
      - name: Model và migration phải khớp (không có thay đổi chưa tạo migration)
        run: dotnet ef migrations has-pending-model-changes --project System/src/MySystem.API --configuration Release --no-build
      - name: Test (đơn vị + tích hợp với PostgreSQL thật)
        run: dotnet test --solution System/MySystem.slnx -c Release --no-build

  frontend:
    runs-on: ubuntu-24.04
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: frontend/.nvmrc
          cache: npm
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npm run build

  secrets:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0          # quét cả lịch sử commit, không chỉ bản mới nhất
      - uses: gitleaks/gitleaks-action@v3
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          # Repo thuộc một ORGANIZATION thì action này cần license miễn phí:
          # GITLEAKS_LICENSE: ${{ secrets.GITLEAKS_LICENSE }}

  publish:
    needs: [backend, frontend, secrets]
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-24.04
    permissions:
      contents: read
      packages: write
    outputs:
      api_digest: ${{ steps.api.outputs.digest }}
      web_digest: ${{ steps.web.outputs.digest }}
    steps:
      - uses: actions/checkout@v7
      - name: Tên image (GHCR bắt buộc chữ thường)
        run: echo "PREFIX=ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/ondo-shop" >> "$GITHUB_ENV"
      - uses: docker/setup-buildx-action@v4
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: api
        uses: docker/build-push-action@v7
        with:
          context: .
          file: deploy/Dockerfile
          pull: true
          push: true
          tags: ${{ env.PREFIX }}/api:sha-${{ github.sha }}
          labels: org.opencontainers.image.revision=${{ github.sha }}
          cache-from: type=gha,scope=api
          cache-to: type=gha,mode=max,scope=api
      - id: web
        uses: docker/build-push-action@v7
        with:
          context: frontend
          pull: true
          push: true
          tags: ${{ env.PREFIX }}/web:sha-${{ github.sha }}
          labels: org.opencontainers.image.revision=${{ github.sha }}
          cache-from: type=gha,scope=web
          cache-to: type=gha,mode=max,scope=web
      - name: Ghi digest vào trang tóm tắt của lượt chạy
        run: |
          {
            echo "### Image đã đẩy lên GHCR"
            echo "- api: \`$PREFIX/api@${{ steps.api.outputs.digest }}\`"
            echo "- web: \`$PREFIX/web@${{ steps.web.outputs.digest }}\`"
          } >> "$GITHUB_STEP_SUMMARY"
```

| Khối | Vì sao |
|---|---|
| `on: pull_request`, `push` lên `main` | Mỗi PR được kiểm; mỗi lần merge vào `main` thì kiểm lại rồi đóng gói |
| `schedule` hằng tháng | Build lại để image nhận bản vá mới của base image, kể cả khi code không đổi ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]]) |
| `concurrency` có điều kiện | PR: lượt mới hủy lượt cũ cho đỡ tốn. `main`: **không** hủy, vì lượt cũ có thể đang deploy giữa chừng (đang migration). Đặt `cancel-in-progress: true` cho mọi thứ là một lỗi hay gặp |
| `permissions: contents: read` ở đầu | `GITHUB_TOKEN` chỉ đọc repo; job nào cần hơn thì xin riêng **[Chính thức]** ([Controlling permissions for GITHUB_TOKEN](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/controlling-permissions-for-github_token)) |
| `services: postgres` | Integration test chạy với **PostgreSQL thật** (cùng image production), xóa khi job xong |
| `Host=localhost` trong `TEST_DB_CONNECTION` | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]] dặn không dùng `localhost` để gọi DB **từ trong container**. Ở đây job chạy thẳng trên máy runner (không trong container), còn service postgres publish cổng 5432 ra runner: `localhost` đúng là nơi có database |
| `dotnet tool restore` | Runner mới tinh không có `dotnet-ef`. Lệnh này cài đúng phiên bản ghi trong `dotnet-tools.json`; thiếu bước này thì bước `dotnet ef` báo không tìm thấy lệnh |
| `--locked-mode`, `npm ci` | Cài **đúng** phiên bản trong lockfile; lockfile lệch là lỗi, không tự "sửa" |
| `has-pending-model-changes` | Bắt quên migration ([[Bài 8 - Database, migration và seed#Phần 4. Drift: build xanh chưa chắc schema khớp\|Bài 8]]); mã 1 làm job đỏ |
| `npm run lint` | Ở dự án mẫu là `tsc --noEmit`: kiểm kiểu TypeScript, không sinh file |
| `fetch-depth: 0` | Lấy cả lịch sử commit để gitleaks quét mọi commit cũ, không chỉ bản mới nhất |
| `publish` chỉ khi không phải PR và ở `main` | PR chỉ kiểm tra; image chỉ sinh ra từ code **đã merge** |
| `needs` ở `publish` | Không có image nào lên registry nếu một kiểm tra đỏ |
| `packages: write` chỉ ở `publish` | Đẩy GHCR bằng `GITHUB_TOKEN`, không cần token cá nhân **[Chính thức]** ([Publishing Docker images](https://docs.github.com/en/actions/use-cases-and-examples/publishing-packages/publishing-docker-images)) |
| `PREFIX` với `${GITHUB_REPOSITORY_OWNER,,}` | GHCR bắt buộc tên chữ thường. `,,` là cú pháp Bash đổi chuỗi thành chữ thường: tài khoản `NguyenVanA` thành `ghcr.io/nguyenvana/ondo-shop` |
| `pull: true` | Luôn kéo base image mới nhất khi build, để nhận bản vá |
| `cache-from/to: type=gha` | Lưu các lớp image vào bộ nhớ đệm của GitHub Actions; lần sau chỉ build lại lớp đổi |
| `outputs` `api_digest`, `web_digest` | Job deploy ở [[Bài 12 - CD tự động qua SSH\|Bài 12]] nhận đúng hai digest vừa đẩy |
| Label `revision` | Sau này kiểm tra container đang chạy đúng commit nào |
| `GITHUB_STEP_SUMMARY` | Một file đặc biệt: ghi gì vào đó thì hiện trên trang kết quả của lượt chạy. Digest hiện ngay ở đó để bạn chép dùng ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] |

> [!info] Các file chuẩn bị trong repo (dự án mẫu có sẵn, dự án của bạn thì tạo thế này)
> | File | Để làm gì | Tạo bằng |
> |---|---|---|
> | `global.json` | Khóa phiên bản .NET SDK | `dotnet new globaljson --sdk-version 10.0.100 --roll-forward latestFeature` |
> | `dotnet-tools.json` | Khai báo công cụ `dotnet-ef` | `dotnet new tool-manifest` rồi `dotnet tool install dotnet-ef` |
> | `packages.lock.json` | Khóa phiên bản NuGet | Thêm `<RestorePackagesWithLockFile>true</RestorePackagesWithLockFile>` vào `<PropertyGroup>` của mỗi `.csproj`, chạy `dotnet restore`, commit file sinh ra |
> | `frontend/.nvmrc` | Phiên bản Node | Một dòng: `22` |
> | `frontend/package-lock.json` | Khóa phiên bản npm | `npm install` một lần rồi commit |
> | Script `lint` trong `package.json` | Kiểm tra code frontend | `"lint": "tsc --noEmit"` (hoặc ESLint nếu dự án có) |
>
> Thiếu cái nào thì tạo cái đó, đừng xóa bước kiểm tra cho xanh.

> [!warning] Repo thuộc một organization: gitleaks cần license
> `gitleaks-action` miễn phí cho repo của **tài khoản cá nhân**. Repo nằm trong một **organization** thì job `secrets` đỏ với thông báo thiếu `GITLEAKS_LICENSE`. Xin license miễn phí ở [gitleaks.io](https://gitleaks.io), lưu thành secret `GITLEAKS_LICENSE`, rồi bỏ dấu `#` ở dòng tương ứng trong workflow.

### Image trên GHCR: riêng tư hay công khai?

Image mới đẩy lên GHCR mặc định **riêng tư**. Đổi thành công khai ở trang package → **Package settings → Change visibility**.

| | Riêng tư (mặc định, khóa này dùng) | Công khai |
|---|---|---|
| VPS kéo về | Cần token `read:packages` ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu\|Bài 6]]), token hết hạn phải thay | Không cần token |
| Ai tải được | Chỉ bạn và người được cấp quyền | Bất kỳ ai |
| Rủi ro | Quên gia hạn token thì deploy hỏng | Ai cũng đọc được mọi file trong image: code đã biên dịch (dịch ngược được), cấu hình; lỡ đóng gói bí mật thì lộ |

Image đúng cách không chứa bí mật (bí mật nằm ở `.env` trên VPS), nên công khai không phải thảm họa. Nhưng riêng tư là mặc định an toàn hơn, và việc quản lý token là kỹ năng bạn cần cho dự án thật.

## Phần 5. Đặt cổng: branch protection

CI đỏ mà vẫn merge được thì CI chỉ là trang trí. [[Branch protection]] là luật GitHub áp lên nhánh `main`.

> [!warning] Repo phải công khai (gói Free)
> Với gói GitHub Free, branch protection và ruleset chỉ có hiệu lực cho **repo công khai**. Repo riêng tư cần gói trả phí ([GitHub plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)). Dự án mẫu không có bí mật nào trong code, nên để repo **công khai** là hợp lý cho khóa này.

Vào **Settings → Rules → Rulesets → New branch ruleset** (hoặc **Settings → Branches** ở giao diện cũ), áp cho `main`:

- **Require a pull request before merging.**
- **Require status checks to pass**: thêm `backend`, `frontend`, `secrets`. Tên chỉ hiện trong danh sách chọn **sau khi** workflow đã chạy ít nhất một lần.
- Trong cùng mục đó, tích **Require branches to be up to date before merging**. Đây là dòng chặn đúng ví dụ `GetAll` của [[Bài 9 - CI-CD là gì và vì sao cần|Bài 9]]: CI của PR chạy trên "PR ghép với `main` **lúc đó**" và **không** tự chạy lại khi `main` đổi. 9h CI của PR B xanh; 10h A merge; thiếu dòng này thì 11h B vẫn merge được và `main` chỉ đỏ **sau** khi đã merge. Có dòng này, PR B hiện "This branch is out-of-date": bấm **Update branch**, CI chạy lại trên kết quả ghép mới, xanh mới merge được. Cái giá: mỗi lần `main` đổi, mọi PR đang mở phải cập nhật và chờ CI lại; với nhóm nhỏ như khóa này thì chấp nhận được.
- **Block force pushes**, **Restrict deletions**.
- **Bypass list để trống**. Bạn là chủ repo (admin); nếu ruleset cho admin vượt qua (hoặc ở giao diện cũ, không tích **Do not allow bypassing the above settings**) thì bạn vẫn push thẳng được lên `main` và tưởng cấu hình sai.

**[Chính thức]** ([About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets))

`publish` không nằm trong danh sách bắt buộc vì nó không chạy trên PR.

## Phần 6. Secret và PR từ fork

- Secret khai báo ở **Settings → Secrets and variables → Actions**, đọc bằng `${{ secrets.TEN }}`. GitHub che giá trị trong log, nhưng **đừng** `echo` hay ghi ra file artifact.
- Workflow `pull_request` từ **fork** không nhận secret và `GITHUB_TOKEN` chỉ đọc **[Chính thức]** ([Using secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)). Đó là lý do CI của PR **không** đẩy image.
- Không dùng `pull_request_target` để "lấy được secret cho PR fork" khi chưa hiểu rủi ro: nó chạy với quyền của repo gốc.
- Ghim action bên thứ ba theo **commit SHA** khi muốn chặt hơn: tag `@v3` là một nhãn chủ action có thể dời sang code khác, còn SHA thì không. Ví dụ `uses: gitleaks/gitleaks-action@<40 ký tự SHA> # v3`. Dependabot (file `.github/dependabot.yml` của dự án mẫu) tự mở PR khi có bản mới.

## Phần 7. Đọc thêm: workflow dùng lại (`workflow_call`)

> [!note] Phần này không cần cho lab. Bỏ qua được nếu bạn mới làm quen GitHub Actions.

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

Job gọi workflow dùng lại **không** được có `runs-on`, `steps` hay `environment` của riêng nó **[Chính thức]** ([Reusing workflows](https://docs.github.com/en/actions/sharing-automations/reusing-workflows)).

## Tóm tắt nhớ nhanh

- Event → job (song song, runner mới) → step. Phụ thuộc bằng `needs`.
- `permissions: contents: read` mặc định; `packages: write` chỉ ở job đẩy image.
- Test với PostgreSQL thật qua `services`, cùng image production. Runner mới tinh: `dotnet tool restore` trước khi dùng `dotnet ef`.
- `concurrency` chỉ hủy lượt cũ của PR, không bao giờ hủy lượt trên `main`.
- Frontend là image `web` (Nginx + `dist`), backend là image `api`.
- Chỉ code đã merge mới thành image; image gọi bằng **digest**.
- Branch protection mới làm CI đỏ chặn được merge: repo công khai, không cho ai bypass.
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
> - D. Không, `publish` bỏ qua mọi lượt chạy của PR
>
> > [!success]- Đáp án: D
> > Điều kiện `if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'` loại **mọi** lượt `pull_request`, dù PR từ fork hay từ nhánh trong repo. Ngược lại, mọi lượt chạy **trên `main`** đều publish khi các job trước xanh: lượt push sau merge, lượt **theo lịch** đầu tháng (`schedule`, [[Bài 15 - Quan sát, bảo mật và xử lý sự cố#Build lại hằng tháng: vì sao và chuyện gì xảy ra|Bài 15]]) và lượt **chạy tay** (`workflow_dispatch`). Ngoài ra PR từ fork cũng không có quyền ghi package.

> [!question] 5. Job `backend` đỏ ở bước `dotnet ef migrations has-pending-model-changes` với lỗi "Could not execute because the specified command or file was not found". Thiếu gì?
> - A. Thiếu service `postgres` trong job
> - B. Thiếu bước `dotnet tool restore`
> - C. Thiếu quyền `packages: write`
> - D. Thiếu file `frontend/.nvmrc`
>
> > [!success]- Đáp án: B
> > `dotnet ef` là công cụ cài thêm, runner mới không có. `dotnet tool restore` cài nó theo `dotnet-tools.json`.

> [!question] 6. Bạn đặt `cancel-in-progress: true` cho cả workflow. Lượt chạy trên `main` của lần merge trước đang deploy thì một lượt mới trên `main` bắt đầu (merge tiếp, hoặc bấm Run workflow). Rủi ro?
> - A. Lượt thứ hai bị chặn vĩnh viễn
> - B. GHCR từ chối image thứ hai
> - C. Lượt đầu bị hủy khi đang deploy dở
> - D. Không rủi ro, chỉ tốn thêm phút chạy
>
> > [!success]- Đáp án: C
> > Lượt đầu có thể đang chạy migration hay thay container thì bị hủy ngang. Vì vậy dự án mẫu chỉ hủy với `pull_request`.

> [!question] 7. Vì sao frontend được đóng gói thành image `web` thay vì chép thư mục `dist/` lên VPS?
> - A. Vì Nginx trên host không đọc được file tĩnh
> - B. Để VPS chỉ kéo image, không nhận file chép tay
> - C. Vì Vite chỉ build được bên trong container
> - D. Vì frontend bắt buộc phải chạy bằng Node trên VPS
>
> > [!success]- Đáp án: B
> > Frontend đi cùng đường với API: CI build, GHCR lưu, VPS pull theo digest, rollback bằng digest cũ.

## Thực hành

Phần thực hành chính là [[Lab 2 - CI đầu tiên và image trên GHCR]]. Bài tập nhỏ dưới đây giúp quen với tag và digest trước.

### Bài tập 1: Tag và digest
Trên máy: `docker pull nginx:alpine`, rồi `docker image inspect nginx:alpine --format '{{index .RepoDigests 0}}'`. Chạy `docker run --rm nginx@sha256:...` bằng digest vừa lấy.

### Bài tập 2: Image `web` và SPA fallback
**Máy cá nhân · PowerShell**, lab đang chạy (image `ondo-shop-web:lab` đã build ở Lab 1):

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" http://127.0.0.1:8081/route-bat-ky
curl.exe -s -I http://127.0.0.1:8081/ | Select-String "Cache-Control"
```

> [!success]- Kết quả mong đợi
> `200` (Nginx trả `index.html` cho đường dẫn lạ) và `Cache-Control: no-cache`. Mở `http://127.0.0.1:8081` trên trình duyệt: giao diện hiện ra nhưng danh sách sản phẩm báo lỗi, vì cổng 8081 chỉ có `web`, không có ai chuyển `/api` vào API. Qua `http://localhost:8000` (proxy) thì đầy đủ.

### Bài tập 3: Chạy CI ở máy trước khi đẩy
Các bước của job `backend` và `frontend` chạy được trên máy bạn. Thư mục `ondo-shop-mau`, PowerShell:

```powershell
dotnet tool restore
dotnet restore System/MySystem.slnx --locked-mode
dotnet build System/MySystem.slnx -c Release --no-restore
dotnet ef migrations has-pending-model-changes --project System/src/MySystem.API --configuration Release --no-build
dotnet test --solution System/MySystem.slnx -c Release --no-build
cd frontend; npm ci; npm run lint; npm run build; cd ..
```

> [!success]- Kết quả mong đợi
> Mọi lệnh thoát mã 0. `dotnet test` chạy 9 test đơn vị; 3 test tích hợp **bỏ qua** vì máy bạn chưa đặt `TEST_DB_CONNECTION` (trên CI có service postgres nên cả 12 test chạy). Muốn chạy cả 12 ở máy: đặt `$env:TEST_DB_CONNECTION` trỏ tới một PostgreSQL thử.

### Bài tập 4: Cùng SHA, hai digest: bản nào đã được duyệt?
Ngày 1 đầu tháng, tab Actions có hai lượt chạy `ci` trên `main`, cùng commit `7f3a9c1`:

```text
#61  push      (merge PR #44, ngày 28)   api@sha256:1b2c…  web@sha256:8e4d…   deploy-production: Approved
#64  schedule  (build lại hằng tháng)    api@sha256:a90f…  web@sha256:c51b…   deploy-production: Waiting
```

Một đồng nghiệp hỏi: "Cùng commit mà, digest khác nhau là CI hỏng à? Production đang chạy cái nào?"

1. Vì sao cùng SHA mà mỗi image có hai digest?
2. Chỉ ra **hai** chỗ để biết chắc production đang chạy digest nào, một trên GitHub và một trên VPS.
3. Có nên duyệt lượt #64 không, và nhìn gì trước khi duyệt?

> [!success]- Đáp án
> 1. CI không hỏng. Lượt #64 build lại cùng code, trên base image mới hơn nếu có (ví dụ `aspnet:10.0` vừa có bản vá): image có nội dung khác thì digest khác. Kể cả base image không đổi, build lại vẫn có thể ra digest khác (Phần 3; với repo công khai còn có biên bản build gắn kèm, xem [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] Mốc 5). Đây là tình huống giả định để luyện đọc; digest trên repo của bạn sẽ khác.
> 2. Trên GitHub: tab **Deployments** → `production` → lần thành công gần nhất → mở **đúng** lượt chạy đó → trang tóm tắt có hai digest (ở đây là #61). Trên VPS: `/opt/ondo-shop/run/release.json`, hoặc dòng cuối của `deploy-history.log`, hoặc `docker compose config --images` trong thư mục chạy ([[Bài 12 - CD tự động qua SSH|Bài 12]]). Đừng lấy digest từ lượt chạy **mới nhất**: mới nhất chưa chắc là bản đã được duyệt.
> 3. Nên duyệt, vì đây chính là lý do lượt chạy hằng tháng tồn tại: đưa bản vá bảo mật lên production. Trước khi duyệt: CI của #64 xanh, phiếu ghi rõ "cùng code, base image mới" và không có migration; giờ phát hành vắng khách; biết bản quay lại là digest của #61.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được từng job và vì sao `publish` cần `needs` + `if`.
> - [ ] Image `web` phục vụ đúng route con; giải thích được vì sao cổng 8081 không có sản phẩm.
> - [ ] Chạy được các bước CI trên máy; biết vì sao cần `dotnet tool restore`.
> - [ ] Phân biệt tag và digest bằng ví dụ đẩy đè.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** event, job, step; `permissions`; PostgreSQL thật qua `services`; `concurrency`; image `api` và `web`; digest; branch protection; PR từ fork.
> - **Giải thích được:** vì sao job `publish` cần cả `needs` lẫn `if`, và tag khác digest thế nào khi có người đẩy đè.
> - **Làm được:** chạy các bước CI trên máy, gồm `dotnet tool restore` trước `dotnet ef`.
> - **Sửa được:** workflow có job publish thiếu `if:` và dùng tag `latest` (phần C tự đánh giá [[Diễn tập sự cố và tự đánh giá - Chặng 3|Diễn tập Chặng 3]]): tìm đủ hai lỗi, nói hậu quả.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** image `web` chạy thử phục vụ đúng route con, và giải thích được vì sao gọi cổng 8081 không có sản phẩm.

## Liên quan
- Bài trước: [[Bài 9 - CI-CD là gì và vì sao cần]] · Thực hành: [[Lab 2 - CI đầu tiên và image trên GHCR]] · Tiếp theo: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]]
- Khái niệm: [[Workflow GitHub Actions]] · [[Runner]] · [[Continuous Integration]] · [[Registry]] · [[Tag và digest]]
- [[00 - Mục lục]]
