# Image "web" của Deploy Lab: giống image web của Ondo-Shop ở Bài 10.
# Giai đoạn build có Node; image cuối chỉ có Nginx + file tĩnh (Multi-stage build).

FROM node:24-alpine AS build
WORKDIR /src
# Chép lockfile trước để lớp "npm ci" được cache khi chỉ sửa nội dung (Layer cache, Bài 1)
COPY package.json package-lock.json ./
RUN npm ci
COPY scripts ./scripts
COPY site ./site
COPY content ./content
COPY extra ./extra
COPY videos ./videos
# dự án mẫu, được đóng gói thành du-an-mau.zip để học viên tải
COPY ondo-shop-mau ./ondo-shop-mau
RUN npm run build && npm run check

FROM nginx:1.30-alpine AS final
ARG GIT_SHA=dev
LABEL org.opencontainers.image.revision=$GIT_SHA \
      org.opencontainers.image.title="deploy-lab"
COPY deploy/web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
# release.json trả lời "đang chạy bản nào" từ bên ngoài (Bài 12, pha verify)
RUN printf '{"sha":"%s"}\n' "$GIT_SHA" > /usr/share/nginx/html/release.json
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/release.json >/dev/null || exit 1
