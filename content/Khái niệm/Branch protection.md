---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 10 - CI với GitHub Actions và GHCR]]"
aliases: ["bảo vệ nhánh", "ruleset"]
---
# Branch protection

**Định nghĩa:** **Branch protection** (hoặc ruleset) là luật trên GitHub cho một nhánh: phải qua PR, phải có check CI xanh, có thể bắt người duyệt.

> [!tip] Nói bằng lời thường
> Cửa vào kho hàng có bảo vệ: hàng phải qua kiểm định (CI xanh) mới được đưa vào, kể cả hàng của chủ kho nếu chủ kho tự đặt luật như vậy.

## Giải thích
- Gói **Free**: chỉ dùng được cho **repo công khai**. Repo riêng tư cần gói trả phí.
- Mặc định **admin vượt được** luật. Muốn chính bạn (chủ repo) cũng bị chặn: trong ruleset, để danh sách *Bypass* trống; với branch protection cổ điển, bật *Do not allow bypassing the above settings*.
- Tên check bắt buộc phải khớp đúng tên job (`backend`, `frontend`, `secrets`) và chỉ chọn được sau khi job đó đã chạy ít nhất một lần.

## Ví dụ Ondo-Shop
Lab 2: push thẳng lên `main` → `protected branch` bị từ chối; PR có test đỏ → nút Merge bị khóa.

> [!warning] Hiểu sai hay gặp
> Tạo luật xong mà vẫn push thẳng được: thường do bạn là admin và chưa tắt quyền vượt.

## Nguồn
[About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## Liên quan
- [[Continuous Integration]] · [[Lab 2 - CI đầu tiên và image trên GHCR]] · [[Bài 10 - CI với GitHub Actions và GHCR]]
