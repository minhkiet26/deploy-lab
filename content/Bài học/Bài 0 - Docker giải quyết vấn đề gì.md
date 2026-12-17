---
tags: [devops]
loai: bài học
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Bài 0: Docker giải quyết vấn đề gì

> [!abstract] Mục tiêu bài
> Hiểu **vì sao** có Docker trước khi gõ lệnh: phân biệt [[Image]], [[Container]], [[Dockerfile]], [[Volume]]; biết Docker chạy ở đâu trên Windows và trên VPS; sửa vài cách hiểu sai phổ biến mà người mới hay mang theo.
> **Thời gian:** khoảng 50 phút · **Cần:** Docker Desktop (cho phần thực hành, cài theo [[Trước khi bắt đầu]])
>
> Gặp từ lạ (kernel, metadata, runtime...)? Tra [[Từ điển cho người mới]].

## Vấn đề mở đầu

Bạn vào một dự án mới. README dài 10 trang: cài .NET SDK đúng bản, cài PostgreSQL 17, tạo user, chạy script... Mất nửa ngày, build vẫn lỗi vì máy bạn có PostgreSQL 15 cho dự án khác. Gỡ đi thì dự án kia hỏng.

Lên server còn tệ hơn: thư mục `publish` của .NET ném lên một server trắng sẽ báo "chưa cài .NET Runtime". Code Node đòi Node, code Python đòi Python.

Hai nỗi đau này có tên: **"máy tôi chạy được"** và **"nhiều dự án tranh nhau một máy"**.

---

## Phần 1. Ý tưởng: đóng gói cả "con cá" lẫn "nước"

Khi build một app .NET (`dotnet publish`) hay React (`npm run build`), bạn nhận một thư mục kết quả. Nó giống **con cá vừa vớt khỏi ao**: phải có nước (runtime, thư viện hệ thống) thì mới sống.

Docker đóng gói **cả cá lẫn nước** thành một khối gọi là **image**:

1. Lấy một môi trường nền có sẵn runtime (ví dụ image `aspnet:10.0` của Microsoft).
2. Chép kết quả build của bạn vào.
3. Ghi lại lệnh khởi động.

Mang khối đó sang máy nào có Docker Engine cũng chạy được theo cùng một cách **[Chính thức]** ([Docker overview](https://docs.docker.com/get-started/docker-overview/)).

## Phần 2. Bốn khái niệm cốt lõi

| Khái niệm | Hình dung | Ví dụ Ondo-Shop |
|---|---|---|
| **[[Dockerfile]]** | Tờ công thức: lấy nền gì, chép gì, chạy lệnh gì | `deploy/Dockerfile` build `MySystem.API` |
| **[[Image]]** | Bản đóng gói bất biến tạo ra từ công thức, chia sẻ được | `ondo-shop-api:v1` |
| **[[Container]]** | Một lần **chạy** image. Giống object tạo từ class | Container `api` đang nghe cổng 8080 |
| **[[Volume]]** | Kho dữ liệu nằm ngoài container, sống lâu hơn container | `pgdata` giữ dữ liệu PostgreSQL |

> [!example] Image và container giống class và object
> Từ một image `postgres:17` bạn có thể chạy nhiều container: một cho Ondo-Shop, một cho dự án khác, mỗi cái một cổng và một volume riêng. Hai dự án không còn tranh nhau một bản PostgreSQL cài trên máy.

### Có image rồi, container để làm gì?

**Image là thứ được chép đi. Container là thứ đang chạy.**

Image là gói **tĩnh**: tự nó không nghe cổng nào, không nhận request nào, không tốn CPU, giống file `MySystem.API.dll` nằm im trong ổ đĩa. Muốn app phục vụ khách thì phải **chạy** image, và mỗi lần chạy như vậy là một container:

> "A container is an ordinary process on your computer, such as a Node.js server, that runs in isolation." **[Chính thức]** ([What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/))

Vậy **tác dụng của container là chạy ứng dụng**. Khách vào shop thì request đi tới container `api`, không đi tới image.

```mermaid
flowchart LR
    subgraph I["Image ondo-shop-api (chỉ đọc)"]
        L3["lớp: MySystem.API.dll"]
        L2["lớp: runtime ASP.NET"]
        L1["lớp: hệ điều hành gọn"]
    end
    I -->|"dùng chung, không chép"| A["container api<br/>+ lớp ghi riêng"]
    I -->|"dùng chung, không chép"| M["container migrate<br/>+ lớp ghi riêng"]
```

Ba ý từ tài liệu Docker **[Chính thức]** ([What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/)):

1. **Image bất biến, gồm nhiều lớp.** Build xong là không đổi; mỗi lớp là một tập thay đổi file.
2. **Container dùng nguyên các lớp đó và thêm một lớp ghi mỏng của riêng nó.** File container tạo hay sửa đều nằm ở lớp ghi; image không bị đụng tới.
3. **Một image, nhiều container.** Container không chép image mà dùng chung các lớp, nên tạo thêm container rất rẻ. Ondo-Shop dùng đúng điều này: `api` và `migrate` chạy từ **cùng một** image, mỗi cái làm một việc.

| Tình huống | Điều xảy ra | Vì sao |
|---|---|---|
| Build image v2 xong | Shop **vẫn chạy v1** | Container đang chạy được tạo từ v1. Phải tạo container mới từ v2 ([[Bài 3 - Docker Compose và vòng đời container\|Bài 3]]) |
| Xóa container `db` rồi tạo lại, không có volume | Dữ liệu **mất** | Dữ liệu nằm trong lớp ghi, bị xóa theo container ([[Bài 2 - Cổng, mạng, dữ liệu và bí mật\|Bài 2]]) |
| Deploy lên VPS | Chỉ **chuyển image** (qua GHCR), container được tạo ngay trên VPS | Image là thứ được chép đi; container luôn sinh ra tại chỗ ([[Bài 11 - Deploy lần đầu từ registry với Nginx và HTTPS\|Bài 11]]) |

## Phần 3. Những cách hiểu cần chỉnh lại

Hình ảnh "bể cá" dễ nhớ, nhưng khi có dữ liệu thật thì vài chỗ phải hiểu chính xác hơn:

| Cách hiểu dễ hình thành | Cách hiểu đúng khi triển khai |
|---|---|
| Image là một hệ điều hành Linux thu nhỏ | Image chứa các lớp file và metadata (thông tin đi kèm: lệnh khởi động, cổng, nhãn). Container Linux **dùng chung kernel** (phần lõi của hệ điều hành) với máy host, không khởi động kernel riêng như máy ảo **[Chính thức]** |
| Container cách ly hoàn toàn | Có cách ly, nhưng vẫn chia CPU, RAM, kernel. Mount nhầm hay quyền đặc biệt vẫn ảnh hưởng host |
| Chạy được ở máy này là chạy 100% ở mọi máy | Còn phụ thuộc kiến trúc CPU (`amd64`/`arm64`), cấu hình, secrets, mạng. Docker **giảm** khác biệt, không xóa hết |
| Dữ liệu trong container mất mỗi lần restart | Lớp ghi của container **còn** khi stop/start/restart **cùng container**. Nó chỉ mất khi container **bị xóa** **[Chính thức]** ([Docker storage](https://docs.docker.com/engine/storage/)) |
| Không có file `.cs` trong image là code an toàn | DLL .NET vẫn decompile được. Không bao giờ dựa vào đó để giấu bí mật |

> [!explain]- Vì sao phân biệt "restart" và "tạo lại" lại quan trọng?
> Khi cập nhật API, bạn **tạo container mới** từ image mới. Ảnh sản phẩm mà container cũ ghi vào `/app/uploads` (lớp ghi của container) sẽ **không** có trong container mới. Nhưng một lần `docker restart` đơn thuần thì vẫn còn. Hiểu sai chỗ này dẫn tới hai lỗi ngược nhau: hoặc tưởng mất dữ liệu khi restart nên sợ hãi, hoặc tưởng dữ liệu an toàn rồi mất sạch sau lần deploy đầu tiên. Dữ liệu cần giữ phải nằm ở [[Volume]] hoặc dịch vụ lưu trữ bên ngoài.

## Phần 4. Docker chạy ở đâu, ai điều khiển

**Docker CLI** là lệnh `docker ...` bạn gõ. **Docker Engine** mới là thứ thật sự chạy image, container, network, volume. CLI chỉ gửi yêu cầu tới Engine.

```text
Windows: PowerShell → Docker CLI → Docker Desktop (Engine trong WSL 2) → container Linux
VPS:     SSH shell  → Docker CLI → Docker Engine trên Ubuntu           → container
```

- `docker version` có hai phần **Client** và **Server**. Chỉ có Client mà Server lỗi nghĩa là Engine chưa chạy (ví dụ Docker Desktop chưa mở).
- Trên VPS **không cần** Docker Desktop, chỉ cần Docker Engine và plugin Compose **[Chính thức]** ([Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)).

> [!warning] Quyền Docker rất mạnh
> Ai điều khiển được Docker Engine thì có thể mount cả filesystem của host vào container. Thêm user vào nhóm `docker` gần như **tương đương cấp quyền root** **[Chính thức]** ([Docker Engine security](https://docs.docker.com/engine/security/#docker-daemon-attack-surface)). Đừng coi nhóm `docker` là "quyền nhỏ để chạy app".

## Phần 5. Docker làm được gì, không làm được gì

**Làm được:**
- Môi trường định nghĩa một lần, chạy giống nhau ở dev, CI, VPS.
- Nhiều dự án trên một máy không xung đột phiên bản.
- Người mới chạy dự án bằng `docker compose up` thay vì đọc 10 trang hướng dẫn.
- Tự khởi động lại khi tiến trình chết (restart policy).

**Không tự làm:**
- Không tự backup dữ liệu. [[Volume]] không phải backup.
- Không tự có HTTPS. Cần [[Reverse proxy]] và chứng chỉ.
- Không tự sửa lỗi cấu hình hay lỗi nghiệp vụ.

## Tóm tắt nhớ nhanh

- Dockerfile = công thức. Image = bản đóng gói bất biến. Container = một lần chạy image. Volume = dữ liệu sống lâu hơn container.
- Image là thứ được chép đi, container là thứ đang chạy. Một image chạy được nhiều container, mỗi container có lớp ghi riêng.
- Container Linux dùng chung kernel host, không phải máy ảo.
- Restart giữ lớp ghi; xóa container thì mất. Dữ liệu cần giữ để ở volume.
- CLI ≠ Engine. Trên VPS chỉ cần Engine + Compose plugin.
- Quyền điều khiển Docker ≈ quyền root.

## Nguồn chính nên đọc
- [What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/): ngắn, đọc hết. Trả lời đúng câu hỏi "có image rồi container để làm gì".
- [Docker overview](https://docs.docker.com/get-started/docker-overview/): 15 phút, đọc phần *Docker architecture* và *Docker objects*.

> [!tip] Chỗ nào chưa rõ?
> - Tự kiểm tra: nói to "image là thứ được chép đi, container là thứ đang chạy" rồi giải thích bằng ví dụ của bạn. Làm lại Bài tập 2 và ghi ID container trước và sau mỗi lệnh.
> - Từ lạ: tra [[Từ điển cho người mới]] hoặc trang Khái niệm có link trong bài. Lệnh chạy ở máy nào, cổng hay bí mật nào: [[Bản đồ tra nhanh]].
> - Kết quả khác bài: làm theo [[Trước khi bắt đầu#7. Khi bí thì làm gì|Khi bí thì làm gì]].

## Quiz

> [!question] 1. Bạn build xong image `ondo-shop-api:v2`. Container `api` đang chạy từ `v1` sẽ thế nào?
> - A. Tự chuyển sang chạy code v2 ngay lập tức
> - B. Vẫn chạy v1 cho tới khi được tạo lại từ v2
> - C. Tự dừng lại vì image cũ đã bị thay thế
> - D. Chạy song song cả v1 và v2 trên cùng cổng
>
> > [!success]- Đáp án: B
> > Build chỉ tạo image mới. Container là một lần chạy image cụ thể; muốn dùng v2 phải tạo container mới từ v2.

> [!question] 2. Container ghi file vào `/tmp/a.txt` (không có volume). Bạn chạy `docker restart`. File còn không?
> - A. Mất, vì restart luôn xóa mọi dữ liệu
> - B. Mất, vì `/tmp` bị dọn sạch khi khởi động
> - C. Còn, vì restart vẫn dùng đúng container đó
> - D. Còn, vì Docker tự sao file vào volume ẩn
>
> > [!success]- Đáp án: C
> > Lớp ghi đi theo **container**. Restart không xóa container nên file còn. Xóa container (`docker rm`) rồi tạo mới thì mất. (Trừ khi chính ứng dụng tự dọn `/tmp` lúc khởi động, đó là hành vi của app.)

> [!question] 3. Điểm khác cơ bản giữa container Linux và máy ảo là gì?
> - A. Container dùng chung kernel với máy host
> - B. Container luôn nhanh gấp đôi máy ảo thường
> - C. Container không thể chạy cơ sở dữ liệu
> - D. Container chỉ chạy được trên hệ điều hành Linux
>
> > [!success]- Đáp án: A
> > Máy ảo boot kernel riêng; container Linux là tiến trình được cách ly, dùng kernel của host. Trên Windows, Docker Desktop cung cấp một môi trường Linux (WSL 2) bên dưới.

> [!question] 4. `docker version` in phần Client nhưng phần Server báo lỗi kết nối. Nghĩa là gì?
> - A. Image bị hỏng và cần build lại từ đầu
> - B. Docker CLI có nhưng Engine chưa chạy
> - C. Phiên bản Docker trên máy đã quá cũ
> - D. Cổng 8080 của máy đang bị chiếm dụng
>
> > [!success]- Đáp án: B
> > CLI chỉ gửi lệnh. Engine (Docker Desktop trên Windows, dịch vụ `docker` trên Linux) mới chạy container.

> [!question] 5. Vì sao không nên thêm một user vào nhóm `docker` chỉ để "cho tiện"?
> - A. Vì nhóm đó chạy container chậm hơn hẳn
> - B. Vì user đó sẽ không dùng được `sudo` nữa
> - C. Vì quyền Docker gần như tương đương root
> - D. Vì Docker không cho nhiều user dùng chung
>
> > [!success]- Đáp án: C
> > Điều khiển Engine thì có thể mount `/` của host vào container và sửa mọi thứ. Cấp quyền này phải có lý do rõ ràng.

> [!question] 6. `api` và `migrate` của Ondo-Shop chạy từ cùng một image. Trong container `migrate`, EF ghi một file tạm. Container `api` có thấy file đó không?
> - A. Có, vì hai container dùng chung một image
> - B. Có, vì Docker đồng bộ file giữa các container
> - C. Không, vì `migrate` đã chép riêng một image
> - D. Không, vì file nằm trong lớp ghi của `migrate`
>
> > [!success]- Đáp án: D
> > Hai container dùng chung các lớp **chỉ đọc** của image, nhưng mỗi container có **lớp ghi riêng**. Image không bị chép, cũng không bị sửa.

## Thực hành

### Bài tập 1: Kiểm tra Engine
**Máy cá nhân · PowerShell**, mở Docker Desktop trước:

```powershell
docker version
docker compose version
docker run --rm hello-world
```

> [!success]- Kết quả mong đợi
> `docker version` có cả **Client** và **Server**. `hello-world` in dòng "Hello from Docker!" rồi container tự xóa nhờ `--rm`.

### Bài tập 2: Thí nghiệm vòng đời container
Chỉ làm trên container thử, không dính dữ liệu thật. Lệnh `docker ps -a --filter name=life-proof` liệt kê cả container đã dừng; cột **CONTAINER ID** là "số căn cước" của container, cùng tên chưa chắc cùng container.

```powershell
docker run -d --name life-proof alpine:3.22 sleep 3600
docker ps -a --filter name=life-proof --format "{{.ID}} {{.Status}}"     # ghi lại ID
docker exec life-proof sh -c 'echo retained > /tmp/proof'
docker restart life-proof
docker ps -a --filter name=life-proof --format "{{.ID}} {{.Status}}"     # ID có đổi không?
docker exec life-proof cat /tmp/proof
docker rm -f life-proof
docker run -d --name life-proof alpine:3.22 sleep 3600
docker ps -a --filter name=life-proof --format "{{.ID}} {{.Status}}"     # còn ID cũ không?
docker exec life-proof cat /tmp/proof
docker rm -f life-proof
```

**Trước khi chạy, ghi dự đoán** cho lệnh `cat` thứ nhất và thứ hai.

> [!success]- Kết quả mong đợi
> [Đã chạy] Sau `restart`, **ID giữ nguyên** và `cat` in `retained`: cùng một container, lớp ghi còn. Sau `rm -f` rồi `run` lại cùng tên, **ID mới** và `cat` báo `can't open '/tmp/proof': No such file or directory`: container mới tạo từ image sạch. Cùng tên `life-proof` nhưng là hai container khác nhau.

### Bài tập 3: Một image, hai container
Trước mỗi lệnh `cat`, **ghi dự đoán**:

```powershell
docker run -d --name c1 alpine:3.22 sleep 3600
docker run -d --name c2 alpine:3.22 sleep 3600
docker ps --filter ancestor=alpine:3.22
docker exec c1 sh -c "echo xin chao > /ghi-chu.txt"
docker exec c1 cat /ghi-chu.txt
docker exec c2 cat /ghi-chu.txt
docker rm -f c1 c2
```

> [!success]- Kết quả mong đợi
> `docker ps` có hai dòng cùng image. `c1` in `xin chao`; `c2` báo `No such file or directory`, vì file nằm trong lớp ghi của riêng `c1`.

### Bài tập 4: Hai ID, tên image chỉ là nhãn dán
Container nhớ **ID** của image nó được tạo ra, không nhớ tên. Tên (tag) như `hai-id:v1` chỉ là nhãn dán lên một ID, và nhãn có thể bóc ra dán sang image khác. Thí nghiệm này dán lại nhãn trong lúc container đang chạy.

```powershell
# Máy cá nhân · PowerShell 7 (cần image alpine:3.22 từ Bài tập 2)
docker tag alpine:3.22 hai-id:v1
docker run -d --name hai-id hai-id:v1 sleep 3600
docker inspect -f '{{.Image}}' hai-id               # ID image của container
docker image inspect hai-id:v1 -f '{{.Id}}'         # ID mà nhãn hai-id:v1 đang trỏ tới
# Build một image mới và dán CÙNG nhãn hai-id:v1 lên nó
"FROM alpine:3.22`nRUN echo ban-moi > /phien-ban" | docker build -q -t hai-id:v1 -
docker inspect -f '{{.Image}}' hai-id
docker image inspect hai-id:v1 -f '{{.Id}}'
docker ps --filter name=hai-id --format '{{.Names}} IMAGE={{.Image}}'
docker exec hai-id cat /phien-ban
docker rm -f hai-id; docker image rm hai-id:v1
```

**Trước khi chạy, ghi dự đoán:** sau khi build, hai dòng `inspect` còn giống nhau không? Container có thấy file `/phien-ban` không?

> [!success]- Kết quả [Đã chạy 17/12/2026]
> ```text
> sha256:5291449c3df73caf6ed85e649dec1b9e818b39a5d8c871e97afc13e9cd5e8fa8    ← container
> sha256:5291449c3df73caf6ed85e649dec1b9e818b39a5d8c871e97afc13e9cd5e8fa8    ← nhãn hai-id:v1
> sha256:d5a2a7fa4fbd225a2fb8f62226226212daa81a362e2ee505b1e5a531e22f19c4    ← image vừa build
> sha256:5291449c3df73caf6ed85e649dec1b9e818b39a5d8c871e97afc13e9cd5e8fa8    ← container: không đổi
> sha256:d5a2a7fa4fbd225a2fb8f62226226212daa81a362e2ee505b1e5a531e22f19c4    ← nhãn: đã trỏ sang image mới
> hai-id IMAGE=5291449c3df7
> cat: can't open '/phien-ban': No such file or directory
> ```
> Lần đầu hai ID trùng nhau. Sau khi nhãn được dán sang image mới, container **vẫn chạy image cũ**: nó không biết, và không quan tâm, nhãn đã đổi. `docker ps` không còn tên nào để hiện nên in ID rút gọn `5291449c3df7`. Muốn container chạy bản mới thì phải **tạo lại** container ([[Bài 3 - Docker Compose và vòng đời container|Bài 3]]).
>
> Vì thế từ Bài 10 trở đi, production gọi image bằng **digest** (`@sha256:…`), không bằng tag: digest là chính nội dung image, không ai dán lại được ([[Tag và digest]]).

> [!todo] Tiêu chí tự kiểm tra
> - [ ] Giải thích được image, container, volume cho một người chưa biết Docker trong 1 phút.
> - [ ] Trả lời được "có image rồi, container để làm gì" bằng một câu của mình.
> - [ ] Dự đoán đúng kết quả Bài tập 2 trước khi chạy.
> - [ ] Nói được hai việc Docker **không** tự làm cho bạn.

## Tự đánh giá

> [!abstract] Sáu dòng, ghi vào sổ của bạn
> Danh sách tiêu chí ở trên hỏi "đã làm chưa". Sáu dòng này hỏi "tự làm lại được không". Trả lời thật, kể cả khi câu trả lời là chưa.
> - **Đã học:** image, container, volume khác nhau ở đâu; container dùng chung kernel, không phải máy ảo; quyền điều khiển Docker gần bằng root.
> - **Giải thích được:** vì sao `docker restart` giữ file vừa ghi trong container, còn xóa container rồi chạy lại từ cùng image thì mất.
> - **Làm được:** đoán kết quả Bài tập 2 ra giấy trước khi chạy, và kết quả thật khớp với điều đã đoán.
> - **Sửa được:** ai đó định "xóa container database rồi chạy lại cho sạch" khi chưa có volume: nói được họ sẽ mất gì và phải làm gì trước.
> - **Còn hổng:** tự ghi câu quiz nào sai, bước nào phải mở đáp án, lệnh nào chạy ra khác bài. Mỗi chỗ một dòng, kèm ý định ôn lại ở đâu.
> - **Sẵn sàng đi tiếp khi:** giải thích image, container, volume trong một phút cho người chưa biết Docker, không nhìn bài.

## Liên quan
- Tiếp theo: [[Bài 1 - Dockerfile nhiều giai đoạn cho ASP.NET Core]]
- Khái niệm: [[Image]] · [[Container]] · [[Dockerfile]] · [[Volume]]
- [[00 - Mục lục]]
