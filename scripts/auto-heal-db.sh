#!/usr/bin/env bash
# 库自愈守护：平台重置 Docker 卷会导致 postgres 变空库（0 用户）。
# 本脚本检测“空库且有含数据的备份”时，自动从最近备份恢复并重启 server，
# 实现“版本升级/环境重置后数据自动回来”，无需人工干预。
set -uo pipefail
cd "$(dirname "$0")/.."

DB=postgres
BACKUP_DIR=backups
TS="$(date +%Y-%m-%dT%H:%M:%S)"

# 1) 先确保有一份当前快照（即便恢复不触发，也保留最新状态）
./scripts/backup-db.sh >> backups/cron.log 2>&1 || true

# 2) 查询用户数；库不可用则交给 ensureDatabase 自愈，这里跳过
COUNT=$(docker compose exec -T postgres psql -U postgres -d "$DB" -tAc "SELECT count(*) FROM users;" 2>/dev/null || echo "ERR")
if [[ "$COUNT" == "ERR" ]]; then
  echo "$TS [heal] 库暂不可用，跳过（由 main.ts ensureDatabase 自愈）"
  exit 0
fi
if [[ "$COUNT" -gt 0 ]]; then
  echo "$TS [heal] 库正常（${COUNT} 个用户），无需恢复"
  exit 0
fi

# 3) 空库：寻找【最新且含真实数据】的备份
#    注意：当前库若已被重置为空，上一步刚备份的也是空文件，
#    必须从“含 INSERT 的备份”里挑最新的，否则会被空文件掩盖。
LATEST=""
for f in $(ls -t "$BACKUP_DIR"/postgres_*.sql 2>/dev/null); do
  if grep -q "INSERT INTO" "$f"; then LATEST="$f"; break; fi
done
if [[ -z "$LATEST" ]]; then
  echo "$TS [heal] 库为空且无含数据的备份，跳过"
  exit 0
fi

echo "$TS [heal] 检测到空库，自动从 $LATEST 恢复..."
./scripts/restore-db.sh "$LATEST"
docker compose restart server
echo "$TS [heal] 恢复完成并已重启 server"
