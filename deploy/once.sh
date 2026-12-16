#!/usr/bin/env bash
# One-time check: can this server reach a mail server? Only writes open or blocked.
for p in 25:mx1.hostinger.com 465:smtp.hostinger.com 587:smtp.hostinger.com 443:api.resend.com; do
  timeout 8 bash -c "</dev/tcp/${p#*:}/${p%%:*}" 2>/dev/null && echo "mail check ${p%%:*} open" || echo "mail check ${p%%:*} blocked"
done
