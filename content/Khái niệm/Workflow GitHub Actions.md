---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 10 - CI với GitHub Actions và GHCR]]"
aliases: ["workflow", "GitHub Actions"]
---

# Workflow GitHub Actions

**Định nghĩa:** **Workflow** là file YAML trong `.github/workflows/` mô tả: sự kiện kích hoạt (`on`), các job, mỗi job gồm các step.

> [!tip] Nói bằng lời thường
> Một file kịch bản trong repo: "khi có chuyện X (push, PR) thì làm các bước Y trên máy của GitHub".

## Giải thích
Job mặc định song song, phụ thuộc bằng `needs`. `permissions` giới hạn `GITHUB_TOKEN`. `concurrency` gom lần chạy: với `cancel-in-progress: false` có tối đa một đang chạy + một đang chờ. Workflow dùng lại qua `workflow_call`; job gọi nó không có `runs-on`/`steps`.

## Ví dụ Ondo-Shop
`ci.yml` của dự án mẫu: `backend`, `frontend`, `secrets` → `publish` (đẩy image, xuất digest) → `deploy-production` (chỉ khi `DEPLOY_ENABLED`). `concurrency` cấp workflow chỉ hủy lượt cũ với `pull_request`; trên `main` không bao giờ hủy giữa chừng một lần deploy.

> [!warning] Hiểu sai hay gặp
> PR từ fork không nhận secret; đừng dùng `pull_request_target` khi chưa hiểu rủi ro.

## Nguồn
[Workflow syntax](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions)

## Liên quan
- [[Runner]] · [[Continuous Integration]] · [[Bài 10 - CI với GitHub Actions và GHCR]]