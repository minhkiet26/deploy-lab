---
tags: [devops]
loai: hướng dẫn
---

# Git tối thiểu cho khóa này

> [!abstract] Đọc trước Chặng 3
> Từ Lab 2, bạn đẩy code lên GitHub, tạo nhánh, mở Pull Request, merge và revert. Trang này dạy đúng chừng đó, theo thứ tự bạn sẽ gặp. Mất khoảng 40 phút nếu làm theo.

## 1. Năm từ cần biết

| Từ | Nói bằng lời thường |
|---|---|
| **Repository (repo)** | Thư mục dự án có kèm toàn bộ lịch sử thay đổi. Có bản trên máy bạn và bản trên GitHub |
| **Commit** | Một lần "chụp ảnh" các thay đổi, kèm lời mô tả. Mỗi commit có một mã **SHA** dài 40 ký tự, ví dụ `9d4de32…`, không bao giờ trùng |
| **Branch (nhánh)** | Một dòng commit riêng. `main` là nhánh chính, thứ sẽ được deploy. Làm tính năng mới thì tách nhánh khác để không đụng `main` |
| **Pull Request (PR)** | Lời đề nghị "gộp nhánh của tôi vào `main`" trên GitHub. CI chạy kiểm tra trên PR; người khác đọc và duyệt |
| **Merge** | Gộp PR vào `main`. Sau merge, `main` có thêm commit của bạn và CI/CD bắt đầu đóng gói, deploy |

## 2. Cấu hình lần đầu

**Máy cá nhân · PowerShell**

```powershell
git config --global user.name "Ten Cua Ban"
git config --global user.email "email-ban-dung-cho-github@example.com"
git config --global init.defaultBranch main
```

Trên Windows, giữ mặc định của Git (`core.autocrlf=true`). Dự án mẫu có file `.gitattributes` ép các script Linux luôn xuống dòng kiểu LF, nên không bị lỗi `\r` khi chạy trong container.

## 3. Đưa dự án mẫu lên GitHub (làm ở đầu Lab 2)

1. Trên github.com: **New repository** → tên `ondo-shop` → **Public** (xem lý do ở [[Trước khi bắt đầu#5. Tài khoản và chi phí|Trước khi bắt đầu]]) → **không** tick thêm README → Create.
2. **Máy cá nhân · PowerShell**, ở thư mục `ondo-shop-mau`:

```powershell
git init
git add .
git status                      # kiểm tra: KHÔNG được thấy file .env trong danh sách
git commit -m "Dự án mẫu ban đầu"
git remote add origin https://github.com/TEN_BAN/ondo-shop.git
git push -u origin main
```

Lần push đầu, Git mở cửa sổ đăng nhập GitHub trên trình duyệt. Đăng nhập là xong; Git nhớ cho lần sau.

> [!warning] Nếu lỡ thấy `.env` trong `git status`
> Dừng lại, **đừng** commit. Kiểm tra file `.gitignore` có dòng `.env`. Đã lỡ push mật khẩu lên GitHub thì coi như mật khẩu đã lộ: đổi mật khẩu đó, xóa commit chưa đủ.

## 4. Vòng làm việc hằng ngày: nhánh → PR → merge

```powershell
git switch main
git pull                                   # lấy main mới nhất về
git switch -c doi-tieu-de                  # tạo nhánh mới và chuyển sang nó
# ... sửa file ...
git add .
git commit -m "Đổi tiêu đề trang chủ"
git push -u origin doi-tieu-de             # đẩy nhánh lên GitHub
```

Sau lệnh push, GitHub in một link "Create a pull request". Mở link đó, bấm **Create pull request**. Tab **Checks** hiện các job CI đang chạy. Tất cả xanh thì bấm **Merge pull request**.

Merge xong, về máy:

```powershell
git switch main
git pull
git branch -d doi-tieu-de                  # xóa nhánh đã gộp
```

## 5. Hoàn tác một thay đổi đã merge: revert

Bản mới lỗi và bạn muốn bỏ thay đổi khỏi `main` (Lab 4):
- **Trên GitHub**: mở PR đã merge → nút **Revert** → GitHub tạo một PR mới đảo ngược thay đổi → merge PR đó.
- **Trên máy**: `git revert SHA_CUA_COMMIT` rồi push lên nhánh mới và mở PR như thường.

`revert` **thêm** một commit đảo ngược, không xóa lịch sử. Đây là cách an toàn khi nhiều người cùng làm.

## 6. Xem lịch sử

```powershell
git log --oneline -10            # 10 commit gần nhất, SHA rút gọn và lời mô tả
git show --stat HEAD             # commit mới nhất đổi những file nào
git rev-parse HEAD               # SHA đầy đủ 40 ký tự của commit hiện tại
```

`HEAD` nghĩa là "commit bạn đang đứng". SHA đầy đủ chính là thứ CI gắn vào image ở Bài 10.

## 7. Lỗi hay gặp

| Thông báo | Nghĩa và cách xử lý |
|---|---|
| `rejected ... (fetch first)` | Trên GitHub có commit mà máy bạn chưa có. Chạy `git pull` rồi push lại |
| `Your branch is behind 'origin/main'` | Máy bạn cũ hơn GitHub. `git pull` |
| `CONFLICT (content)` | Hai người sửa cùng một dòng. Mở file, chọn giữ phần nào, xóa các dòng `<<<<<<<`, `=======`, `>>>>>>>`, rồi `git add` và `git commit` |
| `Permission denied` khi push | Sai tài khoản GitHub, hoặc repo không phải của bạn. Kiểm tra `git remote -v` |
| `protected branch` khi push thẳng lên `main` | Đúng ý đồ của Lab 2: phải đi qua PR |

## Liên quan
- [[Trước khi bắt đầu]] · [[Lab 2 - CI đầu tiên và image trên GHCR]] · [[Từ điển cho người mới]]
- Tài liệu chính thức: [GitHub Docs: Hello World](https://docs.github.com/en/get-started/start-your-journey/hello-world)
