#!/usr/bin/env bash
# 备份 postgres 数据库到 ./backups（宿主机目录，跨容器/数据库重置可保留）
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups
OUT="backups/postgres_$(date +%Y%m%d_%H%M%S).sql"
docker compose exec -T postgres pg_dump -U postgres -d postgres > "$OUT"
echo "✅ 已备份: $OUT ($(wc -l < "$OUT") 行)"
# 仅保留最近 20 个备份
ls -1t backups/*.sql 2>/dev/null | tail -n +21 | xargs -r rm -f
