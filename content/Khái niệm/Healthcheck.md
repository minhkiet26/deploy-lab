---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "B. Mạng, dữ liệu, cấu hình"
bai: "[[Bài 3 - Docker Compose và vòng đời container]]"
aliases: ["health check"]
---

# Healthcheck

**Định nghĩa:** **Healthcheck** là lệnh Docker chạy định kỳ trong [[Container]] để đánh dấu nó `healthy` hay `unhealthy`.

## Giải thích
`depends_on: condition: service_healthy` cho service khác **chờ lúc khởi động**. Docker Engine (không Swarm) **không** tự restart container unhealthy: restart policy chỉ phản ứng khi tiến trình thoát.

## Ví dụ Ondo-Shop
`pg_isready -U postgres -d ondo_shop` cho `db`: chứng minh PostgreSQL nhận kết nối, **không** chứng minh bảng đã có.

> [!warning] Hiểu sai hay gặp
> Healthy ≠ ready. Kiểm tra schema/quyền là việc của [[Liveness và readiness|readiness]].

## Nguồn
[HEALTHCHECK](https://docs.docker.com/reference/dockerfile/#healthcheck), [Startup order](https://docs.docker.com/compose/how-tos/startup-order/)

## Liên quan
- [[Liveness và readiness]] · [[Docker Compose]] · [[Bài 3 - Docker Compose và vòng đời container]]