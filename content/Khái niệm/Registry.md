---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 10 - CI với GitHub Actions và GHCR]]"
aliases: ["GHCR", "container registry"]
---

# Registry

**Định nghĩa:** **Registry** là kho lưu và phân phối [[Image]], tương tự NuGet/npm nhưng cho image.

> [!tip] Nói bằng lời thường
> Kho hàng trên mạng chứa image. Build ở một nơi, đẩy lên kho, máy nào cần thì kéo về.

## Giải thích
GHCR (`ghcr.io/owner/ten`) đẩy từ workflow bằng `GITHUB_TOKEN` với `packages: write`. Máy chủ pull image riêng tư bằng token classic chỉ `read:packages`. Tên owner viết thường.

## Ví dụ Ondo-Shop
`ghcr.io/owner/ondo-shop/api:sha-<sha>` do job `publish` đẩy lên.

> [!warning] Hiểu sai hay gặp
> Đừng để token quyền ghi trên VPS.

## Nguồn
[Working with the Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

## Liên quan
- [[Tag và digest]] · [[Release]] · [[Bài 10 - CI với GitHub Actions và GHCR]]