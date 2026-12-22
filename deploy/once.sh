#!/usr/bin/env bash
# One-time: ai.sparkbetatech.com gets its first page from this app, so texts saved in the admin
# panel (AI site) show at once. If the app does not answer, visitors get the page in the site's own folder.
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root
CONF=${1:-/etc/nginx/sites-available/ai-sparkbetatech}
git -C /var/www/ai-sparkbetatech pull -q --ff-only
grep -q 'api/ai-site' "$CONF" && { echo "AI site: already set"; exit 0; }
cp "$CONF" /tmp/ai-sparkbetatech.before
python3 - "$CONF" <<'PY'
import sys
path = sys.argv[1]
text = open(path).read()
mark = '  location / {'
assert text.count(mark) == 1, 'the place for the new part was not found'
open(path, 'w').write(text.replace(mark, """  location = / {
    proxy_pass http://sbt_site/api/ai-site;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host sparkbetatech.com;
    proxy_set_header X-Forwarded-Proto https;
    proxy_hide_header X-Robots-Tag;
    proxy_connect_timeout 2s;
    proxy_read_timeout 5s;
    proxy_intercept_errors on;
    error_page 404 500 502 503 504 = @page;
  }
  location @page { try_files /index.html =404; expires -1; }
""" + mark))
PY
[ $? = 0 ] && nginx -t && systemctl reload nginx && { echo "AI site: set"; exit 0; }
cp /tmp/ai-sparkbetatech.before "$CONF"; echo "AI site: not changed"; exit 1
