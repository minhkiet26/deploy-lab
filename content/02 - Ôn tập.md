---
tags: [devops]
loai: ôn tập
status: chưa học
---

# 02 - Ôn tập

> [!abstract] Cách dùng
> Câu hỏi **trộn nhiều bài** (interleaving), không theo thứ tự bài, để luyện **nhớ lại** chứ không phải nhận ra. Đọc câu hỏi, **tự trả lời thành lời hoặc ra giấy**, rồi mới mở đáp án và tự chấm.
> **Lịch làm lại:** sau 1 ngày, 3 ngày, 7 ngày. Câu nào sai thì mở lại ghi chú được link trong đáp án.
> Mỗi phần làm sau khi xong chặng tương ứng; từ Phần 2 trở đi có cả câu của chặng trước để ôn cách quãng.

## Phần 1. Docker trên máy (Chặng 1, Bài 0–3)

> [!question]- 1. Không nhìn bài, kể 4 giai đoạn của Dockerfile mẫu do IDE (Rider, Visual Studio) sinh ra ở Bài 1 và giai đoạn nào thật sự đi vào image cuối.
> `base` (aspnet, khai báo cổng/user), `build` (sdk, restore + build), `publish` (từ `build`, publish), `final` (từ `base`, `COPY --from=publish`). Chỉ `final` thành image cuối; `build`/`publish` không phải chạy theo "đường thẳng" từ trên xuống. Ôn: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]].

> [!question]- 2. Giải thích vì sao chép `*.csproj` và `dotnet restore` trước `COPY . .` lại làm build nhanh hơn.
> [[Layer cache]]: lớp đổi thì mọi lớp sau build lại. `.csproj` ít đổi nên lớp restore được dùng lại khi chỉ sửa code. Ôn: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]].

> [!question]- 3. Trong Compose, API gọi PostgreSQL bằng `localhost:5432` và lỗi. Vì sao? Sửa thế nào?
> Trong container API, `localhost` là chính container API. Dùng tên service `db:5432` trên mạng Compose. Ôn: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]].

> [!question]- 4. Kể 3 lệnh làm **mất** dữ liệu PostgreSQL của Lab 1 và 3 lệnh **không** làm mất.
> Mất: `docker compose down -v`, `docker volume rm ondo-lab_pgdata`, `docker system prune --volumes`. Không mất: `restart`, `down` (không `-v`), `up -d` tạo lại container. Ôn: [[Volume]].

> [!question]- 5. Đổi `.env` rồi `docker compose restart api`. Có tác dụng không? Lệnh đúng là gì?
> Không: biến gắn vào container lúc tạo. Dùng `docker compose up -d api` để tạo lại. Ôn: [[Bài 3 - Docker Compose và vòng đời container|Bài 3]].

> [!question]- 6. Running, healthy, ready: mỗi trạng thái kiểm bằng gì trong Ondo-Shop?
> Running: `compose ps` thấy `Up`. Healthy: healthcheck `pg_isready`. Ready: `/health/ready` truy vấn bảng bằng `ondo_app`. Ôn: [[Liveness và readiness]].

## Phần 2. VPS và mạng (Chặng 2, Bài 4–6)

> [!question]- 7. Vẽ đường đi của `GET /api/v1/product` từ trình duyệt tới PostgreSQL, ghi cổng mỗi chặng.
> Trình duyệt → DNS → Nginx `443` (HTTPS) → API `127.0.0.1:8080` (HTTP) → `db:5432` trong mạng Docker. Ôn: [[Bài 4 - Từ Render đến VPS|Bài 4]].

> [!question]- 8. `curl` báo "Could not resolve host", rồi sau khi sửa thì "Connection timed out" trên 443, rồi Nginx trả 502. Mỗi lỗi ở tầng nào?
> DNS → firewall/route (nhà cung cấp hoặc UFW) → Nginx tới được nhưng app phía sau không trả lời. Ôn: [[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]].

> [!question]- 9. Kể đúng thứ tự an toàn để tắt đăng nhập SSH bằng mật khẩu.
> Tạo `deploy` + `authorized_keys` → thử đăng nhập ở **phiên mới** → viết `00-*.conf` → `sshd -t` → `sshd -T` xác nhận → `reload` → thử phiên mới nữa, giữ phiên cũ mở. Ôn: [[Bài 6 - SSH và chuẩn bị VPS Ubuntu|Bài 6]].

> [!question]- 10. Vì sao database không bao giờ có `ports:` dù UFW đã chặn 5432?
> Cổng Docker publish có thể vượt UFW. Không publish thì không có gì để vượt. Ôn: [[Port publish]].

> [!question]- 11. (Ôn Chặng 1) `EXPOSE 8080` trong Dockerfile có làm Nginx trên host gọi được API không?
> Không. `EXPOSE` chỉ là ghi chú; cần `ports: ["127.0.0.1:8080:8080"]`. Ôn: [[Dockerfile]].

## Phần 3. Sẵn sàng phát hành (Chặng 3, Bài 7–10)

> [!question]- 12. Frontend build với `VITE_API_ORIGIN=/api`. Request đi đâu? Giá trị đúng là gì?
> `/api/api/v1/product`. Production cùng origin để rỗng. Ôn: [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật|Bài 7]].

> [!question]- 13. Rate limiter theo IP chặn mọi người cùng lúc sau khi có Nginx. Sửa gì, và **không** được sửa bằng cách nào?
> `UseForwardedHeaders` + `KnownProxies` đúng IP gateway mạng Docker. Không xóa danh sách tin cậy hay bật `ASPNETCORE_FORWARDEDHEADERS_ENABLED`. Ôn: [[Forwarded headers]].

> [!question]- 14. Vì sao migration dùng `postgres` còn API dùng `ondo_app`? Script tạo `ondo_app` chạy khi nào?
> Quyền tối thiểu: API không có DDL. `init-db.sh` chỉ chạy khi volume **trống**. Ôn: [[Bài 8 - Database, migration và seed|Bài 8]].

> [!question]- 15. Kể lại ví dụ `GetAll()` bằng lời của bạn: vì sao Git không phát hiện, CI phát hiện thế nào?
> Hai PR sửa hai file khác nhau, không conflict; ghép lại thì gọi hàm không còn. CI build trên kết quả ghép mỗi lần. Ôn: [[Continuous Integration]].

> [!question]- 16. CI đỏ mà vẫn merge được. Thiếu gì?
> Branch protection / ruleset bắt buộc status check. Ôn: [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]].

> [!question]- 17. Tag hay digest cho VPS? Vì sao?
> Digest: mã băm nội dung, không bị đẩy đè. Thứ CI đã test chính là thứ chạy. Ôn: [[Tag và digest]].

> [!question]- 18. Job `publish` có `needs` và `if` gì? Vì sao PR không đẩy image?
> `needs: [backend, frontend, secrets]` và chỉ khi `push` lên `main`. Chỉ code đã merge và đã qua kiểm tra mới thành image; PR từ fork cũng không có quyền ghi package. Ôn: [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]].

> [!question]- 19. (Ôn Chặng 1) Image `web` dùng multi-stage. Node có nằm trong image cuối không?
> Không. Node chỉ ở giai đoạn build; image cuối là Nginx + `dist`. Ôn: [[Multi-stage build]].

## Phần 4. Deploy từ registry (Chặng 4, Bài 11–12)

> [!question]- 20. Kể thứ tự lệnh deploy lần đầu trên VPS, từ đăng nhập GHCR tới kiểm tra label.
> `docker login ghcr.io` (token `read:packages`) → `compose pull api web` → `up -d --wait db` → `run --rm migrate` (exit 0) → `up -d --no-deps api web` → curl `8080/health/ready` và `8081` → label `revision` khớp SHA. Ôn: [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]].

> [!question]- 21. `proxy_pass http://ondo_api/;` (có `/`) trong `location /api/`. Hậu quả?
> `/api/v1/product` thành `/v1/product` khi tới API. Ôn: [[Reverse proxy]].

> [!question]- 22. Mở thẳng `/orders/12` bị 404 nhưng bấm từ trang chủ thì được. Sửa ở đâu?
> `try_files $uri $uri/ /index.html;` trong `web.conf` của image `web`, rồi merge để CI đẩy image mới. Ôn: [[Bài 10 - CI với GitHub Actions và GHCR|Bài 10]].

> [!question]- 23. Khóa CI bị lộ. Nhờ những lớp nào mà kẻ xấu không có shell trên VPS?
> `restrict,command=` trong `authorized_keys` → wrapper kiểm regex SHA/digest → sudoers chỉ cho đúng một script. Ôn: [[Bài 12 - CD tự động qua SSH|Bài 12]].

> [!question]- 24. Vì sao job deploy dùng `cancel-in-progress: false`?
> Hủy giữa pha migration là tình huống tệ nhất. Mặc định mỗi nhóm có tối đa một đang chạy và một đang chờ. Ôn: [[Workflow GitHub Actions]].

> [!question]- 25. (Ôn Chặng 2) Certbot HTTP-01 lỗi. Kể 3 thứ kiểm tra theo thứ tự.
> DNS A trỏ đúng IP → cổng 80 mở ở firewall nhà cung cấp và UFW → Nginx phục vụ đúng `server_name`. Ôn: [[TLS và HTTPS]].

> [!question]- 26. (Ôn Chặng 3) Migration lỗi nhưng thoát mã 0. Hậu quả trong pipeline?
> Pipeline tưởng thành công và thay API mới trên schema dở dang. Ôn: [[Migration]].
## Phần 5. Vận hành (Chặng 5, Bài 13–16)

> [!question]- 27. Migration xóa nhầm dữ liệu. Rollback image có giúp không? Phải làm gì?
> Không. Restore từ backup trước migration, chấp nhận mất dữ liệu sau thời điểm đó. Ôn: [[Rollback]].

> [!question]- 28. Restore lên VPS mới, API báo `role "ondo_app" does not exist`. Vì sao?
> `pg_dump` không chứa role. Tạo lại bằng `init-db.sh` hoặc `pg_dumpall --globals-only`. Ôn: [[Backup và restore]].

> [!question]- 29. Định nghĩa RPO và RTO bằng một câu mỗi cái, kèm con số của Ondo-Shop.
> RPO: dữ liệu được phép mất (24 giờ). RTO: thời gian được phép ngừng (2 giờ khi mất VPS). Ôn: [[RPO và RTO]].

> [!question]- 30. Script backup có `trap ... ERR` gửi `/fail`. Vì sao vẫn cần dịch vụ giám sát kiểu "chờ ping"?
> Script không chạy (timer tắt, VPS chết) thì không có lệnh nào báo lỗi. Chỉ cơ chế quá hạn không thấy ping mới phát hiện được sự **vắng mặt**. Ôn: [[Bài 13 - Rollback, backup và khôi phục#Phần 4. Tự động hóa backup|Bài 13 Phần 4]].

> [!question]- 31. Private key `age` để giải mã backup nên nằm ở đâu? Vì sao không để trên VPS?
> Máy cá nhân + trình quản lý mật khẩu (hai bản). Kẻ chiếm VPS lấy được file backup cũng không đọc được. Ôn: [[Backup và restore]].

> [!question]- 32. Đã đặt key Groq, vì sao Ondo-Shop vẫn cần service `ollama`? Và vì sao service đó không có `ports:`?
> Embedding luôn gọi Ollama; Groq không có model embedding. Ollama không có xác thực nên chỉ mở trong mạng nội bộ. Ôn: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]].

> [!question]- 33. Tắt Ollama, phần nào của shop phải còn chạy, và kiểm tra bằng gì?
> Xem hàng, đăng nhập, quản trị (Ondo-Shop thật: cả giỏ hàng, đặt hàng); `/api/v1/product` vẫn `200`, `/health/ready` vẫn `ready` vì readiness không gọi AI. Trợ lý AI chỉ báo "đang tạm nghỉ": ô trợ lý (stream) nhận sự kiện `error` trong mã `200`, đường `POST /api/v1/ai/ask` nhận `503`. Ôn: [[Lab 6 - Bật chat AI trên VPS|Lab 6]].

> [!question]- 34. Website không vào được. Kể 7 bước chẩn đoán theo tầng, và bước nào chạy ở máy bạn, bước nào trên VPS.
> Máy bạn: DNS → TCP 443 → TLS → mã HTTP. VPS: `curl 127.0.0.1:8080/health/ready` → container/log → DB/ổ đĩa. Ôn: [[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]].

> [!question]- 35. Chạy 2 instance API, OTP thường báo sai. Nguyên nhân và hướng giải?
> Cache trong bộ nhớ riêng từng instance. Cần cache dùng chung (Redis). Ôn: [[Bài 16 - Khi một VPS không còn đủ|Bài 16]].

> [!question]- 36. (Ôn Chặng 1) Exit code 137. Kiểm tra gì?
> `docker inspect` trường `OOMKilled`, `free -h`, `docker stats`. Ôn: [[Bài 3 - Docker Compose và vòng đời container|Bài 3]].

> [!question]- 37. (Ôn Chặng 3) Staging và production chạy cùng digest. Điều gì khác nhau giữa hai môi trường? (Khóa này không dựng staging, nhưng cần hiểu.)
> Secret, biến môi trường, VPS/thư mục, người duyệt. Image giống hệt. Ôn: [[Bài 9 - CI-CD là gì và vì sao cần#Staging là gì, có cần thêm VPS không?|Bài 9]], [[Bài 12 - CD tự động qua SSH#Staging: có cần không?|Bài 12]].

> [!question]- 38. (Ôn Chặng 3) OTP chạy trên laptop nhưng không gửi được trên VPS mới, mọi health check đều xanh. Kiểm tra gì đầu tiên?
> Nhà cung cấp VPS có chặn cổng SMTP không (`nc -vz -w 5 smtp... 587`). Một số nơi chặn cả 587; khi đó gửi qua HTTP API của dịch vụ email. Ôn: [[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật#Phần 7. Gửi email từ VPS|Bài 7 Phần 7]].
## Liên quan
- [[00 - Mục lục]] · [[Lộ trình - Từ laptop đến VPS có CI-CD]]
