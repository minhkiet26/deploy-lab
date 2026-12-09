---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 2: Cổng, mạng, dữ liệu và bí mật

> [!abstract] Mục tiêu bài
> Trả lời ba câu hỏi làm hỏng nhiều lần deploy nhất: **request vào container bằng đường nào** ([[Port publish]]), **dữ liệu nằm đâu để không mất** ([[Volume]], [[Bind mount]]), và **mật khẩu đi vào app bằng đường nào mà không lọt ra ngoài** ([[Biến môi trường và secret]]).
> **Thời gian:** khoảng 60 phút · **Cần:** [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core|Bài 1]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Dấu `.` cuối lệnh `docker build` là gì? Nguồn của `COPY` tính từ đâu?
> 2. Vì sao chép `.csproj` và `restore` trước khi chép source?
> 3. `EXPOSE 8080` có mở cổng ra host không?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp. Nhớ lại khó một chút mới là lúc trí nhớ được củng cố.

## Vấn đề mở đầu

Ba tin nhắn trong nhóm, cùng một tuần:
1. "API chạy trong container rồi, `ports: 8080:8080` rồi, sao gọi `localhost:8080` vẫn không được?"
2. "Em sửa `POSTGRES_PASSWORD` trong `.env`, tạo lại container, giờ API báo `password authentication failed`."
3. "Copy Compose sang thư mục mới chạy lại, database trống trơn. Mất hết dữ liệu rồi à?"

Cả ba đều không phải lỗi Docker. Đều là hiểu sai **ai nghe ở đâu** và **dữ liệu sống bao lâu**.

---

## Phần 1. Ba điều phải phân biệt về cổng

1. **App lắng nghe (listen):** Kestrel phải mở đúng địa chỉ và cổng **bên trong** container. Nghe `127.0.0.1` trong container thì chỉ chính container gọi được.
2. **Công bố cổng (publish):** Engine ánh xạ một cổng của **host** vào cổng container. `EXPOSE` không làm việc này; `ports:` hoặc `-p` mới làm **[Chính thức]** ([Port publishing](https://docs.docker.com/engine/network/port-publishing/)).
3. **Đường từ ngoài vào host:** firewall và địa chỉ bind phía host quyết định ai chạm được cổng đã publish.

```yaml
ports:
  - "127.0.0.1:8080:8080"
```

Đọc trái sang phải: **địa chỉ host** `127.0.0.1` (chỉ loopback) · **cổng host** 8080 · **cổng container** 8080. Nginx chạy trên cùng VPS gọi được; máy khác trên Internet thì không. Bỏ `127.0.0.1` thì Docker publish trên **mọi** giao diện mạng của host.

> [!warning] Docker và UFW
> Cổng Docker publish đi qua luật iptables riêng của Docker, có thể **không** bị UFW chặn như bạn nghĩ **[Chính thức]** ([Docker packet filtering and firewalls](https://docs.docker.com/engine/network/packet-filtering-firewalls/)). Đừng dựa vào câu "UFW đã chặn 5432" trong khi Compose vẫn publish database ra `0.0.0.0`. Cách an toàn: database **không có** `ports:`, API chỉ bind `127.0.0.1`.

## Phần 2. `localhost` không chỉ có một nghĩa

`localhost` luôn nghĩa là "**chính môi trường mạng đang kết nối**". Mỗi nơi một môi trường:

| Ai kết nối | `localhost` là | Ondo-Shop nên gọi |
|---|---|---|
| API trong container | Container API | Database bằng `db:5432` |
| Nginx trên VPS | Máy VPS | API bằng `127.0.0.1:8080` |
| JavaScript React trong trình duyệt | **Máy của khách** | API bằng `/api/...` cùng tên miền |

Compose tạo một mạng riêng và cho các service gọi nhau **bằng tên service**. API dùng `Host=db`, không hard-code IP container (IP đổi mỗi lần tạo lại) **[Chính thức]** ([Networking in Compose](https://docs.docker.com/compose/how-tos/networking/)). Database **không cần** `ports:` để API cùng mạng kết nối được.

## Phần 3. Ba nơi lưu dữ liệu

| Nơi lưu | Sống bao lâu | Dùng cho |
|---|---|---|
| **Lớp ghi của container** | Mất khi xóa container | File tạm không cần giữ |
| **[[Volume]] (named volume)** | Do Docker quản lý, độc lập container | Dữ liệu PostgreSQL |
| **[[Bind mount]]** | Là thư mục/file trên host gắn vào container | Script khởi tạo, file cấu hình bạn quản lý trên host |

```yaml
volumes:
  - pgdata:/var/lib/postgresql/data                                  # named volume
  - ./init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro      # bind mount chỉ đọc
```

- Đường dữ liệu của image `postgres` **17 trở xuống** là `/var/lib/postgresql/data`; **18 trở lên** đổi thành `/var/lib/postgresql` **[Chính thức]** ([postgres trên Docker Hub](https://hub.docker.com/_/postgres)). Ondo-Shop dùng `pgvector/pgvector:pg17` nên giữ đường cũ.
- `:ro` chỉ khóa ghi qua **mount đó**, không biến cả container thành chỉ đọc.
- Mount vào thư mục đã có trong image sẽ **che** nội dung gốc. Mount nhầm thư mục trống vào `/app` → app không thấy DLL nữa.

### Các lệnh không tương đương nhau

| Lệnh | Container | Volume dữ liệu |
|---|---|---|
| `docker compose stop` | Dừng, vẫn còn | Còn |
| `docker compose down` | Xóa | **Còn** (named volume không bị xóa mặc định) |
| `docker compose down -v` | Xóa | **Bị xóa** **[Chính thức]** ([docker compose down](https://docs.docker.com/reference/cli/docker/compose/down/)) |

> [!warning] Volume không phải backup
> Volume nằm trên cùng ổ đĩa của máy. Mất VPS, hỏng ổ, xóa nhầm bảng → volume không cứu được. Backup thật là bản sao **ở nơi khác** và **đã thử restore** ([[Bài 13 - Rollback, backup và khôi phục|Bài 13]]).

### Lần khởi tạo đầu tiên của PostgreSQL

Image `postgres` chỉ chạy script trong `/docker-entrypoint-initdb.d` và chỉ dùng `POSTGRES_PASSWORD` **khi thư mục dữ liệu còn trống** **[Chính thức]**. Volume đã có database thì đổi `.env` **không** đổi mật khẩu role đã tồn tại.

Đây chính là tin nhắn số 2 ở đầu bài. Cách sửa đúng: đổi mật khẩu trong PostgreSQL (`\password ondo_app` trong psql), cập nhật cấu hình API, tạo lại API. **Không** xóa volume để "cho sạch".

## Phần 4. Cấu hình và bí mật

| Cơ chế | Dùng để | Dễ nhầm |
|---|---|---|
| File `.env` cạnh `compose.yaml` | Cấp giá trị cho `${TEN}` khi Compose **đọc file** | Không tự đưa mọi biến vào container |
| `environment:` | Biến môi trường cho **tiến trình** trong container | Ai `docker inspect` được thì đọc được |
| `env_file:` | Nạp biến từ file **vào container** | Khác vai trò với `.env` dùng để nội suy |
| `ARG` | Tham số lúc **build** | Không dùng để truyền token bí mật |
| `ENV` trong Dockerfile | Ghi giá trị **vào image** | Không bao giờ ghi mật khẩu ở đây |

**[Chính thức]** ([Compose: set environment variables](https://docs.docker.com/compose/how-tos/environment-variables/set-environment-variables/), [Variable interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/))

```yaml
environment:
  ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD:?Set APP_DB_PASSWORD}
```

- `${APP_DB_PASSWORD:?...}` lấy giá trị từ `.env`; **thiếu thì Compose dừng** thay vì chạy với mật khẩu rỗng.
- `ConnectionStrings__PostgresSql` ánh xạ tới khóa `ConnectionStrings:PostgresSql` vì ASP.NET Core đổi `__` thành `:` **[Chính thức]** ([Configuration: environment variables](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/#non-prefixed-environment-variables)). Tên phải khớp đúng tên code đọc: Ondo-Shop đọc `PostgresSql`, không phải `Default`.

> [!danger] Những nơi không bao giờ giữ bí mật backend
> - **Biến `VITE_*` của frontend**: Vite nhúng chúng vào JavaScript gửi cho trình duyệt. Ai cũng đọc được **[Chính thức]** ([Vite env](https://vite.dev/guide/env-and-mode)).
> - `ENV`/`ARG` trong Dockerfile, hay `COPY` file credential rồi xóa ở lớp sau (lớp cũ vẫn còn trong image). Cần token lúc build thì dùng **build secret** **[Chính thức]** ([Build secrets](https://docs.docker.com/build/building/secrets/)).
> - Git, log, ảnh chụp màn hình, issue công khai.

`docker compose config` **in ra** cấu hình đã nội suy, có cả mật khẩu. Dùng `docker compose config --quiet` để chỉ kiểm tra cú pháp. Đừng `source .env` trong Bash: đó là dữ liệu cấu hình, không nhất thiết là script hợp lệ.

## Tóm tắt nhớ nhanh

- Listen ≠ publish ≠ firewall. App nghe `0.0.0.0`/`:8080` trong container; publish `127.0.0.1:8080:8080` khi chỉ Nginx cần gọi.
- `localhost` = chính nơi đang kết nối. Trong Compose gọi nhau bằng tên service.
- Database không cần `ports:`. Docker có thể vượt UFW.
- Named volume sống qua `down`; `down -v` xóa nó. Volume không phải backup.
- `POSTGRES_PASSWORD` và script init chỉ chạy khi volume trống.
- `.env` nội suy; `environment` vào container; `VITE_*` là công khai.

## Nguồn chính nên đọc
- [Port publishing](https://docs.docker.com/engine/network/port-publishing/) và [Volumes](https://docs.docker.com/engine/storage/volumes/): hai trang quyết định gần hết lỗi deploy đầu tiên.

> [!tip] Chỗ nào chưa rõ?
> Hỏi Claude ngay, kèm đoạn bạn đang đọc hoặc output lỗi thật. Đừng để một chỗ mơ hồ trôi sang bài sau.

## Quiz

> [!question] 1. Trong Compose, API kết nối PostgreSQL bằng `Host=localhost`. Chuyện gì xảy ra?
> - A. Kết nối tới container `db` vì cùng một máy host
> - B. Kết nối tới chính container API và thất bại
> - C. Kết nối tới PostgreSQL cài trên máy Windows
> - D. Compose tự đổi `localhost` thành tên service
>
> > [!success]- Đáp án: B
> > `localhost` trong container API là chính container đó; không có PostgreSQL nào nghe ở đó. Dùng `Host=db`.

> [!question] 2. Bạn chạy `docker compose down` rồi `docker compose up -d`. Dữ liệu PostgreSQL trong named volume `pgdata` thế nào?
> - A. Mất, vì `down` xóa toàn bộ tài nguyên dự án
> - B. Mất, vì container `db` mới có lớp ghi trống
> - C. Còn, vì `down` không xóa named volume mặc định
> - D. Còn, vì Docker tự backup trước khi chạy `down`
>
> > [!success]- Đáp án: C
> > `down` xóa container và network; named volume chỉ bị xóa khi thêm `-v`. Docker không tự backup gì cả.

> [!question] 3. Volume đã có dữ liệu. Bạn đổi `POSTGRES_PASSWORD` trong `.env` và tạo lại container `db`. Mật khẩu `postgres` trong database?
> - A. Giữ nguyên vì biến chỉ dùng khi dữ liệu trống
> - B. Đổi theo `.env` ngay khi container khởi động
> - C. Đổi sau khi restart container thêm một lần nữa
> - D. Bị xóa trống nên ai cũng đăng nhập được
>
> > [!success]- Đáp án: A
> > Biến khởi tạo chỉ áp dụng cho thư mục dữ liệu trống. Đổi mật khẩu role phải làm trong PostgreSQL.

> [!question] 4. Bạn muốn Nginx trên VPS gọi được API nhưng Internet thì không. Dòng `ports:` nào hợp lý?
> - A. `"8080:8080"`
> - B. `"0.0.0.0:8080:8080"`
> - C. `"8080"`
> - D. `"127.0.0.1:8080:8080"`
>
> > [!success]- Đáp án: D
> > Chỉ bind loopback của host. A và B publish trên mọi giao diện; C publish tới một cổng host ngẫu nhiên trên mọi giao diện.

> [!question] 5. Đặt `VITE_JWT_SECRET` trong frontend để React tự ký token. Vấn đề là gì?
> - A. Vite không đọc được biến có chữ `SECRET`
> - B. Giá trị nằm trong JavaScript ai cũng tải được
> - C. React không có thư viện để ký token JWT
> - D. Biến chỉ có hiệu lực ở chế độ development
>
> > [!success]- Đáp án: B
> > Biến `VITE_*` được nhúng vào bundle lúc build. Khóa ký JWT chỉ được ở backend.

## Thực hành

### Bài tập 1: Ba nghĩa của localhost
Vẽ ra giấy sơ đồ Ondo-Shop trên VPS: trình duyệt, Nginx, container API, container DB. Trên mỗi mũi tên ghi **địa chỉ đích đúng** (`/api/...`, `127.0.0.1:8080`, `db:5432`) và ghi `localhost` nghĩa là gì ở nơi bắt đầu mũi tên.

> [!success]- Đối chiếu
> Trình duyệt → `https://shop.example.com/api/...` (localhost = máy khách). Nginx → `127.0.0.1:8080` (localhost = VPS). API → `db:5432` (localhost = container API).

### Bài tập 2: Xem volume sống qua `down`
**Máy cá nhân · PowerShell**, thư mục thử `C:\lab\vol-test`, file `compose.yaml`:

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: lab_only
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

```powershell
docker compose up -d
docker compose exec db psql -U postgres -c "CREATE TABLE t(x int); INSERT INTO t VALUES (1);"
docker compose down
docker compose up -d
docker compose exec db psql -U postgres -c "SELECT * FROM t;"
docker compose down -v
```

**Dự đoán trước** kết quả `SELECT`. Nếu `exec` báo DB chưa sẵn sàng, chờ vài giây rồi chạy lại.

> [!success]- Kết quả mong đợi
> `SELECT` trả `1` sau `down`/`up`. Sau `down -v`, volume bị xóa; lần `up` tiếp theo database sạch.

### Bài tập 3: Đổi mật khẩu sai cách rồi sửa đúng
Trong cùng thư mục, `up -d`, đổi `POSTGRES_PASSWORD` thành `doi_roi`, `up -d` lại, thử `psql` với mật khẩu mới qua TCP (`psql -h 127.0.0.1 -U postgres` trong container). Giải thích vì sao vẫn là mật khẩu cũ. Dọn bằng `down -v`.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Phân biệt được listen, publish, firewall bằng ví dụ Ondo-Shop.
> - [ ] Biết lệnh nào xóa dữ liệu PostgreSQL.
> - [ ] Liệt kê được 3 nơi không bao giờ đặt bí mật backend.

## Liên quan
- Bài trước: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]] · Tiếp theo: [[Bài 3 - Docker Compose và vòng đời container]]
- Khái niệm: [[Port publish]] · [[Volume]] · [[Bind mount]] · [[Biến môi trường và secret]] · [[Firewall]]
- [[00 - Mục lục]]
