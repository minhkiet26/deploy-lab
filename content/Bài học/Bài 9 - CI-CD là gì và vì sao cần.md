---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 9: CI/CD là gì và vì sao cần

> [!abstract] Mục tiêu bài
> Giải thích được **vì sao** cần CI/CD bằng chính 11 bước deploy tay; phân biệt [[Continuous Integration|CI]], [[Continuous Delivery]] và Continuous Deployment; biết CI làm những việc gì, CD làm những việc gì; so sánh bốn [[Chiến lược deploy|chiến lược deploy]].
> **Thời gian:** khoảng 50 phút · **Cần:** [[Bài 8 - Database, migration và seed|Bài 8]], đã làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Vì sao migration phải là một bước riêng, chạy trước API mới?
> 2. Expand–contract giúp gì khi phải rollback code?
> 3. Ở Lab 1, bạn đã gõ những lệnh nào theo thứ tự để chạy Ondo-Shop? Nếu phải gõ lại mỗi ngày thì chỗ nào dễ sai?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Ondo-Shop đã sẵn sàng lên môi trường thật: cấu hình tách khỏi code, migration là bước riêng, VPS đã dựng xong. Câu hỏi tiếp theo: phiên bản mới **đi từ máy bạn tới VPS bằng cách nào**? Cách truyền thống là deploy tay: build trên máy, chép file lên server, chạy lệnh. Tưởng tượng làm việc đó **mỗi ngày**, có thêm hai bạn cùng code, và một hôm người duy nhất biết deploy đi nghỉ phép.

Khóa này **không** bắt bạn đi đường đó. Bài này cho thấy vì sao, rồi [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] dựng CI và đẩy image lên registry **trước** lần deploy đầu tiên. Từ đó VPS chỉ kéo image về, không bao giờ nhận file chép tay.

Bài này dựa trên buổi chia sẻ *VNZ Training Camp – P1: CI/CD* bạn đã ghi chép ([[Nguồn đã kiểm chứng#Tài liệu gốc|tài liệu gốc]]).

---

## Phần 1. 11 bước deploy tay

1. Lấy source mới nhất
2. Chạy test
3. Build bản Release
4. Sửa config cho đúng môi trường (connection string, API key)
5. Remote vào server, copy file lên
6. Backup bản cũ để còn rollback
7. Dừng app đang chạy (file đang chạy bị lock, không ghi đè được)
8. Ghi đè file mới
9. Chạy migration nếu đổi schema
10. Khởi động lại app
11. Kiểm tra app có lên không, xem log; lỗi thì restore bản backup

Mỗi bước là một chỗ con người có thể quên hoặc làm sai: sửa config tay rồi production trỏ vào DB dev; quên backup nên lỗi không có đường lùi; dừng app để ghi đè nên khách đang thanh toán bị lỗi giữa chừng. Và **không ai biết** production đang chạy commit nào, ai deploy lúc mấy giờ.

> [!info] Ngày xưa và bây giờ
> .NET Framework cũ cần IIS làm web server, app chạy bên trong IIS. .NET hiện đại có Kestrel tích hợp sẵn, app tự nhận HTTP; phía trước chỉ cần một lớp nhẹ lo HTTPS và tên miền (Nginx như [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]]).

## Phần 2. CI: kiểm tra code **sau khi ghép**

**[[Continuous Integration]]** bảo đảm code của mọi người khi ghép vào nhau luôn build được và chạy đúng, được kiểm tra **tự động** mỗi lần thay đổi **[Chính thức]** ([Martin Fowler: Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html)).

Ví dụ không có conflict mà vẫn vỡ:

```csharp
// A refactor (PR #1, file ProductService.cs)
public Task<List<Product>> GetAllAsync(int page, int size) { ... }

// B viết dựa trên bản cũ (PR #2, file ProductController.cs)
var products = _productService.GetAll();   // không còn hàm này
```

Hai PR sửa **hai file khác nhau** nên Git không báo conflict; merge xong `main` không build được. Không ai sai, nhưng kết quả **ghép lại** sai. Git chỉ biết "hai người có sửa cùng dòng không", không biết "ghép xong có chạy không".

"Pull main trước khi merge là xong"? Vẫn **lệch thời gian**: 9h B pull và test ổn; 10h A merge; 11h B merge dựa trên kết quả lúc 9h. Kiểm tra phải chạy **ngay trên kết quả ghép**, mỗi lần, mà không dựa vào trí nhớ con người. Đó là việc CI làm.

| Nhóm | Các bước | Trả lời câu hỏi |
|---|---|---|
| **Code có đúng?** | Build, unit test, integration test (DB thật bằng container), coverage | Ghép xong có chạy, có vỡ chỗ khác không |
| **Code có sạch, an toàn?** | Format, lint, quét secret, quét thư viện lỗ hổng, SAST, quét image | Đúng chuẩn, không lỗ hổng đã biết |
| **Đóng gói giao cho CD** | Build image, push registry (thường chỉ khi merge vào `main`) | Sẵn sàng deploy |

CI đỏ → **branch protection** chặn merge. CI **không** bảo đảm code tốt nhất: test sơ sài thì CI xanh vẫn có thể sai. Thiết kế và logic là việc của code review.

## Phần 3. CD: Delivery hay Deployment?

**CD** lấy sản phẩm đã qua CI (image) và đưa lên server **tự động, lần nào cũng giống nhau, có kiểm tra và có đường lùi**.

| | Continuous **Delivery** | Continuous **Deployment** |
|---|---|---|
| Lên staging | Tự động | Tự động |
| Lên production | **Người bấm duyệt** | Tự động hoàn toàn |
| Hợp với | Đa số team, hệ thống cần kiểm soát | Bộ test rất mạnh, giám sát và rollback tự động |

**[Chính thức]** ([Martin Fowler: Continuous Delivery](https://martinfowler.com/bliki/ContinuousDelivery.html)). Ondo-Shop đi theo **Continuous Delivery**: staging tự động, production có người duyệt ([[Bài 12 - CD tự động qua SSH|Bài 12]]).

"Em có `deploy.sh` rồi, cần gì CD?" Script là bước tiến tốt, nhưng chạy từ **máy cá nhân** nghĩa là khóa SSH production nằm trên laptop; vẫn phải nhớ chạy đúng commit; không có lịch sử. CD là **đem script đó lên hệ thống tự động**: secret tập trung, mỗi lần có log, có người duyệt, có rollback.

| Bước tay | CD làm thay |
|---|---|
| 4. Sửa config | Secret theo môi trường (GitHub Environments) |
| 5. Copy file | Pull image từ registry, **cùng một image** cho staging và production |
| 6. Backup bản cũ | Image cũ vẫn trên registry; backup DB trước migration |
| 7, 8, 10. Dừng, ghi đè, khởi động | Thay container theo chiến lược deploy |
| 9. Migration | Bước migration tự động, trước app mới |
| 11. Kiểm tra, lỗi thì restore | Health check + rollback |

## Phần 4. Bốn chiến lược deploy

| Chiến lược | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **Recreate** | Tắt bản cũ, bật bản mới | Đơn giản | Có downtime |
| **Rolling** | Thay dần từng instance | Không downtime | Có lúc hai phiên bản chạy song song |
| **Blue-Green** | Dựng bản mới song song, xong thì chuyển traffic | Rollback tức thì | Gấp đôi tài nguyên |
| **Canary** | 5–10% người dùng dùng bản mới trước | Lỗi chỉ ảnh hưởng ít người | Cần giám sát tốt, phức tạp |

Ondo-Shop một VPS, một container API dùng **Recreate**: vài giây gián đoạn khi thay container. Chấp nhận được ở quy mô này; [[Bài 16 - Khi một VPS không còn đủ|Bài 16]] bàn khi nào cần hơn.

> [!warning] Rolling và Canary đòi hỏi schema tương thích
> Hai phiên bản cùng chạy trên một DB nghĩa là schema phải dùng được cho **cả hai**. Đây là lý do của expand–contract ở [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]].

## Tóm tắt nhớ nhanh

- 11 bước tay = 11 chỗ quên. Không biết production chạy commit nào.
- CI kiểm tra code **sau khi ghép**, mỗi lần, tự động. Đỏ thì chặn merge.
- CI xanh ≠ code tốt; chỉ là qua mọi kiểm tra team đặt ra.
- Delivery: production có người duyệt. Deployment: tự động hết.
- Build một lần, deploy nhiều nơi: staging và production cùng image.
- Recreate đơn giản nhưng có downtime ngắn; rolling/canary cần schema tương thích.

## Nguồn chính nên đọc
- [Martin Fowler: Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html): bài gốc, đọc phần *Practices of Continuous Integration*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: kể lại "vì sao Git không bắt được lỗi `GetAll`" bằng lời của bạn trong ba câu, rồi so với phần giải thích.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Hai PR sửa hai file khác nhau, merge không conflict, nhưng `main` không build. Điều này chứng tỏ gì?
> - A. Git đã gặp lỗi khi gộp hai nhánh
> - B. Một trong hai lập trình viên quên build
> - C. Cần kiểm tra trên kết quả sau khi ghép
> - D. Hai PR phải được merge cùng một lúc
>
> > [!success]- Đáp án: C
> > Git chỉ phát hiện sửa cùng dòng. Kết quả ghép phải được build và test tự động, đó là CI.

> [!question] 2. Continuous Delivery khác Continuous Deployment ở điểm nào?
> - A. Delivery không chạy test tự động
> - B. Delivery cần người duyệt lên production
> - C. Deployment không dùng image Docker
> - D. Deployment chỉ deploy lên staging
>
> > [!success]- Đáp án: B
> > Khác đúng một chỗ: ai bấm nút lên production.

> [!question] 3. Vì sao staging và production nên chạy **cùng một image** thay vì build lại?
> - A. Để thứ đã test chính là thứ được chạy
> - B. Để image production có dung lượng nhỏ hơn
> - C. Vì registry không cho build hai lần
> - D. Vì production không có quyền build image
>
> > [!success]- Đáp án: A
> > Build lại có thể ra kết quả khác (dependency mới, base image mới). "Build một lần, deploy nhiều nơi."

> [!question] 4. CI xanh hết. Điều nào **không** được đảm bảo?
> - A. Code build được trên kết quả ghép
> - B. Các test đã viết đều pass
> - C. Không lộ secret mà công cụ quét được
> - D. Thiết kế và logic là tốt nhất có thể
>
> > [!success]- Đáp án: D
> > CI chỉ kiểm tra những gì team đặt ra. Chất lượng thiết kế cần code review.

> [!question] 5. Ondo-Shop một VPS, một container API. Chiến lược deploy nào hợp lý nhất lúc đầu?
> - A. Canary, chia 10% traffic sang bản mới
> - B. Blue-Green với hai VPS chạy song song
> - C. Recreate, chấp nhận vài giây gián đoạn
> - D. Rolling qua nhiều instance trên cụm máy
>
> > [!success]- Đáp án: C
> > Các chiến lược khác cần nhiều instance hoặc nhiều máy. Đơn giản và đo được trước, nâng cấp sau.

## Thực hành

### Bài tập 1: Ánh xạ 11 bước
Với mỗi bước trong 11 bước deploy tay ở Phần 1, ghi vào bảng: CI hay CD sẽ làm thay → bài nào trong khóa dạy (Bài 10, 11 hay 12). Đánh dấu những bước bạn nghĩ **mình dễ quên nhất** nếu làm tay, dựa trên trải nghiệm ở Lab 1.

### Bài tập 2: Phản biện
Viết 3 câu phản biện kiểu "cần gì CI/CD, em làm tay cẩn thận là được", rồi tự trả lời mỗi câu bằng một tình huống cụ thể của Ondo-Shop.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích ví dụ `GetAll` cho người chưa biết CI.
> - [ ] Phân biệt Delivery và Deployment trong một câu.
> - [ ] Chọn chiến lược deploy cho Ondo-Shop và nêu lý do.

## Liên quan
- Bài trước: [[Bài 8 - Database, migration và seed]] · Tiếp theo: [[Bài 10 - CI với GitHub Actions và GHCR]]
- Khái niệm: [[Continuous Integration]] · [[Continuous Delivery]] · [[Chiến lược deploy]] · [[Rollback]]
- [[00 - Mục lục]]
