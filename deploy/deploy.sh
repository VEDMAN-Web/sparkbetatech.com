#!/usr/bin/env bash
# Runs on the server every minute (sbt-deploy.timer). When GitHub main has a new
# version it builds it beside the running one, checks it, then switches over.
# If anything fails the old version keeps running. Nothing here needs a person.
set -uo pipefail
BASE=/opt/sbt-site; DATA=/var/lib/sbt-site; ENVF=/etc/sbt-site.env
REPO=https://github.com/VEDMAN-Web/sparkbetatech.com.git
export PATH=$BASE/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=$DATA
exec 9>/run/sbt-deploy.lock; flock -n 9 || exit 0
# ai.sparkbetatech.com is a finished page in its own repo, so a pull is its whole update.
timeout 30 git -C /var/www/ai-sparkbetatech pull -q --ff-only 2>/dev/null

cd $BASE/repo && git fetch -q origin main || exit 1
NEW=$(git rev-parse origin/main)
[ "$NEW" = "$(cat $BASE/tried 2>/dev/null)" ] && exit 0
# A newer copy of this script takes over before anything else happens.
git show origin/main:deploy/deploy.sh > $BASE/deploy.sh.new && ! cmp -s $BASE/deploy.sh.new $BASE/deploy.sh && bash -n $BASE/deploy.sh.new && { chmod 755 $BASE/deploy.sh.new; mv $BASE/deploy.sh.new $BASE/deploy.sh; flock -u 9; exec $BASE/deploy.sh; }
echo "$NEW" > $BASE/tried
LOG=$DATA/status/log.txt
say() { printf '%s %s\n' "$(TZ=Asia/Kolkata date '+%d %b %H:%M:%S')" "$*" | tee -a $LOG; echo "$NEW $*" > $DATA/status/now.txt; }
fail() { say "FAILED: $*. The running version was not touched."; exit 1; }
: > $LOG; say "start $(git log -1 --format='%h %s' origin/main)"
as() { sudo -u sbtsite --preserve-env=PATH env HOME=$DATA "$@"; }

REL=$BASE/releases/${NEW:0:8}
rm -rf "$REL"; mkdir -p "$REL"; git archive origin/main | tar -x -C "$REL"; chown -R sbtsite: "$REL"; cd "$REL"
ln -s $ENVF .env
set -a; . $ENVF; set +a
# The same packages are reused when the lock file has not changed.
HASH=$(sha256sum package-lock.json | cut -c1-16); NM=$DATA/modules/$HASH
if [ ! -d $NM/node_modules ]; then say "installing packages"; as mkdir -p $NM; as cp package.json package-lock.json $NM/; (cd $NM && as npm ci --no-audit --no-fund >> $LOG 2>&1) || { rm -rf $NM; fail "packages"; }; fi
as cp -al $NM/node_modules node_modules
say "building"; as env NEXT_TELEMETRY_DISABLED=1 npm run -s build >> $LOG 2>&1 || fail "build"
as rm -rf .next/standalone/public .next/standalone/.next/static; as cp -r public .next/standalone/public; as cp -r .next/static .next/standalone/.next/static
as ln -sf $ENVF .next/standalone/.env
say "content check"; as node scripts/seed.mjs >> $LOG 2>&1 || fail "seed"
for f in scripts/content-*.mjs; do [ -e "$f" ] && { as node "$f" >> $LOG 2>&1 || fail "$f"; }; done

OLD=$(cat $BASE/port 2>/dev/null || echo 3402); PORT=$([ "$OLD" = 3401 ] && echo 3402 || echo 3401)
ln -sfn "$REL" $BASE/port-$PORT
cmp -s deploy/sbt-site@.service /etc/systemd/system/sbt-site@.service || { cp deploy/sbt-site@.service /etc/systemd/system/; systemctl daemon-reload; }
systemctl restart sbt-site@$PORT
for i in $(seq 1 30); do sleep 1; [ "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: sparkbetatech.com' http://127.0.0.1:$PORT/)" = 200 ] && break; [ $i = 30 ] && { systemctl stop sbt-site@$PORT; fail "new version did not answer"; }; done
say "warming pages"; node scripts/warm.mjs http://127.0.0.1:$PORT >> $LOG 2>&1 || { systemctl stop sbt-site@$PORT; fail "a page did not open"; }

# Web server settings come from the repo too, and are undone if nginx does not accept them.
cp /etc/nginx/sites-available/sbt-site /tmp/sbt-site.before 2>/dev/null || true
sed "s/__PORT__/$PORT/g" deploy/nginx.conf > /etc/nginx/sites-available/sbt-site
if ! nginx -t >> $LOG 2>&1; then cp /tmp/sbt-site.before /etc/nginx/sites-available/sbt-site; systemctl stop sbt-site@$PORT; fail "web server settings"; fi
systemctl reload nginx; echo $PORT > $BASE/port
systemctl enable -q sbt-site@$PORT; sleep 8
systemctl disable -q --now sbt-site@$OLD 2>/dev/null
say "LIVE ${NEW:0:8}"
ls -dt $BASE/releases/* | tail -n +4 | xargs -r rm -rf
ls -dt $DATA/modules/* | tail -n +3 | xargs -r rm -rf
# It starts with empty settings, so this site's own never reach the other sites on the server.
[ -x deploy/once.sh ] && { H=$(sha256sum deploy/once.sh | cut -c1-16); [ "$H" = "$(cat $BASE/once 2>/dev/null)" ] || { echo "$H" > $BASE/once; say "one-time step"; env -i HOME=/root PATH="$PATH" bash deploy/once.sh >> $LOG 2>&1 && say "LIVE ${NEW:0:8}, one-time step done" || say "LIVE ${NEW:0:8}, one-time step FAILED"; }; }
exit 0
