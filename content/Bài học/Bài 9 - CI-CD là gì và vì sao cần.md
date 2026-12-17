---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 9: CI/CD là gì và vì sao cần

> [!abstract] Mục tiêu bài
> Giải thích được **vì sao** cần CI/CD bằng chính 11 bước deploy tay; phân biệt [[Continuous Integration|CI]], [[Continuous Delivery]] và Continuous Deployment; biết CI làm những việc gì, CD làm những việc gì; so sánh bốn [[Chiến lược deploy|chiến lược deploy]].
> **Thời gian:** khoảng 50 phút · **Cần:** [[Bài 8 - Database, migration và seed|Bài 8]], đã làm [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy|Lab 1]]. Bài dùng các từ Git: nhánh (branch), `main`, commit, pull request (PR), merge. Chưa quen thì đọc [[Git tối thiểu cho khóa này]] trước (20 phút).

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Vì sao migration phải là một bước riêng, chạy trước API mới?
> 2. Expand–contract giúp gì khi phải rollback code?
> 3. Ở Lab 1, bạn đã gõ những lệnh nào theo thứ tự để chạy Ondo-Shop? Nếu phải gõ lại mỗi ngày thì chỗ nào dễ sai?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Ondo-Shop đã sẵn sàng lên môi trường thật: cấu hình tách khỏi code, migration là bước riêng, VPS đã dựng xong. Câu hỏi tiếp theo: phiên bản mới **đi từ máy bạn tới VPS bằng cách nào**? Cách truyền thống là deploy tay: build trên máy, chép file lên server, chạy lệnh. Tưởng tượng làm việc đó **mỗi ngày**, có thêm hai bạn cùng code, và một hôm người duy nhất biết deploy đi nghỉ phép.

Khóa này **không** bắt bạn đi đường đó. Bài này cho thấy vì sao, rồi [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]] dựng CI và đẩy image lên registry **trước** lần deploy đầu tiên. Từ đó VPS chỉ kéo image về, không bao giờ nhận file chép tay.

Ví dụ trong bài phỏng theo buổi chia sẻ công khai *VNZ Training Camp – P1: CI/CD* (xem [[Nguồn đã kiểm chứng]]).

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

Với Docker, bước 3–8 gọn lại: thay vì chép file và ghi đè, ta build **một image** rồi thay **container** (như Lab 1). Nhưng vẫn phải nhớ thứ tự, nhớ backup, nhớ migrate trước, nhớ kiểm tra. CI/CD tự động hóa đúng phần "phải nhớ" đó.

## Phần 2. CI: kiểm tra code **sau khi ghép**

**[[Continuous Integration]]** bảo đảm code của mọi người khi ghép vào nhau luôn build được và chạy đúng, được kiểm tra **tự động** mỗi lần thay đổi **[Chính thức]** ([Martin Fowler: Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html)).

Ví dụ không có conflict mà vẫn vỡ. Đây là code kiểu **Ondo-Shop thật** (có lớp service riêng); dự án mẫu gom vào `Features/Products.cs` nên bạn sẽ không tìm thấy hai file này:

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

Các từ trong bảng, nói bằng lời thường:

| Từ | Nghĩa | Trong dự án mẫu |
|---|---|---|
| **Unit test** | Kiểm một hàm nhỏ, không cần database hay mạng | 9 test, ví dụ `BootstrapRules` từ chối mật khẩu ngắn |
| **Integration test** | Kiểm nhiều phần ghép lại với thứ thật (database thật chạy trong container) | 3 test gọi API thật với PostgreSQL |
| **Coverage** | Bao nhiêu phần trăm dòng code được test chạy qua | Không đo (coverage cao không có nghĩa là test tốt) |
| **Format, lint** | Kiểm cách viết: thụt lề, kiểu dữ liệu, lỗi hay gặp, mà không chạy code | `tsc` kiểm kiểu TypeScript của frontend |
| **Quét secret** | Tìm mật khẩu, token lỡ commit vào Git | gitleaks |
| **Quét thư viện** | So các thư viện bạn dùng với danh sách lỗ hổng đã công bố | Dự án mẫu dùng **Dependabot** (tự mở PR khi có bản vá, [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]]). `dotnet list package --vulnerable` là lệnh tra tay trên máy, `ci.yml` **không** có bước này |
| **SAST** | Đọc source tìm mẫu code nguy hiểm (ghép chuỗi SQL...) | Không dùng ở khóa này |
| **Quét image** | Tìm lỗ hổng trong các gói Linux bên trong image | Trivy, đọc thêm ở [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]] |

Dự án **chưa có test nào** thì `dotnet test` vẫn xanh: không có gì để sai. CI khi đó chỉ chứng minh "build được". Đó là lý do dự án mẫu có sẵn vài test để bạn thấy CI đỏ thật khi code sai ([[Lab 2 - CI đầu tiên và image trên GHCR|Lab 2]]).

CI đỏ → [[Branch protection|branch protection]] (luật của GitHub cho nhánh `main`) chặn merge. CI **không** bảo đảm code tốt nhất: test sơ sài thì CI xanh vẫn có thể sai. Thiết kế và logic là việc của code review (người khác đọc PR trước khi merge).

## Phần 3. CD: Delivery hay Deployment?

**CD** lấy sản phẩm đã qua CI (image) và đưa lên server **tự động, lần nào cũng giống nhau, có kiểm tra và có đường lùi**.

| | Continuous **Delivery** | Continuous **Deployment** |
|---|---|---|
| Lên staging | Tự động | Tự động |
| Lên production | **Người bấm duyệt** | Tự động hoàn toàn |
| Hợp với | Đa số team, hệ thống cần kiểm soát | Bộ test rất mạnh, giám sát và rollback tự động |

**[Chính thức]** ([Martin Fowler: Continuous Delivery](https://martinfowler.com/bliki/ContinuousDelivery.html)).

### Staging là gì, có cần thêm VPS không?

**[[Staging]]** là một bản sao của production để thử bản mới trước khi khách thấy: chạy **cùng image**, cấu hình giống, nhưng **database và bí mật riêng**, dữ liệu giả, tên miền riêng (ví dụ `staging.shop.example.com`). Có staging thì đường đi là: merge → tự deploy lên staging → người kiểm tra → người duyệt → production nhận **đúng image** đó.

Staging tốn thêm: hoặc một VPS nữa, hoặc chạy chung VPS (thư mục, project Compose, database, tên miền con khác) và chịu rủi ro staging ăn hết RAM của production. [[Bài 12 - CD tự động qua SSH#Staging: có cần không?|Bài 12]] so sánh ba lựa chọn.

**Khóa này không dựng staging.** Bạn có một VPS, một môi trường `production`. Bù lại: CI chặn lỗi trước khi merge, job deploy chờ **người duyệt** bấm nút ([[GitHub Environment]]: một "phòng" trên GitHub có bí mật riêng và có thể bắt chờ duyệt), backup trước migration, và rollback được trong một lệnh. Vậy khóa này đi theo **Continuous Delivery** không có staging: production có người duyệt ([[Bài 12 - CD tự động qua SSH|Bài 12]]).

> [!info] Ai duyệt, duyệt ở đâu, nhìn gì
> - **Ai:** người có tên trong *Required reviewers* của Environment `production` trên GitHub. Có thể ghi tới sáu người hoặc nhóm; **một** người duyệt là job chạy tiếp **[Chính thức]** ([Managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)). Làm một mình thì người duyệt là chính bạn: vẫn có ích, vì nó buộc bạn dừng lại nhìn trước khi production đổi.
> - **Ở đâu:** trang của lượt chạy GitHub Actions, nút **Review deployments** → *Approve* hoặc *Reject*. GitHub gửi thông báo cho người duyệt.
> - **Nhìn gì:** một "phiếu phát hành", dù chỉ là vài dòng: thay đổi gì (link PR), **digest** sẽ lên (trong trang tóm tắt của **chính** lượt chạy đó), CI xanh, có migration không và migration làm gì, quay lại bằng cách nào, phát hành lúc nào. Thiếu một dòng thì **hoãn**, không đoán.
> - **Lượt mới hơn tới khi lượt cũ còn chờ duyệt:** lượt mới **thay** lượt đang chờ, không xếp hàng. Chi tiết và cái bẫy "chờ duyệt qua đêm" ở [[Bài 12 - CD tự động qua SSH|Bài 12]] Phần 3.

"Em có `deploy.sh` rồi, cần gì CD?" Script là bước tiến tốt, nhưng chạy từ **máy cá nhân** nghĩa là khóa SSH production nằm trên laptop; vẫn phải nhớ chạy đúng commit; không có lịch sử. CD là **đem script đó lên hệ thống tự động**: secret tập trung, mỗi lần có log, có người duyệt, có rollback.

| Bước tay | CD làm thay |
|---|---|
| 4. Sửa config | Secret theo môi trường (GitHub Environment), `.env` riêng trên mỗi máy |
| 5. Copy file | Pull image từ registry, **cùng một image** đã qua CI (và qua staging nếu có) |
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

**Trong vài giây đó khách thấy gì?** Container API cũ dừng, container mới đang khởi động. Request đến lúc ấy tới Nginx, Nginx không kết nối được API nên trả **502 Bad Gateway** (người mở trang thấy trang lỗi của Nginx; frontend đang mở thì báo lỗi khi gọi API). Vài giây sau mọi thứ bình thường lại. Request **đang xử lý dở** khi container cũ nhận lệnh dừng: Docker gửi tín hiệu dừng và chờ tối đa 10 giây, ASP.NET Core dùng thời gian đó để trả nốt các request đang chạy. Request đến **sau** thì nhận 502 và không được lưu: người dùng phải bấm gửi lại. Vì vậy deploy vào giờ vắng khách, và ứng dụng có thanh toán cần thao tác "gửi lại không bị trùng" (idempotent).

> [!warning] Rolling và Canary đòi hỏi schema tương thích
> Hai phiên bản cùng chạy trên một DB nghĩa là schema phải dùng được cho **cả hai**. Đây là lý do của expand–contract ở [[Bài 8 - Database, migration và seed#Phần 6. Code, schema, dữ liệu: ba vòng đời|Bài 8]].

## Tóm tắt nhớ nhanh

- 11 bước tay = 11 chỗ quên. Không biết production chạy commit nào.
- CI kiểm tra code **sau khi ghép**, mỗi lần, tự động. Đỏ thì chặn merge.
- CI xanh ≠ code tốt; chỉ là qua mọi kiểm tra team đặt ra.
- Delivery: production có người duyệt. Deployment: tự động hết.
- Build một lần, deploy nhiều nơi: staging (nếu có) và production cùng image.
- Staging = bản sao production với DB, bí mật riêng. Khóa này không dựng staging; bù bằng CI, người duyệt, backup, rollback.
- Recreate đơn giản nhưng có vài giây 502; rolling/canary cần schema tương thích.

## Nguồn chính nên đọc
- [Martin Fowler: Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html): bài gốc, đọc phần *Practices of Continuous Integration*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: kể lại "vì sao Git không bắt được lỗi `GetAll`" bằng lời của bạn trong ba câu, rồi so với phần giải thích. Nói được staging tốn thêm những gì.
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

> [!question] 5. Bạn muốn có staging nhưng chỉ có một VPS 4 GB. Điều nào **bắt buộc**?
> - A. Staging dùng chung database với production
> - B. Staging dùng chung file `.env` với production
> - C. Staging có database và bí mật riêng biệt
> - D. Staging build image riêng từ source code
>
> > [!success]- Đáp án: C
> > Dùng chung database thì một migration lỗi ở staging phá dữ liệu thật. D sai: staging phải chạy **đúng image** sẽ lên production.

> [!question] 6. Ondo-Shop một VPS, một container API. Chiến lược deploy nào hợp lý nhất lúc đầu?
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

### Bài tập 3: Thấy 502 của Recreate
**Máy cá nhân · PowerShell**, thư mục `ondo-shop-mau`, lab đang chạy. Mở hai cửa sổ. Cửa sổ 1 gọi API mỗi nửa giây qua proxy:

```powershell
while ($true) { "$(Get-Date -Format HH:mm:ss.f) " + (curl.exe -s -o NUL -w "%{http_code}" http://localhost:8000/api/v1/version); Start-Sleep -Milliseconds 500 }
```

Cửa sổ 2 thay container API như một lần deploy: `docker compose up -d --force-recreate api`. Xem cửa sổ 1, rồi `Ctrl+C`.

> [!success]- Điều nên thấy
> Một chuỗi `200`, xen vào một vài dòng `502` trong lúc container mới khởi động, rồi `200` trở lại. Số dòng 502 chính là "vài giây downtime" của Recreate trên máy bạn. [Đã chạy] 30 lần gọi cách nhau 0,3 giây: 29 lần `200`, 1 lần `502`. API .NET nhỏ khởi động rất nhanh; app lớn hơn sẽ có nhiều dòng 502 hơn.

### Bài tập 4: Phiếu phát hành
Bạn là người duyệt. Ba lượt chạy đang chờ bấm **Review deployments**. Với mỗi phiếu: **duyệt** hay **hoãn**? Nếu hoãn, cần thêm gì thì mới duyệt? Ghi ra giấy rồi mới mở đáp án.

```text
PHIẾU A · lượt chạy #57 · PR #41 "Sửa chữ nút Thêm vào giỏ"
  CI: backend, frontend, secrets xanh
  Image (trang tóm tắt của lượt #57):
    api: ghcr.io/ban/ondo-shop/api@sha256:4be1…
    web: ghcr.io/ban/ondo-shop/web@sha256:9c07…
  Migration: không có
  Quay lại: sudo ondo-rollback 1 (bản đang chạy, #55)
  Giờ: 21:30, ít khách

PHIẾU B · lượt chạy #58 · PR #42 "Thêm cột Material cho sản phẩm"
  CI: xanh
  Image: ghcr.io/ban/ondo-shop/api:latest, ghcr.io/ban/ondo-shop/web:latest
  Migration: AddProductMaterial (thêm cột cho phép NULL)
  Quay lại: sudo ondo-rollback 1
  Giờ: ngay bây giờ

PHIẾU C · lượt chạy #59 · PR #43 "Dọn cột MoTa cũ"
  CI: xanh
  Image: api@sha256:d21e…, web@sha256:9c07… (trang tóm tắt lượt #59)
  Migration: DropProductMoTa (ALTER TABLE "Products" DROP COLUMN "MoTa")
  Ghi chú: bản đang chạy (#58) vẫn đọc MoTa khi Description trống
  Backup: bản tự động đêm qua 02:00
  Quay lại: sudo ondo-rollback 1
```

> [!success]- Đáp án
> - **A: duyệt.** Đủ mọi dòng: digest lấy từ chính lượt chạy đang chờ, không có migration, biết bản để quay lại, giờ vắng.
> - **B: hoãn.** Phiếu chỉ có tag `latest`: tag là nhãn dán lại được, bạn không biết chắc thứ gì sẽ chạy ([[Bài 0 - Docker giải quyết vấn đề gì|Bài 0]] Bài tập 4, [[Tag và digest]]). Xin lại hai digest trong trang tóm tắt của lượt #58. Migration thêm cột cho phép NULL là bước **expand**, an toàn với bản cũ; phần đó không phải lý do hoãn.
> - **C: hoãn.** `DROP COLUMN` là bước **contract** và không có đường lùi: bản đang chạy vẫn đọc `MoTa`, nên `ondo-rollback 1` về #58 sẽ lỗi `42703` như [[Diễn tập sự cố và tự đánh giá - Chặng 5|ca 18 ở Diễn tập Chặng 5]], và dữ liệu cột đó chỉ còn trong backup. Duyệt khi: (1) đã có một bản phát hành **không** đọc `MoTa` chạy ổn và thành bản quay lại, (2) backup chụp **ngay trước** migration và đã restore thử, (3) ghi rõ trên phiếu "sau bước này không rollback qua #58 được" ([[Expand–contract]]). Script deploy của khóa có tự backup trước migration ([[Bài 12 - CD tự động qua SSH|Bài 12]]), nhưng "có file backup" khác "đã khôi phục thử được".

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích ví dụ `GetAll` cho người chưa biết CI.
> - [ ] Phân biệt Delivery và Deployment trong một câu.
> - [ ] Chọn chiến lược deploy cho Ondo-Shop và nêu lý do; nói được khách thấy gì trong lúc Recreate.
> - [ ] Giải thích staging là gì và vì sao khóa này không dựng.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** CI kiểm code sau khi ghép; Delivery khác Deployment; build một lần, deploy nhiều nơi; staging; bốn chiến lược deploy.
> - **Giải thích được:** CI xanh chứng minh điều gì và **không** chứng minh điều gì.
> - **Làm được:** quyết đúng cả ba phiếu ở Bài tập 4 (duyệt hay hoãn, thiếu gì), và nói được khách thấy gì trong vài giây Recreate.
> - **Sửa được:** một đồng nghiệp muốn build lại image riêng cho production sau khi bản thử đạt: chỉ ra vì sao sai (thứ lên production không còn là thứ đã kiểm).
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** giải thích Delivery và Deployment, mỗi cái trong một câu.

## Liên quan
- Bài trước: [[Bài 8 - Database, migration và seed]] · Tiếp theo: [[Bài 10 - CI với GitHub Actions và GHCR]]
- Khái niệm: [[Continuous Integration]] · [[Continuous Delivery]] · [[Staging]] · [[GitHub Environment]] · [[Branch protection]] · [[Chiến lược deploy]] · [[Rollback]]
- [[00 - Mục lục]]
