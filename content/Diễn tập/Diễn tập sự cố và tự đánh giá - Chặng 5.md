---
tags: [devops]
loai: diễn tập
nguon_kiem_tra: 2026-12-17
---

# Diễn tập sự cố và tự đánh giá - Chặng 5

> [!abstract] Khi nào dùng
> - Sau [[Bài 16 - Khi một VPS không còn đủ|Bài 16]], cuối khóa. Chặng này luyện những sự cố **có dữ liệu ở giữa**: rollback khi schema đã đổi, khôi phục sai thứ tự, ổ đầy, thiếu RAM, database bị khóa, AI hỏng, mất máy chủ.
> - Sáu ca chạy trên máy bằng `drill.ps1` (ca 18, 19, 20, 21, 24, 25), một ca đọc output thật (ca 22).
> - Cách chạy script, tiêu chí chung của `-Check` và mẫu báo cáo: xem [[Diễn tập sự cố và tự đánh giá - Chặng 1#Cách diễn tập|Chặng 1, mục Cách diễn tập]].

> [!info] Mức kiểm chứng
> **[Đã chạy 17/12/2026]**: sáu ca trên máy chạy trọn vòng trên Docker Desktop, PostgreSQL 17. Ba ca (19, 20, 21) đã phải **sửa đề** sau lần chạy đầu vì lỗi không hiện như dự đoán; ghi chú "Vì sao đề như vậy" ở từng ca kể lại. Ca 22 dựng thật trên môi trường diễn tập với 100.007 sản phẩm.

> [!danger] Ca có xóa dữ liệu
> Ca 19 và 25 hướng dẫn `docker compose down -v`. Chỉ chạy lệnh đó **trong `drills/su-co/`** (project `ondo-drill`). Trước khi gõ, chạy `docker compose ls` và chắc chắn dòng đang chạy là `ondo-drill`. Gõ nhầm thư mục của Lab 1 là mất dữ liệu `ondo-lab`.

## Các ca của Chặng 5

| Ca | Tên | Cách | Gợi ý thời gian | Ôn ở |
|---|---|---|---|---|
| 18 | Rollback code mà DB đã đổi | Trên máy: `-Chang 5 -Ca 18` | 25 phút | [[Bài 13 - Rollback, backup và khôi phục\|Bài 13]], [[Expand–contract]] |
| 19 | Backup có, restore không đúng | Trên máy: `-Chang 5 -Ca 19` | 35 phút | [[Bài 13 - Rollback, backup và khôi phục\|Bài 13]], [[Lab 5 - Backup tự động và diễn tập khôi phục\|Lab 5]] |
| 20 | Ổ đĩa đầy | Trên máy: `-Chang 5 -Ca 20` | 30 phút | [[Bài 15 - Quan sát, bảo mật và xử lý sự cố\|Bài 15]] |
| 21 | API bị OOM | Trên máy: `-Chang 5 -Ca 21` | 25 phút | [[Exit code và OOM]] |
| 22 | API chậm, CPU thấp | Đọc output | 25 phút | [[Bài 16 - Khi một VPS không còn đủ\|Bài 16]], [[Migration an toàn trên bảng lớn]] |
| 24 | AI chết mà shop vẫn phải bán | Trên máy: `-Chang 5 -Ca 24` | 20 phút | [[Bài 14 - Đưa phần AI của Ondo-Shop lên production\|Bài 14]], [[Lab 6 - Bật chat AI trên VPS\|Lab 6]] |
| 25 | Mất máy chủ, dựng lại từ backup | Trên máy: `-Chang 5 -Ca 25` | 45 phút | [[Dựng lại VPS từ đầu]], [[RPO và RTO]] |

### Ca 18: Rollback code mà DB đã đổi

**Triệu chứng:** bản v2 đổi tên cột `Description` thành `MoTa` (migration chạy xong). v2 có lỗi khác nên đội đã rollback về image v1 (chính là image đang chạy). Ngay sau rollback, toàn bộ trang sản phẩm lỗi 500.

**Nhiệm vụ:** shop chạy lại bằng v1, **không mất** mô tả sản phẩm nào.

> [!tip]- Gợi ý
> `ready` trả gì? Đăng nhập được không? Vì sao chỉ một số chức năng hỏng?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> {"success":false,"message":"Máy chủ gặp lỗi. Khi báo lỗi, hãy gửi kèm mã requestId này.","requestId":"490ff5fee8e23585c442a7a0952014d7"} 500
> {"status":"ready"} 200
> api-1  | ... fail: ... Npgsql.PostgresException (0x80004005): 42703: column p.Description does not exist
> ```
> `ready` vẫn 200 (nó không đọc cột `Description`), đăng nhập vẫn được: chỉ truy vấn có `Description` hỏng. Image v1 vẫn hỏi cột cũ; rollback image **không** đưa schema về.
>
> **Sửa nhanh, giữ dữ liệu:**
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> docker compose exec -T db psql -U postgres -d ondo_shop -c 'ALTER TABLE "Products" RENAME COLUMN "MoTa" TO "Description"'
> ```
> Không `DROP` rồi `ADD` cột: mô tả sẽ mất hết. `-Check` so checksum cả `Description` nên bắt được cách sửa đó.
>
> **Phòng ngừa:** đổi tên cột là bước **contract**. Theo [[Expand–contract]]: thêm cột mới, giữ hai cột khớp bằng trigger, chuyển dần nguồn đúng sang cột mới, và chỉ xóa hay đổi tên cột cũ khi chắc chắn không còn quay về bản cũ. `ready` xanh không chứng minh mọi truy vấn chạy: smoke test phải gọi endpoint nghiệp vụ.

### Ca 19: Backup có, restore không đúng

**Triệu chứng:** server cũ mất. Đồng nghiệp dựng server mới bằng đúng pipeline thường ngày (migrate, tạo admin, seed hàng demo), rồi restore bản backup đêm qua (`drills/su-co/backup/`). `pg_restore` in ra một loạt lỗi và thoát mã khác 0, nhưng shop "trông vẫn chạy": có hàng, có trang admin.

**Nhiệm vụ:** chứng minh dữ liệu đã đúng như bản backup, hoặc làm lại cho đúng.

> [!tip]- Gợi ý
> Đọc **dòng `COPY failed`**, không chỉ dòng `already exists`. Bảng nào không nhận được dòng nào từ backup?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Log restore** [Đã chạy 17/12/2026] (rút gọn):
> ```text
> pg_restore: error: could not execute query: ERROR:  relation "Products" already exists
> pg_restore: error: COPY failed for table "Products": ERROR:  duplicate key value violates unique constraint "PK_Products"
> DETAIL:  Key ("Id")=(1) already exists.
> pg_restore: error: COPY failed for table "Users": ERROR:  duplicate key value violates unique constraint "PK_Users"
> DETAIL:  Key ("Id")=(1) already exists.
> pg_restore: warning: errors ignored on restore: 12
> ```
> **Kiểm dữ liệu:**
> ```text
> số sản phẩm, Id lớn nhất: 6|6
> sản phẩm mốc: 0
> admin tạo lúc: 1|2026-12-17 02:24:13.688165+00     (vừa tạo, không phải admin trong backup)
> ```
> Sai thứ tự: migrate tạo bảng trước, admin và seed ghi dòng `Id` 1 đến 6 vào đó. Khi `COPY` của backup gặp `Id = 1` đã có, **cả lệnh `COPY` của bảng đó hỏng**: không dòng nào của backup vào được. Shop đang chạy bằng 6 sản phẩm demo và một admin mới. "Trông vẫn chạy" chính là cái bẫy.
>
> **Làm lại theo [[Bài 13 - Rollback, backup và khôi phục|Bài 13]]:** DB trống → `pg_restore` → migrate → app.
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co (kiểm docker compose ls trước!)
> docker compose down -v
> docker compose up -d --wait db
> docker compose cp backup/ondo-<thời gian>Z.dump db:/tmp/ondo.dump
> docker compose exec -T db pg_restore -U postgres -d ondo_shop /tmp/ondo.dump   # phải thoát 0
> docker compose run --rm migrate        # Pending migrations: 0 ... No migrations were applied.
> docker compose up -d --wait api web proxy
> ```
> ```text
> pg_restore exit 0
> info: MySystem.API[0] Pending migrations: 0
> info: Microsoft.EntityFrameworkCore.Migrations[20405] No migrations were applied. The database is already up to date.
> ```
> **Phòng ngừa:** `pg_restore` thoát khác 0 thì **dừng**, không "xem shop có chạy không". Bằng chứng khôi phục là số dòng và checksum khớp bản backup (Lab 5), không phải trang chủ mở được.
>
> **Vì sao đề như vậy:** lần chạy đầu chỉ có migrate trước (bảng **rỗng**). Khi đó `COPY` vào bảng rỗng vẫn thành công, dữ liệu đủ, và `-Check` báo ĐẠT ngay trước khi sửa: sai thứ tự mà không mất gì. Bẫy thật chỉ xuất hiện khi bước nào đó đã **ghi dữ liệu** trước restore, như pipeline tạo admin và seed.

### Ca 20: Ổ đĩa đầy

**Triệu chứng:** sáng nay admin nhập lô hàng mới (30 sản phẩm, mô tả dài) thì phần lớn báo lỗi máy chủ, dù khách vẫn xem hàng bình thường. Đây là "VPS" có ổ dữ liệu nhỏ (96 MB).

**Nhiệm vụ:** nhập lại được cả lô, không mất sản phẩm nào, và ghi ra cách phòng ngừa. Dòng riêng của `-Check`: nhập lô 30 sản phẩm, đủ 30 lần POST 201 (script tự xóa lô sau khi kiểm).

> [!tip]- Gợi ý
> Đọc lỗi ở **log `db`**, không chỉ log `api`. Thư mục dữ liệu của PostgreSQL còn bao nhiêu chỗ, và cái gì chiếm chỗ?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
>   [CHƯA ĐẠT] Nhập được cả lô 30 sản phẩm (mỗi POST 201; xong thì script tự xóa lô) · 5/30 POST thành công
> db-1  | ... ERROR:  could not extend file "base/16384/16394_fsm": No space left on device
> api-1 | ... 53100: could not extend file "base/16384/16394_fsm": No space left on device
> PS> docker compose exec db df -h /var/lib/postgresql/data
> Filesystem      Size  Used Avail Use% Mounted on
> tmpfs            96M   96M     0 100% /var/lib/postgresql/data
> PS> docker compose exec db sh -c 'du -sh /var/lib/postgresql/data/* 2>/dev/null | sort -h | tail -4'
> 596K	/var/lib/postgresql/data/global
> 16M	/var/lib/postgresql/data/pg_wal
> 30M	/var/lib/postgresql/data/base
> 50M	/var/lib/postgresql/data/dump-tam
> ```
> Ổ dữ liệu đầy 100% vì một file dump cũ (`dump-tam/ondo-thang-truoc.dump`, 50 MB) nằm cùng ổ. PostgreSQL **không sập**: đọc vẫn chạy, ghi vào trang còn chỗ vẫn được (5 sản phẩm đầu vào được). Chỉ khi cần cấp thêm trang mới cho bảng thì báo `53100 ... No space left on device`.
>
> **Sửa:** xóa **đúng** file dump cũ, kiểm lại:
> ```text
> PS> docker compose exec db rm /var/lib/postgresql/data/dump-tam/ondo-thang-truoc.dump
> PS> docker compose exec db df -h /var/lib/postgresql/data
> tmpfs            96M   47M   50M  48% /var/lib/postgresql/data
> ```
> **Không bao giờ** xóa file trong `base/` hay `pg_wal/` để lấy chỗ: đó là chính dữ liệu và nhật ký của database.
>
> **Phòng ngừa:** backup để **ngoài** ổ dữ liệu và có luật xóa bản cũ (script của Lab 5 giữ 7 ngày); cảnh báo khi `df` trên 80% ([[Bài 15 - Quan sát, bảo mật và xử lý sự cố|Bài 15]]).
>
> **Vì sao đề như vậy:** lần chạy đầu `-Check` chỉ thêm **một** sản phẩm nhỏ: nó lọt vào trang còn chỗ và thành công dù ổ đầy 100%. Lần hai thêm 30 sản phẩm có mô tả lặp lại: PostgreSQL nén mô tả dài trên 2 KB (TOAST) nên vẫn vừa. Đề hiện tại dùng mô tả ngẫu nhiên khoảng 1,3 KB, buộc phải cấp trang mới. Bài học: "ổ đầy" không làm database dừng ngay; nó làm **một số** lệnh ghi hỏng, nên dễ bị bỏ qua.

### Ca 21: API bị OOM

**Triệu chứng:** sau khi ai đó "tiết kiệm RAM cho VPS nhỏ", trang vẫn mở nhưng sản phẩm không hiện, gọi `/api` thì 502. `docker compose ps` lúc thấy `api` `Up`, lúc thấy `Restarting`.

**Nhiệm vụ:** shop ổn định, và nói được bằng chứng nào cho thấy đây là thiếu RAM chứ không phải lỗi code. Dòng riêng của `-Check`: `api` đang chạy, không OOMKilled, chưa restart lần nào; giới hạn RAM là 0 (không giới hạn) hoặc ít nhất 256 MB.

> [!tip]- Gợi ý
> Lúc bạn nhìn, container có thể đang "vừa dựng lại". Docker ghi lại sự kiện ở đâu để xem **lịch sử** các lần chết?

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> PS> docker compose ps -a --format '{{.Service}} {{.Status}}'
> api Up 25 seconds
> PS> docker inspect -f 'OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}} RestartCount={{.RestartCount}} Memory={{.HostConfig.Memory}} MemorySwap={{.HostConfig.MemorySwap}}' ondo-drill-api-1
> OOMKilled=false ExitCode=0 RestartCount=0 Memory=41943040 MemorySwap=41943040
> PS> docker events --since 2m --until 0s --filter container=ondo-drill-api-1 --filter event=oom --filter event=die --format '{{.Time}} {{.Action}} exitCode={{index .Actor.Attributes "exitCode"}}'
> 1797474596 oom exitCode=
> 1797474596 die exitCode=137
> 1797474601 oom exitCode=
> 1797474601 die exitCode=137
> 1797474604 oom exitCode=
> 1797474604 die exitCode=137
> ```
> `docker inspect` chỉ nói về **lần chạy hiện tại**: vừa dựng lại thì `OOMKilled=false`, `Up 25 seconds`. `docker events` mới cho thấy lịch sử: sự kiện `oom` rồi `die` với mã `137` (bị kernel giết bằng SIGKILL), lặp lại. Vài giây sau `-Check` thấy `RestartCount` đã lên 4. Lỗi code không sinh sự kiện `oom`.
>
> Nguyên nhân trong `compose.yaml`:
> ```yaml
>     mem_limit: 40m       # "tiết kiệm RAM cho VPS nhỏ"
>     memswap_limit: 40m   # "và không cho dùng swap"
> ```
> **Sửa:** đặt theo số đo thật. Lúc chạy bình thường `api` dùng khoảng 25 MB (`docker stats`), nhưng lúc khởi động và lúc tải cao cần nhiều hơn hẳn. Đặt `mem_limit: 512m` rồi `docker compose up -d --wait api`.
>
> **Phòng ngừa:** giới hạn RAM đặt sau khi đo (`docker stats` lúc tải cao), không đoán. Cảnh báo khi container restart nhiều lần ([[Exit code và OOM]]).
>
> **Vì sao đề như vậy:** lần chạy đầu chỉ có `mem_limit: 40m`. Docker mặc định cho dùng thêm swap bằng chừng đó nữa, nên app .NET vẫn sống (chậm hơn) và không có triệu chứng nào. Khi cấm swap (`memswap_limit` bằng `mem_limit`), mọi mức từ 16 MB đến 40 MB đều làm `api` bị OOM ngay lúc khởi động.

### Ca 22: API chậm, CPU thấp

Ca này đọc output, dựng thật trên môi trường diễn tập đã nạp 100.000 sản phẩm. Khách báo trang sản phẩm "quay mãi". Trình duyệt chờ rồi báo lỗi. Bạn đo:

```text
PS> curl.exe -s -o NUL -m 15 -w 'sản phẩm: %{http_code} sau %{time_total}s' http://127.0.0.1:18000/api/v1/product
sản phẩm: 000 sau 15.001924s
PS> curl.exe -s -m 15 -w ' · ready %{http_code} sau %{time_total}s' http://127.0.0.1:18080/health/ready
 · ready 000 sau 15.008066s
PS> curl.exe -s -m 15 -w ' · live %{http_code} sau %{time_total}s' http://127.0.0.1:18080/health/live
{"status":"live"} · live 200 sau 0.003184s
PS> docker stats --no-stream --format '{{.Name}} {{.CPUPerc}}' ondo-drill-api-1 ondo-drill-db-1
ondo-drill-api-1 0.60%
ondo-drill-db-1 0.02%
```

Log API của các request đó:

```text
rid=5e5e364d214d0701affa08d160bc693d GET /api/v1/product -> 499 in 25010 ms from 172.30.72.1 (http)
```

Một đồng nghiệp đề nghị: "100.000 sản phẩm nhiều quá rồi, thuê VPS mạnh hơn hoặc thêm máy thôi."

**Nhiệm vụ:** bác hoặc ủng hộ đề nghị đó bằng số liệu; tìm nguyên nhân; nêu lệnh sửa và cách phòng ngừa.

> [!tip]- Gợi ý
> API và database đều gần như **không dùng CPU**, vậy chúng đang **chờ** cái gì? PostgreSQL có một view cho biết mỗi phiên đang làm gì và đang chờ ai.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Không phải do số dòng** [Đã chạy 17/12/2026]. Cùng 100.007 sản phẩm, trước khi sự cố xảy ra:
> ```text
> trang 1 : 200 0.008982s
> trang 2500 : 200 0.012219s
> trang 5000 : 200 0.016013s
> 400 request, 20 song song: tổng 1.4s · p50=31ms p95=48ms max=112ms
> ```
> Máy mạnh hơn không giúp gì: CPU đang gần 0 %. Chậm mà CPU thấp nghĩa là **đang chờ**.
>
> **Ai đang chờ ai**, xem trong lúc request đang treo:
> ```text
> PS> docker compose exec -T db psql -U postgres -d ondo_shop    # rồi chạy truy vấn bên dưới
>  pid |        state        | wait_type | wait_event |   age    | blocked_by |                     query
> -----+---------------------+-----------+------------+----------+------------+-----------------------------------------------
>  337 | idle in transaction | Client    | ClientRead | 00:00:46 | {}         | ALTER TABLE "Products" ADD COLUMN "GhiChu" te
>  173 | active              | Lock      | relation   | 00:00:04 | {337}      | SELECT count(*)::int FROM "Products" AS p
>  260 | active              | Lock      | relation   | 00:00:04 | {337}      | SELECT count(*)::int FROM "Products" AS p
>  177 | active              | Lock      | relation   | 00:00:04 | {337}      | SELECT count(*)::int FROM "Products" AS p
> ```
> ```sql
> -- Trong psql
> SELECT pid, state, wait_event_type AS wait_type, wait_event,
>        date_trunc('second', now() - coalesce(xact_start, query_start)) AS age,
>        pg_blocking_pids(pid) AS blocked_by, left(regexp_replace(query, '\s+', ' ', 'g'), 45) AS query
> FROM pg_stat_activity
> WHERE datname = 'ondo_shop' AND pid <> pg_backend_pid() AND state <> 'idle'
> ORDER BY xact_start NULLS LAST;
> ```
> Phiên `337` mở transaction, chạy `ALTER TABLE` (giữ khóa `AccessExclusiveLock` trên `Products`), rồi **ngồi im** (`idle in transaction`): ai đó mở `psql`, gõ `BEGIN;` và `ALTER TABLE ...` để "thử", rồi quên `COMMIT` hay `ROLLBACK`. Mọi truy vấn của API vào `Products` xếp hàng sau nó (`blocked_by {337}`). `live` không đụng DB nên vẫn 200; `ready` có đụng nên treo theo. API ghi `499` vì khách (curl) bỏ đi trước khi có câu trả lời.
>
> **Sửa:** hỏi người đang giữ phiên đó trước nếu được (họ có thể đang làm dở một việc cần thiết). Không liên lạc được thì kết thúc phiên; transaction của nó bị hoàn tác, cột `GhiChu` không được tạo:
> ```text
> PS> docker compose exec -T db psql -U postgres -d ondo_shop -c 'SELECT pg_terminate_backend(337);'
>  t
> sản phẩm: 200 sau 0.008489s
> db-1  | ... [337] FATAL:  terminating connection due to administrator command
> ```
> **Phòng ngừa** (cả hai đã chạy thử):
> - Đặt `idle_in_transaction_session_timeout` để PostgreSQL tự cắt phiên ngồi im giữa transaction ([Chính thức](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-IDLE-IN-TRANSACTION-SESSION-TIMEOUT)). Thử với `2s`:
>   ```text
>   FATAL:  terminating connection due to idle-in-transaction timeout
>   ```
> - Migration chạy với `SET lock_timeout = '3s';`: không lấy được khóa thì **tự bỏ**, thay vì xếp hàng và chặn luôn mọi truy vấn đến sau nó ([[Migration an toàn trên bảng lớn]]):
>   ```text
>   SET
>   ERROR:  canceling statement due to lock timeout
>   ```
> - Không mở `psql` có quyền sửa bảng trên production để "thử". Thử trên bản restore (Lab 5).
>
> **Vì sao đề như vậy:** kế hoạch ban đầu là "100.000 sản phẩm làm API chậm". Đo thật thì không chậm (p95 48 ms), nên đề giữ con số đó làm **bẫy**: đúng như Bài 16, đo trước khi thêm máy.

### Ca 24: AI chết mà shop vẫn phải bán

**Triệu chứng:** tối qua có người bật trợ lý AI (`AI_ENABLED=true`) cho môi trường này. Khách báo ô trợ lý luôn trả "Trợ lý AI đang tạm nghỉ".

**Nhiệm vụ:** (1) chứng minh khách vẫn mua được hàng, (2) tìm nguyên nhân trong log, (3) đưa hệ thống về trạng thái nhất quán: AI tắt hẳn, hoặc AI chạy được thật. Dòng riêng của `-Check`: AI tắt hẳn, hoặc nếu bật thì `ask-stream` không có `event: error`.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]:
> ```text
> sản phẩm 200
> {"success":true,"data":{"enabled":true,"chatProvider":"none"}}
> HTTP/1.1 200 OK
> Content-Type: text/event-stream
> X-App-Version: drill-v1
>
> event: error
> data: {"message":"Trợ lý AI đang tạm nghỉ. Bạn vẫn xem và mua hàng bình thường."}
> api-1  | ... fail: MySystem.API.Features.AiService[0] AI stream failed System.Net.Http.HttpRequestException: Name or service not known (ollama:11434)
> ```
> (1) `/api/v1/product` 200: shop vẫn bán. (2) `AI_ENABLED=true` nhưng môi trường không có service `ollama` (Lab 6 bật nó bằng `COMPOSE_PROFILES=ai`). Ô trợ lý dùng `ask-stream`, nên mã vẫn **200**; lỗi nằm trong `event: error`, và log ghi `AI stream failed`. Theo dõi bằng mã HTTP sẽ không bao giờ thấy sự cố này ([[Bài 14 - Đưa phần AI của Ondo-Shop lên production|Bài 14]]).
>
> **Sửa nhất quán:** đặt `AI_ENABLED=false` trong `.env`, `docker compose up -d --wait api`, kiểm `{"enabled":false,...}`. Hoặc bật `ollama` và tải model như Lab 6.
>
> **Phòng ngừa:** đếm `AI (ask|stream) failed` trong log theo giờ và cảnh báo khi vượt ngưỡng (Bài 14); bật một tính năng phụ thuộc dịch vụ khác thì kiểm cả dịch vụ đó trong cùng một lần nghiệm thu.

### Ca 25: Mất máy chủ, dựng lại từ backup

**Triệu chứng:** máy chủ mất hẳn: không còn container, volume hay `.env`. Bạn còn: mã nguồn (`compose.yaml`, `proxy.conf` trong `drills/su-co`), bản backup đêm qua và "két mật khẩu" trong `drills/su-co/offsite/`. Mục tiêu RTO: 45 phút. **Bấm giờ từ bây giờ.**

**Nhiệm vụ:** shop chạy lại đủ dữ liệu, admin đăng nhập được; ghi thời gian thật (RTO đo được) và mọi chỗ sổ vận hành còn thiếu.

> [!success]- Đáp án, bằng chứng và phòng ngừa
> **Quan sát** [Đã chạy 17/12/2026]: `docker compose ls` không còn `ondo-drill`, không còn volume `ondo-drill_*`, thư mục chỉ còn `compose.yaml`, `proxy.conf`, `offsite/`.
>
> **Thứ tự** ([[Dựng lại VPS từ đầu]], [[Bài 13 - Rollback, backup và khôi phục|Bài 13]]):
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục drills/su-co
> # 1. .env từ két: POSTGRES_PASSWORD, APP_DB_PASSWORD, ADMIN_EMAIL, thêm RELEASE_ID=drill-v1, AI_ENABLED=false
> # 2. DB trống (volume mới; init-db.sh tạo role ondo_app với APP_DB_PASSWORD từ két)
> docker compose up -d --wait db
> # 3. restore TRƯỚC migrate
> docker compose cp offsite/nightly-<thời gian>Z.dump db:/tmp/ondo.dump
> docker compose exec -T db pg_restore -U postgres -d ondo_shop /tmp/ondo.dump    # exit 0
> # 4. migrate: phải ra 0 migration mới
> docker compose run --rm migrate
> # 5. app
> docker compose up -d --wait api web proxy
> ```
> ```text
> pg_restore exit 0
> info: MySystem.API[0] Pending migrations: 0
> ```
> `-Check` ĐẠT: đủ sản phẩm mốc, checksum khớp, admin **trong backup** đăng nhập được (không cần tạo admin mới).
>
> Chỗ sổ vận hành hay thiếu, lộ ra khi làm ca này:
> - `.env` phải có **trước** bước 2. Role `ondo_app` không nằm trong bản `pg_dump` (role thuộc cả cụm PostgreSQL, không thuộc một database, [Chính thức](https://www.postgresql.org/docs/17/app-pgdump.html)); `init-db.sh` tạo lại nó lúc volume trống khởi động, bằng `APP_DB_PASSWORD` trong `.env`. Quên `.env` thì Compose dừng ngay [Đã chạy 17/12/2026]: `required variable POSTGRES_PASSWORD is missing a value: Chưa đặt POSTGRES_PASSWORD trong .env`.
> - Ghi rõ thứ tự restore trước migrate, và lệnh lấy bản backup mới nhất từ nơi lưu ngoài máy.
> - Phiên đăng nhập cũ mất (khóa `/keys` không có trong backup): khách chỉ cần đăng nhập lại; muốn giữ thì backup cả volume khóa.
>
> **Phòng ngừa:** diễn tập ca này định kỳ và ghi RTO đo thật vào [[Sổ vận hành mẫu]]. Trên VPS thật, phần chậm nhất thường là tải image và bản backup về, không phải `pg_restore`.

## Tự đánh giá Chặng 5

| Phần | Nội dung | Đạt khi |
|---|---|---|
| A. Bản chất | 3 câu trả lời bằng lời | Nêu được cơ chế |
| B. Dự đoán | 2 lệnh | Đoán đúng, hoặc giải thích được chỗ sai |
| C. Đọc script | 1 script backup có 2 lỗi | Tìm đủ 2 lỗi và nói hậu quả |
| D. Đọc output | 1 lần restore thử | Kết luận đúng và giải thích |
| E. Thực hành | `./drills/drill.ps1 -Chang 5 -Ca 25` | `-Check` ĐẠT trong 45 phút, có RTO đo được |
| F. Sự cố | `./drills/drill.ps1 -Chang 5` (ngẫu nhiên) | `-Check` ĐẠT trong thời gian gợi ý, báo cáo 6 dòng |

**Qua Chặng 5** khi A–D đúng ít nhất 7 trên 8 ý, E và F đều ĐẠT. Xong chặng này, xem [[Bài tập tốt nghiệp - Deploy một stack khác]] và thang 5 mức bằng chứng ở đó.

> [!todo] Đánh dấu khi đạt
> - [ ] A–D: đúng ít nhất 7 trên 8 ý (tự chấm bằng hộp đáp án gập ở cuối mỗi phần)
> - [ ] E: `-Check` ĐẠT
> - [ ] F: một ca ngẫu nhiên `-Check` ĐẠT trong thời gian gợi ý, có báo cáo 6 dòng

### A. Bản chất

1. Vì sao rollback image không đưa database về, và điều đó ràng buộc cách viết migration thế nào?
2. Khôi phục lên máy mới: thứ tự đúng là gì, vì sao migrate đứng **sau** restore?
3. RPO và RTO là gì? Ca 25 đo được cái nào, bằng cách nào?

> [!success]- Ý cần có
> 1. Image là code; schema và dữ liệu nằm trong volume, không đi theo image. Vì vậy mỗi migration phải chạy được với **bản code trước** (expand-contract), để rollback image luôn an toàn (ca 18).
> 2. DB trống → `pg_restore` → migrate (0 migration mới nếu bản backup cùng phiên bản) → app. Migrate trước thì bảng đã có sẵn, `pg_restore` báo `already exists`, và nếu có bước nào ghi dữ liệu thì `COPY` của cả bảng hỏng (ca 19).
> 3. RPO: lượng dữ liệu tối đa chấp nhận mất, tính bằng thời gian từ bản backup gần nhất. RTO: thời gian tối đa để chạy lại. Ca 25 đo **RTO** (thời gian `-Check` in ra). RPO do lịch backup quyết định: backup mỗi đêm thì RPO tới 24 giờ ([[RPO và RTO]]).

### B. Dự đoán

1. Sau khi restore đúng thứ tự, `docker compose run --rm migrate` in gì?
2. Một phiên khác đang giữ khóa đọc trên `Products` (transaction chưa kết thúc). Bạn chạy:
   ```sql
   SET lock_timeout = '3s';
   ALTER TABLE "Products" ADD COLUMN "GhiChu" text;
   ```
   Chuyện gì xảy ra sau 3 giây? Nếu **không** có `lock_timeout` thì sao?

> [!success]- Kết quả thật [Đã chạy 17/12/2026]
> 1. Không có gì để làm, vì schema đi theo bản backup:
>    ```text
>    info: MySystem.API[0] Pending migrations: 0
>    info: Microsoft.EntityFrameworkCore.Migrations[20405] No migrations were applied. The database is already up to date.
>    ```
> 2. ```text
>    SET
>    ERROR:  canceling statement due to lock timeout
>    ```
>    Migration tự bỏ, shop không bị ảnh hưởng, chạy lại lúc khác. Không có `lock_timeout`, `ALTER TABLE` xếp hàng chờ khóa **và** mọi truy vấn đọc đến sau xếp hàng sau nó: shop treo y như ca 22, dù migration chưa làm gì.

### C. Đọc script: tìm 2 lỗi

Bản "gọn hơn" của script backup Lab 5:

```bash
#!/usr/bin/env bash
set -Eeu
source /etc/ondo-backup/backup.env
curl -fsS -m 10 -o /dev/null "$HC_URL"          # báo Healthchecks: backup chạy rồi

out_dir=/var/backups/ondo-shop
stamp=$(date -u +%Y%m%dT%H%M%SZ)
out="$out_dir/nightly-$stamp.dump.gz"
docker compose --project-directory /opt/ondo-shop/run exec -T db pg_dump -U postgres -d ondo_shop -Fc | gzip > "$out"
rclone --config /etc/ondo-backup/rclone.conf copy "$out" "$RCLONE_REMOTE/"
echo "backup ok: $out"
```

> [!success]- Hai lỗi (lỗi 1 đã chạy thử) [Đã chạy 17/12/2026]
> 1. **`set -Eeu` thiếu `-o pipefail`.** Mã thoát của `a | b` là mã của `b`. `pg_dump` hỏng mà `gzip` thành công thì script đi tiếp, đẩy một file gần rỗng ra ngoài và in "backup ok". Thử với `pg_dump` trỏ vào một host không tồn tại:
>    ```text
>    --- set -Eeu (thiếu pipefail)
>    backup ok: /tmp/nightly.dump.gz (4.0K)
>    pg_dump: error: could not translate host name "db-khong-ton-tai" to address: Name or service not known
>    exit 0
>    --- set -Eeuo pipefail
>    pg_dump: error: could not translate host name "db-khong-ton-tai" to address: Name or service not known
>    exit 1
>    ```
> 2. **Báo Healthchecks thành công ngay đầu script.** Ping "thành công" phải là dòng **cuối**, sau khi mọi bước qua; báo trước thì backup hỏng ở giữa vẫn không ai bị cảnh báo. Đây là chính cái [[Dead man's switch]] bị vô hiệu. Bản gốc ping `/start` ở đầu, `/fail` khi lỗi (trap `ERR`), và ping thành công ở cuối.
>
> (Điểm cộng nếu bạn thấy thêm: bản này **không mã hóa** trước khi đưa ra ngoài; bản gốc dùng `age` với public key. Và không kiểm file có đọc được không, như dòng `pg_restore --list` của bản gốc.)

### D. Đọc output

Bạn restore thử bản backup vừa tạo vào một DB tạm (`--no-owner --no-privileges`, như Lab 5), rồi so với DB đang chạy:

```text
pg_restore exit 0
DB đang chạy:
 so_dong |             checksum
---------+----------------------------------
  100007 | e8583cef0fa5e08680cbc4a6ae2bb046
DB restore thử:
 so_dong |             checksum
---------+----------------------------------
  100007 | e5739ecd19e338acc8867574c71c5096
```

Restore thử này đạt hay không? Bạn cần biết thêm điều gì trước khi kết luận?

> [!success]- Đáp án [Đã chạy 17/12/2026]
> Chưa kết luận được từ hai con số. Cùng số dòng, khác checksum: có ít nhất một giá trị khác. Câu hỏi cần hỏi: **có ai ghi vào DB đang chạy sau lúc backup không?** Ở lần chạy này có: sau khi dump, admin sửa giá sản phẩm `Id = 3` (`UPDATE "Products" SET "Price" = "Price" + 1000 WHERE "Id" = 3;`). Bản restore đúng là bản chụp lúc backup; khác biệt chính là phần dữ liệu sẽ **mất** nếu khôi phục lúc này, tức RPO thực tế.
>
> So bản restore với **database đang chạy** là so hai thời điểm khác nhau. Có hai cách so đúng:
> 1. **Số đối chứng ghi cùng snapshot với bản backup** (file `nightly-...doi-chung.txt` mà `ondo-backup` tạo, [[Lab 5 - Backup tự động và diễn tập khôi phục#Mốc 7: Restore bản ngoài VPS trên máy cá nhân|Lab 5 Mốc 7]]). Khớp thì restore đạt.
> 2. Không có số đó thì **liệt kê từng dòng thêm, sửa, xóa sau mốc** ([[Bài 13 - Rollback, backup và khôi phục#Chỉ có database đang chạy để so: liệt kê thêm, sửa, xóa sau mốc|Bài 13 Phần 5]]) và giải thích được từng dòng. [Đã chạy 17/12/2026] cùng thao tác trên database Ondo-Shop của môi trường diễn tập: danh sách có đúng một dòng, `3 | sửa sau backup | ... | 245000.00 | ... | 246000.00`, khớp lần admin sửa giá. Giải thích được hết, nên bản backup đạt.
>
> **Đừng** lọc `"CreatedAt"` trước giờ backup để tìm "phần không đổi". Sản phẩm `Id = 3` tạo từ trước nên vẫn lọt qua bộ lọc: cùng lần chạy đó, bản restore ra `7 | f31b1d29…`, database đang chạy ra `7 | d3cd9b7c…`, dù bản backup hoàn toàn đúng. Ngày tạo không cho biết dòng có bị sửa hay xóa sau đó không.

### E và F

- **E:** `./drills/drill.ps1 -Chang 5 -Ca 25`. Bấm giờ từ lúc script in triệu chứng. Đạt khi `-Check` ĐẠT trong 45 phút; ghi RTO đo được và các chỗ sổ vận hành còn thiếu vào [[Sổ vận hành mẫu]] của bạn.
- **F:** `./drills/drill.ps1 -Chang 5`.

Xong thì `./drills/drill.ps1 -Reset`.

## Liên quan

- [[Bài 13 - Rollback, backup và khôi phục]] · [[Lab 5 - Backup tự động và diễn tập khôi phục]] · [[Bài 15 - Quan sát, bảo mật và xử lý sự cố]] · [[RPO và RTO]]
- Chặng trước: [[Diễn tập sự cố và tự đánh giá - Chặng 4]] · Sau cùng: [[Bài tập tốt nghiệp - Deploy một stack khác]]
