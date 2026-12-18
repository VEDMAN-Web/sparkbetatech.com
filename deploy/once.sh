#!/usr/bin/env bash
# One-time look: where the video and jewellery sites run and as whom, so they can be rebuilt next.
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
for d in /var/www/* /home/*/* /root/*; do [ -d "$d/.git" ] && echo "app $d owner=$(stat -c %U "$d") branch=$(git -C "$d" rev-parse --abbrev-ref HEAD 2>/dev/null) remote=$(git -C "$d" remote get-url origin 2>/dev/null | sed 's#https://[^@]*@#https://#')"; done
for h in /root /home/*; do [ -d "$h/.pm2" ] && echo "pm2 home $h: $(ls "$h/.pm2/pids" 2>/dev/null | tr '\n' ' ')"; done
echo "node $(command -v node) $(node -v 2>/dev/null) npm $(command -v npm) pm2 $(command -v pm2)"
free -m | sed -n 2p
