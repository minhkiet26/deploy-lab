---
tags: [devops]
loai: hướng dẫn
nguon_kiem_tra: 2026-12-16
---

# Lab SSH trên máy: tự khóa rồi tự cứu

> [!abstract] Khi nào dùng
> - Trước hoặc song song [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]] Phần 3: bạn sắp tắt đăng nhập bằng mật khẩu trên VPS và sợ tự khóa mình ra ngoài.
> - Lab dựng một "VPS" Ubuntu 24.04 giả bằng container, chỉ nghe ở `127.0.0.1:2222`. Làm hỏng bao nhiêu lần cũng được, không tốn tiền, không ai từ Internet vào được.
> - Khoảng 30 phút. Cần Docker Desktop đang chạy và PowerShell 7. File lab nằm trong dự án mẫu: `ondo-shop-mau/drills/ssh-lab/`.

> [!info] Mức kiểm chứng
> **[Đã chạy 16/12/2026]**: mọi lệnh và kết quả trên trang này chạy trên Windows 11, Docker Desktop, image `ubuntu:24.04` (OpenSSH của Ubuntu 24.04), client `ssh` có sẵn trong Windows.

## Lab khác VPS thật ở đâu

Container không có systemd, nên vài lệnh đổi tên. Ý nghĩa thì giữ nguyên:

| Trên VPS thật | Trong lab | Ghi chú |
|---|---|---|
| `sudo systemctl reload ssh` | `sudo kill -HUP "$(cat /run/sshd.pid)"` | Cùng một việc: gửi tín hiệu `HUP` để sshd đọc lại cấu hình |
| `sudo journalctl -u ssh` | `docker logs ssh-lab` (gõ ở máy bạn) | Log của sshd |
| Console web của nhà cung cấp VPS | `docker exec -it ssh-lab bash` (gõ ở máy bạn) | Đường vào **không** đi qua SSH |
| `sudo systemctl restart ssh` từ console | `docker restart ssh-lab` | Bật lại sshd sau khi sửa |
| sshd chết: `Connection refused` | sshd chết: `Connection closed by 127.0.0.1 port 2222` | Docker Desktop nhận kết nối thay rồi đóng |
| `sudo` hỏi mật khẩu của `deploy` | `sudo` không hỏi | Chỉ cho gọn trong lab |

## Mốc 1: Dựng lab và kết nối lần đầu

```powershell
# Máy cá nhân · PowerShell 7, thư mục ondo-shop-mau/drills/ssh-lab
New-Item -ItemType Directory -Force "$HOME\.ssh" | Out-Null
ssh-keygen -t ed25519 -f "$HOME\.ssh\ondo_ssh_lab" -N "" -C ssh-lab   # khóa RIÊNG cho lab, không passphrase
docker build -t ondo-ssh-lab .
docker run -d --init --name ssh-lab -p 127.0.0.1:2222:22 -e PUBKEY="$(Get-Content $HOME\.ssh\ondo_ssh_lab.pub)" ondo-ssh-lab
```

- `-N ""` là passphrase rỗng. **Đừng** gõ `-N '""'`: PowerShell gửi nguyên hai dấu nháy, passphrase thành `""`, và lúc đăng nhập bạn nhận `Permission denied` mà không hiểu vì sao [Đã chạy].
- `127.0.0.1:2222`: chỉ máy bạn vào được ([[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]).
- Lab dùng file `known_hosts` riêng để không trộn với VPS thật của bạn.

Tạo một lệnh ngắn cho lab. Mỗi cửa sổ PowerShell mới phải chạy lại dòng này:

```powershell
function Enter-SshLab { ssh -i "$HOME\.ssh\ondo_ssh_lab" -p 2222 -o UserKnownHostsFile="$HOME\.ssh\known_hosts_ssh_lab" deploy@127.0.0.1 @args }
```

**Kết nối lần đầu, kiểm vân tay như với VPS thật** ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 1. SSH và hai loại "dấu vân tay"|Bài 6 Phần 1]]). Trước khi gõ `yes`, mở một cửa sổ khác và lấy vân tay qua "console":

```powershell
docker exec ssh-lab ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Hai chuỗi `SHA256:...` phải trùng nhau. Trùng thì gõ `yes` trong cửa sổ đang chờ `Enter-SshLab`. Mỗi container tạo bộ host key riêng khi khởi động lần đầu; `docker restart` giữ nguyên bộ đó.

## Mốc 2: Vì sao `sshd -T` vẫn in giá trị cũ

Trong phiên SSH vừa mở (gọi là **cửa sổ 1**, không đóng tới hết lab):

```bash
# Lab · deploy (cửa sổ 1)
sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin) '
```

Kết quả: `permitrootlogin without-password` và `passwordauthentication yes`. Giờ cố tình đặt sai tên file:

```bash
printf 'PubkeyAuthentication yes\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n' \
  | sudo tee /etc/ssh/sshd_config.d/99-ondo-shop.conf > /dev/null
sudo sshd -t && echo "sshd -t OK"
sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin) '
```

**Dự đoán trước khi chạy:** `passwordauthentication` sẽ là gì?

> [!success]- Kết quả [Đã chạy]
> `sshd -t OK`, `permitrootlogin no`, nhưng `passwordauthentication yes`. Cú pháp đúng, mà một tùy chọn vẫn không ăn.

Tìm mọi chỗ đặt tùy chọn đó:

```bash
sudo grep -rinE '^\s*passwordauthentication' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/
```

```text
/etc/ssh/sshd_config.d/99-ondo-shop.conf:2:PasswordAuthentication no
/etc/ssh/sshd_config.d/50-cloud-init.conf:1:PasswordAuthentication yes
```

Hai luật **[Chính thức]** ([sshd_config(5)](https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html)):
1. Với phần lớn tùy chọn, **giá trị đọc được đầu tiên thắng**.
2. `Include` đọc các file khớp mẫu **theo thứ tự tên**. Ubuntu đặt `Include /etc/ssh/sshd_config.d/*.conf` ở **đầu** `sshd_config` (lab: dòng 12, trước mọi tùy chọn khác).

Vậy `50-cloud-init.conf` được đọc trước `99-ondo-shop.conf` và thắng. `PermitRootLogin` thì không file nào trước đặt, nên `99` vẫn ăn. Thứ tự `grep` in ra (99 trước 50) **không** phải thứ tự sshd đọc. `grep` chỉ dùng để tìm, thứ tự thì xem tên file.

Sửa bằng cách đổi tên, rồi kiểm và nạp lại:

```bash
sudo mv /etc/ssh/sshd_config.d/99-ondo-shop.conf /etc/ssh/sshd_config.d/00-ondo-shop.conf
sudo sshd -T | grep -E '^(passwordauthentication|permitrootlogin) '   # giờ cả hai là no
sudo sshd -t && sudo kill -HUP "$(cat /run/sshd.pid)" && echo reloaded
```

Thử từ **cửa sổ 2** (PowerShell mới, chạy lại dòng `function Enter-SshLab ...`):

```powershell
Enter-SshLab -o PubkeyAuthentication=no -o BatchMode=yes true   # chỉ thử mật khẩu
Enter-SshLab 'echo key-ok'
```

> [!success]- Kết quả [Đã chạy]
> Trước khi sửa: `Permission denied (publickey,password)`, server vẫn **mời** đăng nhập bằng mật khẩu. Sau khi sửa: `Permission denied (publickey)`, chữ `password` biến mất. Lệnh thứ hai in `key-ok`.

## Mốc 3: Tự khóa mình, cứu từ phiên đang mở

`AllowUsers` chỉ cho phép những user có tên trong danh sách. Ghi nhầm tên là tự khóa mình, mà **cú pháp vẫn đúng**:

```bash
# Lab · deploy (cửa sổ 1, vẫn đang mở)
echo 'AllowUsers admin' | sudo tee -a /etc/ssh/sshd_config.d/00-ondo-shop.conf > /dev/null
sudo sshd -t && echo "sshd -t OK" && sudo kill -HUP "$(cat /run/sshd.pid)" && echo reloaded
```

Cửa sổ 2: `Enter-SshLab 'echo vao-duoc'`. Máy bạn: `docker logs ssh-lab --tail 3`.

> [!success]- Kết quả [Đã chạy]
> `sshd -t OK`, `reloaded`. Cửa sổ 2: `Permission denied (publickey)`. Log: `User deploy from 172.17.0.1 not allowed because not listed in AllowUsers`. **Cửa sổ 1 vẫn gõ được lệnh**: reload không cắt phiên đang mở.

Cứu, **từ cửa sổ 1**:

```bash
sudo sed -i '/^AllowUsers/d' /etc/ssh/sshd_config.d/00-ondo-shop.conf
sudo sshd -t && sudo kill -HUP "$(cat /run/sshd.pid)" && echo reloaded
```

Cửa sổ 2 thử lại: in `vao-duoc`. Đây là lý do của luật "**mở thêm một phiên mới để thử trước khi đóng phiên cũ**".

## Mốc 4: Bỏ qua `sshd -t`, sshd chết

```bash
# Lab · deploy (cửa sổ 1)
echo 'PasswordAuthentcation no' | sudo tee -a /etc/ssh/sshd_config.d/00-ondo-shop.conf > /dev/null   # sai chính tả
sudo sshd -t; echo "sshd -t exit $?"
sudo kill -HUP "$(cat /run/sshd.pid)"   # cố tình reload dù sshd -t báo lỗi
```

> [!success]- Kết quả [Đã chạy]
> `sshd -t` in `line 5: Bad configuration option: PasswordAuthentcation` và `exit 255`. Sau khi reload, `docker logs` có `terminating, 1 bad configuration options`: **tiến trình nghe kết nối đã thoát**. Cửa sổ 1 vẫn sống, nhưng cửa sổ 2 nhận `Connection closed by 127.0.0.1 port 2222` (VPS thật: `Connection refused`). Không ai vào được nữa cho tới khi sshd chạy lại.

Cứu từ cửa sổ 1: xóa dòng sai, `sshd -t`, rồi trên VPS thật là `sudo systemctl restart ssh`; trong lab là `docker restart ssh-lab` (gõ ở máy bạn). Lab restart thì cửa sổ 1 cũng bị ngắt, nên làm Mốc 5 luôn.

## Mốc 5: Không còn phiên nào: dùng console

Đóng cửa sổ 1. Khóa mình hoàn toàn bằng một phiên mới (nếu Mốc 4 còn hỏng, sửa bằng console trước rồi làm tiếp):

```powershell
Enter-SshLab "printf 'PasswordAuthentication no\nAllowUsers admin\n' | sudo tee /etc/ssh/sshd_config.d/00-ondo-shop.conf > /dev/null; sudo sshd -t && sudo kill -HUP `$(cat /run/sshd.pid) && echo locked"
Enter-SshLab 'echo vao-duoc'   # Permission denied (publickey)
```

Giờ chỉ còn "console". Trên VPS thật là trang web của nhà cung cấp ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]] Bài tập 2):

```powershell
docker exec ssh-lab grep -rn . /etc/ssh/sshd_config.d/      # thấy dòng AllowUsers admin
docker exec ssh-lab rm /etc/ssh/sshd_config.d/00-ondo-shop.conf
docker exec ssh-lab sshd -t; "sshd -t exit $LASTEXITCODE"
docker restart ssh-lab
Enter-SshLab 'echo vao-duoc'
```

> [!success]- Kết quả [Đã chạy]
> `sshd -t exit 0`, rồi `vao-duoc`. Không có cảnh báo host key: restart giữ nguyên bộ khóa.
>
> Đã xóa cả file `00-ondo-shop.conf`, nên mật khẩu lại được mời (`50-cloud-init.conf`). Trên VPS thật, sau khi vào lại được thì viết lại file đúng như Mốc 2, `sshd -t`, reload, thử ở phiên mới.

## Tóm tắt thành quy trình cho VPS thật

1. Giữ một phiên đang mở suốt lúc sửa.
2. Sửa **một** file trong `/etc/ssh/sshd_config.d/`, tên bắt đầu bằng `00-`.
3. `sudo sshd -t` (cú pháp) **và** `sudo sshd -T | grep ...` (giá trị thật sự thắng). Không khớp thì `grep -rinE` tìm file đang thắng.
4. `sudo systemctl reload ssh`.
5. Mở **phiên mới** thử cả đường được phép (key) lẫn đường bị cấm (mật khẩu).
6. Phiên mới hỏng: hoàn tác **từ phiên cũ** (dời file đi, `sshd -t`, reload, thử lại). Hết phiên: console nhà cung cấp.

Firewall cùng một tinh thần: bật `ufw` từ một phiên đang mở, thử phiên mới ngay. Lỡ thiếu luật SSH thì từ phiên còn mở chạy `sudo ufw allow OpenSSH`; mất hết phiên thì dùng console ([[Bài 6 - SSH và chuẩn bị VPS Ubuntu#Phần 5. Firewall: thêm SSH **trước** khi bật|Bài 6 Phần 5]]). Lab này không có `ufw` vì container không tự quản firewall.

> [!todo] Tự đánh giá
> - [ ] Dự đoán đúng kết quả `sshd -T` ở Mốc 2 **trước** khi chạy, và giải thích bằng hai luật.
> - [ ] Ở Mốc 3, tự cứu được từ phiên đang mở mà không cần đọc lại lệnh.
> - [ ] Ở Mốc 5, vào lại được chỉ bằng "console" trong vòng 5 phút.
> - [ ] Viết được quy trình 6 bước ở trên bằng lời của mình vào [[Sổ vận hành mẫu|sổ vận hành]].

## Dọn dẹp

```powershell
docker rm -f ssh-lab
docker image rm ondo-ssh-lab
Remove-Item "$HOME\.ssh\ondo_ssh_lab", "$HOME\.ssh\ondo_ssh_lab.pub", "$HOME\.ssh\known_hosts_ssh_lab"
```

Khóa `ondo_ssh_lab` chỉ dùng cho lab này. **Không** thêm nó vào VPS thật.

## Liên quan
- [[Bài 6 - SSH và chuẩn bị VPS Ubuntu]] · [[SSH key]] · [[Firewall]]
- [[00 - Mục lục]]
