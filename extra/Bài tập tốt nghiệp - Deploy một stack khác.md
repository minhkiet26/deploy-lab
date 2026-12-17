---
tags: [devops]
loai: dự án
status: chưa học
---

# Bài tập tốt nghiệp: Deploy một stack khác

> [!abstract] Bạn sẽ làm gì
> Đưa một ứng dụng **không phải Ondo-Shop**, ví dụ **Node.js + PostgreSQL**, lên **cùng VPS** đang chạy Ondo-Shop, với đủ các chuẩn của khóa: image theo digest, migrate một lần, `live`/`ready`, CI/CD có người duyệt, backup đã khôi phục thử, rollback.
>
> **Khác mọi lab trước:** trang này **chỉ có đề bài và tiêu chí hoàn thành**. Không có lệnh mẫu, không có file mẫu. Mỗi tiêu chí là một **bằng chứng** bạn phải chỉ ra được. Bí thì đọc lại bài được nhắc trong cột "Đọc lại", không phải tìm lời giải.
>
> **Làm khi nào:** Tuần 13+ (tùy chọn), sau khi xong [[Lộ trình - Từ laptop đến VPS có CI-CD|lộ trình 12 tuần]] và đạt [[Diễn tập sự cố và tự đánh giá - Chặng 5|tự đánh giá Chặng 5]]. **Thời gian:** tùy bạn, thường 2–4 tuần buổi tối. **Cần:** VPS Ondo-Shop vẫn chạy, một tên miền con mới (ví dụ `app2.TEN_MIEN`), một repo GitHub công khai mới.

> [!question] Vì sao không có lời giải?
> Học xong Ondo-Shop, bạn chép lại được Ondo-Shop. Bài này kiểm điều khác: bạn có **chuyển** được khung sang một thứ bạn chưa từng thấy lời giải không. Đó là việc bạn sẽ làm ở công ty ([[Mang khung này sang dự án của bạn]]).

## Đề bài

1. **Chọn ứng dụng.** Node.js + PostgreSQL là gợi ý: tự viết một API nhỏ (vài endpoint đọc, ghi một hai bảng), hoặc lấy một ứng dụng mã nguồn mở có migration. Python, Java, Go cũng được, miễn là **có database** và **có migration**. Nếu muốn, thêm một frontend tĩnh.
2. **Đưa nó lên cùng VPS với Ondo-Shop**, dưới `https://app2.TEN_MIEN`, theo đúng đường ống của khóa: PR → CI → image lên GHCR → người duyệt → VPS kéo **theo digest** → kiểm tra → ghi lịch sử.
3. **Ondo-Shop không được bị ảnh hưởng** trong suốt quá trình: không đổi file, không gián đoạn, không chia chung bí mật.

### Những chỗ đang cố định cho Ondo-Shop

Các script ở `deploy/vps/` được viết cho **đúng một** ứng dụng trên VPS. App thứ hai trên cùng máy phải có phần **riêng** của nó ở từng chỗ dưới đây. Đây là **danh sách việc phải nghĩ tới**, không phải cách làm: bạn tự quyết tách thế nào.

| Chỗ đang cố định | Giá trị của Ondo-Shop | Câu hỏi bạn phải tự trả lời |
|---|---|---|
| Tên project Compose và thư mục chạy | `name: ondo-shop`, `/opt/ondo-shop/run` | Hai project trùng tên thì Compose coi là một. App2 tên gì, chạy ở đâu? |
| Subnet của mạng Compose | `172.30.70.0/24`, gateway `172.30.70.1` là IP app tin là proxy | Subnet của app2 là gì để không trùng? App2 tin proxy nào ([[Forwarded headers]])? |
| Cổng publish ra `127.0.0.1` | `8080` (api), `8081` (web) | App2 dùng cổng nào? Nginx trỏ vào đâu? |
| Khóa SSH của CI | Một dòng `restrict,command="/usr/local/sbin/ondo-deploy-wrapper"` trong `~deploy/.ssh/authorized_keys` | Khóa CI thứ hai cần `command=` trỏ tới **wrapper riêng** của app2. Vì sao không dùng chung wrapper? |
| Sudoers | `deploy` chỉ được chạy `/usr/local/sbin/ondo-deploy-release` bằng root | Script deploy của app2 được phép thế nào, mà vẫn không mở thêm quyền thừa? |
| File khóa chống deploy chồng (`flock`) | `/var/lock/ondo-deploy.lock`, **dùng chung** giữa deploy và `ondo-backup` | App2 dùng khóa riêng hay chung? Backup của app2 có cần chờ deploy của app2 không? |
| Lịch sử deploy và rollback | `/opt/ondo-shop/run/deploy-history.log`, `ondo-rollback` đọc file đó | `ondo-rollback` của app2 đọc file nào? Gõ nhầm script thì chuyện gì xảy ra? |
| Backup và timer | `ondo-backup` + `ondo-backup.timer`, `/var/backups/ondo-shop`, `/etc/ondo-backup/backup.env`, một check trên Healthchecks | Backup app2 ở đâu, chạy giờ nào (đừng trùng giờ với Ondo-Shop), báo vào check nào? |
| Nginx và chứng chỉ | `/etc/nginx/sites-available/ondo-shop`, `server_name shop.…` | Một file site mới. Chứng chỉ cho `app2.TEN_MIEN` lấy thế nào? |
| Tên dùng chung cho **cả máy** trong Nginx | `nginx-ondo-shop.conf` khai `log_format ondo`, `upstream ondo_api`, `upstream ondo_web` **ngoài** khối `server`: mọi file site được nạp chung một khối `http` | Chép file này làm site cho app2 mà giữ nguyên các tên đó thì `nginx -t` nói gì? App2 cần tên riêng nào? |
| Đăng nhập GHCR trên VPS | User `deploy` đã `docker login ghcr.io` bằng token chỉ đọc của Ondo-Shop (Lab 3) | Image app2 nằm ở tài khoản khác hoặc cần token khác: `docker login ghcr.io` lần nữa thì thông tin đăng nhập cũ đi đâu? Lần deploy Ondo-Shop sau còn kéo được image không? Kiểm thế nào trước khi để CI tự deploy? |
| RAM | Ondo-Shop, và Ollama nếu đã bật AI ở Lab 6 (`OLLAMA_MEM_LIMIT`) | Chạy `free -h` **trước** khi thêm app2. Còn đủ cho app2 và database của nó không ([[Bài 16 - Khi một VPS không còn đủ\|Bài 16]])? |

## Tiêu chí hoàn thành

Mỗi dòng phải có **bằng chứng** chỉ ra được: một lệnh và kết quả của nó, một ảnh chụp, hoặc một link tới lượt chạy GitHub Actions. Ghi tất cả vào một bản [[Sổ vận hành mẫu]] cho app2.

### G0. Phân tích trước khi làm

Làm **trước** khi viết dòng Dockerfile đầu tiên. Ở công ty, đây là trang người duyệt đọc đầu tiên; viết sau khi làm xong thì nó chỉ còn là mô tả lại, không còn là quyết định.

| # | Tiêu chí | Bằng chứng | Đọc lại |
|---|---|---|---|
| G0 | Một trang trong sổ vận hành app2 có: sơ đồ các thành phần và đường đi request; bảng yêu cầu hạ tầng (RAM ước tính, cổng, subnet, tên miền, dữ liệu cần giữ); danh sách bí mật và nơi cất từng cái; RPO và RTO mục tiêu | Lịch sử commit cho thấy trang này có **trước** commit chứa Dockerfile | [[Bài 4 - Từ Render đến VPS\|Bài 4]], [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[RPO và RTO]] |

### A. Image và chạy trên máy

| # | Tiêu chí | Bằng chứng | Đọc lại |
|---|---|---|---|
| A1 | Dockerfile nhiều giai đoạn, image cuối không chứa công cụ build, chạy bằng user không phải root | `docker image ls` (kích thước) và `docker run --rm IMAGE id -u` khác `0` | [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core\|Bài 1]] |
| A2 | Không có bí mật trong image hay trong git | `docker history --no-trunc` không có mật khẩu; job quét bí mật xanh | [[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]], [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| A3 | Chạy được bằng Compose trên máy, từ volume trống | Chuỗi lệnh từ `docker compose down -v` tới app trả dữ liệu, thoát mã đúng ở từng bước | [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy\|Lab 1]] |

### B. Sẵn sàng cho production

| # | Tiêu chí | Bằng chứng | Đọc lại |
|---|---|---|---|
| B1 | Migration là một lệnh riêng, chạy một lần, **không** chạy khi app khởi động | Log app khởi động không có dòng migration; lệnh migrate riêng thoát `0`, chạy lại lần hai vẫn `0` | [[Bài 8 - Database, migration và seed\|Bài 8]] |
| B2 | Hai tài khoản database: app không có quyền đổi schema | Dùng tài khoản của app thử `CREATE TABLE`: bị từ chối | [[PostgreSQL role và quyền]] |
| B3 | Health `live` và `ready` tách nhau | Dừng database: `live` vẫn `200`, `ready` không còn `200` | [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]], [[Liveness và readiness]] |
| B4 | App thấy IP thật của người dùng sau Nginx | Log của app2 có IP 4G của bạn, không phải IP gateway | [[Forwarded headers]] |
| B5 | Chứng chỉ của `app2.TEN_MIEN` tự gia hạn được | `sudo certbot renew --dry-run` thành công cho cả chứng chỉ app2 và Ondo-Shop | [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]] |

### C. CI/CD

| # | Tiêu chí | Bằng chứng | Đọc lại |
|---|---|---|---|
| C1 | PR đỏ thì không merge được | Ảnh nút Merge bị khóa trên một PR cố tình làm hỏng test | [[Lab 2 - CI đầu tiên và image trên GHCR\|Lab 2]] |
| C2 | Merge vào `main` thì image lên GHCR, gắn nhãn `revision` đúng SHA | `docker inspect` nhãn `org.opencontainers.image.revision` khớp SHA của commit | [[Bài 10 - CI với GitHub Actions và GHCR\|Bài 10]] |
| C3 | Deploy cần người duyệt, VPS chạy **theo digest** | Lượt chạy có bước chờ duyệt; trên VPS, cấu hình app2 ghi `@sha256:…` | [[Bài 12 - CD tự động qua SSH\|Bài 12]] |
| C4 | Khóa CI của app2 **không** mở được shell và **không** deploy được Ondo-Shop | `ssh -i KHOA_APP2 deploy@VPS` không ra shell; gửi một dòng tham số của Ondo-Shop thì bị từ chối hoặc chỉ đụng app2 | [[Bài 12 - CD tự động qua SSH\|Bài 12]] Phần 1 |
| C5 | Hai lần deploy app2 không chạy chồng nhau | Mã thoát `75` (hoặc tương đương) khi deploy lần hai trong lúc lần một đang chạy | [[Lab 4 - CD tự động và diễn tập rollback\|Lab 4]] |

### D. Vận hành

| # | Tiêu chí | Bằng chứng | Đọc lại |
|---|---|---|---|
| D1 | Rollback app2 về bản trước bằng một lệnh, trong vài phút | Thời gian đo được; lịch sử app2 có dòng `rollback-…` | [[Bài 13 - Rollback, backup và khôi phục\|Bài 13]] |
| D2 | Backup tự chạy mỗi đêm, mã hóa, nằm **ngoài** VPS | Danh sách file trên object storage có hai đêm liên tiếp; không giải mã được trên VPS | [[Lab 5 - Backup tự động và diễn tập khôi phục\|Lab 5]] |
| D3 | **Đã khôi phục thử** vào một database riêng | Số dòng bảng chính trong bản khôi phục khớp bản gốc; RTO đo được | [[Lab 5 - Backup tự động và diễn tập khôi phục\|Lab 5]], [[RPO và RTO]] |
| D4 | Backup hỏng thì có người biết | Cố tình làm backup app2 lỗi một đêm: nhận được cảnh báo | [[Dead man's switch]] |
| D5 | App2 chết thì có người biết | Dịch vụ uptime gọi một request **nghiệp vụ** của app2 qua tên miền (không gọi `live`); cố tình dừng app2: ảnh email cảnh báo, và số phút từ lúc dừng tới lúc nhận | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]] Bài tập |

### E. Không làm hại Ondo-Shop

| # | Tiêu chí | Bằng chứng |
|---|---|---|
| E1 | Không file nào của Ondo-Shop bị sửa | So `sha256sum` các file trong `/usr/local/sbin/ondo-*` và `/opt/ondo-shop/run/compose.yaml` trước và sau |
| E2 | Ondo-Shop vẫn deploy, rollback, backup như cũ | Một lần merge Ondo-Shop sau khi app2 đã chạy: xanh; `ondo-backup` đêm đó thành công |
| E3 | Deploy app2 không làm Ondo-Shop gián đoạn | Trong lúc deploy app2, một vòng `curl` vào `https://shop.TEN_MIEN/health/ready` mỗi giây không có lỗi |
| E4 | RAM còn dư | `free -h` sau khi cả hai chạy; ghi con số vào sổ vận hành |

### F. Sự cố và bàn giao

Phần A–E chứng minh bạn **dựng** được. Phần F chứng minh hệ thống sống được khi có chuyện, và khi người khác cầm nó.

| # | Tiêu chí | Cách làm | Bằng chứng | Đọc lại |
|---|---|---|---|---|
| F1 | Phát hành hỏng bị chặn và lùi lại | Cố tình phát hành một bản chỉ lỗi trên production (ví dụ đọc một biến môi trường chỉ VPS mới có, CI vẫn xanh). Bước kiểm sau deploy đỏ, rồi rollback | Link lượt chạy đỏ; dòng lịch sử deploy và dòng rollback; số phút từ lúc merge tới lúc app2 chạy lại bản cũ | [[Lab 4 - CD tự động và diễn tập rollback\|Lab 4]] |
| F2 | Sự cố ẩn: bạn **không** biết trước lỗi gì | Tốt nhất: nhờ người thứ hai gây một lỗi trên app2 mà không nói là gì. Làm một mình: viết trước ít nhất 6 lỗi (lấy ý từ các trang diễn tập), để một script chọn ngẫu nhiên và cài, giống `drill.ps1` | Báo cáo sự cố: dòng thời gian, triệu chứng, nguyên nhân gốc, cách sửa, bằng chứng dữ liệu còn đủ, cách phòng ngừa | [[Diễn tập sự cố và tự đánh giá - Chặng 5\|Diễn tập Chặng 5]] |
| F3 | Mất VPS: dựng lại app2 **chỉ** từ sổ vận hành và backup ngoài máy | Trên một VPS mới (tính theo giờ, xóa ngay sau khi xong) hoặc một máy ảo trên máy bạn | RTO đo được, so với mục tiêu ở G0; danh sách chỗ sổ vận hành còn thiếu và đã bổ sung | [[Dựng lại VPS từ đầu]] |
| F4 | Bàn giao | Một người khác **tự làm** một lần rollback và một lần restore thử, chỉ đọc sổ vận hành, không hỏi bạn | Ghi chép của người đó: các bước, chỗ họ bị kẹt, thời gian | [[Sổ vận hành mẫu]] |

> [!todo] Hoàn thành khi
> - [ ] Có bằng chứng cho **mọi** dòng G0–F4.
> - [ ] Một người khác đọc sổ vận hành app2 và trả lời được: "đang chạy commit nào, rollback bằng lệnh gì, backup ở đâu, ai được duyệt deploy".
> - [ ] Bạn viết được một đoạn ngắn: chỗ nào trong app2 **khác** Ondo-Shop nhiều nhất, và bạn đã quyết định thế nào.

## Thang 5 mức bằng chứng

Dùng thang này để tự nói **đúng** về khả năng của mình, ví dụ trong CV hay khi phỏng vấn. Mỗi mức cần **toàn bộ** bằng chứng của các mức dưới nó.

| Mức | Gọi là | Cần có |
|---|---|---|
| 1 | Hiểu nền tảng | Đạt tự đánh giá cuối [[Diễn tập sự cố và tự đánh giá - Chặng 1\|Chặng 1]], [[Diễn tập sự cố và tự đánh giá - Chặng 2\|Chặng 2]], [[Diễn tập sự cố và tự đánh giá - Chặng 3\|Chặng 3]] |
| 2 | Deploy được dự án cá nhân | Lab 1–4 xong, đạt tự đánh giá [[Diễn tập sự cố và tự đánh giá - Chặng 4\|Chặng 4]] |
| 3 | Deploy được môi trường Dev/Staging | Lab 5–6 xong, đạt tự đánh giá [[Diễn tập sự cố và tự đánh giá - Chặng 5\|Chặng 5]], bài này đạt G0 và A–C |
| 4 | Tham gia vận hành production, có người giám sát | Bài này đạt G0, A–E, F1, F2 |
| 5 | Tự vận hành production **trong phạm vi đã kiểm chứng** | Toàn bộ bài này, gồm F3 và F4 |

> [!warning] Video và quiz không chứng minh bạn sẵn sàng cho production
> Xem hết video và làm đúng mọi câu quiz chỉ cho thấy bạn **đã đọc và nhớ**. Không có mức nào ở trên tính chúng là bằng chứng. Bằng chứng là thứ đã chạy: lệnh và output, lượt chạy CI, báo cáo sự cố, thời gian khôi phục đo được.
>
> Mức 5 cũng chỉ đúng trong phạm vi bạn đã diễn tập: **một VPS, một hai ứng dụng, một người vận hành**. Production ở công ty còn có quy trình duyệt thay đổi, lịch trực, phân quyền truy cập, cam kết với khách hàng về mức mất dữ liệu chấp nhận được. Những thứ đó học ở chỗ làm, bắt đầu từ mức 4: có người giám sát ([[Mang khung này sang dự án của bạn]]).

## Khi xong

Dọn hoặc giữ: app2 là của bạn. Nếu xóa, làm theo thứ tự ở [[Dọn dẹp sau khóa học]] (thu hồi khóa CI, token GHCR, xóa timer, xóa DNS), áp dụng cho phần của app2, **không** đụng phần của Ondo-Shop.

## Liên quan
- [[Mang khung này sang dự án của bạn]] · [[Dự án khởi động - Tự deploy chính trang học này]]
- [[Bản đồ tra nhanh]] · [[Sổ vận hành mẫu]] · [[Bài 16 - Khi một VPS không còn đủ]]
