---
tags: [devops]
loai: lab
status: chưa học
---

# Lab 4: CD tự động và diễn tập rollback

> [!abstract] Bạn sẽ làm gì
> Giao lần deploy cho pipeline: merge → CI → image lên GHCR → (duyệt) → VPS chạy đúng digest mới, **bạn không SSH vào máy**. Rồi **cố tình** phát hành một bản lỗi và rollback về bản trước, đo xem mất bao lâu.
>
> **Học sau:** [[Bài 12 - CD tự động qua SSH|Bài 12]] · **Cần:** VPS đang chạy từ [[Lab 3 - Deploy Ondo-Shop lên VPS từ GHCR|Lab 3]], CI + `publish` từ [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]] · **Thời gian:** 2 buổi

> [!warning] Mức kiểm chứng
> Lab **chưa được chạy** lúc soạn. Diễn tập trên VPS lab hoặc ngoài giờ có người dùng. Rollback ở lab này chỉ đổi **app**, không đụng schema.

## Mốc 1: Script deploy và wrapper trên VPS

1. Cài `ondo-production-deploy` và `ondo-deploy-wrapper` ([[Bài 12 - CD tự động qua SSH#Phần 2. Script deploy trên VPS: các pha|Bài 12 Phần 2]]) vào `/usr/local/sbin/`, quyền `root:root 755`. Sửa `prefix` theo owner GHCR của bạn.
2. Tạo sudoers bằng `sudo visudo -f /etc/sudoers.d/ondo-deploy`.
3. Thử bằng **khóa quản trị**, với digest đang chạy (từ `.env`):

```bash
sudo /usr/local/sbin/ondo-production-deploy SHA_DANG_CHAY DIGEST_API DIGEST_WEB
cat /opt/ondo-shop/run/current-release.json
```

> [!success]- Xong khi
> Script chạy hết các pha, in không lỗi, có `current-release.json` và một file backup mới trong `/var/backups/ondo-shop`.

## Mốc 2: Khóa CI chỉ chạy được một lệnh

1. Sinh cặp khóa **mới** trên máy (`ondo_ci`), không passphrase.
2. Thêm dòng `restrict,command="/usr/local/sbin/ondo-deploy-wrapper" ...` vào `authorized_keys` của `deploy`.
3. Thử từ máy:

```powershell
ssh -i $env:USERPROFILE\.ssh\ondo_ci deploy@IP_VPS "ls /"
```

> [!success]- Kết quả mong đợi
> Không liệt kê `/`; wrapper in `Usage: SHA API_DIGEST WEB_DIGEST` và thoát mã khác 0.

## Mốc 3: Environment và job deploy

1. **Settings → Environments → New environment** `production`: thêm required reviewer (nếu gói của bạn hỗ trợ), secret `DEPLOY_SSH_KEY` (nội dung khóa riêng `ondo_ci`), variables `VPS_HOST`, `VPS_KNOWN_HOSTS` (lấy bằng `ssh-keyscan` rồi **đối chiếu** fingerprint như [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]).
2. Thêm job `deploy-production` ([[Bài 12 - CD tự động qua SSH#Phần 3. Job deploy và Environments|Bài 12 Phần 3]]).
3. Merge một thay đổi nhìn thấy được (ví dụ đổi tiêu đề trang chủ). Duyệt deploy.

> [!success]- Xong khi
> Tiêu đề mới hiện trên `https://shop.TEN_MIEN`, bước smoke test xanh, `current-release.json` khớp SHA vừa merge, `deploy-history.log` có dòng `success`. Bạn **không** SSH vào VPS lần nào.

## Mốc 4: Diễn tập rollback

1. Ghi lại nội dung `current-release.json` = **bản tốt**.
2. Tạo PR làm `/health/ready` luôn trả 503 (giả lập bản lỗi qua được test). Merge, duyệt deploy.
3. Quan sát: pha `verify` thất bại, job đỏ, website ra sao? `.env` đang trỏ digest nào?
4. **Bấm giờ.** Rollback app: mở lại workflow run của commit tốt trên GitHub → **Re-run jobs** → `deploy-production`, duyệt.
5. Dừng giờ khi `https://shop.TEN_MIEN` phục vụ lại bình thường.
6. Revert PR lỗi trên `main`.

> [!success]- Kết quả mong đợi
> Bản lỗi bị phát hiện ở pha verify, `.env` vẫn trỏ digest tốt. Rollback chỉ là deploy lại digest cũ, mất vài phút vì image còn trên GHCR và schema không đổi. Ghi số phút vào sổ vận hành: đó là **RTO thực tế** đầu tiên của bạn ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

## Mốc 5: Hai deploy chồng nhau

Merge hai PR cách nhau vài giây. Quan sát tab Actions: lần deploy thứ hai **chờ** chứ không chạy song song. Trên VPS, thử chạy script bằng khóa quản trị trong lúc pipeline đang deploy: `flock` từ chối.

> [!todo] Tiêu chí hoàn thành
> - [ ] Merge vào `main` → image theo digest chạy trên VPS sau khi duyệt, không cần SSH tay.
> - [ ] Khóa CI không mở được shell.
> - [ ] Đã rollback app một lần, có số phút ghi lại.
> - [ ] Không có hai deploy chạy cùng lúc.

## Liên quan
- Bài học: [[Bài 10 - CI với GitHub Actions và GHCR]] · [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS]] · [[Bài 12 - CD tự động qua SSH]]
- Mẫu đầy đủ: [[Phụ lục - Bộ mẫu deploy-playbook]]
- Tiếp theo: [[Bài 13 - Rollback, backup và khôi phục]]
- [[00 - Mục lục]]
