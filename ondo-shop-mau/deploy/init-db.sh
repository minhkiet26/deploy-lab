#!/bin/bash
# Chạy MỘT LẦN, khi volume database còn trống (lần đầu tạo db).
# Tạo role ondo_app cho API và cấp sẵn quyền cho những bảng mà postgres (migration) sẽ tạo SAU ĐÓ.
# Lưu ý: file này phải dùng xuống dòng kiểu Linux (LF). .gitattributes của repo đã ép điều đó.
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
     -v app_pw="$APP_DB_PASSWORD" -v db="$POSTGRES_DB" <<'SQL'
CREATE ROLE ondo_app LOGIN PASSWORD :'app_pw';
GRANT CONNECT ON DATABASE :"db" TO ondo_app;
GRANT USAGE ON SCHEMA public TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ondo_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO ondo_app;
SQL

echo "init-db.sh: role ondo_app created."
