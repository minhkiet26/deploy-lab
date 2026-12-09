---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 3: Docker Compose và vòng đời container

> [!abstract] Mục tiêu bài
> Đọc hiểu `compose.yaml` của Ondo-Shop từng khối; biết lệnh nào **tạo lại** container, lệnh nào chỉ **khởi động lại**; khởi động theo đúng thứ tự **DB sẵn sàng → migration → API**; phân biệt *running*, *healthy* và *ready*.
> **Thời gian:** khoảng 70 phút · **Cần:** [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]]

> [!example] Khởi động: nhớ lại bài trước (2 phút, không mở lại bài cũ)
> 1. Trong Compose, API gọi PostgreSQL bằng địa chỉ nào? Vì sao không phải `localhost`?
> 2. `down` và `down -v` khác nhau thế nào với dữ liệu?
> 3. Đổi `POSTGRES_PASSWORD` khi volume đã có dữ liệu thì sao?
>
> Trả lời ra giấy hoặc nói thành lời, rồi mới đọc tiếp. Nhớ lại khó một chút mới là lúc trí nhớ được củng cố.

## Vấn đề mở đầu

Bạn build `ondo-shop-api:v2`, chạy `docker restart api`, mở trình duyệt: header vẫn `X-App-Version: v1`. Bạn sửa `.env`, `restart` lần nữa: biến mới vẫn không vào. Rồi API khởi động trước PostgreSQL và chết với `connection refused`.

Ba triệu chứng, một nguyên nhân: chưa hiểu **vòng đời container** và **thứ tự khởi động**.

---

## Phần 1. Vòng đời: build, run, restart, recreate

| Lệnh | Làm gì | Có thay code/cấu hình đang chạy không? |
|---|---|---|
| `docker build` | Tạo image từ Dockerfile | **Không** đụng container đang chạy |
| `docker run` | Tạo container **mới** rồi chạy | Dùng image và cấu hình chỉ định lúc tạo |
| `docker stop` / `start` | Dừng / chạy lại **cùng** container | Không đổi image, không đổi biến môi trường |
| `docker restart` | Dừng rồi chạy lại cùng container | **Không** áp dụng image mới hay `.env` mới |
| `docker rm` | Xóa container | Lớp ghi của nó mất |
| `docker exec` | Chạy thêm lệnh trong container đang chạy | Chỉ để chẩn đoán, không phải cách phát hành |
| `docker logs` | Xem stdout/stderr | File log ghi bên trong container không tự hiện ở đây |

Biến môi trường được **gắn vào container lúc tạo**. Muốn container dùng image mới hoặc `.env` mới thì phải **tạo lại**: `docker compose up -d` tự tạo lại service nào có cấu hình hoặc image thay đổi **[Chính thức]** ([docker compose up](https://docs.docker.com/reference/cli/docker/compose/up/)).

> [!warning] Đừng sửa code trong container đang chạy
> `docker exec` vào sửa file rồi coi đó là "đã deploy" là bẫy: lần tạo lại tiếp theo mọi thay đổi biến mất, và không ai tái tạo được bản đó từ Git.

## Phần 2. Vì sao cần Compose

Chạy API + DB bằng nhiều lệnh `docker run` thì tên mạng, mount, cổng, biến, restart policy rất dễ thiếu hoặc khác nhau giữa các lần. Compose ghi tất cả vào **một file** để tái tạo và review được **[Chính thức]** ([Compose overview](https://docs.docker.com/compose/)).

Compose quản lý **một ứng dụng trên một máy**. Nó không biến hệ thống thành cụm nhiều VPS và không tự failover khi mất máy.

## Phần 3. Đọc `compose.yaml` của Ondo-Shop

```yaml
name: ondo-shop

x-api-env: &api-env
  ASPNETCORE_ENVIRONMENT: Production
  ASPNETCORE_HTTP_PORTS: "8080"
  Deployment__Release: ${RELEASE_ID:-manual-v1}
  AllowedHosts: ${ALLOWED_HOSTS:?Set ALLOWED_HOSTS}
  JwtOption__AccessTokenKey: ${JWT_KEY:?Set JWT_KEY}
  # ... MailOption__*, Ollama__*, Groq__* tương tự

x-logging: &logs
  driver: json-file
  options: { max-size: "10m", max-file: "3" }

services:
  db:
    image: pgvector/pgvector:pg17
    restart: unless-stopped
    environment:
      POSTGRES_DB: ondo_shop
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD}
      APP_DB_PASSWORD: ${APP_DB_PASSWORD:?Set APP_DB_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro
    healthcheck:
      test: [CMD-SHELL, "pg_isready -U postgres -d ondo_shop"]
      interval: 5s
      timeout: 3s
      retries: 30
    networks: [appnet]
    logging: *logs

  api:
    image: ${API_IMAGE:-ondo-shop-api:manual-v1}
    build:
      context: ${BUILD_CONTEXT:-../source}
      dockerfile: deploy/Dockerfile
    restart: unless-stopped
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD:?Set APP_DB_PASSWORD}
    ports: ["127.0.0.1:8080:8080"]
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  migrate:
    image: ${API_IMAGE:-ondo-shop-api:manual-v1}
    profiles: [tools]
    command: [--migrate]
    restart: "no"
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=postgres;Password=${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD}
    networks: [appnet]

volumes:
  pgdata:

networks:
  appnet:
```

| Khối | Ý nghĩa |
|---|---|
| `name: ondo-shop` | Cố định tên project. Không có dòng này, tên lấy từ **tên thư mục**: chép sang thư mục khác sẽ tạo volume **mới** → DB trông như trống. Thứ tự ưu tiên: cờ `-p` > biến `COMPOSE_PROJECT_NAME` > `name:` > tên thư mục |
| `x-api-env`, `&api-env`, `<<: *api-env` | Khối dùng chung (YAML anchor) để API và migrate có cùng cấu hình |
| `${VAR:?message}` | Thiếu biến thì dừng, không chạy với cấu hình sai |
| `db` không có `ports` | DB chỉ nằm trong mạng `appnet`, không ra ngoài host |
| `healthcheck` + `depends_on: service_healthy` | API chỉ khởi động khi `pg_isready` thành công **[Chính thức]** ([Control startup order](https://docs.docker.com/compose/how-tos/startup-order/)) |
| `migrate` cùng image, `command: [--migrate]` | Chạy chế độ migration rồi **thoát**, bằng tài khoản quản trị; API chạy bằng `ondo_app` quyền hẹp hơn |
| `profiles: [tools]` | `migrate` **không** chạy khi `up` mặc định; phải gọi đích danh |
| `restart: unless-stopped` | Engine tự chạy lại khi tiến trình chết hoặc máy reboot, trừ khi bạn chủ động stop **[Chính thức]** ([Restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/)) |
| `logging` | Mỗi container tối đa 3 file × 10 MB log, tránh đầy ổ đĩa |

> [!info] `--migrate` là code của bạn
> ASP.NET Core **không** tự có cờ `--migrate`. Đó là một nhánh trong `Program.cs` bạn tự viết: thấy cờ thì chạy `MigrateAsync()` rồi thoát ([[Bài 8 - Database, migration và seed|Bài 8]]).

## Phần 4. Khởi động có chủ ý

```bash
docker compose config --quiet          # 1. cú pháp + đủ biến, không in bí mật
docker compose build --pull api        # 2. build image, kéo base image mới nhất
docker compose up -d --wait db         # 3. chạy DB, chờ tới khi healthy
docker compose run --rm migrate        # 4. migration một lần; lỗi thì DỪNG
docker compose up -d --no-deps api     # 5. tạo/cập nhật API
docker compose ps                      # 6. xem trạng thái
```

- Bước 4 trả mã khác 0 → **không** đi tiếp bước 5.
- `--no-deps` ở bước 5 là có chủ ý: DB đã chạy và kiểm tra ở bước 3. Không dùng cờ này để né một phụ thuộc chưa chạy.
- `run --rm` tạo container tác vụ rồi xóa khi xong; khác `exec` (chạy trong container đang có).

## Phần 5. Running, healthy, ready: ba câu hỏi khác nhau

| Trạng thái | Trả lời câu hỏi | Ví dụ Ondo-Shop |
|---|---|---|
| **Running** | Tiến trình chính còn sống? | `docker compose ps` thấy `Up` |
| **Healthy** | Healthcheck đã cấu hình có qua? | `pg_isready` thành công: PostgreSQL **nhận kết nối** |
| **Ready** | App có đủ điều kiện phục vụ? | `/health/ready` truy vấn bảng `Products` bằng tài khoản thật của API |

`pg_isready` qua **không** chứng minh bảng đã tồn tại hay `ondo_app` có quyền đọc. Đó là việc của [[Liveness và readiness|readiness]] và cuối cùng là một request nghiệp vụ thật.

> [!warning] Hai hiểu lầm về depends_on và healthcheck
> - `depends_on` chỉ lo **lúc khởi động**. DB chết sau đó thì API phải tự xử lý lỗi kết nối.
> - Container **unhealthy** **không** tự bị Docker Engine restart. Restart policy phản ứng khi **tiến trình thoát**, không theo kết quả healthcheck.

## Phần 6. RAM, CPU và log

Mặc định container không bị giới hạn RAM. API ăn nhiều RAM có thể làm PostgreSQL cùng máy bị OOM. Theo dõi bằng `docker stats`, đo xong mới đặt giới hạn:

```yaml
    mem_limit: 512m   # ví dụ cú pháp, KHÔNG phải con số đã đo cho Ondo-Shop
    cpus: 1.0
```

Exit code **137** thường là SIGKILL, có thể do OOM; xem `docker inspect` trường `OOMKilled` trước khi kết luận. Không log connection string, token hay toàn bộ body request.

## Tóm tắt nhớ nhanh

- `build` không đụng container. `restart` không nhận image mới hay `.env` mới. `up -d` mới tạo lại.
- `name:` cố định tên project để không lạc sang volume mới.
- DB healthy → migrate (dừng nếu lỗi) → API.
- Running ≠ healthy ≠ ready. Unhealthy không tự restart.
- Giới hạn log; đặt giới hạn RAM sau khi đo.

## Nguồn chính nên đọc
- [Control startup order](https://docs.docker.com/compose/how-tos/startup-order/) và [Compose file: services](https://docs.docker.com/reference/compose-file/services/) (tra khi gặp khóa lạ).

> [!tip] Chỗ nào chưa rõ?
> Hỏi Claude ngay, kèm đoạn bạn đang đọc hoặc output lỗi thật. Đừng để một chỗ mơ hồ trôi sang bài sau.

## Quiz

> [!question] 1. Bạn sửa `JWT_KEY` trong `.env` rồi chạy `docker restart` container API. API dùng khóa nào?
> - A. Khóa mới, vì restart đọc lại file `.env`
> - B. Khóa cũ, vì biến gắn vào container lúc tạo
> - C. Không khóa nào, vì biến bị xóa khi restart
> - D. Khóa mới, nhưng chỉ cho token tạo sau đó
>
> > [!success]- Đáp án: B
> > `restart` dùng lại đúng container với cấu hình cũ. Chạy `docker compose up -d api` để tạo lại với biến mới.

> [!question] 2. Bạn chép `compose.yaml` (không có dòng `name:`) sang thư mục khác rồi `up`. DB trống. Giả thuyết đầu tiên?
> - A. PostgreSQL tự xóa dữ liệu khi đổi thư mục
> - B. Volume cũ bị hỏng nên Docker tạo lại
> - C. Migration chạy lại và xóa sạch các bảng
> - D. Compose tạo project mới với volume mới
>
> > [!success]- Đáp án: D
> > Tên project mặc định là tên thư mục, volume được đặt tên theo project. Volume cũ vẫn còn: kiểm tra `docker volume ls` trước khi làm gì khác.

> [!question] 3. `db` healthy nhờ `pg_isready`. Điều đó chứng minh gì?
> - A. Mọi bảng của Ondo-Shop đã được tạo xong
> - B. Tài khoản `ondo_app` đã có đủ quyền ghi
> - C. PostgreSQL đang nhận kết nối từ client
> - D. API đã kết nối thành công tới database
>
> > [!success]- Đáp án: C
> > `pg_isready` chỉ hỏi server có nhận kết nối không. Schema và quyền cần readiness của API và request thật.

> [!question] 4. Service `migrate` có `profiles: [tools]`. `docker compose up -d` sẽ làm gì với nó?
> - A. Bỏ qua migrate, chỉ chạy khi gọi đích danh
> - B. Chạy migrate song song với `db` và `api`
> - C. Chạy migrate trước rồi mới tới các service khác
> - D. Báo lỗi vì thiếu cờ `--profile tools`
>
> > [!success]- Đáp án: A
> > Service có profile không thuộc tập mặc định. `docker compose run --rm migrate` gọi nó đích danh **[Chính thức]** ([Using profiles](https://docs.docker.com/compose/how-tos/profiles/)).

> [!question] 5. Healthcheck của API báo unhealthy liên tục 10 phút. Docker Engine (không có Swarm) sẽ làm gì?
> - A. Tự restart container sau 3 lần thất bại
> - B. Tự rollback về image chạy trước đó
> - C. Chỉ đánh dấu unhealthy, không tự restart
> - D. Dừng container và xóa luôn khỏi máy
>
> > [!success]- Đáp án: C
> > Restart policy dựa trên việc tiến trình thoát. Cần giám sát bên ngoài để phát hiện và xử lý unhealthy.

## Thực hành

Phần thực hành chính của Chặng 1 là [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]] (mở ở tab Thực hành sau khi đạt quiz). Bài tập nhỏ dưới đây làm trước để quen lệnh.

### Bài tập 1: Restart hay recreate?
Với một compose thử có service `web` dùng image `nginx:alpine` và `environment: { MSG: "v1" }`:
1. `docker compose up -d`, rồi `docker compose exec web printenv MSG`.
2. Đổi thành `"v2"`, chạy `docker compose restart web`, in lại.
3. Chạy `docker compose up -d`, in lại.

> [!success]- Kết quả mong đợi
> Bước 2 vẫn in `v1`. Bước 3 in `v2` vì Compose thấy cấu hình đổi và tạo lại container.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được mỗi khối trong `compose.yaml` của Ondo-Shop.
> - [ ] Thuộc thứ tự 6 lệnh khởi động và biết dừng ở bước nào khi lỗi.
> - [ ] Phân biệt running, healthy, ready bằng ví dụ.

## Liên quan
- Bài trước: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]] · Thực hành: [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]] · Tiếp theo: [[Bài 4 - Từ Render đến VPS]]
- Khái niệm: [[Docker Compose]] · [[Healthcheck]] · [[Liveness và readiness]] · [[Container]]
- [[00 - Mục lục]]
