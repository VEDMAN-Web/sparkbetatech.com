#!/usr/bin/env bash
# Puts the pictures and scripts next to the built server, then starts it (used by pm2 and for local checks).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf .next/standalone/public .next/standalone/.next/static
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
set -a; [ -f .env ] && . ./.env; [ -f .env.local ] && . ./.env.local; set +a
export NODE_ENV=production HOSTNAME=localhost NODE_OPTIONS=--dns-result-order=ipv4first PORT="${PORT:-3400}"
exec node .next/standalone/server.js
