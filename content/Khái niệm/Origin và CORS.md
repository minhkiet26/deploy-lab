---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 5 - DNS, HTTPS và reverse proxy]]"
aliases: ["CORS", "same-origin"]
---

# Origin và CORS

**Định nghĩa:** **Origin** = giao thức + hostname + cổng. **CORS** là cách server cho phép **trình duyệt** đọc phản hồi từ origin khác.

> [!tip] Nói bằng lời thường
> Origin là "địa chỉ nhà" của trang web. CORS là luật trình duyệt: trang ở nhà A muốn đọc dữ liệu của nhà B thì nhà B phải đồng ý.

## Giải thích
Frontend và API cùng origin (API dưới `/api`) thì không cần CORS cho frontend đó. CORS **không** là cơ chế xác thực và không chặn Postman/script.

## Ví dụ Ondo-Shop
`https://shop.example.com` gọi `/api/v1/product` cùng origin.

> [!warning] Hiểu sai hay gặp
> `AllowAnyOrigin()` không sửa mixed content hay 502. Kèm credentials thì càng nguy hiểm.

## Nguồn
[MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy), [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)

## Liên quan
- [[Reverse proxy]] · [[Forwarded headers]] · [[Bài 5 - DNS, HTTPS và reverse proxy]]