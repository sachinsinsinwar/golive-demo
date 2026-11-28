# Go-Live Stack

A production-ready way to put a web app live on a single cloud server: **Docker, automatic HTTPS, CI/CD with security scanning, safe deploys with auto-rollback, daily database backups, uptime monitoring and a hardened server.**

The app in this repo is a small Node.js + PostgreSQL status page. The app itself is a placeholder. The point is everything around it, which works the same way for any Node, Python, PHP or static app.

**Live demo:** https://demo.sachininfo.xyz

> Built by **Sachin Singh**, IT Security & DevSecOps Engineer. I offer web/API security testing (VAPT), AWS and Cloudflare hardening, and deployments like this one at fixed prices. See the services on the live site.

## How it works

```mermaid
flowchart LR
    dev[git push to main] --> ci
    subgraph ci [GitHub Actions]
        t[Tests] --> b[Build Docker image] --> s[Trivy security scan] --> p[Push to GHCR]
    end
    p --> d[SSH deploy script]
    subgraph server [Ubuntu server: AWS Lightsail / EC2 / any VPS]
        d --> app[App container]
        caddy[Caddy: HTTPS + security headers] --> app
        app --> db[(PostgreSQL)]
        bk[Backup container] --> db
    end
    user((Visitor)) -->|HTTPS| caddy
    mon[Scheduled uptime check] -->|every 30 min| caddy
```

## What's included

| Area | What it does |
|---|---|
| **Containers** | Multi-stage Dockerfile, runs as non-root, built-in health check. |
| **HTTPS** | Caddy gets and renews a free Let's Encrypt certificate automatically. Adds HSTS, CSP and other security headers. |
| **CI/CD** | Every push to `main` is tested, built, scanned with Trivy, pushed to GitHub Container Registry and deployed. |
| **Safe deploys** | `scripts/deploy.sh` waits for the new version to be healthy. If it isn't, it rolls back to the previous image automatically. |
| **Zero-drop shutdown** | The app finishes open requests before stopping. |
| **Database** | PostgreSQL on a private Docker network, never exposed to the internet. |
| **Backups** | Daily `pg_dump`, compressed, with old dumps deleted after 7 days. `scripts/restore.sh` brings one back. |
| **Monitoring** | A scheduled GitHub Action checks `/health` every 30 minutes and emails you if the site is down. |
| **Server hardening** | `scripts/server-setup.sh`: firewall (only 22/80/443), SSH keys only, no root login, fail2ban, automatic security updates. |
| **Secrets** | Nothing secret in git. Server values live in `.env`, CI values in GitHub Secrets. |

## Project layout

```
app/                     Demo Node.js app + Dockerfile
deploy/Caddyfile         HTTPS reverse proxy config
deploy/backup.sh         Daily database backup loop
docker-compose.yml       App, database, proxy, backups
scripts/server-setup.sh  One-time server hardening + Docker install
scripts/deploy.sh        Deploy with health check and auto-rollback
scripts/restore.sh       Restore the database from a backup
.github/workflows/       CI/CD pipeline and uptime check
```

## Run it locally

Needs Docker Desktop.

```bash
cp .env.example .env      # set DOMAIN=localhost
docker compose up --build
```

Open https://localhost (accept the local certificate warning).

## Deploy to a server

1. **Server:** create an Ubuntu 22.04/24.04 instance (Lightsail $5–10/month plan is enough). Attach a static IP. Open ports 80 and 443 in the provider's firewall.
2. **Domain:** add an `A` record pointing your domain (or subdomain) to the static IP.
3. **Harden the server:** copy `scripts/server-setup.sh` to the server and run `sudo bash server-setup.sh deploy`.
4. **Deploy key:** create a key pair for CI (`ssh-keygen -t ed25519 -f golive-ci`), and add `golive-ci.pub` to `/home/deploy/.ssh/authorized_keys` on the server.
5. **Server config:** as `deploy`, create `/opt/golive/.env` from `.env.example` with your domain and a strong database password.
6. **GitHub settings** (repo → Settings → Secrets and variables → Actions):
   - Secrets: `SSH_HOST` (server IP), `SSH_USER` (`deploy`), `SSH_PRIVATE_KEY` (contents of `golive-ci`)
   - Variables: `DOMAIN` (e.g. `demo.example.com`), `DEPLOY_ENABLED` = `true`
7. **Go live:** push to `main`. Watch the Actions tab. The site is live at `https://<DOMAIN>` when the pipeline is green.

## Everyday operations

```bash
cd /opt/golive
docker compose ps                           # what's running
docker compose logs -f app                  # app logs
ls backups/                                 # list backups
bash scripts/restore.sh backups/<file>.gz   # restore a backup
bash scripts/deploy.sh <image>              # manual deploy / rollback to any image tag
```
