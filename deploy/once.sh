#!/usr/bin/env bash
# Runs one time after a version goes live: moves the admin address to the new panel.
set -eu
ENVF=/etc/sbt-site.env
grep -q '^CRON_SECRET=' $ENVF || echo "CRON_SECRET=$(openssl rand -hex 24)" >> $ENVF
cat > /opt/sbt-site/publish-due.sh <<'U'
#!/usr/bin/env bash
# Scheduled blog posts: puts them live when their time comes.
set -a; . /etc/sbt-site.env; set +a
printf 'header = "Authorization: Bearer %s"\n' "$CRON_SECRET" | curl -sf -m 20 -K - -X POST -H 'Host: admin.sparkbetatech.com' "http://127.0.0.1:$(cat /opt/sbt-site/port)/api/admin/publish-due" > /dev/null
U
chmod 700 /opt/sbt-site/publish-due.sh
echo '*/5 * * * * root /opt/sbt-site/publish-due.sh' > /etc/cron.d/sbt-publish
systemctl restart "sbt-site@$(cat /opt/sbt-site/port)"; sleep 4
set -a; . $ENVF; OLD_PASSWORD=$(grep -m1 '^ADMIN_PASSWORD=' /opt/sbt-admin/.env | cut -d= -f2-); set +a
/opt/sbt-site/node/bin/node scripts/first-login.mjs hello@sparkbetatech.com Ved
# The old panel's address settings step aside. Its program keeps running, unused, until Ved says it can go.
rm -f /etc/nginx/sites-enabled/sbt-admin
nginx -t && systemctl reload nginx
/opt/sbt-site/publish-due.sh && echo "scheduled posts: ok"
