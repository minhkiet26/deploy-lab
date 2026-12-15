---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "C. Máy chủ và mạng Internet"
bai: "[[Bài 13 - Rollback, backup và khôi phục]]"
aliases: ["timer", "cron"]
---
# systemd timer

**Định nghĩa:** **systemd timer** là cách Ubuntu hẹn giờ chạy một lệnh, đi theo cặp: file `.service` (chạy gì) và file `.timer` (khi nào).

> [!tip] Nói bằng lời thường
> Đồng hồ báo thức gắn với một việc: đến giờ thì gọi đúng việc đó, ghi lại kết quả, máy tắt lúc báo thức thì bật lên làm bù.

## Giải thích
| Lệnh | Để làm gì |
|---|---|
| `sudo systemctl daemon-reload` | Đọc lại file vừa chép vào `/etc/systemd/system/` |
| `sudo systemctl enable --now ondo-backup.timer` | Bật timer, tự bật lại sau khi khởi động máy |
| `systemctl list-timers ondo-*` | Xem lần chạy tới và lần chạy trước |
| `sudo systemctl start ondo-backup.service` | Chạy ngay một lần, không chờ giờ |
| `journalctl -u ondo-backup --since today` | Đọc log lần chạy |

`Persistent=true` = máy tắt lúc 02:30 thì khi bật lại chạy bù ngay. `RandomizedDelaySec` = lệch ngẫu nhiên vài phút để nhiều máy không chạy cùng giây.

## Ví dụ Ondo-Shop
Dự án mẫu có hai timer: `ondo-backup.timer` (02:30 mỗi đêm) và `ondo-disk-check.timer` (mỗi giờ).

> [!warning] Hiểu sai hay gặp
> Chép file timer mà quên `daemon-reload` và `enable --now`: `list-timers` không thấy gì, backup không bao giờ chạy. Healthchecks sẽ báo sau 1 ngày, nhưng tốt hơn là kiểm ngay.

## Nguồn
[systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html)

## Liên quan
- [[Backup và restore]] · [[Dead man's switch]] · [[Bài 13 - Rollback, backup và khôi phục]]
