---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 10 - CI với GitHub Actions và GHCR]]"
aliases: ["digest", "sha256"]
---

# Tag và digest

**Định nghĩa:** **Tag** là tên dễ đọc của [[Image]] (có thể bị đẩy đè); **digest** (`sha256:...`) là mã băm nội dung, không đổi.

> [!tip] Nói bằng lời thường
> Tag như tên gọi ở nhà, có thể đặt lại cho người khác. Digest như vân tay, gắn chặt với đúng một image.

## Giải thích
Deploy production theo digest để thứ CI đã test chính là thứ chạy. `latest` chỉ là tag mặc định, không có nghĩa "mới nhất".

## Ví dụ Ondo-Shop
`API_IMAGE=ghcr.io/owner/ondo-shop/api@sha256:9f…`.

> [!warning] Hiểu sai hay gặp
> Deploy theo `:main` thì hai lần pull có thể ra hai image khác nhau.

## Nguồn
[Pull by digest](https://docs.docker.com/reference/cli/docker/image/pull/#pull-an-image-by-digest-immutable-identifier)

## Liên quan
- [[Registry]] · [[Release]] · [[Bài 10 - CI với GitHub Actions và GHCR]]