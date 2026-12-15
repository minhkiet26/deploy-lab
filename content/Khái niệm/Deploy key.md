---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]"
aliases: ["deploy keys"]
---

# Deploy key

**Định nghĩa:** **Deploy key** là khóa SSH công khai gắn vào **một** repo GitHub, mặc định **chỉ đọc**, để một máy chủ clone/pull repo đó.

> [!tip] Nói bằng lời thường
> Chìa khóa riêng cho người giao hàng: chỉ mở được cửa kho, và chỉ để đặt hàng vào đúng một chỗ.

## Giải thích
Khác khóa đăng nhập VPS (hướng ngược lại). Khóa riêng nằm trên VPS. Chỉ cần khi VPS **tự build từ source**; khóa học này build trên CI và VPS chỉ kéo image, nên Ondo-Shop **không dùng** deploy key.

## Ví dụ Ondo-Shop
Nếu sau này bạn chọn cho VPS tự `git clone` repo riêng tư: khóa `/home/deploy/.ssh/ondo_github` + Host alias `github-ondo` trong `~/.ssh/config`. Khóa học hiện dùng token GHCR chỉ đọc thay thế.

> [!warning] Hiểu sai hay gặp
> Không bật "Allow write access" nếu không thật sự cần.

## Nguồn
[Managing deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

## Liên quan
- [[SSH key]] · [[Registry]] · [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]