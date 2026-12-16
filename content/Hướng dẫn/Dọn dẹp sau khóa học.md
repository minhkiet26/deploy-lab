---
tags: [devops]
loai: hướng dẫn
---

# Dọn dẹp sau khóa học

> [!abstract] Mục đích
> Học xong và không giữ website chạy nữa thì dọn theo danh sách này để **không bị tính tiền tiếp** và **không để lại khóa, token còn hiệu lực**. Muốn giữ website thì bỏ qua trang này, đọc [[Sổ vận hành mẫu]].

## Trước khi xóa

- [ ] Muốn giữ dữ liệu? Tải một bản backup mới nhất về máy và giải mã thử ([[Dựng lại VPS từ đầu#Khôi phục database (bước 6)|cách làm]]).
- [ ] Ghi vào sổ của bạn những gì học được (RTO đo được, lỗi đã gặp). Phần này mới là thứ đáng giữ.

## Danh sách dọn

| # | Ở đâu | Làm gì | Kiểm tra |
|---|---|---|---|
| 1 | GitHub → Settings → Secrets and variables → **Variables** | Đặt `DEPLOY_ENABLED` = `false` (hoặc xóa) | Merge tiếp theo không còn job deploy |
| 2 | Nhà cung cấp VPS | **Xóa (destroy)** VPS và mọi snapshot. "Tắt" (power off) vẫn bị tính tiền ở hầu hết nhà cung cấp | Trang hóa đơn không còn dòng VPS |
| 3 | Quản lý DNS | Xóa bản ghi `A` của `shop.example.com` (IP cũ có thể được cấp cho người khác) | `nslookup shop.example.com` không còn ra IP cũ |
| 4 | Object storage | Xóa bucket và **hai key** (ghi, đọc) | |
| 5 | Healthchecks.io | Xóa hai check `backup`, `disk` (không thì bạn nhận email báo lỗi mỗi ngày) | |
| 6 | Uptime monitor | Xóa monitor | |
| 7 | GitHub → Settings (tài khoản) → Developer settings → Tokens | **Revoke** token đọc GHCR đã dùng trên VPS | |
| 8 | GitHub repo → Settings → Environments | Xóa environment `production` (xóa luôn secret `VPS_SSH_KEY`) | |
| 9 | GitHub → Packages | Xóa package `ondo-shop/api`, `ondo-shop/web` nếu không cần nữa | |
| 10 | Groq | Xóa API key | |
| 11 | Máy cá nhân | Xóa khóa SSH của CI nếu còn; dòng VPS cũ trong `~/.ssh/known_hosts` (`ssh-keygen -R IP`) | |
| 12 | Máy cá nhân · PowerShell, thư mục `ondo-shop-mau` | `docker compose down -v` rồi `docker image prune -a` để lấy lại ổ đĩa | `docker system df` |
| 12b | Máy cá nhân · PowerShell (nếu đã làm [[Lab SSH trên máy - tự khóa rồi tự cứu\|lab SSH]]) | `docker rm -f ssh-lab`, `docker image rm ondo-ssh-lab`, xóa `~/.ssh/ondo_ssh_lab*` và `~/.ssh/known_hosts_ssh_lab` | `docker ps -a` không còn `ssh-lab` |
| 13 | Tên miền trả phí | Tắt tự gia hạn nếu không dùng nữa | |

**Giữ lại**: khóa SSH cá nhân, age private key (nếu còn giữ backup), repo GitHub (để tham khảo sau này).

## Liên quan
- [[Trước khi bắt đầu#5. Tài khoản và chi phí|Tài khoản và chi phí]] · [[Bản đồ tra nhanh]]
