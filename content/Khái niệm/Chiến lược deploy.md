---
tags: [devops]
status: chưa học
loai: khái niệm
nhom: "E. Phát hành"
bai: "[[Bài 9 - CI-CD là gì và vì sao cần]]"
aliases: ["Blue-Green", "Canary", "Rolling", "Recreate"]
---

# Chiến lược deploy

**Định nghĩa:** **Chiến lược deploy** là cách thay bản cũ bằng bản mới: Recreate, Rolling, Blue-Green, Canary.

> [!tip] Nói bằng lời thường
> Bốn cách thay đèn trong phòng đang có người: tắt hết rồi thay, thay từng bóng, lắp sẵn dàn đèn mới rồi bật công tắc, hoặc thử một bóng mới trước.

## Giải thích
Recreate đơn giản, có downtime ngắn. Rolling/Canary chạy hai phiên bản song song nên schema phải tương thích cả hai. Blue-Green rollback tức thì nhưng tốn gấp đôi tài nguyên.

## Ví dụ Ondo-Shop
Ondo-Shop một VPS, một container API: Recreate.

> [!warning] Hiểu sai hay gặp
> Nhiều instance đòi app không trạng thái (cache, SignalR, Data Protection).

## Nguồn
[Martin Fowler: BlueGreenDeployment](https://martinfowler.com/bliki/BlueGreenDeployment.html)

## Liên quan
- [[Rollback]] · [[Continuous Delivery]] · [[Bài 9 - CI-CD là gì và vì sao cần]]