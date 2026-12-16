---
tags: [devops]
loai: hướng dẫn
nguon_kiem_tra: 2026-12-16
---

# Mang khung này sang dự án của bạn

> [!abstract] Khi nào dùng
> - Bạn học xong khóa và được giao deploy, hoặc chỉ cần hiểu, hệ thống của một công ty: chạy trên AWS hay Azure, CI bằng GitLab, hoặc có Kubernetes.
> - Trang này **không dạy** các nền tảng đó. Nó giúp bạn **tìm** từng thứ đã học trong hệ thống mới, và biết **hỏi gì** trước khi đụng vào.
> - Đọc sau [[Bài 16 - Khi một VPS không còn đủ|Bài 16]].

## 1. Công cụ đổi, nguyên tắc giữ

Ondo-Shop chạy trên một VPS với Compose và GitHub Actions. Công ty bạn có thể dùng thứ khác hẳn. Nhưng các câu hỏi khóa học dạy bạn trả lời thì **không đổi**:

- **Đang chạy đúng cái gì?** Một digest, không phải "bản mới nhất" ([[Tag và digest]]).
- **Bí mật nằm ở đâu, ai đọc được?** Không nằm trong image, không nằm trong git ([[Biến môi trường và secret]]).
- **Schema đổi lúc nào?** Một bước riêng, chạy một lần, trước khi bản mới nhận khách ([[Migration]]).
- **Sao biết bản mới khỏe?** `live` khác `ready` ([[Liveness và readiness]]).
- **Hỏng thì quay về bằng gì, mất bao lâu?** ([[Rollback]])
- **Dữ liệu mất thì khôi phục từ đâu, đã thử chưa?** ([[Backup và restore]])
- **Ai được đưa code vào `main`, ai được bấm deploy?** ([[Branch protection]], [[GitHub Environment]])

Ở công ty, bạn sẽ thấy các câu này được trả lời bằng **dịch vụ** thay vì bằng script tự viết. Việc của bạn là tìm dịch vụ đó và kiểm nó có thật sự trả lời câu hỏi không.

## 2. Bảng đối chiếu

Mỗi ô chỉ ghi **dịch vụ hoặc tính năng cốt lõi** thường làm việc đó. Ô `—` nghĩa là nền tảng đó không lo phần này: nó do thứ khác trong hệ thống đảm nhận (ghi chú bên dưới).

| Khái niệm trong khóa | Ondo-Shop | AWS | Azure | GitLab CI | Kubernetes |
|---|---|---|---|---|---|
| Image, registry | GHCR | Amazon ECR | Azure Container Registry | GitLab Container Registry | — ¹ |
| `.env`, bí mật | `.env` quyền 600 + GitHub Secrets | AWS Secrets Manager | Azure Key Vault | CI/CD variables (masked, protected) | Secret |
| Migrate một lần | `docker compose run --rm migrate` | ECS standalone task | Container Apps job | Job riêng trong stage deploy | Job |
| Health `live` / `ready` | `/health/live`, `/health/ready`, healthcheck của Compose | ECS container health check, ALB target group health check | Container Apps health probes | — ² | livenessProbe, readinessProbe |
| Deploy theo digest | `API_IMAGE=…@sha256:…` trong `.env` | ECS task definition (`image@digest`) | Container Apps revision | — ² | `image: …@sha256:…` trong Deployment |
| Rollback | `ondo-rollback` | ECS deployment circuit breaker, hoặc trỏ service về task definition revision cũ ³ | Chuyển traffic về revision cũ ³ | Environments → Rollback environment | `kubectl rollout undo` |
| Backup + **restore thử** | `pg_dump` + `age` + object storage, diễn tập ở Lab 5 | RDS automated backups + point-in-time restore | Azure Database for PostgreSQL: backup + point-in-time restore | — ² | — ⁴ |
| Branch protection | Branch protection của GitHub | — ⁵ | Azure Repos branch policies | Protected branches + merge request approvals ⁶ | — ² |
| Environment cần duyệt | Environment `production` + required reviewers | CodePipeline manual approval | Azure Pipelines environments: approvals and checks | Protected environments + deployment approvals ⁶ | — ² |

Ghi chú:

1. Kubernetes không có registry. Nó kéo image từ registry bên ngoài (ECR, ACR, GHCR…).
2. Không phải việc của nền tảng này: CI chỉ **gọi** lệnh deploy, còn health và digest nằm ở nơi chạy container. Kubernetes thì không quản lý mã nguồn hay quy trình duyệt, việc đó do CI hoặc công cụ GitOps lo.
3. Hai trang tài liệu không gọi thao tác này là "rollback". Chúng mô tả việc chọn lại task definition revision khi cập nhật service (ECS) và việc chuyển traffic giữa các revision (Container Apps). Circuit breaker của ECS thì tự quay về lần deploy hoàn tất gần nhất khi bản mới lỗi.
4. Database production thường **không** nằm trong cụm Kubernetes, mà là database được quản lý (RDS, Azure Database for PostgreSQL). Backup là việc của dịch vụ đó.
5. Mã nguồn ở công ty dùng AWS thường vẫn nằm trên GitHub hoặc GitLab. Branch protection ở đó.
6. **Phụ thuộc gói GitLab.** Protected branches có ở bản Free. **Bắt buộc** duyệt merge request, protected environments và deployment approvals cần gói **Premium** hoặc **Ultimate**.

> [!warning] Dịch vụ có backup ≠ đã khôi phục thử
> RDS và Azure Database for PostgreSQL đều khôi phục ra **một server mới**, không ghi đè server cũ. Nghĩa là diễn tập được mà không đụng production, giống [[Lab 5 - Backup tự động và diễn tập khôi phục|Lab 5]]. Hãy hỏi: **lần cuối có ai khôi phục thử là khi nào, mất bao lâu?** "Có bật backup" chưa trả lời câu đó.

### Nguồn của bảng

**[Chính thức]**, mở ngày **2026-12-16**. Các trang này xác nhận dịch vụ có tính năng đó. Còn việc ghép nó với khái niệm của khóa là **[Đề xuất]** của khóa học, không phải câu của tài liệu.

| Nền tảng | Trang |
|---|---|
| AWS | [ECR: pull image (kể cả theo digest)](https://docs.aws.amazon.com/AmazonECR/latest/userguide/docker-pull-ecr-image.html) · [ECS: secret từ Secrets Manager thành biến môi trường](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html) · [ECS standalone task](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/standalone-task-create.html) · [ECS task definition: `image`, `healthCheck`](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html) · [ALB target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html) · [ECS deployment circuit breaker](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html) · [ECS: cập nhật service, chọn revision](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/update-service-console-v2.html) · [RDS point-in-time restore](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html) · [CodePipeline manual approval](https://docs.aws.amazon.com/codepipeline/latest/userguide/approvals.html) |
| Azure | [Azure Container Registry](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-intro) · [Container Apps: secret và Key Vault](https://learn.microsoft.com/en-us/azure/container-apps/manage-secrets) · [Container Apps jobs](https://learn.microsoft.com/en-us/azure/container-apps/jobs) · [Container Apps health probes](https://learn.microsoft.com/en-us/azure/container-apps/health-probes) · [Container Apps revisions](https://learn.microsoft.com/en-us/azure/container-apps/revisions-manage) · [PostgreSQL flexible server: backup và restore](https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-backup-restore) · [Azure Repos branch policies](https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies) · [Azure Pipelines environments](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/environments) |
| GitLab | [Container registry](https://docs.gitlab.com/user/packages/container_registry/) · [CI/CD variables](https://docs.gitlab.com/ci/variables/) · [Deployments: rollback, re-deploy](https://docs.gitlab.com/ci/environments/deployments/) · [Protected branches](https://docs.gitlab.com/user/project/repository/branches/protected/) · [Merge request approvals](https://docs.gitlab.com/user/project/merge_requests/approvals/) · [Protected environments](https://docs.gitlab.com/ci/environments/protected_environments/) · [Deployment approvals](https://docs.gitlab.com/ci/environments/deployment_approvals/) |
| Kubernetes | [Secret](https://kubernetes.io/docs/concepts/configuration/secret/) · [Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/) · [Liveness, readiness, startup probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) · [Deployment (`kubectl rollout undo`)](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) · [Images (tag và digest)](https://kubernetes.io/docs/concepts/containers/images/) |

Tài liệu của các nền tảng này đổi thường xuyên: tên menu, gói trả phí, đường dẫn. Đọc lại trang gốc trước khi làm. Ngày ở đầu bảng cho biết bảng còn mới hay đã cũ.

## 3. Câu hỏi nên hỏi trước khi đụng vào hệ thống công ty

Hỏi **trước** khi có quyền ghi vào bất cứ thứ gì. Ghi câu trả lời vào một bản [[Sổ vận hành mẫu]] cho hệ thống đó. Câu nào không ai trả lời được thì đó là rủi ro, ghi lại, đừng tự đoán.

**Bức tranh và quyền**
1. Sơ đồ hệ thống ở đâu? Request đi qua những gì từ tên miền tới database ([[Bài 5 - DNS, HTTPS và reverse proxy|Bài 5]])?
2. Có những môi trường nào (dev, staging, production)? Chúng khác nhau ở đâu ([[Thêm môi trường staging]])?
3. Tài khoản của tôi được quyền gì, ở môi trường nào? Có quyền nào **nhiều hơn** việc tôi cần không?

**Code đi tới production thế nào**
4. Nhánh nào được deploy? Ai duyệt merge? Có bắt CI xanh không?
5. Image được build ở đâu, đẩy lên registry nào? Production chạy theo **tag hay digest**?
6. Ai được bấm deploy production? Có cần ai duyệt không? Có khung giờ cấm deploy không?
7. Làm sao biết production **đang chạy commit nào**? (Ở Ondo-Shop: nhãn `revision` và `deploy-history.log`.)

**Bí mật**
8. Bí mật nằm ở đâu? App đọc chúng thế nào? Ai đọc được?
9. Nghi lộ một bí mật thì quy trình xoay vòng là gì, ai làm ([[Xoay vòng bí mật và nâng cấp]])?

**Database**
10. Migration chạy lúc nào, bằng tài khoản gì? Có tách khỏi lúc app khởi động không?
11. Bảng lớn nhất có bao nhiêu dòng? Có quy tắc riêng cho migration trên bảng lớn không ([[Migration an toàn trên bảng lớn]])?
12. App và migration dùng **cùng** một tài khoản database hay hai ([[PostgreSQL role và quyền]])?

**Khi hỏng**
13. Rollback bằng gì? Lần cuối làm là khi nào? Mất bao lâu?
14. Backup ở đâu, giữ bao lâu, ai giữ khóa giải mã? **Lần cuối khôi phục thử là khi nào?** RPO và RTO đã thống nhất là bao nhiêu ([[RPO và RTO]])?
15. Log và số liệu xem ở đâu? Có cảnh báo không, ai nhận, ai trực?
16. Có tài liệu xử lý sự cố (runbook) không? Sự cố gần nhất là gì, đã học được gì?

**Thay đổi đầu tiên của tôi**
17. Ai sẽ ngồi cạnh tôi trong lần deploy đầu?
18. Nếu tôi làm hỏng, cách dừng nhanh nhất là gì, và báo cho ai?

## 4. Lần deploy đầu ở công ty

- **Đọc trước, đừng dựng lại.** Hệ thống có thể trông rườm rà, nhưng mỗi phần thường có lý do (một sự cố cũ, một yêu cầu kiểm toán). Hiểu lý do rồi mới đề xuất đổi.
- **Làm theo người có kinh nghiệm ở lần đầu.** Họ làm, bạn quan sát và ghi lại. Lần hai bạn làm, họ quan sát.
- **Giữ thói quen bằng chứng.** Sau mỗi bước, chỉ ra được bằng chứng như ở các lab: digest đang chạy khớp digest vừa build, `ready` trả `200`, lịch sử deploy có dòng mới.
- **Ghi lại.** Thứ tự lệnh, chỗ bất ngờ, câu trả lời cho 18 câu hỏi trên. Lần sau bạn, hoặc người mới sau bạn, sẽ cần.

> [!tip] Muốn tự kiểm mình đã chuyển được khung chưa?
> Làm [[Bài tập tốt nghiệp - Deploy một stack khác]]: cùng khung, một ứng dụng không phải Ondo-Shop, không có lời giải.

## Liên quan
- [[Bài 16 - Khi một VPS không còn đủ]] · [[Sổ vận hành mẫu]] · [[Bản đồ tra nhanh]]
- [[Thêm môi trường staging]] · [[Migration an toàn trên bảng lớn]]
