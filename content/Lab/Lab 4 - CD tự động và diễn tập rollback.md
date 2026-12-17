---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 4: CD tự động và diễn tập rollback

> [!abstract] Bạn sẽ làm gì
> Giao lần deploy cho pipeline: merge → CI → image lên GHCR → (duyệt) → VPS chạy đúng digest mới, **bạn không SSH vào máy**. Rồi **cố tình** phát hành một bản lỗi, rollback về bản tốt và đo xem mất bao lâu.
>
> **Học sau:** [[Bài 12 - CD tự động qua SSH|Bài 12]] · **Cần:** VPS đang chạy từ [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]], repo **public** có CI + `publish` từ [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]] · **Thời gian:** 2 buổi

> [!warning] Mức kiểm chứng
> Script là file thật trong `ondo-shop-mau/deploy/vps/`. Đã chạy trong container Ubuntu: wrapper (dòng hợp lệ → gọi script, sai → mã 2) và `ondo-rollback` (liệt kê, chọn 0/1, `--web-only`). Bước trên GitHub làm theo tài liệu chính thức dẫn trong Bài 12. Diễn tập ngoài giờ có người dùng. Rollback ở lab này chỉ đổi **app**, không đụng schema.

## Mốc 1: Cài script, thử đổi image bằng tay

1. Cài wrapper, script deploy, `ondo-rollback` và sudoers theo [[Bài 12 - CD tự động qua SSH#Cài lên VPS|Bài 12 "Cài lên VPS"]]. Trong `ondo-deploy-release`, sửa dòng `PREFIX=` thành `ghcr.io/ten_github_cua_ban/ondo-shop` (chữ thường).
2. Lấy **hai** bản đã publish ở Lab 2 (lượt push đầu tiên và lượt merge PR): trang tóm tắt mỗi lượt chạy `ci` trên `main` có SHA và hai digest. Gọi chúng là bản **cũ** và bản **mới**; VPS đang chạy bản mới.
3. Thử đổi sang bản **cũ** rồi trở lại bản **mới**, bằng khóa quản trị:

```bash
# VPS · deploy (có sudo, hỏi mật khẩu)
sudo /usr/local/sbin/ondo-deploy-release SHA_CU sha256:DIGEST_API_CU sha256:DIGEST_WEB_CU
cat /opt/ondo-shop/run/release.json
sudo /usr/local/sbin/ondo-deploy-release SHA_MOI sha256:DIGEST_API_MOI sha256:DIGEST_WEB_MOI
tail -n 2 /opt/ondo-shop/run/deploy-history.log
```

> [!success]- Xong khi
> Lần 1 kết thúc bằng `done: <12 ký tự đầu SHA_CU> is live` và `release.json` có `"sha":"SHA_CU"`; lần 2 trở lại `SHA_MOI`. `deploy-history.log` có 2 dòng `success`. Thử với digest **khác** bản đang chạy là cách duy nhất chứng minh script thật sự đổi image (bẫy `sudo` xóa biến môi trường ở [[Bài 12 - CD tự động qua SSH#Phần 2. Script deploy trên VPS: bảy pha|Bài 12 Phần 2]] chỉ lộ ra khi digest đổi).

## Mốc 2: Khóa CI chỉ chạy được một lệnh

1. Trên máy cá nhân sinh cặp khóa **mới**, không passphrase (CI không gõ được passphrase):

```powershell
# Máy cá nhân · PowerShell
ssh-keygen -t ed25519 -N "" -C "ondo-ci" -f "$env:USERPROFILE\.ssh\ondo_ci"
ssh-keygen -y -P "" -f "$env:USERPROFILE\.ssh\ondo_ci"   # in ra dòng ssh-ed25519 ... là đúng; báo "incorrect passphrase" là khóa bị đặt passphrase, tạo lại
```

2. Thêm khóa **công khai** `ondo_ci.pub` vào `/home/deploy/.ssh/authorized_keys` với tiền tố như [[Bài 12 - CD tự động qua SSH#Phần 1. Hai khóa SSH, hai mục đích|Bài 12 Phần 1]]: `restrict,command="/usr/local/sbin/ondo-deploy-wrapper" ssh-ed25519 AAAA... ondo-ci`.
3. Thử từ máy:

```powershell
ssh -i "$env:USERPROFILE\.ssh\ondo_ci" deploy@IP_VPS "ls /"
$LASTEXITCODE
```

> [!success]- Kết quả mong đợi
> Không liệt kê `/`; in `Usage: SHA API_DIGEST WEB_DIGEST [ACTOR]`; `$LASTEXITCODE` là `2`.

## Mốc 3: Environment và bật job deploy

Trên GitHub, đúng tên trong `ci.yml` (bảng ở [[Bài 12 - CD tự động qua SSH#Phần 3. Job deploy và Environments|Bài 12 Phần 3]]):

1. **Settings → Environments → New environment** `production`. Bật **Required reviewers**, chọn chính bạn (có cho repo public ở gói Free).
2. Trong environment đó:
   - Secret `VPS_SSH_KEY`: toàn bộ nội dung file khóa **riêng** `ondo_ci` (cả dòng `-----BEGIN...` và `-----END...`).
   - Variable `VPS_HOST`: IP VPS. Variable `SITE_HOST`: `shop.TEN_MIEN`.
   - Variable `VPS_KNOWN_HOSTS`: kết quả `ssh-keyscan -t ed25519 IP_VPS` (cùng IP với `VPS_HOST`; đặt `VPS_HOST` là tên miền thì quét bằng tên miền đó) **sau khi** đối chiếu fingerprint với console nhà cung cấp như [[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 1. SSH và hai loại "dấu vân tay"|Bài 6]].
3. **Settings → Secrets and variables → Actions → Variables** (cấp repo): `DEPLOY_ENABLED` = `true`.
4. Merge một thay đổi nhìn thấy được (đổi tiêu đề trong `frontend/index.html`). Ở tab Actions, job `deploy-production` dừng chờ **Review deployments**: bấm duyệt.

> [!success]- Xong khi
> Tiêu đề mới hiện trên `https://shop.TEN_MIEN`, bước "Smoke test từ Internet" xanh, `release.json` khớp SHA vừa merge, `deploy-history.log` có dòng `by=TEN_GITHUB`. Bạn **không** SSH vào VPS lần nào.

> [!question]- Xóa file khóa `ondo_ci` trên máy được không?
> Nên xóa **khóa riêng** sau khi đã dán vào secret và deploy xanh: bản cần dùng đã nằm trong GitHub, giữ thêm một bản trên laptop chỉ tăng chỗ có thể lộ. Mất secret thì sinh cặp mới, thay dòng trong `authorized_keys`, cập nhật secret ([[Xoay vòng bí mật và nâng cấp]]).

## Mốc 4: Diễn tập rollback

1. `cat release.json` trên VPS: đây là **bản tốt**.
2. Tạo PR thêm một dòng lỗi **chỉ xuất hiện trên production** (test của CI chạy ở môi trường Development nên vẫn xanh, giống một lỗi thật lọt qua test). Trong `System/src/MySystem.API/Program.cs`, dòng đầu tiên trong khối `try` của `/health/ready`:

```csharp
if (app.Environment.IsProduction()) throw new InvalidOperationException("Lỗi cố tình của Lab 4");
```

3. Merge, duyệt deploy. Quan sát:
   - Job đỏ với `API not ready after 90s` và `DEPLOY FAILED in phase: verify`.
   - Trên VPS: `grep IMAGE .env` vẫn là digest **tốt**; `docker compose ps` cho thấy `api` đang chạy bản **lỗi**.
4. **Bấm giờ.** Rollback:

```bash
# VPS · deploy (có sudo)
sudo ondo-rollback            # 0 = bản thành công gần nhất (bản tốt)
sudo ondo-rollback 0          # gõ yes
```

5. Dừng giờ khi `curl -fsS http://127.0.0.1:8080/health/ready` trả `ready` và trang web chạy bình thường.
6. Revert PR lỗi trên `main` (nút **Revert** trên PR), merge, duyệt deploy.

> [!success]- Kết quả mong đợi
> Bản lỗi bị chặn ở pha `verify`; `.env` vẫn trỏ bản tốt. `ondo-rollback 0` đi qua đủ 7 pha, xong trong vài phút vì image còn trên GHCR và schema không đổi. Ghi số phút vào sổ vận hành: đó là **RTO thực tế** đầu tiên của bạn ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

> [!question]- Khách có bị ảnh hưởng trong lúc chờ rollback không?
> Có: từ lúc `rollout` tới lúc rollback xong, container `api` là bản mới. Ở bài tập này chỉ `/health/ready` hỏng nên khách vẫn xem được hàng; với một lỗi thật, khách thấy lỗi trong suốt khoảng đó. Vì vậy thời gian rollback càng ngắn càng tốt, và `ondo-rollback` không cần mở GitHub.

> [!question]- Dùng "Re-run jobs" trên GitHub thay cho `ondo-rollback` được không?
> Được, trong 30 ngày: mở lượt chạy `ci` của commit tốt → **Re-run jobs** → chọn `deploy-production`. Job chạy lại dùng **output của `publish` trong chính lượt chạy đó** (digest cũ), không build lại. Chọn "Re-run all jobs" thì build lại image: chậm hơn và ra digest khác. `ondo-rollback` nhanh hơn và không giới hạn 30 ngày.

## Mốc 5: Hai deploy chồng nhau

Cần **hai lượt chạy trên `main` nối nhau**:
1. Merge một PR. Lượt 1 chạy tới job `deploy-production` rồi dừng chờ duyệt. **Đừng duyệt vội.**
2. Trong lúc đó tạo lượt 2: tab **Actions** → workflow `ci` → **Run workflow** → nhánh `main` → **Run workflow** (`ci.yml` có `workflow_dispatch` nên nút này có sẵn).

> [!info] Vì sao không "merge hai PR cách nhau vài giây"?
> Từ Lab 2 bạn đã bật **Require branches to be up to date**. PR 1 vừa merge là PR 2 thành out-of-date: phải bấm **Update branch** và chờ ba check chạy lại vài phút mới merge được. Làm cách đó vẫn ra đúng kết quả dưới đây, chỉ lâu hơn. Nút Run workflow cho bạn lượt thứ hai ngay.

Tab Actions: **cả lượt chạy** thứ hai hiện **Pending** (kể cả `backend`), vì `concurrency` cấp workflow xếp các lượt trên `main` theo thứ tự ([[Bài 12 - CD tự động qua SSH|Bài 12]] hộp "Đang chờ duyệt…"). Lượt 1 deploy xong (bạn duyệt), lượt 2 mới bắt đầu. Không có hai deploy song song; `concurrency: deploy-production` là lớp chặn thứ hai ở cấp job. Trong lúc một deploy đang chạy, gõ trên VPS `sudo /usr/local/sbin/ondo-deploy-release ...`: `flock` từ chối với `Another deploy is running` (mã 75).

> [!info] Lượt 2 deploy lại đúng commit vừa deploy: có sao không? Duyệt hay Reject?
> Vô hại. Lượt 2 build lại **cùng commit**. **Nếu bạn duyệt lượt 2**, nó đi đủ 7 pha: thêm một bản `pre-deploy-*.dump`, migrate báo không còn migration nào, `deploy-history.log` thêm một dòng cùng SHA. Nếu bạn Reject thì lượt 2 không deploy, lịch sử không thêm dòng nào.
>
> Một dòng hay hai dòng trong `sudo ondo-rollback`?
> - **Có tài liệu:** repo công khai thì `build-push-action` tự gắn vào image một **provenance attestation** (biên bản "image này được build thế nào"), trong đó có thời điểm bắt đầu, kết thúc và mã của lượt build **[Chính thức]** ([Docker: attestations trong GitHub Actions](https://docs.docker.com/build/ci/github-actions/attestations/), [SLSA provenance](https://docs.docker.com/build/metadata/attestations/slsa-provenance/)).
> - **Suy luận, chưa chạy thử:** vì biên bản đó khác nhau mỗi lượt, **dự kiến** (nếu bạn duyệt lượt 2) bạn sẽ thấy **hai dòng cùng SHA, digest khác nhau**. Tài liệu không nói thẳng điều này, và khóa học chưa chạy Mốc 5 trên GitHub thật. Hãy tự kiểm bằng `sudo ondo-rollback` (không tham số) sau Mốc 5.
> - `ondo-rollback` chỉ gộp các dòng có cả SHA **và** hai digest trùng nhau. Thấy hai dòng thì chọn dòng nào cũng chạy đúng một code.
>
> Chọn một trong hai:
> - **Duyệt** nếu bạn chưa thử `flock`: trong lúc lượt 2 đang deploy, gõ lệnh trên VPS như đoạn trên để thấy mã 75.
> - **Reject** nếu đã thấy đủ: Review deployments → **Reject**. Job `deploy-production` của lượt 2 kết thúc không thành công, VPS không đổi gì. Đó là kết quả đúng, không phải lỗi.

> [!todo] Tiêu chí hoàn thành
> - [ ] Script đổi được sang một digest **khác** và trở lại.
> - [ ] Merge vào `main` → image theo digest chạy trên VPS sau khi duyệt, không cần SSH tay.
> - [ ] Khóa CI không mở được shell; khóa riêng không còn trên laptop.
> - [ ] Đã rollback bằng `ondo-rollback 0` một lần, có số phút ghi lại.
> - [ ] Không có hai deploy chạy cùng lúc.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** merge vào `main` thì image mới lên VPS sau khi duyệt; rollback; chặn deploy chồng.
> - **Giải thích được:** khi nào dùng `ondo-rollback 0`, khi nào `ondo-rollback 1`.
> - **Làm được:** rollback một lần, có số phút ghi lại trong sổ vận hành.
> - **Sửa được:** deploy thứ hai thoát mã `75`: đọc được thông báo và biết bước tiếp theo.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** làm xong phần tự đánh giá A–F cuối trang [[Diễn tập sự cố và tự đánh giá - Chặng 4|Diễn tập Chặng 4]].

## Liên quan
- Bài học: [[Bài 10 - CI với GitHub Actions và GHCR]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · [[Bài 12 - CD tự động qua SSH]]
- Tiếp theo: [[Bài 13 - Rollback, backup và khôi phục]]
- [[00 - Mục lục]]
