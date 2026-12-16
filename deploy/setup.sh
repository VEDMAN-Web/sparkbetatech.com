#!/usr/bin/env bash
# First setup of the server. Safe to run again. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/VEDMAN-Web/sparkbetatech.com/main/deploy/setup.sh | bash
set -euo pipefail
BASE=/opt/sbt-site; DATA=/var/lib/sbt-site; ENVF=/etc/sbt-site.env
id sbtsite >/dev/null 2>&1 || useradd --system --home $DATA --shell /usr/sbin/nologin sbtsite
mkdir -p $BASE/releases $DATA/{uploads,status,modules,backups}
chown -R sbtsite: $DATA; chown root: $DATA/status $DATA/backups; chmod 755 $DATA/status; chmod 700 $DATA/backups; chmod 755 $DATA
[ -d $BASE/node ] || cp -r /opt/node24 $BASE/node
[ -d $BASE/repo ] || git clone -q https://github.com/VEDMAN-Web/sparkbetatech.com.git $BASE/repo

# Its own small database, reachable only from this server.
mkdir -p $DATA/db; chown -R mongodb: $DATA/db
cat > /etc/systemd/system/mongod-sbt.service <<'U'
[Unit]
Description=MongoDB for sparkbetatech.com
After=network.target
[Service]
User=mongodb
ExecStart=/usr/bin/mongod --dbpath /var/lib/sbt-site/db --port 27019 --bind_ip 127.0.0.1 --wiredTigerCacheSizeGB 0.25 --quiet
Restart=always
LimitNOFILE=64000
[Install]
WantedBy=multi-user.target
U

# Secrets are made here and stay here. Meta settings are taken over from the old panel.
if [ ! -f $ENVF ]; then
  old() { grep -m1 "^$1=" /opt/sbt-admin/.env | cut -d= -f2- || true; }
  umask 077
  { echo "MONGODB_URI=mongodb://127.0.0.1:27019"; echo "MONGODB_DB=sparkbetatech"; echo "SITE_URL=https://sparkbetatech.com"; echo "ADMIN_HOST=admin.sparkbetatech.com"
    echo "SESSION_SECRET=$(openssl rand -hex 32)"; echo "SETUP_TOKEN=$(openssl rand -hex 24)"; echo "UPLOAD_DIR=$DATA/uploads"
    for k in META_ACCESS_TOKEN META_AD_ACCOUNT_ID META_PIXEL_ID; do v=$(old $k); [ -n "$v" ] && echo "$k=$v"; done; } > $ENVF
  umask 022
fi
chown root:sbtsite $ENVF; chmod 640 $ENVF

cat > /etc/systemd/system/sbt-site@.service <<'U'
[Unit]
Description=sparkbetatech.com on port %i
After=network.target mongod-sbt.service
Wants=mongod-sbt.service
[Service]
User=sbtsite
WorkingDirectory=/opt/sbt-site/port-%i/.next/standalone
EnvironmentFile=/etc/sbt-site.env
Environment=NODE_ENV=production HOSTNAME=127.0.0.1 PORT=%i NODE_OPTIONS=--max-old-space-size=768
ExecStart=/opt/sbt-site/node/bin/node server.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true
[Install]
WantedBy=multi-user.target
U
cat > /etc/systemd/system/sbt-deploy.service <<'U'
[Unit]
Description=Fetch and publish new versions of sparkbetatech.com
[Service]
Type=oneshot
ExecStart=/opt/sbt-site/deploy.sh
TimeoutStartSec=1200
Nice=5
U
cat > /etc/systemd/system/sbt-deploy.timer <<'U'
[Unit]
Description=Look for new versions every minute
[Timer]
OnBootSec=60
OnUnitInactiveSec=60
[Install]
WantedBy=timers.target
U
cat > /etc/cron.d/sbt-backup <<'U'
# 3:20 at night India time: database and pictures, kept for 14 days
50 21 * * * root /opt/sbt-site/repo-backup.sh
U
cat > $BASE/repo-backup.sh <<'U'
#!/usr/bin/env bash
set -e
cd /var/lib/sbt-site; set -a; . /etc/sbt-site.env; set +a
D=backups/$(date +%F); mkdir -p $D
/opt/sbt-site/node/bin/node /opt/sbt-site/port-$(cat /opt/sbt-site/port)/scripts/backup.mjs $D/data.jsonl.gz
tar czf $D/uploads.tgz uploads
find backups -mindepth 1 -maxdepth 1 -mtime +14 -exec rm -rf {} +
U
chmod +x $BASE/repo-backup.sh
install -m 755 $BASE/repo/deploy/deploy.sh $BASE/deploy.sh
systemctl daemon-reload
systemctl enable -q --now mongod-sbt; sleep 2; systemctl is-active mongod-sbt
touch /etc/nginx/sites-available/sbt-site; ln -sfn /etc/nginx/sites-available/sbt-site /etc/nginx/sites-enabled/sbt-site
systemctl enable -q --now sbt-deploy.timer; systemctl start --no-block sbt-deploy.service
echo "SETUP DONE"
