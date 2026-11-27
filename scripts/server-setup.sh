#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 22.04/24.04 server (e.g. AWS Lightsail).
# Usage: sudo bash server-setup.sh [deploy-user]
#
# Before running: make sure you can log in with an SSH key,
# because this script turns off password login.
set -euo pipefail

DEPLOY_USER="${1:-deploy}"
APP_DIR="/opt/golive"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run with sudo." >&2
  exit 1
fi

echo "==> Updating packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get -y upgrade
apt-get install -y ca-certificates curl ufw fail2ban unattended-upgrades

echo "==> Installing Docker"
if ! command -v docker > /dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

echo "==> Creating deploy user '$DEPLOY_USER'"
if ! id "$DEPLOY_USER" > /dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
touch "/home/$DEPLOY_USER/.ssh/authorized_keys"
chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"

echo "==> Firewall: allow only SSH, HTTP, HTTPS"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> SSH hardening: keys only, no root login"
cat > /etc/ssh/sshd_config.d/00-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
sshd -t
systemctl restart ssh 2> /dev/null || systemctl restart sshd

echo "==> fail2ban and automatic security updates"
systemctl enable --now fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

echo
echo "Done. Next steps:"
echo "  1. Add the CI public key to /home/$DEPLOY_USER/.ssh/authorized_keys"
echo "  2. As $DEPLOY_USER, create $APP_DIR/.env from .env.example"
echo "  3. In the Lightsail console, open ports 80 and 443 in the instance firewall"
