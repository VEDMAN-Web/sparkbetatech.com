#!/usr/bin/env bash
# Run once when the domain starts pointing here: gets the certificate and keeps the old website visible until the launch.
set -u
for i in $(seq 1 60); do
  certbot certonly --webroot -w /var/www/html -d sparkbetatech.com -d www.sparkbetatech.com --cert-name sparkbetatech.com --non-interactive --agree-tos --quiet && break
  echo "not ready yet, trying again ($i)"; sleep 20
done
[ -d /etc/letsencrypt/live/sparkbetatech.com ] || exit 1
cat > /etc/nginx/sites-enabled/sbt-old <<'N'
server {
  listen 443 ssl; listen [::]:443 ssl;
  server_name sparkbetatech.com www.sparkbetatech.com;
  ssl_certificate /etc/letsencrypt/live/sparkbetatech.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/sparkbetatech.com/privkey.pem;
  location / { proxy_pass https://147.93.99.119; proxy_ssl_server_name on; proxy_ssl_name $host; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto https; }
}
N
nginx -t -q && systemctl reload nginx && echo "HTTPS READY"
