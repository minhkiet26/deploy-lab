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
Ghi `current-release.json`, `previous-release.json`, `deploy-history.log` để trả lời "đang chạy gì, trước đó là gì, ai deploy lúc nào". Kiểm tra label `org.opencontainers.image.revision` của container khớp SHA.

## Ví dụ Ondo-Shop
Một release Ondo-Shop = `{"sha": ..., "api_digest": ..., "web_digest": ...}` trong `current-release.json`; bản trước nằm ở `previous-release.json`.

> [!warning] Hiểu sai hay gặp
> "Container đang Up" không chứng minh **đúng bản** đang chạy.

## Nguồn
[OCI image annotations](https://github.com/opencontainers/image-spec/blob/main/annotations.md)

## Liên quan
- [[Tag và digest]] · [[Rollback]] · [[Bài 12 - CD tự động qua SSH]]