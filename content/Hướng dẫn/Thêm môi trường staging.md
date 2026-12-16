---
tags: [devops]
loai: hướng dẫn
nguon_kiem_tra: 2026-12-16
---

# Thêm môi trường staging

> [!abstract] Khi nào dùng
> - Bạn đã xong [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] và muốn đi tiếp tới mô hình công ty nào cũng có: **staging + production**. Mục "Staging: có cần không?" ở [[Bài 12 - CD tự động qua SSH|Bài 12]] giải thích **vì sao**; trang này là **cách làm**.
> - Staging đặt trên **VPS riêng**, nên mọi script ở `deploy/vps/` dùng lại **nguyên văn**, không sửa dòng nào.
> - Không bắt buộc, và không đổi gì ở các lab. Dự án mẫu `ondo-shop-mau` **không** có sẵn job staging: bạn sửa `ci.yml` trong repo của bạn theo Phần 5.

> [!warning] Mức kiểm chứng của trang này
> - **[Đã chạy]** chỉ một việc: bản `ci.yml` có thêm staging ở Phần 5 qua được `actionlint` 1.7.12 (kiểm cú pháp YAML, biểu thức `${{ }}` và tham chiếu `needs.…`). Bản lỗi cố ý gõ sai tên job thì bị bắt.
> - **Chưa chạy trên GitHub và hai VPS thật.** `actionlint` không chứng minh pipeline chạy đúng thứ tự hay `if:` cho ra kết quả như bảng ở Phần 5. Bảng đó là **suy luận** từ tài liệu GitHub. Hãy tự kiểm bằng phần "Bằng chứng" ở cuối trang.

## 1. Bức tranh

```text
merge vào main
  └─ publish: build 1 lần → api@sha256:AAA, web@sha256:BBB
       ├─ deploy-staging  (environment staging, KHÔNG cần duyệt) → VPS staging chạy AAA, BBB → smoke test
       └─ deploy-production (environment production, CẦN duyệt) ── chỉ chạy khi staging xanh
                                                                → VPS production chạy ĐÚNG AAA, BBB
```

Điều cốt lõi: **build một lần, deploy cùng một digest qua cả hai môi trường**. Không build lại cho production: build lại là ra image khác (xem hộp "Lượt 2 deploy lại…" ở [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] Mốc 5), và thứ bạn đã thử trên staging không còn là thứ lên production ([[Tag và digest]]).

## 2. Dựng VPS staging

Làm lại đúng chuỗi bạn đã làm cho production, trên một VPS mới:

1. Thuê VPS Ubuntu 24.04 x86_64. **Gói nhỏ là đủ**: staging không có khách thật, và giữ AI tắt như mặc định trong `.env.example` (`COMPOSE_PROFILES=` để trống, `AI_ENABLED=false`) thì không cần RAM cho Ollama. Muốn thử [[Lab 6 - Bật chat AI trên VPS|Lab 6]] trên staging thì cần gói lớn hơn. Nhiều nhà cung cấp tính theo giờ: không dùng nữa thì **xóa VPS** (xem hộp ở cuối Phần 5 trước khi xóa).
2. [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]: user `deploy`, SSH bằng khóa, UFW, Docker.
3. DNS: thêm bản ghi `A` cho `staging.shop.TEN_MIEN` trỏ về IP VPS staging ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]).
4. [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]]: Nginx, Certbot, `/opt/ondo-shop/run`, `.env` **mới**, migrate → admin. Trong `/etc/nginx/sites-available/ondo-shop` đổi `server_name` thành `staging.shop.TEN_MIEN`. Thêm một bước mà production **không** làm: nạp 6 sản phẩm demo để có dữ liệu thử (xem hộp dưới).

> [!info] Dữ liệu thử trên staging: `run --rm api --seed-demo`
> `compose.yaml` bản VPS không có service `seed` (production không có sản phẩm demo, [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]). Nhưng service `api` không khai `command`, nên tham số ở cuối `docker compose run` được nối vào lệnh khởi động của image (`dotnet MySystem.API.dll`). Gọi `api` với cờ `--seed-demo` là đúng việc service `seed` bản lab làm: cùng image, cùng tài khoản `ondo_app`.
>
> ```bash
> # VPS staging · Bash (deploy), thư mục /opt/ondo-shop/run. KHÔNG chạy trên production.
> docker compose run --rm api --seed-demo; echo "exit $?"
> ```
>
> **[Đã chạy]** trên máy với đúng `deploy/vps/compose.yaml` (project tạm, image `api` của lab thay cho digest, volume mới): sau `migrate`, lệnh in `Demo products added.`, thoát `0`, bảng `Products` có 6 dòng. Chạy lại lần hai: `Products table is not empty. Demo seed skipped.`, vẫn thoát `0`. Không sửa dòng nào trong `compose.yaml`.
>
> `docker compose run` không tạo các cổng khai trong service (trừ khi thêm `--service-ports`), nên không tranh cổng 8080 với container `api` đang chạy **[Chính thức]** ([docker compose run](https://docs.docker.com/reference/cli/docker/compose/run/)).
5. [[Bài 12 - CD tự động qua SSH|Bài 12]] Phần 1–2: wrapper, sudoers, `ondo-deploy-release`, `ondo-rollback`. Dùng **khóa CI mới** (Phần 3 dưới đây).
6. Chặn người lạ và công cụ tìm kiếm bằng basic auth của Nginx **[Chính thức]** ([ngx_http_auth_basic_module](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html)):

```bash
# VPS staging · Bash (deploy, có sudo)
sudo apt install -y apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd-staging xemthu      # gõ một mật khẩu mới, chỉ dùng cho staging
sudo chown root:www-data /etc/nginx/.htpasswd-staging && sudo chmod 640 /etc/nginx/.htpasswd-staging
sudo nano /etc/nginx/sites-available/ondo-shop
#   trong khối server { listen 443 ... } thêm hai dòng:
#     auth_basic "staging";
#     auth_basic_user_file /etc/nginx/.htpasswd-staging;
sudo nginx -t && sudo systemctl reload nginx
curl -s -o /dev/null -w '%{http_code}\n' https://staging.shop.TEN_MIEN/api/v1/product   # 401
```

Basic auth chỉ chặn đường vào qua Nginx. Script deploy trên VPS kiểm `http://127.0.0.1:8080/health/ready` thẳng vào container, không đi qua Nginx, nên **không bị ảnh hưởng**.

## 3. Cái gì phải khác, cái gì phải giống

| Phải **khác** giữa staging và production | Vì sao |
|---|---|
| VPS, IP, host key (`VPS_HOST`, `VPS_KNOWN_HOSTS`) | Hai máy riêng |
| Tên miền (`SITE_HOST`, `server_name`, chứng chỉ) và `ALLOWED_HOSTS` trong `.env`: `staging.shop.TEN_MIEN;localhost;127.0.0.1` | Thiếu tên miền staging thì API trả **400** ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]]). Giữ `localhost;127.0.0.1` cho bước kiểm health của script deploy |
| Mọi mật khẩu trong `.env`: `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `ADMIN_PASSWORD` | Lộ staging không được lộ production |
| `GROQ_API_KEY`: key riêng, hoặc để trống khi tắt AI | Thu hồi được riêng; staging không ăn hạn mức của production |
| **Khóa SSH của CI**: cặp mới, ví dụ `ondo-ci-staging`. Trên VPS staging, dòng trong `~deploy/.ssh/authorized_keys` có tiền tố `restrict,command="/usr/local/sbin/ondo-deploy-wrapper"` như production | Khóa này chỉ mở được đúng wrapper của VPS staging. Lộ nó không chạm được production |
| **Token GHCR chỉ đọc** (`read:packages`) riêng cho VPS staging, đăng nhập bằng `docker login ghcr.io` trên VPS staging | Lộ VPS staging thì Revoke token đó, VPS production không bị gì |
| Database và volume `dpkeys` | Tự khác vì là máy khác. **Không bao giờ** trỏ staging vào DB production |
| Backup | Staging chứa dữ liệu thử (`--seed-demo` và những gì bạn tự thêm), **không cần** timer backup. Nếu vẫn bật: bucket và khóa `age` riêng |

| Phải **giống** | Vì sao |
|---|---|
| **Digest** `api` và `web` | Đây là toàn bộ ý nghĩa của staging: thử đúng thứ sẽ lên production |
| `compose.yaml`, các file ở `deploy/vps/` (kể cả `PREFIX` trong `ondo-deploy-release`) | Cùng cách chạy thì lỗi lộ ra ở staging mới đúng là lỗi sẽ gặp ở production |
| Ubuntu 24.04, `postgres:17`, cách migrate | Như trên |
| Thứ tự migration | Staging chạy migration **trước**: lỗi migration lộ ra ở đây |

## 4. Hai environment trên GitHub

Settings → Environments:

| Environment | Protection rules | Ghi chú |
|---|---|---|
| `staging` | **Không** có required reviewers | Tự deploy ngay sau `publish` |
| `production` | Required reviewers (như [[Lab 4 - CD tự động và diễn tập rollback\|Lab 4]]) | Gói Free chỉ cấu hình environment cho **repo công khai** **[Chính thức]** ([Managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)) |

Cả hai có thể giới hạn **Deployment branches and tags** về `main` **[Đề xuất]**: chỉ lượt chạy trên `main` mới được deploy, kể cả khi ai đó sửa workflow ở nhánh khác.

Mỗi environment giữ **bộ giá trị riêng với cùng tên**. Job nào khai `environment: staging` thì đọc bộ của staging. Secret của một environment chỉ job dùng environment đó đọc được **[Chính thức]** (cùng trang trên).

| Tên | Loại | `staging` | `production` |
|---|---|---|---|
| `VPS_SSH_KEY` | Secret | Khóa riêng `ondo-ci-staging` | Khóa riêng `ondo_ci` (như Bài 12) |
| `VPS_HOST` | Variable | IP VPS staging | IP VPS production |
| `VPS_KNOWN_HOSTS` | Variable | `ssh-keyscan -t ed25519 IP_STAGING` (đối chiếu fingerprint) | Như Bài 12 |
| `SITE_HOST` | Variable | `staging.shop.TEN_MIEN` | `shop.TEN_MIEN` |
| `SMOKE_AUTH` | Secret | `xemthu:MAT_KHAU_BASIC_AUTH` | (không cần) |

Thêm một **biến mức repo** (Settings → Secrets and variables → Actions → Variables): `STAGING_ENABLED` = `true`.

> [!tip] Đặt các biến trên ở mức **environment**, đừng đặt ở mức repo
> **[Đề xuất]** Như vậy không có giá trị "chung" nào để một job lỡ dùng nhầm. Nếu job staging lỡ nhắm vào IP production, SSH vẫn hỏng ở hai lớp: `VPS_KNOWN_HOSTS` của staging không khớp host key production (`Host key verification failed`), và khóa `ondo-ci-staging` không có trong `authorized_keys` của production.

## 5. Sửa `ci.yml`

Giữ nguyên các job `backend`, `frontend`, `secrets`, `publish`. **Thêm** job `deploy-staging` ngay trước `deploy-production`, và **thay hai dòng đầu** của `deploy-production` (`needs: publish` và `if: vars.DEPLOY_ENABLED == 'true'`) bằng đoạn dưới. Các bước bên trong `deploy-production` giữ nguyên.

```yaml
# .github/workflows/ci.yml (repo của bạn)
  deploy-staging:
    needs: publish
    if: vars.DEPLOY_ENABLED == 'true' && vars.STAGING_ENABLED == 'true'
    runs-on: ubuntu-24.04
    environment: staging             # không cần duyệt: tự deploy ngay sau publish
    concurrency:
      group: deploy-staging
      cancel-in-progress: false
    steps:
      - name: Chuẩn bị khóa SSH của CI (khóa staging)
        env:
          KEY: ${{ secrets.VPS_SSH_KEY }}          # cùng tên, nhưng là secret của environment staging
          KNOWN_HOSTS: ${{ vars.VPS_KNOWN_HOSTS }}
        run: |
          install -m 700 -d ~/.ssh
          printf '%s\n' "$KEY" > ~/.ssh/id_ci
          chmod 600 ~/.ssh/id_ci
          printf '%s\n' "$KNOWN_HOSTS" > ~/.ssh/known_hosts
      - name: Gửi lệnh deploy cho wrapper trên VPS staging
        run: >
          ssh -i ~/.ssh/id_ci -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes
          deploy@${{ vars.VPS_HOST }}
          "${{ github.sha }} ${{ needs.publish.outputs.api_digest }} ${{ needs.publish.outputs.web_digest }} ${{ github.actor }}"
      - name: Smoke test từ Internet (staging có basic auth)
        env:
          SMOKE_AUTH: ${{ secrets.SMOKE_AUTH }}    # dạng ten:matkhau, chỉ có ở environment staging
        run: |
          for i in $(seq 1 10); do
            if curl -fsS -m 10 -u "$SMOKE_AUTH" "https://${{ vars.SITE_HOST }}/api/v1/product" | grep -q '"success":true'; then exit 0; fi
            sleep 3
          done
          echo "Staging không trả danh sách sản phẩm từ Internet" >&2
          exit 1

  deploy-production:
    needs: [publish, deploy-staging]
    # !cancelled(): vẫn xét job này khi deploy-staging bị skipped (mặc định thì skipped kéo theo skipped).
    # Chạy khi: publish thành công VÀ (staging thành công HOẶC bạn đã chủ động tắt staging).
    # Staging lỗi hay bị hủy thì production KHÔNG chạy.
    if: >-
      !cancelled()
      && vars.DEPLOY_ENABLED == 'true'
      && needs.publish.result == 'success'
      && (needs.deploy-staging.result == 'success'
          || (needs.deploy-staging.result == 'skipped' && vars.STAGING_ENABLED != 'true'))
    # ... các dòng còn lại của deploy-production giữ nguyên (runs-on, environment: production, concurrency, steps)
```

Hai job gửi lên VPS **cùng** `needs.publish.outputs.api_digest` và `web_digest`. Đó là chỗ bảo đảm "một digest đi qua cả hai môi trường".

### Vì sao `if:` của production dài như vậy

Viết gọn `needs: [publish, deploy-staging]` rồi giữ `if: vars.DEPLOY_ENABLED == 'true'` thì có một bẫy. Job trong `needs` bị **failed hoặc skipped** thì mọi job cần nó cũng bị **skipped**, trừ khi `if:` có biểu thức cho phép chạy tiếp **[Chính thức]** ([jobs.<job_id>.needs](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds)). Nghĩa là:

- Staging lỗi → production skipped. **Đúng ý.**
- Bạn xóa VPS staging cho đỡ tiền, đặt `STAGING_ENABLED=false` → staging skipped → production **cũng skipped**. Bạn không deploy được gì nữa cho tới khi sửa workflow.

Có hai cách. Trang này chọn cách 2.

1. **"Đã có staging thì staging bắt buộc":** giữ `if:` ngắn. Muốn bỏ staging thì xóa hẳn job `deploy-staging` và đổi `needs` về `publish`. Đơn giản, nhưng mỗi lần tắt, bật staging là một lần sửa workflow.
2. **Kiểm `needs.deploy-staging.result`:** `!cancelled()` cho job được xét tiếp khi staging bị skipped. Sau đó `if:` tự quyết. Giá trị `result` là `success`, `failure`, `cancelled` hoặc `skipped` **[Chính thức]** ([needs context](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#needs-context)). Dùng `!cancelled()` chứ không dùng `always()`, để khi bạn **hủy** cả lượt chạy thì production không deploy.

Bảng dưới là **suy luận** từ hai trang tài liệu trên, chưa chạy trên GitHub thật:

| `publish` | `deploy-staging` | `STAGING_ENABLED` | `deploy-production` |
|---|---|---|---|
| success | success | `true` | Chạy (chờ người duyệt) |
| success | **failure** | `true` | **Skipped**: staging hỏng thì production không nhận bản này |
| success | skipped | `false` hoặc chưa đặt | Chạy, **không qua staging** |
| skipped (lượt chạy của PR) | skipped | bất kỳ | Skipped |
| success | (cả lượt bị bạn hủy) | bất kỳ | Không chạy |

> [!warning] Trước khi xóa VPS staging
> 1. Đặt `STAGING_ENABLED` = `false`. Từ lượt sau, production deploy thẳng như Lab 4 (vẫn cần duyệt).
> 2. Xóa VPS staging. Xóa dòng DNS `staging.shop.TEN_MIEN`. Revoke token GHCR của staging.
> 3. Khóa `ondo-ci-staging` giờ vô dụng, nhưng cứ xóa secret `VPS_SSH_KEY` của environment `staging` cho gọn.
>
> Dựng lại staging: làm lại Phần 2 → cập nhật `VPS_HOST`, `VPS_KNOWN_HOSTS` (host key mới) và `VPS_SSH_KEY` của environment `staging` → đặt `STAGING_ENABLED` = `true`.

### Tự kiểm cú pháp trước khi push

**[Đã chạy]** trên máy với bản workflow ở trên (thêm vào `ci.yml` của dự án mẫu), không cần cài gì ngoài Docker. Lệnh theo [hướng dẫn chính thức của actionlint](https://github.com/rhysd/actionlint/blob/main/docs/usage.md):

```powershell
# Máy cá nhân · PowerShell, thư mục repo của bạn
docker run --rm -v "${PWD}:/repo" --workdir /repo rhysd/actionlint:1.7.12 .github/workflows/ci.yml
```

Kết quả mong đợi: chỉ còn cảnh báo `SC2034 ... i appears unused` ở các vòng `for i in $(seq 1 10)` (bản gốc cũng có, vô hại), **không** có dòng `[expression]` hay `[job-needs]`. Gõ sai tên job, ví dụ `needs.deploy-stagin.result`, thì `actionlint` báo `property "deploy-stagin" is not defined`. Nhắc lại: qua `actionlint` chỉ có nghĩa là **cú pháp đúng**, chưa có nghĩa là pipeline chạy đúng.

## 6. Bằng chứng

Merge một PR nhỏ. Trên trang lượt chạy:

1. `deploy-staging` chạy **tự động** ngay sau `publish`, xanh. `deploy-production` hiện **Waiting** chờ duyệt.
2. Ngay sau khi duyệt production (bước 3), trên **cả hai** VPS, hai dòng này phải **giống hệt nhau**:

```bash
# VPS staging · Bash (deploy), rồi VPS production · Bash (deploy)
grep -E '^(API|WEB)_IMAGE=' /opt/ondo-shop/run/.env
```

3. Duyệt production. `sudo ondo-rollback` (không tham số) trên hai VPS có dòng mới nhất cùng SHA và cùng hai digest.
4. **Diễn tập staging hỏng** (làm **sau** khi đã ghi bằng chứng ở bước 2–3): sửa secret `SMOKE_AUTH` của environment `staging` thành mật khẩu sai → Actions → ci → **Run workflow** trên `main`. Mong đợi: `deploy-staging` đỏ ở bước smoke test, `deploy-production` **skipped**, VPS production không đổi (`grep` ở bước 2 trên production vẫn ra digest cũ).

> [!info] Sau diễn tập, hai VPS **không** còn cùng digest: bình thường
> Lượt Run workflow build lại nên ra digest mới (hộp "Lượt 2 deploy lại…" ở [[Lab 4 - CD tự động và diễn tập rollback|Lab 4]] Mốc 5). Bước SSH tới wrapper **thành công**: VPS staging đã chạy digest mới, `deploy-history.log` của staging thêm một dòng. Chỉ bước smoke test đỏ. App staging thật ra vẫn khỏe (`curl -fsS http://127.0.0.1:8080/health/ready` trên VPS staging trả `ready`), chỉ là phép kiểm từ ngoài bị Nginx từ chối vì sai mật khẩu basic auth (`401`).
>
> Vì vậy `grep` ở bước 2 giờ ra hai kết quả khác nhau: staging mới hơn production. Đây chính là điều staging bảo vệ: bản chưa qua kiểm tra không lên production. Để hai bên khớp lại: sửa `SMOKE_AUTH` cho đúng → merge một thay đổi nhỏ (hoặc Run workflow lần nữa) → duyệt production → lặp lại bước 2.

> [!todo] Tiêu chí hoàn thành
> - [ ] `actionlint` không báo `[expression]` hay `[job-needs]`.
> - [ ] Một lần merge: staging tự deploy, production chờ duyệt.
> - [ ] Sau một lần merge và duyệt, `API_IMAGE`, `WEB_IMAGE` trên hai VPS trùng nhau từng ký tự (đo **trước** diễn tập ở bước 4, hoặc sau khi đã cho hai bên khớp lại).
> - [ ] Staging hỏng thì production **skipped**, VPS production không đổi.
> - [ ] Mở `https://staging.shop.TEN_MIEN` từ trình duyệt ẩn danh: bị hỏi mật khẩu.

## Liên quan
- [[Bài 12 - CD tự động qua SSH]] · [[Lab 4 - CD tự động và diễn tập rollback]] · [[Dựng lại VPS từ đầu]]
- [[Staging]] · [[GitHub Environment]] · [[Tag và digest]] · [[Deploy key]]
