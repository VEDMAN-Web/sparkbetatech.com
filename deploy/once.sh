#!/usr/bin/env bash
# A step that runs one time after a version goes live. Change the file to run something new.
set -e
rm -f /etc/nginx/sites-enabled/sbt-old
nginx -t && systemctl reload nginx
