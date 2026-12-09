# Ghi chú kiểm tra video Bài 1–16

Làm theo thứ tự từ trên xuống. Mở trang chủ: http://127.0.0.1:4321/

## Bước 0: Chuẩn bị
1. Nếu server chưa chạy: mở terminal ở thư mục dự án, chạy `npm run serve`.
2. Nếu thiếu video ở bài nào: chạy `npm run voice` rồi `npm run build` (xem mục "Tình trạng âm thanh" cuối file).

## Bước 1: Xem từng bài (ghi lại theo mẫu)
Với mỗi bài, ghi ra: `Bài N · cảnh X · vấn đề`. Ba loại vấn đề cần để ý:
- **Đọc sai thuật ngữ:** ghi từ và cách muốn đọc. Mình sửa trong `videos/thuat-ngu.json`, chỉ thu lại câu có từ đó.
- **Giảng chưa dễ hiểu / sai kiến thức:** ghi cảnh và câu.
- **Hình bị chồng, tràn, khó đọc:** ghi cảnh.

## Bước 2: Những điểm mình đã biết là cần bạn quyết / soát kỹ
(mình bổ sung dần trong lúc làm)

| # | Bài · cảnh | Cần bạn làm gì |
|---|---|---|
| 1 | Mọi bài, đầu/cuối mỗi câu | Để thu âm kịp trong đêm, mình cho máy đọc **cả cảnh một lần rồi tự cắt ra từng câu** theo mốc thời gian. Nghe xem có câu nào **bị cụt chữ đầu/cuối** hoặc **dính sang chữ của câu bên cạnh** không. Gặp thì ghi lại bài + cảnh, mình đọc lại riêng câu đó. |
| 2 | Bài 0 | 25 câu Bài 0 đã được **thu lại** vì từ điển phát âm có thêm từ (app, up, db, RAM…). Nghe lại Bài 0 một lượt nhanh. |
| 3 | Bài 1, cảnh 8 ".dockerignore" | Từ **"bin"** (thư mục bin) và **"build"** đều được đọc là "bin". Nghe có gây hiểu nhầm không; nếu có, mình đổi "build" thành "biu". |
