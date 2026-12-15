---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 12 - CD tự động qua SSH]]"
aliases: ["bản phát hành", "release manifest"]
---

# Release

**Định nghĩa:** **Release** là một tổ hợp cụ thể được đưa lên môi trường: commit SHA + digest image + bản frontend, có ghi lại.

> [!tip] Nói bằng lời thường
> Một bản phát hành có tên rõ ràng: đúng commit nào, đúng image nào. Giống số lô in trên hộp sữa.

## Giải thích
Script deploy chỉ ghi lại sau khi kiểm tra xong: `release.json` (đang chạy gì, ai deploy), `previous-release.json` (bản ngay trước), `deploy-history.log` (mỗi lần thành công một dòng, có `by=`). Người **duyệt** deploy xem ở tab **Deployments** trên GitHub. Kiểm tra label `org.opencontainers.image.revision` của container khớp SHA.

## Ví dụ Ondo-Shop
Một release của dự án mẫu = `{"sha":...,"api":"ghcr.io/...@sha256:...","web":"...@sha256:...","deployed_at":...,"by":...}` trong `/opt/ondo-shop/run/release.json`. Sau một lần rollback, `previous-release.json` trỏ tới bản vừa bị thay (có thể là bản lỗi), nên nguồn đáng tin để quay lại là `deploy-history.log`.

> [!warning] Hiểu sai hay gặp
> "Container đang Up" không chứng minh **đúng bản** đang chạy.

## Nguồn
[OCI image annotations](https://github.com/opencontainers/image-spec/blob/main/annotations.md)

## Liên quan
- [[Tag và digest]] · [[Rollback]] · [[Bài 12 - CD tự động qua SSH]]