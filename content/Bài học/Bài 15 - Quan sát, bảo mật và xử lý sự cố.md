---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 15: Quan sát, bảo mật và xử lý sự cố

> [!abstract] Mục tiêu bài
> Biết production đang khỏe hay không **trước** khi khách báo: log, chỉ số tài nguyên, kiểm tra từ bên ngoài. Có một **quy trình chẩn đoán theo tầng** khi website lỗi. Duy trì bảo mật tối thiểu theo thời gian: cập nhật, xoay vòng secret, quét lỗ hổng.
> **Thời gian:** khoảng 70 phút · **Cần:** [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. `pg_dump` không sao lưu thứ gì, và bù lại bằng cách nào?
> 2. RPO và RTO khác nhau thế nào?
> 3. Khi nào rollback app là **không đủ**?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp.

## Vấn đề mở đầu

Sáng thứ Hai, bạn bè nhắn: "Shop của bạn không vào được từ tối qua." Bạn SSH vào: ổ đĩa đầy 100% vì log, PostgreSQL không ghi được, API trả 500. Mọi thứ đều **có thể biết trước**: log không giới hạn, không ai theo dõi dung lượng, không có kiểm tra từ bên ngoài.

---

## Phần 1. Ba nguồn tín hiệu

| Nguồn | Xem bằng | Trả lời |
|---|---|---|
| **Log** | `docker compose logs --since 1h api`, `/var/log/nginx/*.log`, `journalctl -u ssh` | Chuyện gì đã xảy ra, lỗi cụ thể |
| **Chỉ số** | `df -h`, `free -h`, `docker stats`, `uptime` | Tài nguyên có sắp cạn không |
| **Kiểm tra từ ngoài** | Dịch vụ uptime gọi `https://shop.../api/v1/product` mỗi vài phút | Khách có dùng được không |

Kiểm tra từ ngoài là quan trọng nhất ở quy mô nhỏ: nó trả lời đúng câu hỏi của khách và **báo cho bạn** qua email/Telegram. Kiểm tra **request nghiệp vụ**, không chỉ trang chủ (trang chủ là file tĩnh, vẫn lên khi API chết).

Log tốt cho vận hành:
- Có **thời gian**, **mức độ**, **request id** để nối log Nginx với log API.
- **Không** chứa mật khẩu, token, connection string, toàn bộ body request (dữ liệu cá nhân).
- Có **giới hạn**: `logging` json-file `max-size`/`max-file` trong Compose ([[Bài 3 - Docker Compose và vòng đời container|Bài 3]]), logrotate cho Nginx (Ubuntu cài sẵn).

## Phần 2. Chẩn đoán theo tầng

Khi "website không vào được", đi **từ ngoài vào**, mỗi bước một bằng chứng:

```mermaid
flowchart TD
    A["Resolve-DnsName đúng IP?"] -->|Không| A1["DNS: bản ghi, nameserver, TTL"]
    A -->|Có| B["Test-NetConnection 443?"]
    B -->|Không| B1["Firewall nhà cung cấp / UFW / Nginx chết / VPS tắt"]
    B -->|Có| C["curl -I https:// có mã HTTP?"]
    C -->|Lỗi TLS| C1["Chứng chỉ hết hạn / sai tên"]
    C -->|502/504| D["curl 127.0.0.1:8080 trên VPS"]
    C -->|200 trang chủ, API lỗi| D
    D -->|Không trả lời| D1["docker compose ps / logs api"]
    D -->|ready 503| E["DB: logs db, df -h, quyền ondo_app"]
```

| Lệnh trên VPS | Tìm gì |
|---|---|
| `df -h` và `docker system df` | Ổ đầy (log, image cũ, backup) |
| `free -h`, `docker stats --no-stream` | Hết RAM, container nào ăn nhiều |
| `docker compose ps -a` | Container thoát, exit code (137 = có thể OOM) |
| `docker compose logs --tail=100 api` | Exception, lỗi kết nối DB |
| `sudo tail -n 50 /var/log/nginx/error.log` | `connect() failed`, `upstream timed out` |
| `sudo certbot certificates` | Ngày hết hạn chứng chỉ |
| `cat current-release.json`, `tail deploy-history.log` | Vừa deploy gì? Lỗi bắt đầu từ lần deploy nào? |

> [!tip] Câu hỏi đầu tiên luôn là "vừa thay đổi gì?"
> Phần lớn sự cố đến sau một thay đổi: deploy, sửa cấu hình, cập nhật hệ điều hành, gia hạn chứng chỉ. `deploy-history.log` và `git log` trả lời nhanh nhất.

Dọn ổ an toàn: `docker image prune` (image không còn container nào dùng). **Không** dùng `docker system prune --volumes` trên production: nó có thể xóa volume database.

## Phần 3. Bảo mật theo thời gian

Bảo mật không xong sau [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]]. Lịch tối thiểu **[Đề xuất]**:

| Tần suất | Việc |
|---|---|
| Tự động | `unattended-upgrades` cho bản vá bảo mật Ubuntu **[Chính thức]** ([Ubuntu: Automatic updates](https://ubuntu.com/server/docs/automatic-updates)); Dependabot cho NuGet/npm/Docker/Actions |
| Mỗi lần CI | Quét secret, thư viện lỗ hổng, image (Trivy) |
| Hằng tháng | Build lại image để lấy base image vá mới; xem `last` và `journalctl -u ssh` có đăng nhập lạ không |
| Khi người rời nhóm / nghi lộ | Xoay vòng: khóa SSH, token GHCR, mật khẩu DB, JWT key (chấp nhận đăng xuất mọi người), SMTP |

> [!warning] Lộ secret trên GitHub
> Xóa commit **không** đủ: coi như secret đã lộ. **Thu hồi và tạo mới** trước, rồi mới dọn lịch sử. GitHub secret scanning có thể đã báo cho nhà cung cấp **[Chính thức]** ([About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)).

## Phần 4. Sau sự cố: viết lại cho lần sau

Mỗi sự cố xong, viết vào sổ vận hành 5 dòng, **không đổ lỗi cho người**:
1. Triệu chứng và thời điểm phát hiện (ai/cái gì phát hiện?).
2. Nguyên nhân gốc.
3. Cách khắc phục và thời gian khôi phục.
4. Vì sao không phát hiện sớm hơn?
5. **Một kiểm tra tự động** sẽ bắt được lần sau (bước CI, cảnh báo, giới hạn).

Mục 5 là thứ biến kinh nghiệm thành hệ thống, giống cách bạn biến lỗi `localhost` thành một bước grep trong CI ([[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]]).

## Tóm tắt nhớ nhanh

- Log + chỉ số + kiểm tra từ ngoài. Kiểm tra request nghiệp vụ, có cảnh báo.
- Log có giới hạn, không chứa bí mật.
- Chẩn đoán từ ngoài vào: DNS → TCP → TLS → mã HTTP → loopback → container → DB.
- "Vừa thay đổi gì?" là câu hỏi đầu tiên.
- Không `prune --volumes` trên production.
- Cập nhật tự động, build lại image định kỳ, xoay vòng secret khi cần.
- Mỗi sự cố sinh ra một kiểm tra tự động mới.

## Nguồn chính nên đọc
- [Google SRE Book: Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/): đọc phần *The Four Golden Signals*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: chạy các lệnh ở Phần 2 theo đúng thứ tự từ ngoài vào trong và dừng ở tầng đầu tiên sai. Khi chép log cho người khác xem, che IP, tên miền và token.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Trang chủ Ondo-Shop tải bình thường nhưng danh sách sản phẩm trống. Kiểm tra uptime chỉ gọi trang chủ. Vấn đề của kiểm tra đó?
> - A. Trang chủ là file tĩnh, vẫn lên khi API chết
> - B. Kiểm tra uptime gọi quá nhiều lần mỗi phút
> - C. Trang chủ cần đăng nhập mới tải được
> - D. Trang chủ không đi qua kết nối HTTPS
>
> > [!success]- Đáp án: A
> > Kiểm tra phải chạm tới API và DB, ví dụ `GET /api/v1/product`.

> [!question] 2. API trả 500, log báo `could not extend file ... No space left on device`. Lệnh nào kiểm tra **trước**?
> - A. `docker compose restart api`
> - B. `sudo certbot renew`
> - C. `df -h` và `docker system df`
> - D. `docker system prune --volumes`
>
> > [!success]- Đáp án: C
> > Xác định cái gì làm đầy ổ trước. D có thể xóa volume database.

> [!question] 3. `docker compose ps -a` thấy API `Exited (137)`. Giả thuyết hợp lý nhất?
> - A. Sai mật khẩu kết nối PostgreSQL
> - B. Container bị kill, có thể do hết RAM
> - C. Chứng chỉ HTTPS vừa hết hạn sử dụng
> - D. Nginx chặn request tới cổng 8080
>
> > [!success]- Đáp án: B
> > 137 = 128 + 9 (SIGKILL). Kiểm tra `docker inspect` trường `OOMKilled` và `free -h`.

> [!question] 4. Bạn lỡ commit JWT key lên GitHub public rồi xóa commit sau 5 phút. Việc đúng?
> - A. Không cần làm gì vì đã xóa commit
> - B. Chỉ cần đổi repo sang chế độ riêng tư
> - C. Đợi xem có ai dùng key đó rồi mới đổi
> - D. Coi như đã lộ: tạo key mới và thu hồi key cũ
>
> > [!success]- Đáp án: D
> > Repo public bị quét trong vài giây. Thu hồi trước, dọn lịch sử sau.

> [!question] 5. Sau sự cố ổ đầy vì log, mục nào là "kiểm tra tự động cho lần sau" tốt nhất?
> - A. Nhắc mọi người nhớ xóa log hằng tuần
> - B. Giới hạn log và cảnh báo khi ổ quá 80%
> - C. Nâng VPS lên gói có ổ lớn gấp đôi
> - D. Tắt hẳn log của API trên production
>
> > [!success]- Đáp án: B
> > Phòng ngừa bằng giới hạn và phát hiện sớm bằng cảnh báo, không dựa vào trí nhớ.

## Thực hành

### Bài tập 1: Kiểm tra từ bên ngoài
Đăng ký một dịch vụ uptime miễn phí, theo dõi `https://shop.TEN_MIEN/api/v1/product?Paginator.PageSize=1` mỗi 5 phút, cảnh báo qua email. Dừng API (`docker compose stop api`) và đo bao lâu bạn nhận cảnh báo. Bật lại.

### Bài tập 2: Diễn tập chẩn đoán
Nhờ một người (hoặc tự làm, ghi lại rồi quên đi một ngày) gây một trong các lỗi: dừng Nginx; đổi `ConnectionStrings__PostgresSql` sai mật khẩu rồi `up -d`; chặn 443 trên UFW. Dùng sơ đồ Phần 2 tìm ra lỗi. Ghi số bước và thời gian.

### Bài tập 3: Báo cáo sự cố
Viết báo cáo 5 dòng (Phần 4) cho bài tập 2.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Có cảnh báo tự động khi API không phục vụ được.
> - [ ] Tìm ra lỗi diễn tập bằng chẩn đoán theo tầng, không đoán mò.
> - [ ] `unattended-upgrades` đang bật; Dependabot đã cấu hình.

## Liên quan
- Bài trước: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production]] · Tiếp theo: [[Bài 16 - Khi một VPS không còn đủ]]
- Khái niệm: [[Liveness và readiness]] · [[Firewall]] · [[Biến môi trường và secret]]
- [[00 - Mục lục]]
