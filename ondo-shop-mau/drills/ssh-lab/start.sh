#!/bin/bash
# Chạy khi container khởi động: nạp public key của bạn, tạo host key, bật sshd.
set -euo pipefail
[[ -n ${PUBKEY:-} ]] || { echo "Thiếu biến PUBKEY (nội dung file .pub của bạn)" >&2; exit 2; }
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
printf '%s\n' "$PUBKEY" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
ssh-keygen -A > /dev/null

# sshd chạy nền, log ra màn hình container (docker logs ssh-lab).
# Tiến trình chính là "sleep": sshd có chết vì cấu hình sai thì container vẫn sống,
# và "docker exec" đóng vai console cứu hộ của nhà cung cấp VPS.
/usr/sbin/sshd -D -e &
exec sleep infinity
