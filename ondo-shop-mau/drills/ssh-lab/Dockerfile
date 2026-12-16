# Lab SSH trên máy (Bài 6): một "VPS" Ubuntu 24.04 giả, chỉ nghe ở 127.0.0.1:2222.
# CHỈ DÙNG ĐỂ HỌC. Không dùng image này làm máy chủ thật.
FROM ubuntu:24.04

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-server sudo \
 && rm -rf /var/lib/apt/lists/* \
 && useradd -m -s /bin/bash deploy \
 # Lab: sudo không hỏi mật khẩu cho gọn. Trên VPS thật, sudo hỏi mật khẩu của deploy.
 && echo 'deploy ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/deploy-lab \
 && chmod 440 /etc/sudoers.d/deploy-lab \
 && mkdir -p /run/sshd \
 # Xóa host key sinh lúc build: mỗi container tự tạo bộ khóa riêng khi khởi động (start.sh).
 && rm -f /etc/ssh/ssh_host_*

# Giống nhiều VPS mới: cloud-init để sẵn một file bật đăng nhập bằng mật khẩu.
COPY 50-cloud-init.conf /etc/ssh/sshd_config.d/50-cloud-init.conf
COPY start.sh /start.sh

CMD ["bash", "/start.sh"]
