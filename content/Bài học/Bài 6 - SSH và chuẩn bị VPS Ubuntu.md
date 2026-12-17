---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 6: SSH và chuẩn bị VPS Ubuntu

> [!abstract] Mục tiêu bài
> Đăng nhập VPS bằng [[SSH key]] và **kiểm tra đúng máy** qua fingerprint; tạo tài khoản `deploy`; tắt đăng nhập mật khẩu **mà không tự khóa mình ở ngoài**; cài Docker Engine từ kho chính thức; bật [[Firewall]] chỉ mở 22/80/443; đăng nhập GHCR bằng token **chỉ đọc** để sau này kéo image.
> **Thời gian:** khoảng 90 phút (nếu đã có VPS) · **Cần:** [[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]]. Phần thực hành cần một VPS Ubuntu 24.04 x64 mới, và Phần 7 cần image đã có trên GHCR từ [[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]]. Theo [[Lộ trình - Từ laptop đến VPS có CI-CD#Lịch học gợi ý (5–7 giờ mỗi tuần, 12 tuần)|lịch học]], tuần 3 bạn **chỉ đọc** bài này (và tập SSH trên máy ở [[Lab SSH trên máy - tự khóa rồi tự cứu|Lab SSH]]); tuần 6 mới thuê VPS và làm theo.
>
> **Khi nào thuê VPS:** theo [[Lộ trình - Từ laptop đến VPS có CI-CD#Lịch học gợi ý (5–7 giờ mỗi tuần, 12 tuần)|lịch học]], đọc bài này ở tuần 3 nhưng chỉ thuê VPS và làm theo ở tuần 6, ngay trước Bài 11, để không trả tiền máy chưa dùng.

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Muốn xin chứng chỉ bằng HTTP-01 thì cổng nào phải mở?
> 2. Nhận được 502 từ Nginx: những tầng nào chắc chắn đã chạy được?
> 3. Origin gồm những phần nào?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

> [!warning] Mức kiểm chứng
> Lệnh trong bài theo tài liệu chính thức Ubuntu, Docker, GitHub được dẫn link và đã soát kỹ, nhưng chưa chạy trên một VPS thật. Làm theo đúng thứ tự, **giữ phiên SSH cũ mở** ở mọi bước đụng tới SSH hay firewall.

## Vấn đề mở đầu

Ba cách tự khóa mình ra khỏi VPS phổ biến nhất: tắt đăng nhập mật khẩu trước khi thử key; bật UFW trước khi cho phép SSH; đóng phiên cũ trước khi thử phiên mới. Bài này sắp thứ tự sao cho **luôn còn một đường lui**: phiên SSH đang mở và console cứu hộ của nhà cung cấp.

---

## Phần 1. SSH và hai loại "dấu vân tay"

**SSH** tạo kết nối mã hóa để chạy lệnh trên máy khác. Sau khi đăng nhập, `ls`, `mkdir` tác động lên **VPS**; `exit` trả về máy bạn. Đóng cửa sổ SSH **không** tắt VPS **[Chính thức]** ([Ubuntu: OpenSSH server](https://ubuntu.com/server/docs/openssh-server/)).

| Thứ | Nằm ở đâu | Dùng để |
|---|---|---|
| **Khóa riêng** của bạn | Chỉ trên laptop | Chứng minh **bạn** là ai |
| **Khóa công khai** của bạn | `~/.ssh/authorized_keys` của tài khoản trên VPS | VPS nhận ra bạn |
| **Host key** của VPS | `/etc/ssh/ssh_host_*` trên VPS | Laptop chắc rằng đang nói chuyện **đúng máy** |

Lần đầu SSH, máy hỏi có tin host key không. **Đối chiếu fingerprint** với giá trị đọc qua **console web** của nhà cung cấp:

```bash
# VPS · console của nhà cung cấp
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
```

Khớp mới gõ `yes`. Sau này SSH báo host key **đổi** thì dừng lại tìm nguyên nhân (cài lại VPS? nhầm IP?), đừng xóa `known_hosts` cho hết cảnh báo.

## Phần 2. Tạo khóa và tài khoản `deploy`

**Máy cá nhân · PowerShell** (chọn tên file chưa tồn tại, đặt passphrase cho khóa quản trị):

```powershell
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\ondo_vps" -C "ondo-shop-vps-admin"
Get-Content "$env:USERPROFILE\.ssh\ondo_vps.pub"
```

Chỉ dán nội dung file **`.pub`** vào dashboard khi tạo VPS hoặc vào `authorized_keys`. Không bao giờ gửi file không có đuôi `.pub` đi đâu.

> [!warning] Chọn VPS chip **x86_64 (amd64)**, không phải ARM
> CI của khóa chỉ build image cho `amd64`. Trên VPS ARM (`uname -m` in `aarch64`), container báo `exec format error`. Một số nhà cung cấp bán ARM rẻ hơn: đọc kỹ cấu hình trước khi thuê.

**Lần đăng nhập đầu tiên.** Khi tạo VPS, bạn đã dán `ondo_vps.pub` vào dashboard. Nhà cung cấp gắn nó cho tài khoản ban đầu: `root` (phần lớn nhà cung cấp) hoặc `ubuntu` (một số, ví dụ ảnh Ubuntu trên AWS); trang chi tiết VPS ghi rõ tên nào.

```powershell
# Máy cá nhân · PowerShell
ssh -i "$env:USERPROFILE\.ssh\ondo_vps" -o IdentitiesOnly=yes root@203.0.113.10     # hoặc ubuntu@...
```

Lần đầu SSH hỏi `Are you sure you want to continue connecting`: đối chiếu fingerprint như Phần 1 rồi mới gõ `yes`. Tiếp theo nó hỏi passphrase **của khóa** (cái bạn đặt lúc `ssh-keygen`), không phải mật khẩu VPS.

**VPS · Bash**, trong phiên vừa mở (`root` thì bỏ chữ `sudo` cũng được):

```bash
sudo adduser deploy
sudo usermod -aG sudo deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo nano /home/deploy/.ssh/authorized_keys       # dán dòng .pub, Ctrl+O Enter, Ctrl+X
sudo chown deploy:deploy /home/deploy/.ssh/authorized_keys
sudo chmod 600 /home/deploy/.ssh/authorized_keys
```

`700` cho thư mục và `600` cho file: chỉ chủ sở hữu đọc được. **Không** dùng `777`.

`adduser deploy` hỏi **mật khẩu mới** (gõ hai lần, không hiện chữ), rồi họ tên, số phòng... (Enter để bỏ qua), cuối cùng `Is the information correct? [Y/n]` (Enter). Mật khẩu này là cái `sudo` hỏi mỗi khi `deploy` chạy lệnh quản trị (đăng nhập SSH vẫn bằng khóa). Sinh bằng trình quản lý mật khẩu và **cất vào đó**: Lab 4, Lab 5 và mọi lần `sudo` sau này đều cần.

**Giữ phiên này mở.** Mở **terminal thứ hai** trên máy bạn:

```powershell
ssh -i "$env:USERPROFILE\.ssh\ondo_vps" -o IdentitiesOnly=yes deploy@203.0.113.10
```

Trong phiên mới: `whoami` ra `deploy`, `sudo -v` không lỗi. Chỉ khi đó mới sang Phần 3.

## Phần 3. Tắt đăng nhập bằng mật khẩu

```bash
sudo nano /etc/ssh/sshd_config.d/00-ondo-shop.conf
```

```text
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
```

```bash
sudo sshd -t                                  # kiểm tra cú pháp
sudo sshd -T | grep -E 'passwordauthentication|kbdinteractiveauthentication|permitrootlogin|pubkeyauthentication'
sudo systemctl reload ssh
```

- OpenSSH dùng **giá trị đầu tiên** gặp được cho nhiều tùy chọn, nên file tên `00-...` được đọc trước các file cloud-init (thường `50-cloud-init.conf`). `sshd -T` in **cấu hình đang có hiệu lực**: đọc nó, đừng đoán **[Chính thức]** ([sshd_config man page](https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html)).
- Chỉ `reload` khi `sshd -t` không báo lỗi. Mở **thêm** một phiên mới để thử trước khi đóng phiên cũ.

> [!question]- "`sshd -t` không lỗi mà `sshd -T` vẫn in giá trị cũ?"
> `sshd -t` chỉ kiểm **cú pháp**, không cho biết giá trị nào thắng. Tìm mọi chỗ đặt tùy chọn đó:
> ```bash
> sudo grep -rinE '^\s*passwordauthentication' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/
> ```
> Hai luật **[Chính thức]** ([sshd_config(5)](https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html)): với phần lớn tùy chọn, **giá trị đọc được đầu tiên thắng**; `Include` đọc các file **theo thứ tự tên**. Ubuntu đặt `Include /etc/ssh/sshd_config.d/*.conf` ở **đầu** `sshd_config`, nên file trong `sshd_config.d/` thắng dòng trong `sshd_config`, và `00-...` thắng `50-cloud-init.conf`. Thứ tự `grep` in ra **không** phải thứ tự sshd đọc: xem tên file.
>
> [Đã chạy] trên Ubuntu 24.04: file `99-ondo-shop.conf` ghi `PasswordAuthentication no`, `50-cloud-init.conf` ghi `yes` → `sshd -T` in `yes`; đổi tên thành `00-...` → `no`.

> [!warning] Phiên mới không vào được: hoàn tác từ phiên đang mở
> `reload` **không** cắt phiên đang mở [Đã chạy]. Vì vậy, khi phiên thử bị từ chối:
> 1. **Không** đóng phiên cũ.
> 2. Dời file vừa sửa ra chỗ khác: `sudo mv /etc/ssh/sshd_config.d/00-ondo-shop.conf /root/`.
> 3. `sudo sshd -t && sudo systemctl reload ssh`.
> 4. Thử lại ở phiên mới. Vào được thì đọc lại file (`sudo cat /root/00-ondo-shop.conf`), tìm dòng sai, đặt lại và lặp lại từ đầu.
> 5. Lỡ đóng hết phiên: vào bằng console web của nhà cung cấp (Bài tập 2).
>
> Lỗi khó thấy nhất là cấu hình **đúng cú pháp** nhưng khóa bạn, ví dụ `AllowUsers` ghi sai tên: `sshd -t` không báo gì. Tập cả ba kiểu hỏng trên máy, không tốn VPS: [[Lab SSH trên máy - tự khóa rồi tự cứu]].

## Phần 4. Cập nhật và cài Docker Engine

```bash
cat /etc/os-release && uname -m          # phải thấy Ubuntu 24.04 và x86_64; aarch64 = ARM, xem cảnh báo ở Phần 2
sudo apt update && sudo apt upgrade
sudo apt install ca-certificates curl git ufw nginx jq unzip openssl dnsutils util-linux
```

> [!info] Màn hình tím trong lúc `apt upgrade`
> Có thể hiện hộp thoại nền tím:
> - **Daemons using outdated libraries / Which services should be restarted?**: giữ lựa chọn sẵn, nhấn **Enter** (Tab tới `<Ok>` nếu cần).
> - **Pending kernel upgrade**: chỉ là thông báo, **Enter**. Kernel mới có hiệu lực sau khi `sudo reboot` (xem mục "Bản vá bảo mật tự động").
> - **A new version of configuration file ... is available** (thường là `sshd_config`): chọn **keep the local version currently installed**, vì nhà cung cấp đã chỉnh file đó.
>
> Phím mũi tên để chọn, Space để tích, Enter để xác nhận.

Cài Docker từ **kho chính thức của Docker**, không dùng gói `docker.io` cũ hay script không rõ nguồn **[Chính thức]** ([Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)):

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<'EOF'
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: amd64
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo docker run --rm hello-world
sudo systemctl enable --now docker nginx
```

> [!tip] Đối chiếu lại trang chính thức
> Cách khai báo kho apt của Docker thay đổi theo thời gian. Trước khi chạy, mở trang [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) và làm theo bản **hiện tại** nếu khác bài.

Trên VPS **không cần** cài .NET SDK hay Node: chúng nằm trong image hoặc chạy trên runner CI.

### Cho user `deploy` dùng Docker

Mọi bài sau chạy `docker compose` bằng user `deploy` **không có `sudo`**: token GHCR (Phần 7) nằm trong thư mục nhà của `deploy`, chạy bằng `sudo` thì Docker tìm token trong thư mục của root và `pull` báo `denied`. Vì vậy cho `deploy` vào nhóm `docker`:

```bash
sudo usermod -aG docker deploy
exit                                   # thoát hẳn phiên SSH...
```

```powershell
ssh -i "$env:USERPROFILE\.ssh\ondo_vps" deploy@203.0.113.10    # ...rồi vào lại: nhóm mới chỉ có hiệu lực ở phiên mới
```

```bash
id                                     # phải thấy ...,docker trong danh sách groups
docker run --rm hello-world            # KHÔNG có sudo, phải chạy được
```

> [!danger] Nhóm `docker` gần như là quyền root
> Như [[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]] đã nói, ai gọi được Docker thì mount được cả ổ đĩa của VPS vào container. Từ giờ, **ai có shell của `deploy` = có quyền root**. Hệ quả:
> - Khóa SSH của bạn (có passphrase) là khóa quản trị: giữ kỹ.
> - Khóa SSH của CI ([[Bài 12 - CD tự động qua SSH|Bài 12]]) **bắt buộc** bị ép chạy đúng một lệnh (`command=` trong `authorized_keys`), không bao giờ được mở shell. Đây không phải "cho chặt hơn" mà là điều kiện để cách làm này an toàn.
>
> Xem [[sudo và user deploy]].

### Bản vá bảo mật tự động

Ubuntu cài sẵn `unattended-upgrades`: mỗi ngày tự cài bản vá bảo mật. Kiểm tra nó đang bật:

```bash
systemctl status unattended-upgrades --no-pager
cat /etc/apt/apt.conf.d/20auto-upgrades      # hai dòng đều phải là "1"
```

Bản vá kernel chỉ có tác dụng **sau khi khởi động lại**, và mặc định máy **không** tự khởi động lại. Khi file `/var/run/reboot-required` xuất hiện, chọn giờ vắng khách rồi `sudo reboot`: container có `restart: unless-stopped` tự chạy lại, website ngừng khoảng 1–2 phút. Muốn tự động: đặt `Unattended-Upgrade::Automatic-Reboot "true";` và `Unattended-Upgrade::Automatic-Reboot-Time "04:00";` trong `/etc/apt/apt.conf.d/50unattended-upgrades` **[Chính thức]** ([Ubuntu: Automatic updates](https://ubuntu.com/server/docs/package-management#automatic-updates)).

## Phần 5. Firewall: thêm SSH **trước** khi bật

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

**[Chính thức]** ([Ubuntu: Firewalls](https://ubuntu.com/server/docs/firewalls/)). Kiểm tra cả **firewall của nhà cung cấp** trên dashboard. Nhớ [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]: cổng Docker publish có thể vượt UFW, nên database không bao giờ có `ports:`.

**Máy cá nhân · PowerShell:**

```powershell
Test-NetConnection 203.0.113.10 -Port 22
Test-NetConnection 203.0.113.10 -Port 80
```

Mở `http://IP_VPS` thấy trang "Welcome to nginx!" là Nginx đã chạy, **chưa phải** Ondo-Shop.

## Phần 6. Thư mục ứng dụng và giờ hệ thống

```bash
sudo install -d -m 755 -o deploy -g deploy /opt/ondo-shop/run
sudo install -d -m 700 -o deploy -g deploy /var/backups/ondo-shop
timedatectl status
```

Đồng hồ phải đồng bộ (`System clock synchronized: yes`): TLS, cookie đăng nhập và log đều dựa vào giờ.

### Chép file từ máy bạn lên VPS: `scp`

Các bài sau cần đưa vài file cấu hình (`compose.yaml`, cấu hình Nginx, script) từ dự án mẫu lên VPS. `scp` có sẵn trong Windows 10/11, dùng cùng khóa SSH:

```powershell
# Máy cá nhân · PowerShell, ở thư mục ondo-shop-mau
scp -i "$env:USERPROFILE\.ssh\ondo_vps" deploy/vps/compose.yaml deploy@203.0.113.10:/opt/ondo-shop/run/
scp -i "$env:USERPROFILE\.ssh\ondo_vps" deploy/vps/nginx-ondo-shop.conf deploy@203.0.113.10:/tmp/
```

Cú pháp: `scp FILE_TREN_MAY USER@IP:THU_MUC_TREN_VPS`. User `deploy` chỉ ghi được vào thư mục của nó (như `/opt/ondo-shop/run`, `/tmp`); file cần nằm ở `/etc` hay `/usr/local/sbin` thì chép vào `/tmp` trước rồi `sudo install` trên VPS. Không bao giờ `scp` file `.env` của máy bạn lên VPS: `.env` trên VPS tạo riêng với mật khẩu riêng.

## Phần 7. VPS kéo image riêng tư từ GHCR

Trên VPS **không có source code**. Mọi phiên bản Ondo-Shop đến dưới dạng image do CI đẩy lên GitHub Container Registry ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]). Image mới tạo trên GHCR mặc định **riêng tư**, nên VPS cần một thông tin đăng nhập **chỉ đọc**.

| Kết nối | Bí mật nằm ở | Quyền |
|---|---|---|
| Laptop → VPS | Khóa riêng trên laptop | Quản trị |
| VPS → GHCR | Token trong `~/.docker/config.json` của `deploy` | **Chỉ** kéo image (`read:packages`) |

1. Trên GitHub: **Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token**. Chỉ tích **`read:packages`**, đặt hạn dùng (ví dụ 90 ngày), ghi ngày hết hạn vào sổ vận hành **[Chính thức]** ([Working with the Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)).
2. Trên VPS, đăng nhập **bằng stdin** để token không nằm trong lịch sử shell:

```bash
# VPS · tài khoản deploy, KHÔNG dùng sudo
read -rs GHCR_TOKEN                        # dán token, Enter (không hiện ra màn hình)
printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u TEN_GITHUB_CUA_BAN --password-stdin
unset GHCR_TOKEN
chmod 600 ~/.docker/config.json
```

`TEN_GITHUB_CUA_BAN` là **tên tài khoản GitHub** (ví dụ `nguyenvana`), không phải user Linux `deploy`. Hai tên này không liên quan: `deploy` là tài khoản trên VPS, còn `-u` cho GHCR biết token thuộc người dùng GitHub nào. Chạy **không** `sudo` để token được lưu ở `/home/deploy/.docker/config.json`, đúng chỗ các lệnh `docker compose` sau này của `deploy` sẽ đọc.

Docker lưu token trong `~/.docker/config.json` dưới dạng base64, tức là **không được mã hóa**; quyền 600 là lớp bảo vệ chính. Lúc này chưa có image nào để kéo; bạn sẽ dùng thông tin đăng nhập này ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]].

> [!info] Không dùng token có quyền ghi
> Token trên VPS chỉ cần **đọc**. Quyền ghi package chỉ có trong `GITHUB_TOKEN` của job CI, tồn tại trong vài phút. Lộ token trên VPS thì kẻ xấu chỉ tải được image, không thay được image.

> [!tip]- Còn Deploy key thì sao?
> [[Deploy key]] cho phép VPS `git clone` một repo riêng tư, chỉ cần khi VPS **tự build từ source**. Khóa học này build trên CI, nên VPS không cần đọc source.
## Tóm tắt nhớ nhanh

- Ba thứ khác nhau: khóa riêng của bạn, khóa công khai trong `authorized_keys`, host key của VPS.
- Đối chiếu fingerprint qua console nhà cung cấp trước khi gõ `yes`.
- Thứ tự an toàn: tạo `deploy` → thử ở phiên mới → mới tắt mật khẩu → `sshd -t` → reload → thử phiên mới nữa.
- `ufw allow OpenSSH` **trước** `ufw enable`.
- Docker từ kho chính thức. VPS không cần SDK.
- VPS kéo image từ GHCR bằng token chỉ `read:packages`; VPS không có source.

## Nguồn chính nên đọc
- [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/): luôn làm theo bản hiện tại.
- [Working with the Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry): đọc phần *Authenticating*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: **luôn giữ một phiên SSH đang mở** khi sửa SSH hay UFW. Bị từ chối kết nối thì chạy `ssh -v deploy@IP` và đọc vài dòng cuối: nó cho biết khóa nào được thử và bị từ chối ở đâu. Mất hẳn SSH thì vào console cứu hộ của nhà cung cấp.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. SSH lần đầu hiện fingerprint của máy chủ. Bạn nên làm gì trước khi gõ `yes`?
> - A. Gõ `yes` luôn vì đây là lần đầu kết nối
> - B. Xóa file `known_hosts` rồi thử kết nối lại
> - C. So với fingerprint đọc từ console nhà cung cấp
> - D. Tắt `StrictHostKeyChecking` cho lần đầu này
>
> > [!success]- Đáp án: C
> > Fingerprint chứng minh bạn đang nói chuyện đúng VPS. Phải đối chiếu qua một kênh tin cậy khác đường SSH.

> [!question] 2. Thứ tự nào **an toàn** khi bật firewall trên VPS mới?
> - A. `ufw enable` rồi mới `ufw allow OpenSSH`
> - B. `ufw allow OpenSSH` rồi mới `ufw enable`
> - C. Tắt SSH, bật firewall, rồi bật lại SSH
> - D. Bật firewall từ máy cá nhân qua PowerShell
>
> > [!success]- Đáp án: B
> > Bật trước khi cho phép SSH có thể cắt phiên hiện tại và khóa bạn ở ngoài.

> [!question] 3. Bạn đặt `PasswordAuthentication no` trong file `99-ondo.conf` nhưng `sshd -T` vẫn in `passwordauthentication yes`. Nguyên nhân khả dĩ?
> - A. Một file được đọc trước đã đặt giá trị `yes`
> - B. Phải khởi động lại toàn bộ VPS mới có hiệu lực
> - C. Tùy chọn này chỉ đọc từ file `/etc/ssh/ssh_config`
> - D. File cấu hình phải có đuôi `.yaml` mới được đọc
>
> > [!success]- Đáp án: A
> > Với nhiều tùy chọn, sshd lấy giá trị đầu tiên. Đặt file có tên sắp xếp trước (ví dụ `00-...`) và đọc `sshd -T` để xác nhận.

> [!question] 4. VPS cần kéo image riêng tư từ GHCR. Thông tin đăng nhập nào phù hợp?
> - A. Khóa SSH quản trị dùng để vào VPS
> - B. Token có quyền `write:packages` và `repo`
> - C. Token classic chỉ có quyền `read:packages`
> - D. `GITHUB_TOKEN` chép từ một lần chạy workflow
>
> > [!success]- Đáp án: C
> > Quyền tối thiểu để đọc package. `GITHUB_TOKEN` hết hạn khi job kết thúc; token có quyền ghi để lộ thì kẻ xấu thay được image.

> [!question] 5. Vì sao VPS chạy Ondo-Shop bằng Docker không cần cài .NET SDK?
> - A. Vì Ubuntu đã có sẵn .NET SDK mặc định
> - B. Vì SDK và runtime đã nằm trong các image
> - C. Vì Nginx tự biên dịch code C# khi chạy
> - D. Vì .NET chỉ chạy được trên Windows Server
>
> > [!success]- Đáp án: B
> > SDK dùng trong giai đoạn build (trên máy build hoặc CI), runtime nằm trong image `aspnet`.

## Thực hành

### Bài tập 1: Dựng VPS an toàn
Làm Phần 2 → 6 trên VPS mới. Sau mỗi phần, chạy kiểm tra tương ứng và ghi kết quả vào sổ.

> [!success]- Kết quả mong đợi
> Phiên mới bằng `deploy` vào được với key; thử `ssh -o PubkeyAuthentication=no deploy@IP` bị từ chối với `Permission denied (publickey)`. `id` có nhóm `docker`; `docker run --rm hello-world` **không sudo** thành công. `ufw status` chỉ có OpenSSH, 80, 443. `http://IP` hiện trang chào Nginx.

### Bài tập 2: Diễn tập khóa ngoài (an toàn)
Trên VPS lab, mở console web của nhà cung cấp và đăng nhập được bằng tài khoản ban đầu. Ghi lại đường vào console vào sổ vận hành. Đây là đường lui khi SSH hỏng.

Muốn tập **thật** việc tự khóa rồi tự cứu (sai tên file, `AllowUsers` sai, cấu hình lỗi làm sshd chết) mà không liều VPS: làm [[Lab SSH trên máy - tự khóa rồi tự cứu]] trước, khoảng 30 phút.

### Bài tập 3: Đăng nhập GHCR
Làm Phần 7. Chạy `docker logout ghcr.io` rồi đăng nhập lại để chắc bạn nhớ quy trình. Ghi ngày hết hạn của token vào sổ vận hành.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Đăng nhập được bằng `deploy` trong phiên mới; mật khẩu bị từ chối.
> - [ ] Chỉ 22/80/443 mở từ ngoài.
> - [ ] `deploy` chạy được `docker` không cần `sudo`, và bạn giải thích được vì sao điều đó bắt buộc khóa CI phải bị giới hạn.
> - [ ] Docker và Nginx chạy, tự khởi động lại sau `sudo reboot`.
> - [ ] Biết xem `/var/run/reboot-required` và khi nào khởi động lại.
> - [ ] Biết đường vào console cứu hộ.
> - [ ] Tìm được file nào đang thắng khi `sshd -T` khác điều bạn viết, và hoàn tác được từ phiên đang mở.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** ba loại khóa SSH; đối chiếu fingerprint; thứ tự an toàn khi tắt mật khẩu; `ufw allow OpenSSH` trước `ufw enable`; VPS kéo image bằng token chỉ đọc.
> - **Giải thích được:** vì sao `deploy` ở nhóm `docker` gần như có quyền root, và điều đó buộc khóa CI phải bị giới hạn.
> - **Làm được:** làm [[Lab SSH trên máy - tự khóa rồi tự cứu]]: tự khóa mình ngoài máy rồi tự vào lại được.
> - **Sửa được:** firewall chặn cổng (ca 11, [[Diễn tập sự cố và tự đánh giá - Chặng 2|Diễn tập Chặng 2]]), và `sshd -T` khác điều bạn viết: tìm file nào đang thắng.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** khi thuê VPS (tuần 6): đăng nhập được bằng `deploy` ở phiên mới, mật khẩu bị từ chối, chỉ 22/80/443 mở.

## Liên quan
- Bài trước: [[Bài 5 - DNS, HTTPS và reverse proxy]] · Tiếp theo: [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật]]
- Khái niệm: [[SSH key]] · [[Firewall]] · [[Registry]] · [[VPS]]
- [[00 - Mục lục]]
