---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 3 - Docker Compose và vòng đời container]]"
aliases: ["Compose", "compose.yaml"]
---

# Docker Compose

**Định nghĩa:** **Docker Compose** khai báo một ứng dụng nhiều [[Container]] (service, mạng, volume, biến) trong một file YAML và chạy bằng một lệnh.

> [!tip] Nói bằng lời thường
> Bản danh sách việc cho cả đội container: ai chạy image gì, nối mạng với ai, giữ dữ liệu ở đâu. Một lệnh `up` dựng cả đội.

## Giải thích
Compose quản lý **một ứng dụng trên một máy**. `up -d` tạo lại service có cấu hình/image đổi; `restart` thì không. `profiles` giữ các service tác vụ (migrate) ngoài lần `up` mặc định. Tên project theo thứ tự: `-p` > `COMPOSE_PROJECT_NAME` > `name:` > tên thư mục.

## Ví dụ Ondo-Shop
Ondo-Shop: `db` → `run --rm migrate` → `up -d --no-deps api`.

> [!warning] Hiểu sai hay gặp
> Thiếu `name:` mà đổi thư mục thì Compose tạo volume **mới**, DB trông như trống.

## Nguồn
[Compose overview](https://docs.docker.com/compose/), [Startup order](https://docs.docker.com/compose/how-tos/startup-order/)

## Liên quan
- [[Healthcheck]] · [[Volume]] · [[Migration]] · [[Bài 3 - Docker Compose và vòng đời container]]