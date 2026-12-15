---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "F. CI/CD"
bai: "[[Bài 12 - CD tự động qua SSH]]"
aliases: ["environment", "required reviewers"]
---
# GitHub Environment

**Định nghĩa:** **Environment** trên GitHub là một môi trường đích (`production`, `staging`) có secrets riêng và luật riêng: người duyệt, nhánh được deploy, thời gian chờ.

> [!tip] Nói bằng lời thường
> Một phòng có khóa riêng: job nào khai `environment: production` thì phải chờ người giữ chìa (người duyệt) mở cửa mới chạy.

## Giải thích
- Tạo ở **Settings → Environments → New environment**.
- **Required reviewers**: với gói Free chỉ có cho **repo công khai**. Không có thì job vẫn chạy nhưng **không chờ** duyệt.
- Tab **Deployments** của repo ghi ai duyệt, lúc nào, cho commit nào: đó là chỗ trả lời "**ai** đã deploy".

## Ví dụ Ondo-Shop
Job `deploy-production` trong `ci.yml` của dự án mẫu có `environment: production`.

> [!warning] Hiểu sai hay gặp
> Secret đặt ở Environment chỉ job khai đúng environment đó đọc được; đặt nhầm chỗ thì job báo secret rỗng.

## Nguồn
[Managing environments for deployment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

## Liên quan
- [[Staging]] · [[Deploy key]] · [[Lab 4 - CD tự động và diễn tập rollback]] · [[Bài 12 - CD tự động qua SSH]]
