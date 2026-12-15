---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "D. Ứng dụng và dữ liệu"
bai: "[[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]"
aliases: ["embedding", "vector", "RAG"]
---
# Embedding và vector

**Định nghĩa:** **Embedding** biến một đoạn chữ thành một **vector**: một dãy số cố định độ dài (ví dụ 768 số). Câu nghĩa gần nhau cho vector gần nhau.

> [!tip] Nói bằng lời thường
> Như ghi tọa độ cho từng món hàng trên một tấm bản đồ "ý nghĩa": "dép đi mưa" nằm gần "áo mưa", xa "bình giữ nhiệt". Tìm hàng = tìm điểm gần câu hỏi nhất.

## Giải thích
Chat AI của shop chạy theo 4 bước (gọi là **RAG**, tìm trước rồi mới viết):

1. Admin bấm reindex: mỗi sản phẩm được Ollama biến thành một vector, lưu vào database.
2. Khách hỏi "đồ gì dùng khi trời mưa?": câu hỏi cũng được biến thành vector.
3. API so vector câu hỏi với từng sản phẩm bằng **cosine**, lấy 5 sản phẩm gần nhất.
4. Đưa 5 sản phẩm đó cho một model chat (Groq hoặc Ollama) để viết câu trả lời dựa trên đúng các sản phẩm đó.

Đổi model embedding thì số chiều và "bản đồ" đổi theo: phải reindex **toàn bộ** sản phẩm.

## Ví dụ Ondo-Shop
Dự án mẫu: model `nomic-embed-text` (768 chiều), file khoảng 274 MB, khi chạy chiếm khoảng 750 MB RAM (đo trên máy lab). Vector lưu ở cột `real[]`.

> [!warning] Hiểu sai hay gặp
> Vector của model A không so được với vector của model B, kể cả khi cùng số chiều.

## Nguồn
[Ollama: Embeddings](https://docs.ollama.com/capabilities/embeddings)

## Liên quan
- [[Rate limit]] · [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]] · [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]]
