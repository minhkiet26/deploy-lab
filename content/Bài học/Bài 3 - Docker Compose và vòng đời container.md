---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 3: Docker Compose và vòng đời container

> [!abstract] Mục tiêu bài
> Đọc hiểu `compose.yaml` của Ondo-Shop từng khối; biết lệnh nào **tạo lại** container, lệnh nào chỉ **khởi động lại**; khởi động theo đúng thứ tự **DB sẵn sàng → migration → API**; phân biệt *running*, *healthy* và *ready*.
> **Thời gian:** khoảng 70 phút · **Cần:** [[Bài 2 - Cổng, mạng, dữ liệu và bí mật|Bài 2]], dự án mẫu mở sẵn trong VS Code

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

> [!info] Compose biết "cấu hình đổi" bằng cách nào
> Lúc tạo container, Compose dán lên nó hai nhãn: `com.docker.compose.config-hash` (mã băm cấu hình của service **sau khi** điền biến từ `.env`) và `com.docker.compose.image` (ID image lúc tạo). Lần `up -d` sau, nó tính lại cả hai và so. Khác thì tạo lại, giống thì để yên.
>
> Thí nghiệm trên một project tạm có một service `app`, `environment: LOI_CHAO: ${LOI_CHAO}` [Đã chạy 17/12/2026]:
>
> | Thay đổi | `docker compose config --hash app` | `up -d` báo |
> |---|---|---|
> | Đổi biến `KHONG_DUNG` trong `.env` (service không dùng) | `26e1ed5e…` (như cũ) | `Running`: không tạo lại |
> | Đổi `LOI_CHAO` | `eed4a5f5…` (đổi) | `Recreate`, `Recreated` |
> | Build lại image, cấu hình giữ nguyên | `eed4a5f5…` (như cũ) | `Recreate`: vì ID image đổi |
>
> Muốn biết trước `up -d` có tạo lại không, so hai giá trị này:
> ```powershell
> # Máy cá nhân · PowerShell 7, thư mục có compose.yaml
> docker compose config --hash api                                                   # hash sẽ dùng
> docker inspect ondo-lab-api-1 -f '{{index .Config.Labels "com.docker.compose.config-hash"}}'   # hash đang chạy
> ```
> Hệ quả: sửa `.env` một biến mà service **không** khai trong `compose.yaml` thì `up -d` không làm gì cả, đúng như cột "Biến chỉ vào container khi `compose.yaml` có dòng `${TEN}`" ở [[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS|Bài 11]].

> [!warning] Đừng sửa code trong container đang chạy
> `docker exec` vào sửa file rồi coi đó là "đã deploy" là bẫy: lần tạo lại tiếp theo mọi thay đổi biến mất, và không ai tái tạo được bản đó từ Git.

## Phần 2. Vì sao cần Compose

Chạy API + DB bằng nhiều lệnh `docker run` thì tên mạng, mount, cổng, biến, restart policy rất dễ thiếu hoặc khác nhau giữa các lần. Compose ghi tất cả vào **một file** để tái tạo và review được **[Chính thức]** ([Compose overview](https://docs.docker.com/compose/)).

Compose quản lý **một ứng dụng trên một máy**. Nó không biến hệ thống thành cụm nhiều VPS và không tự failover khi mất máy.

## Phần 3. Đọc `compose.yaml` của dự án mẫu

Mở `compose.yaml` ở gốc dự án mẫu. Nó nằm cạnh những file mà nó nhắc tới:

```text
ondo-shop-mau/
├── compose.yaml          ← file đang đọc
├── .env                  ← giá trị cho ${...} (bạn tạo từ .env.example)
├── deploy/
│   ├── Dockerfile        ← build image api (build.dockerfile)
│   ├── init-db.sh        ← gắn vào db (volumes)
│   └── lab-proxy.conf    ← gắn vào proxy (volumes)
├── frontend/Dockerfile   ← build image web (build.context)
└── System/...            ← source API, được Dockerfile chép vào image
```

Đường dẫn trong `compose.yaml` (như `./deploy/init-db.sh`) tính từ **thư mục chứa file compose**, nên luôn chạy lệnh `docker compose` ở gốc dự án.

Dưới đây là các phần chính (bỏ bớt `seed`, `web`, `proxy`, `ollama` vì giống mẫu; xem đủ trong file):

```yaml
name: ondo-lab

x-api-env: &api-env
  ASPNETCORE_ENVIRONMENT: Production
  Deployment__Release: ${RELEASE_ID:-lab}
  AllowedHosts: "localhost;127.0.0.1"
  ReverseProxy__KnownProxy: 172.30.71.10
  Ai__Enabled: ${AI_ENABLED:-false}
  # ... Ollama__*, Groq__* tương tự

x-logging: &logs
  driver: json-file
  options: { max-size: "10m", max-file: "3" }

services:
  db:
    image: postgres:17
    restart: unless-stopped
    environment:
      POSTGRES_DB: ondo_shop
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Chưa đặt POSTGRES_PASSWORD trong .env}
      APP_DB_PASSWORD: ${APP_DB_PASSWORD:?Chưa đặt APP_DB_PASSWORD trong .env}
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./deploy/init-db.sh:/docker-entrypoint-initdb.d/10-app-role.sh:ro
    healthcheck:
      test: [CMD-SHELL, "pg_isready -h 127.0.0.1 -U postgres -d ondo_shop"]
      interval: 5s
      timeout: 3s
      retries: 30
    networks: [appnet]
    logging: *logs

  api:
    build: { context: ., dockerfile: deploy/Dockerfile }
    image: ondo-shop-api:lab
    restart: unless-stopped
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD}
    volumes:
      - dpkeys:/keys
    ports: ["127.0.0.1:8080:8080"]
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  migrate:
    image: ondo-shop-api:lab
    profiles: [tools]
    command: [--migrate]
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=postgres;Password=${POSTGRES_PASSWORD}
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

  admin:
    image: ondo-shop-api:lab
    profiles: [tools]
    command: [--bootstrap-admin]
    environment:
      <<: *api-env
      ConnectionStrings__PostgresSql: Host=db;Port=5432;Database=ondo_shop;Username=ondo_app;Password=${APP_DB_PASSWORD}
      Bootstrap__AdminEmail: ${ADMIN_EMAIL:-}
      Bootstrap__AdminPassword: ${ADMIN_PASSWORD:-}
    depends_on:
      db: { condition: service_healthy }
    networks: [appnet]
    logging: *logs

volumes:
  pgdata:
  dpkeys:
  ollama:

networks:
  appnet:
    ipam:
      config:
        - subnet: 172.30.71.0/24
```

| Khối | Ý nghĩa |
|---|---|
| `name: ondo-lab` | Cố định tên project. Không có dòng này, tên lấy từ **tên thư mục**: chép sang thư mục khác sẽ tạo volume **mới** → DB trông như trống. Thứ tự ưu tiên: cờ `-p` > biến `COMPOSE_PROJECT_NAME` > `name:` > tên thư mục. Volume thật có tên `ondo-lab_pgdata` |
| `x-api-env`, `&api-env`, `<<: *api-env` | **YAML anchor**: `&api-env` đặt tên cho một khối, `<<: *api-env` dán khối đó vào. Nhờ vậy `api`, `migrate`, `admin` có cùng cấu hình mà không chép lặp. Mỗi service vẫn tự ghi `ConnectionStrings__PostgresSql` riêng vì dùng tài khoản khác nhau |
| `${VAR:?thông báo}` | Thiếu biến thì Compose dừng với thông báo đó, không chạy với cấu hình sai |
| `db` không có `ports` | DB chỉ nằm trong mạng `appnet`, không ra ngoài host |
| `healthcheck` + `depends_on: service_healthy` | Service phụ thuộc chỉ khởi động khi `pg_isready` thành công **[Chính thức]** ([Control startup order](https://docs.docker.com/compose/how-tos/startup-order/)). `-h 127.0.0.1` bắt hỏi qua mạng TCP: lần đầu tạo volume, PostgreSQL chạy tạm một server **chỉ nghe socket** để chạy `init-db.sh`; hỏi qua socket có thể báo "sẵn sàng" quá sớm |
| `build` + `image` ở `api` | `docker compose build` build từ `deploy/Dockerfile` và đặt tên `ondo-shop-api:lab`. `migrate`, `admin`, `seed` dùng lại **đúng image đó** (không có `build`) |
| `migrate` với `command: [--migrate]` | Cùng image với API, nhưng thêm tham số `--migrate`: chạy migration rồi **thoát**, bằng tài khoản quản trị `postgres`. API chạy bằng `ondo_app` quyền hẹp hơn |
| `admin` với `--bootstrap-admin` | Tạo tài khoản admin đầu tiên từ `ADMIN_EMAIL`, `ADMIN_PASSWORD` rồi thoát ([[Bài 8 - Database, migration và seed\|Bài 8]]) |
| `profiles: [tools]` | `migrate`, `admin`, `seed` **không** chạy khi `up`; phải gọi đích danh bằng `run`. Chúng cũng có `depends_on` nên `run` tự bật `db` nếu chưa chạy |
| `volumes: dpkeys:/keys` | Khóa mã hóa cookie đăng nhập nằm ở volume, nên tạo lại `api` không làm mọi người bị đăng xuất |
| `restart: unless-stopped` | Engine tự chạy lại khi tiến trình chết hoặc máy khởi động lại, trừ khi bạn chủ động stop **[Chính thức]** ([Restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/)) |
| `logging` | Mỗi container tối đa 3 file × 10 MB log, tránh đầy ổ đĩa |
| `subnet: 172.30.71.0/24` | Cố định dải IP của mạng, để `proxy` có IP cố định `172.30.71.10` mà API tin ([[Bài 7 - Chuẩn bị ứng dụng cho môi trường thật\|Bài 7]]) |

> [!info] `--migrate`, `--bootstrap-admin` là code của dự án
> ASP.NET Core **không** tự có các cờ này. Đó là vài dòng trong `Program.cs`: thấy cờ thì làm việc tương ứng rồi thoát với mã `0` (thành công) hoặc khác `0` (lỗi) ([[Bài 8 - Database, migration và seed|Bài 8]]). Dự án của bạn cần một lệnh tương đương.

## Phần 4. Khởi động có chủ ý

Thứ tự Lab 1 dùng, **Máy cá nhân · PowerShell** ở gốc dự án:

```powershell
docker compose config --quiet                # 1. cú pháp + đủ biến, không in bí mật
docker compose build                         # 2. build image api và web
docker compose up -d --wait db               # 3. chạy DB, chờ tới khi healthy
docker compose run --rm migrate              # 4. migration một lần; mã thoát khác 0 thì DỪNG
docker compose run --rm admin                # 5. admin đầu tiên (chỉ lần đầu); lỗi thì DỪNG
docker compose up -d --wait api web proxy    # 6. bật app, chờ tới khi chạy
```

- Sau bước 4 và 5, gõ `$LASTEXITCODE` (Bash: `echo $?`). PowerShell **không** tự dừng khi một lệnh ngoài thất bại ([[Exit code và OOM]]).
- `run --rm` tạo container tác vụ rồi xóa khi xong; khác `exec` (chạy thêm lệnh trong container đang có).
- `--wait` chờ tới khi service `running` (và `healthy` nếu có healthcheck), lỗi thì trả mã khác 0.
- Trên VPS (Bài 11) thứ tự giống hệt, chỉ khác bước 2: VPS **không build** mà `docker compose pull` image đã build sẵn từ GHCR.

> [!warning] Dán cả khối lệnh một lần: migrate lỗi mà các bước sau vẫn chạy
> Lệnh "ngoài" như `docker` thoát mã khác 0 thì PowerShell chỉ ghi mã vào `$LASTEXITCODE` rồi chạy tiếp dòng sau. Thử với một "migrate" giả luôn lỗi [Đã chạy 17/12/2026, PowerShell 7.7]:
>
> | Cách viết | Kết quả |
> |---|---|
> | Hai dòng riêng | `migrate: loi`, rồi bước sau **vẫn chạy**; cuối cùng `$LASTEXITCODE=0` vì lệnh sau thành công: lỗi bị che hẳn |
> | `lệnh1 && lệnh2` | `migrate: loi`, bước sau **không** chạy; `$LASTEXITCODE=1` |
> | Đặt hai biến bên dưới ở đầu phiên | `migrate: loi` rồi dừng ngay với `NativeCommandExitException: ... Program "docker.exe" ended with non-zero exit code: 1` |
>
> ```powershell
> # Máy cá nhân · PowerShell 7: dừng mọi thứ ở lệnh ngoài đầu tiên thất bại (chỉ trong phiên này)
> $ErrorActionPreference = 'Stop'
> $PSNativeCommandUseErrorActionPreference = $true
> ```
> `&&` hợp cho một chuỗi ngắn trên một dòng ([Chính thức](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_pipeline_chain_operators)); hai biến trên hợp khi dán nhiều dòng hay viết script ([Chính thức](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_preference_variables#psnativecommanduseerroractionpreference)). Cả hai chỉ có ở PowerShell 7, không có ở Windows PowerShell 5.1. Bash trên VPS dùng `set -e` (các script trong `deploy/vps/` đều có).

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

Exit code **137** thường là SIGKILL, có thể do hết RAM (OOM); kiểm tra trước khi kết luận: `docker inspect -f "{{.State.ExitCode}} {{.State.OOMKilled}}" TEN_CONTAINER` (`true` = bị giết vì hết RAM). Xem [[Exit code và OOM]]. Không log connection string, token hay toàn bộ body request.

## Tóm tắt nhớ nhanh

- `build` không đụng container. `restart` không nhận image mới hay `.env` mới. `up -d` mới tạo lại.
- `name:` cố định tên project để không lạc sang volume mới.
- DB healthy → migrate (dừng nếu lỗi) → API.
- Running ≠ healthy ≠ ready. Unhealthy không tự restart.
- Giới hạn log; đặt giới hạn RAM sau khi đo.

## Nguồn chính nên đọc
- [Control startup order](https://docs.docker.com/compose/how-tos/startup-order/) và [Compose file: services](https://docs.docker.com/reference/compose-file/services/) (tra khi gặp khóa lạ).

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: lập bảng ba cột "lệnh / tạo lại container? / mất dữ liệu?" cho `up -d`, `restart`, `down`, `down -v`, `run --rm`, rồi so với [[Bản đồ tra nhanh#2. Các lệnh Compose hay dùng|bảng lệnh Compose]].
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Bạn đổi `AI_ENABLED=false` thành `true` trong `.env` rồi chạy `docker compose restart api`. API thấy giá trị nào?
> - A. `true`, vì restart đọc lại file `.env`
> - B. `false`, vì biến gắn vào container lúc tạo
> - C. Không có giá trị, vì biến bị xóa khi restart
> - D. `true`, nhưng chỉ cho request tạo sau đó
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
> >
> > **Lấy lại dữ liệu cũ:** đọc tên volume cũ trong `docker volume ls` (dạng `TENTHUMUCCU_pgdata`). Phần trước dấu `_` là tên project cũ. Ở thư mục mới: `docker compose down` (dừng project vừa tạo nhầm, **không** có `-v`), rồi thêm dòng `name: TENTHUMUCCU` vào đầu `compose.yaml` và `docker compose up -d`. Compose dùng lại đúng volume cũ. Volume trống vừa tạo nhầm thì xóa riêng bằng `docker volume rm TENTHUMUCMOI_pgdata` sau khi đã thấy dữ liệu quay lại.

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

Phần thực hành chính của Chặng 1 là [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]]. Bài tập nhỏ dưới đây làm trước để quen lệnh.

### Bài tập 1: Restart hay recreate?
**Máy cá nhân · PowerShell**. Tạo thư mục thử `C:\lab\msg-test`, trong đó file `compose.yaml`:

```yaml
services:
  web:
    image: nginx:1.30-alpine
    environment: { MSG: "v1" }
```

1. `docker compose up -d`, rồi `docker compose exec web printenv MSG`.
2. Sửa `"v1"` thành `"v2"`, chạy `docker compose restart web`, in lại.
3. Chạy `docker compose up -d`, in lại. Xong thì `docker compose down`.

> [!success]- Kết quả mong đợi [Đã chạy]
> Bước 2 vẫn in `v1`. Bước 3 in dòng `Container msg-test-web-1 Recreate` rồi `v2`: Compose thấy cấu hình đổi nên tạo lại container.

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được mỗi khối trong `compose.yaml` của dự án mẫu.
> - [ ] Thuộc thứ tự 6 lệnh khởi động và biết kiểm `$LASTEXITCODE` ở bước nào.
> - [ ] Phân biệt running, healthy, ready bằng ví dụ.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** `build`, `restart`, `up -d` làm gì với container; `name:` cố định project; thứ tự db healthy → migrate → api; running khác healthy khác ready.
> - **Giải thích được:** vì sao sửa `.env` rồi `docker compose restart api` vẫn chạy cấu hình cũ.
> - **Làm được:** chạy sáu lệnh khởi động theo đúng thứ tự, dừng lại khi `$LASTEXITCODE` của migrate khác 0.
> - **Sửa được:** đổi `.env` mà vẫn chạy cấu hình cũ (ca 5) và tạo lại container tưởng mất dữ liệu (ca 7) ở [[Diễn tập sự cố và tự đánh giá - Chặng 1|Diễn tập Chặng 1]].
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** giải thích được từng khối trong `compose.yaml` của dự án mẫu.

## Liên quan
- Bài trước: [[Bài 2 - Cổng, mạng, dữ liệu và bí mật]] · Thực hành: [[Lab 1 - Chạy Ondo-Shop bằng Compose trên máy]] · Tiếp theo: [[Bài 4 - Từ Render đến VPS]]
- Khái niệm: [[Docker Compose]] · [[Healthcheck]] · [[Liveness và readiness]] · [[Container]]
- [[00 - Mục lục]]
