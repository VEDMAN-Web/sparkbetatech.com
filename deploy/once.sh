#!/usr/bin/env bash
# One-time: rebuild the video and jewellery sites so their Google Analytics tags go live.
# Each uses its own deploy script; if a build fails, pm2 keeps the old version running.
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root
( bash /var/www/sparkbeta-videos/deploy/deploy.sh > /tmp/videos-deploy.log 2>&1 && echo "videos rebuilt: $(tail -1 /tmp/videos-deploy.log)" ) || { echo "videos FAILED"; tail -15 /tmp/videos-deploy.log; }
( cd /var/www/jewellery-landing && bash deploy/deploy.sh > /tmp/jewellery-deploy.log 2>&1 && echo "jewellery rebuilt: $(git rev-parse --short HEAD)" ) || { echo "jewellery FAILED"; tail -15 /tmp/jewellery-deploy.log; }
