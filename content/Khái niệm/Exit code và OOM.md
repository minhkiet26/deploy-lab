---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "A. Docker"
bai: "[[Bài 3 - Docker Compose và vòng đời container]]"
aliases: ["exit code", "mã thoát", "OOM", "137"]
---
# Exit code và OOM

**Định nghĩa:** **Exit code** là con số một chương trình trả về khi kết thúc: `0` thành công, khác `0` là lỗi. **OOM** (Out Of Memory) là khi hết RAM và kernel giết tiến trình.

> [!tip] Nói bằng lời thường
> Mỗi người làm xong việc nộp một tờ phiếu: "0" là xong, số khác là có chuyện. Phiếu số 137 nghĩa là "bị đuổi giữa chừng", thường vì chiếm quá nhiều chỗ.

## Giải thích
| Mã | Nghĩa hay gặp |
|---|---|
| `0` | Thành công |
| `1`, `2`, `3` | Lỗi do chính app báo (dự án mẫu: `2` = thiếu/sai biến bootstrap, `3` = email đã có nhưng không phải admin) |
| `125`–`127` | Docker không chạy được lệnh (sai tên image, sai lệnh) |
| `137` | Bị SIGKILL: thường là **hết RAM** (OOM) hoặc `docker kill` |
| `143` | Bị SIGTERM: dừng bình thường (`docker stop`) |

Kiểm tra: PowerShell `$LASTEXITCODE`; Bash `echo $?`; container đã thoát: `docker inspect -f "{{.State.ExitCode}} {{.State.OOMKilled}}" ten-container`.

Trong một chuỗi lệnh, **luôn kiểm mã thoát trước khi chạy bước sau**. Migrate trả `1` mà vẫn bật API thì API sẽ lỗi khó hiểu hơn nhiều.

## Ví dụ Ondo-Shop
Ollama giới hạn `mem_limit: 1g`. Tải model quá lớn → container bị giết, `OOMKilled=true`, mã 137. Shop vẫn chạy vì AI hỏng thì API chỉ báo "tạm nghỉ" cho riêng phần AI (`503`, hoặc sự kiện `error` ở đường stream: [[Bài 14 - Đưa phần AI của Ondo-Shop lên production#Phần 5. Khi nhà cung cấp AI lỗi|Bài 14 Phần 5]]).

> [!warning] Hiểu sai hay gặp
> PowerShell **không** tự dừng khi một lệnh ngoài (docker, dotnet) trả mã khác 0. Phải tự kiểm `$LASTEXITCODE` hoặc nối bằng `&&` (PowerShell 7).

## Nguồn
[docker run: exit status](https://docs.docker.com/reference/cli/docker/container/run/#exit-status)

## Liên quan
- [[Container]] · [[Healthcheck]] · [[Bài 3 - Docker Compose và vòng đời container]]
