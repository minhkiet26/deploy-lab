---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]"
aliases: ["sudo", "sudoers", "nhóm docker"]
---
# sudo và user deploy

**Định nghĩa:** `sudo` chạy **một** lệnh bằng quyền root. File **sudoers** quy định user nào được `sudo` lệnh nào. User `deploy` là tài khoản thường mà bạn và CI dùng trên VPS.

> [!tip] Nói bằng lời thường
> Nhân viên thường không có chìa két sắt; muốn mở phải ký sổ (`sudo`) và chỉ được mở những két quản lý đã ghi tên (sudoers).

## Giải thích
Ba điều người mới hay vấp:

1. **`sudo` xóa biến môi trường.** `API_IMAGE=x sudo lenh` thì `lenh` **không** thấy `API_IMAGE`. Muốn truyền thì ghi rõ: `sudo env API_IMAGE=x lenh` (script deploy của dự án mẫu làm như vậy).
2. **Nhóm `docker` = gần như root.** Ai gọi được Docker thì mount được cả ổ đĩa của máy vào container. Khóa học cho `deploy` vào nhóm `docker` (`sudo usermod -aG docker deploy`, rồi **đăng xuất và SSH lại** mới có hiệu lực) để bạn gõ `docker compose` không cần `sudo`. Đổi lại: **khóa SSH của CI không được là một shell bình thường**, nó bị ép chạy đúng một lệnh (`command=` trong `authorized_keys`, Bài 12).
3. **Sửa sudoers bằng `visudo`**, không bằng `nano`. File sai cú pháp làm **mọi** lệnh `sudo` hỏng; `visudo -c -f file` kiểm tra trước.

## Ví dụ Ondo-Shop
Dự án mẫu: `/etc/sudoers.d/ondo-deploy` cho `deploy` chạy đúng **một** script `/usr/local/sbin/ondo-deploy-release` bằng root mà không hỏi mật khẩu (CI không gõ mật khẩu được). Mọi lệnh khác, kể cả `sudo ondo-rollback`, vẫn hỏi mật khẩu của `deploy`: chỉ người thật mới chạy được.

> [!warning] Hiểu sai hay gặp
> Vừa `usermod -aG docker deploy` xong gõ `docker ps` vẫn bị `permission denied`: phiên SSH cũ chưa nhận nhóm mới. Thoát và SSH lại, kiểm bằng `id` (phải thấy `docker`).

## Nguồn
[Docker: Linux post-install](https://docs.docker.com/engine/install/linux-postinstall/), [sudoers(5)](https://manpages.ubuntu.com/manpages/noble/man5/sudoers.5.html)

## Liên quan
- [[SSH key]] · [[Deploy key]] · [[VPS]] · [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]]
