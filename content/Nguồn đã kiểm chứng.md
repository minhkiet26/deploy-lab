---
tags: [devops]
loai: nguồn
status: chưa học
nguon_kiem_tra: 2026-12-09
---

# Nguồn đã kiểm chứng

> [!abstract] Cách dùng
> Mọi nhận định kỹ thuật quan trọng trong bộ Docker, VPS & CI/CD đều có link gốc ở đây, nhóm theo chủ đề. Cột **Dùng ở** chỉ bài nhắc tới. Ngày đối chiếu gần nhất: **09/12/2026**. Bảng đối chiếu chi tiết nằm ở `D:\Documents\My-Learning\Docker-CICD-VPS-Deploy\docs\Research.md` (21 nhận định) và `Research-AI-backup.md` (AI, backup tự động, email).

> [!info] Nhãn trong bài
> **[Chính thức]**: khớp tài liệu chính thức được dẫn link. **[Đề xuất]**: lựa chọn của bộ bài cho Ondo-Shop, có lý do, không phải quy tắc chung. **[Đã chạy]**: đã chạy thật. Lúc soạn **chưa có lệnh nào được chạy** (Docker Desktop không bật, chưa có VPS), nên bộ này chưa có nhãn [Đã chạy].

## Docker và Compose

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| Image, container, kiến trúc Docker | [Docker overview](https://docs.docker.com/get-started/docker-overview/) | Bài 0 |
| Container là tiến trình cô lập; image bất biến, nhiều lớp; lớp ghi riêng; một image nhiều container | [What is a container?](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/) | Bài 0 |
| Multi-stage build, `COPY --from` | [Multi-stage builds](https://docs.docker.com/build/building/multi-stage/) | Bài 1 |
| Build context, `.dockerignore` | [Build context](https://docs.docker.com/build/concepts/context/) | Bài 1 |
| Image .NET có user `app`/`APP_UID`, cổng mặc định 8080; phải tự `USER $APP_UID` | [.NET container images](https://learn.microsoft.com/en-us/dotnet/core/docker/container-images) | Bài 1 |
| `EXPOSE` không publish; `127.0.0.1:` chỉ bind loopback | [Port publishing](https://docs.docker.com/engine/network/port-publishing/) | Bài 2 |
| Cổng publish có thể vượt UFW | [Docker and ufw](https://docs.docker.com/engine/network/packet-filtering-firewalls/#docker-and-ufw) | Bài 2, 6 |
| `down` giữ volume, `down -v` xóa | [docker compose down](https://docs.docker.com/reference/cli/docker/compose/down/) | Bài 2, 3 |
| PostgreSQL init chỉ khi thư mục dữ liệu trống; đường dẫn đổi từ bản 18 | [postgres image](https://hub.docker.com/_/postgres) | Bài 2, 8 |
| `.env` dùng để thay biến trong `compose.yaml`; `${VAR:?}` | [Variable interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/) | Bài 2, 3 |
| Tên project: `-p` > `COMPOSE_PROJECT_NAME` > `name:` > thư mục | [Specify a project name](https://docs.docker.com/compose/how-tos/project-name/) | Bài 3 |
| `depends_on: service_healthy` | [Control startup order](https://docs.docker.com/compose/how-tos/startup-order/) | Bài 3 |
| Restart policy phản ứng khi tiến trình thoát (unhealthy không tự restart: suy ra từ tài liệu) | [Restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/), [HEALTHCHECK](https://docs.docker.com/reference/dockerfile/#healthcheck) | Bài 3 |
| Profiles | [Using profiles](https://docs.docker.com/compose/how-tos/profiles/) | Bài 3 |
| Cài Docker Engine trên Ubuntu | [Install on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) | Bài 6 |
| Pull theo digest | [docker pull](https://docs.docker.com/reference/cli/docker/image/pull/#pull-an-image-by-digest-immutable-identifier) | Bài 10, 11 |

## Máy chủ, mạng, HTTPS

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| Định nghĩa cloud | [NIST SP 800-145](https://www.nist.gov/publications/nist-definition-cloud-computing) | Bài 4 |
| Trách nhiệm chia sẻ | [Shared responsibility](https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility) | Bài 4 |
| DNS, bản ghi | [Cloudflare: What is DNS](https://www.cloudflare.com/learning/dns/what-is-dns/), [DNS records](https://www.cloudflare.com/learning/dns/dns-records/) | Bài 5 |
| HTTP-01 dùng cổng 80 | [Challenge types](https://letsencrypt.org/docs/challenge-types/) | Bài 5, 11 |
| Giới hạn xin chứng chỉ | [Rate limits](https://letsencrypt.org/docs/rate-limits/) | Bài 11 |
| Cài Certbot bằng snap, `renew --dry-run` | [Certbot instructions](https://certbot.eff.org/instructions?ws=nginx&os=snap) | Bài 11 |
| Same-origin, CORS | [MDN Same-origin](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy), [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) | Bài 5 |
| `proxy_pass` có/không URI | [ngx_http_proxy_module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass) | Bài 11 |
| WebSocket qua Nginx; mặc định `proxy_http_version` 1.1 chỉ từ 1.29.7 | [WebSocket proxying](https://nginx.org/en/docs/http/websocket.html) | Bài 11 |
| OpenSSH server, `sshd_config` | [Ubuntu OpenSSH](https://ubuntu.com/server/docs/openssh-server/), [sshd_config(5)](https://manpages.ubuntu.com/manpages/noble/man5/sshd_config.5.html) | Bài 6 |
| `command=`, `restrict` trong `authorized_keys` | [sshd(8)](https://manpages.ubuntu.com/manpages/noble/man8/sshd.8.html) | Bài 12 |
| UFW | [Ubuntu firewalls](https://ubuntu.com/server/docs/firewalls/) | Bài 6 |
| Cập nhật tự động | [Automatic updates](https://ubuntu.com/server/docs/automatic-updates) | Bài 15 |

## ASP.NET Core và EF Core

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| `__` trong biến môi trường = `:` | [Configuration](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/configuration/) | Bài 7 |
| Forwarded headers, `KnownProxies`, `KnownIPNetworks` (.NET 10) | [Proxy and load balancer](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer) | Bài 7 |
| Tách liveness/readiness | [Health checks](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks) | Bài 7 |
| `EnsureCreated` → migrations không liền mạch | [Create and Drop APIs](https://learn.microsoft.com/en-us/ef/core/managing-schemas/ensure-created) | Bài 8 |
| SQL script, bundle, runtime migrate (khóa từ EF 9) | [Applying migrations](https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying) | Bài 8 |
| SignalR scale out | [SignalR scale](https://learn.microsoft.com/en-us/aspnet/core/signalr/scale) | Bài 16 |
| Data Protection khi nhiều instance | [Data Protection configuration](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview) | Bài 16 |
| `VITE_*` nhúng lúc build | [Vite env and mode](https://vite.dev/guide/env-and-mode) | Bài 7 |

## PostgreSQL

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| `pg_dump` nhất quán, một database | [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html) | Bài 13 |
| Role/global cần `pg_dumpall --globals-only` | [pg_dumpall](https://www.postgresql.org/docs/17/app-pg-dumpall.html) | Bài 13 |
| Biến psql `:'var'` | [psql interpolation](https://www.postgresql.org/docs/17/app-psql.html#APP-PSQL-INTERPOLATION) | Bài 8 |
| pgvector | [pgvector](https://github.com/pgvector/pgvector) | Bài 8 |

## GitHub Actions và GHCR

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| Event, job, step, runner | [Understanding GitHub Actions](https://docs.github.com/en/actions/get-started/understand-github-actions) | Bài 10 |
| `permissions` của `GITHUB_TOKEN` | [Controlling permissions](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/controlling-permissions-for-github_token) | Bài 10, 12 |
| Secret không tới PR từ fork | [Using secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions) | Bài 10 |
| Workflow dùng lại: không `runs-on`/`steps`/`environment` ở job gọi | [Reusing workflows](https://docs.github.com/en/actions/sharing-automations/reusing-workflows) | Bài 10 |
| Branch protection | [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) | Bài 10 |
| `concurrency`: một chạy + một chờ; có thêm tùy chọn `queue` | [Control concurrency](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/control-the-concurrency-of-workflows-and-jobs) | Bài 12 |
| Environments, required reviewers (phụ thuộc gói với repo riêng tư) | [Managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment) | Bài 12 |
| GHCR, `packages: write`, PAT `read:packages` | [Container registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry) | Bài 6, 10 |
| Deploy keys | [Managing deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) | Bài 6 |
| Secret scanning | [About secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning) | Bài 15 |

## Backup tự động

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| `age-keygen`, mã hóa `-r`/`-R`, giải mã `-d -i` | [age README](https://github.com/FiloSottile/age/blob/main/README.md) | Bài 13, Lab 5 |
| `rclone copyto` cho một file | [rclone copyto](https://rclone.org/commands/rclone_copyto/) | Bài 13 |
| `rclone delete` + `--min-age`, thử `--dry-run` | [rclone delete](https://rclone.org/commands/rclone_delete/), [filtering](https://rclone.org/filtering/) | Bài 13 |
| Remote S3-compatible | [rclone S3](https://rclone.org/s3/) | Bài 13, Lab 5 |
| `OnCalendar`, `Persistent` (chỉ với `OnCalendar`), `RandomizedDelaySec` | [systemd.timer](https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html) | Bài 13, Lab 5 |
| Service `Type=oneshot` | [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html) | Bài 13 |
| Ping, `/start`, `/fail`; Period và Grace time | [Healthchecks HTTP API](https://healthchecks.io/docs/http_api/), [Configuring checks](https://healthchecks.io/docs/configuring_checks/) | Bài 13, Lab 5 |
| Custom format đã nén; `pg_restore -j` không nhận pipe | [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html) | Bài 13 |

## AI: Ollama và Groq

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| Image `ollama/ollama`, volume `/root/.ollama`, chạy CPU được | [Ollama Docker](https://docs.ollama.com/docker) | Bài 14 |
| `OLLAMA_KEEP_ALIVE`, `NUM_PARALLEL`, `MAX_LOADED_MODELS`, `HOST`; không mô tả xác thực | [Ollama FAQ](https://docs.ollama.com/faq) | Bài 14 |
| `/api/embed` thay `/api/embeddings` | [Ollama embeddings](https://docs.ollama.com/capabilities/embeddings) | Bài 14 |
| `nomic-embed-text`: 768 chiều, 137M tham số, khoảng 274 MB | [nomic-embed-text](https://ollama.com/library/nomic-embed-text) | Bài 14 |
| RAM 8/16/32 GB cho 7B/13B/33B: chỉ có trong README **cũ** | [README v0.6.3](https://pkg.go.dev/github.com/ollama/ollama@v0.6.3) | Bài 14 |
| Groq tương thích OpenAI (phần lớn) | [Groq OpenAI compatibility](https://console.groq.com/docs/openai) | Bài 14 |
| Rate limit theo organization, 429 + `retry-after` | [Groq rate limits](https://console.groq.com/docs/rate-limits) | Bài 14 |
| Groq không có model embedding | [Groq models](https://console.groq.com/docs/models) | Bài 14 |
| `HttpClient.Timeout` mặc định 100 giây | [HttpClient.Timeout](https://learn.microsoft.com/en-us/dotnet/api/system.net.http.httpclient.timeout) | Bài 14 |
| `proxy_read_timeout` mặc định 60s, tính giữa hai lần đọc | [ngx_http_proxy_module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_read_timeout) | Bài 11, 14 |

## Email

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| DigitalOcean chặn 25, 465, 587 | [Why is SMTP blocked](https://docs.digitalocean.com/support/why-is-smtp-blocked/) | Bài 7 |
| Hetzner chặn 25, 465; 587 dùng được | [Hetzner Cloud FAQ](https://docs.hetzner.com/cloud/servers/faq/) | Bài 7 |
| Vultr chặn 25 | [Vultr SMTP](https://docs.vultr.com/support/products/compute/why-is-smtp-blocked) | Bài 7 |
| AWS EC2 chặn 25 | [EC2 limits](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-resource-limits.html) | Bài 7 |
| 587 submission; 465 implicit TLS | [RFC 6409](https://www.rfc-editor.org/info/rfc6409), [RFC 8314](https://www.rfc-editor.org/info/rfc8314) | Bài 7 |
| SPF, DKIM, DMARC (RFC 9989 thay RFC 7489) | [RFC 7208](https://www.rfc-editor.org/info/rfc7208), [RFC 6376](https://www.rfc-editor.org/info/rfc6376), [RFC 9989](https://www.rfc-editor.org/info/rfc9989) | Bài 7 |
| Yêu cầu người gửi của Gmail | [Email sender guidelines](https://support.google.com/a/answer/81126) | Bài 7 |
## Khái niệm chung

| Nhận định | Nguồn | Dùng ở |
|---|---|---|
| Continuous Integration | [Martin Fowler](https://martinfowler.com/articles/continuousIntegration.html) | Bài 9 |
| Continuous Delivery | [Martin Fowler](https://martinfowler.com/bliki/ContinuousDelivery.html) | Bài 9 |
| Giám sát, bốn tín hiệu vàng | [Google SRE Book](https://sre.google/sre-book/monitoring-distributed-systems/) | Bài 15 |
| Twelve-Factor App | [12factor.net](https://12factor.net/) | Bài 16 |

## Tài liệu gốc

Bộ bài được **soạn lại** từ tài liệu bạn tự viết trước đây ở `D:\Documents\Obsidian\Note\Docker, VPS\`. Thư mục đó **được giữ nguyên**, không sửa.

| File gốc | Nội dung | Thành bài |
|---|---|---|
| `01-Docker-nguyen-ban-va-bo-sung.md` | Ghi chép Docker gốc (Notion của **bentran1vn**) + phần bổ sung A–K | Bài 0–3, Lab 1 |
| `02-Tu-Render-den-VPS.md` | 18 chương từ Render đến VPS, thuật ngữ, nguồn | Bài 4–9, 13–15 |
| `03-Huong-dan-deploy-VPS-va-CICD.md` | Hướng dẫn deploy VPS và CI/CD 24 mục | Bài 6–8, 10–13, 15, Lab 2–4 |
| `CI CD/VNZ Training Camp - P1 CI CD.md` | Ghi chép buổi chia sẻ CI/CD | Bài 9 |
| `deploy-playbook/` | Bộ mẫu triển khai tái sử dụng | Bài 12, [[Phụ lục - Bộ mẫu deploy-playbook\|Phụ lục]] |
| `workflow-framework/` | Workflow dùng lại (`main`, `build-image`, `deploy-application`) | Bài 10 |

## Liên quan
- [[00 - Mục lục]]