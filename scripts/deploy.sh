#!/usr/bin/env bash
# Deploys a new app image on the server, waits for it to be healthy,
# and rolls back to the previous image if it isn't.
# Usage: scripts/deploy.sh ghcr.io/<user>/<repo>:<tag>
set -euo pipefail

NEW_IMAGE="${1:?usage: scripts/deploy.sh <image>}"
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Missing .env on the server. Copy .env.example to .env and fill it in first." >&2
  exit 1
fi

PREV_IMAGE="$(grep -E '^APP_IMAGE=' .env | tail -n1 | cut -d= -f2- || true)"

set_image() {
  sed -i '/^APP_IMAGE=/d' .env
  echo "APP_IMAGE=$1" >> .env
}

app_health() {
  local id
  id="$(docker compose ps -q app)"
  [ -n "$id" ] || { echo "starting"; return; }
  docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}starting{{end}}' "$id"
}

echo "Deploying $NEW_IMAGE (previous: ${PREV_IMAGE:-none})"
set_image "$NEW_IMAGE"
docker compose pull app
docker compose up -d --no-build --remove-orphans

echo "Waiting for health check..."
for _ in $(seq 1 40); do
  if [ "$(app_health)" = "healthy" ]; then
    echo "Deploy OK: $NEW_IMAGE"
    docker image prune -f > /dev/null
    exit 0
  fi
  sleep 3
done

echo "Health check failed for $NEW_IMAGE" >&2
docker compose logs --tail=50 app >&2 || true

if [ -n "$PREV_IMAGE" ] && [ "$PREV_IMAGE" != "$NEW_IMAGE" ]; then
  echo "Rolling back to $PREV_IMAGE" >&2
  set_image "$PREV_IMAGE"
  docker compose up -d --no-build app
fi
exit 1
