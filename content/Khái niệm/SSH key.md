---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]"
aliases: ["khóa SSH", "host key"]
---

# SSH key

**Định nghĩa:** **SSH key** là cặp khóa: khóa **riêng** giữ bí mật để chứng minh danh tính, khóa **công khai** đặt ở máy cần đăng nhập (`authorized_keys`).

> [!tip] Nói bằng lời thường
> Một cặp chìa và ổ khóa: ổ khóa (public key) gắn ở VPS, chìa (private key) chỉ bạn giữ. Không cần gõ mật khẩu nữa.

## Giải thích
Khác **host key** của máy chủ, dùng để client chắc đang nói chuyện đúng máy (fingerprint). Khóa CI nên bị giới hạn bằng `restrict,command=` trong `authorized_keys`.

## Ví dụ Ondo-Shop
`ondo_vps` (có passphrase) cho bạn quản trị; `ondo_ci` cho GitHub Actions chỉ chạy wrapper deploy.

> [!warning] Hiểu sai hay gặp
> Tắt đăng nhập mật khẩu **sau khi** đã thử key ở một phiên mới, và giữ phiên cũ mở.

## Nguồn
[Ubuntu OpenSSH server](https://ubuntu.com/server/docs/openssh-server/), [sshd(8)](https://manpages.ubuntu.com/manpages/noble/man8/sshd.8.html)

## Liên quan
- [[Deploy key]] · [[VPS]] · [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]