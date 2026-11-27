#!/usr/bin/env bash
# Restores the database from a backup file. This REPLACES all current data.
# Usage: scripts/restore.sh backups/<file>.sql.gz
set -euo pipefail

FILE="${1:?usage: scripts/restore.sh backups/<file>.sql.gz}"
cd "$(dirname "$0")/.."
[ -f "$FILE" ] || { echo "File not found: $FILE" >&2; exit 1; }

set -a; . ./.env; set +a

read -r -p "This will REPLACE all data in '$POSTGRES_DB' with $FILE. Type YES to continue: " answer
[ "$answer" = "YES" ] || { echo "Cancelled."; exit 1; }

docker compose stop app
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
gunzip -c "$FILE" | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose start app
echo "Restore complete."
