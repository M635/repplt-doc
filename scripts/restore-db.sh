#!/usr/bin/env bash
# 从备份文件恢复 postgres 数据库（会强制断开已有连接后重建库）
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${1:-}" ]; then
  echo "用法: $0 <backup.sql>"
  echo "可用备份:"
  ls -1t backups/*.sql 2>/dev/null || true
  exit 1
fi
if [ ! -f "$1" ]; then
  echo "❌ 文件不存在: $1"
  exit 1
fi

echo "▶ 重置 public 模式并导入数据到 postgres ..."
docker compose exec -T postgres psql -U postgres -d postgres -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' || true

echo "▶ 导入数据: $1"
docker compose exec -T postgres psql -U postgres -d postgres < "$1"
echo "✅ 恢复完成"
