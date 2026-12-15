# Image "web": build frontend bằng Node, rồi phục vụ file tĩnh bằng Nginx.
# Build từ thư mục frontend/:  docker build -t ondo-shop-web:manual-v1 frontend

FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Rỗng = gọi API cùng tên miền (/api/...). Giá trị này bị nhúng vào JavaScript lúc build.
ARG VITE_API_ORIGIN=""
ENV VITE_API_ORIGIN=$VITE_API_ORIGIN
RUN npm run build

FROM nginx:1.30-alpine AS final
COPY web.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80

