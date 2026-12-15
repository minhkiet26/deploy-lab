---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 10 - CI với GitHub Actions và GHCR]]"
aliases: ["GitHub-hosted runner"]
---

# Runner

**Định nghĩa:** **Runner** là máy chạy một job của workflow. GitHub-hosted runner là máy ảo **mới** cho mỗi job.

> [!tip] Nói bằng lời thường
> Một máy tính tạm GitHub cho mượn để chạy CI, chạy xong là xóa. Nó không phải VPS của bạn.

## Giải thích
Không có gì từ lần chạy trước trừ cache và artifact. `services:` dựng container phụ (PostgreSQL) cho job. Self-hosted runner tồn tại lâu nên cần dọn dẹp và cân nhắc bảo mật.

## Ví dụ Ondo-Shop
`runs-on: ubuntu-latest` + `services: postgres` để chạy integration test.

> [!warning] Hiểu sai hay gặp
> Không chạy self-hosted runner cho repo public: code lạ trong PR có thể chạy trên máy bạn.

## Nguồn
[About GitHub-hosted runners](https://docs.github.com/en/actions/using-github-hosted-runners/using-github-hosted-runners/about-github-hosted-runners)

## Liên quan
- [[Workflow GitHub Actions]] · [[Bài 10 - CI với GitHub Actions và GHCR]]