#!/bin/sh
# Runs inside the "backup" container. Dumps the database once a day
# into ./backups on the server and deletes dumps older than BACKUP_KEEP_DAYS.
set -u

KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
INTERVAL="${BACKUP_INTERVAL_SECONDS:-86400}"
mkdir -p /backups

while true; do
  STAMP="$(date +%Y%m%d-%H%M%S)"
  TMP="/backups/.in-progress.sql"
  FILE="/backups/${PGDATABASE}-${STAMP}.sql.gz"

  if pg_dump --no-owner --no-privileges -f "$TMP"; then
    gzip -c "$TMP" > "$FILE" && echo "[backup] saved $FILE"
  else
    echo "[backup] FAILED at $STAMP" >&2
  fi
  rm -f "$TMP"

  find /backups -name '*.sql.gz' -mtime +"$KEEP_DAYS" -delete
  sleep "$INTERVAL"
done
