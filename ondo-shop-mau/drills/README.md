# drills/: diễn tập sự cố trên máy

| File | Dùng ở đâu |
|---|---|
| `drill.ps1` | Năm trang "Diễn tập sự cố và tự đánh giá - Chặng 1…5" của khóa học |
| `compose.drill.yaml` | Bản gốc của môi trường diễn tập; `drill.ps1` chép nó vào `su-co/` rồi cài lỗi vào bản chép |
| `ssh-lab/` | Trang "Lab SSH trên máy - tự khóa rồi tự cứu" |
| `tai-slo.js` | Bài 16, Bài tập 4: kịch bản k6 đo tải **và** kiểm nội dung trả về (mã HTTP, JSON, dữ liệu nghiệp vụ) |

```powershell
# Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau
./drills/drill.ps1 -DanhSach      # các ca, theo chặng
./drills/drill.ps1 -Chang 1       # dựng môi trường sạch, cài một lỗi ngẫu nhiên của Chặng 1
./drills/drill.ps1 -Check         # tiêu chí khôi phục: ĐẠT / CHƯA ĐẠT
./drills/drill.ps1 -DapAn         # đáp án tóm tắt, chỉ mở khi đã xong
./drills/drill.ps1 -Sach          # môi trường diễn tập không cài lỗi (Bài 16 đo tải trên nó)
./drills/drill.ps1 -Reset         # xóa môi trường diễn tập
```

Cần PowerShell 7.2 trở lên. Mac, Linux: chạy trong `pwsh` (cài theo trang "Trước khi bắt đầu" của khóa học). Đã chạy thử bằng `pwsh` 7.4 trên Ubuntu; chưa chạy thử trên macOS.

An toàn:

- Môi trường diễn tập là project Compose riêng `ondo-drill`: mạng `172.30.72.0/24`, cổng `127.0.0.1:18000` (trang) và `127.0.0.1:18080` (API), volume `ondo-drill_pgdata`, `ondo-drill_dpkeys`. Nó không đụng lab `ondo-lab` của Lab 1.
- `-Reset` chỉ chạy `docker compose down -v` cho project `ondo-drill` và `ondo-drill-moi` (ca 7 tạo ra), rồi xóa thư mục `su-co/`.
- `su-co/` chứa `.env` với bí mật ngẫu nhiên và đáp án của ca đang diễn tập. Nó nằm trong `.gitignore` và không vào file ZIP của khóa học.
- Muốn tự thử sức: đừng đọc `drill.ps1` và `compose.drill.yaml` trước khi xong một ca, vì chúng chứa lỗi và đáp án.
