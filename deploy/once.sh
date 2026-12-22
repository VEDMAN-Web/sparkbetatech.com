#!/usr/bin/env bash
# One-time: put the new Google Analytics tag of ai.sparkbetatech.com live (copies its built files; nothing else changes).
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin HOME=/root
D=/var/www/ai-sparkbetatech
if [ -d $D/.git ]; then
  ( cd $D && git pull -q --ff-only && echo "ai site pulled: $(git rev-parse --short HEAD)" ) || { echo "ai site pull FAILED"; git -C $D status --short | head; }
else
  T=$(mktemp -d) && git clone -q --depth 1 https://github.com/VEDMAN-Web/ai-sparkbetatech $T && cp -a $T/site/. $D/site/ && echo "ai site copied: $(git -C $T rev-parse --short HEAD)"; rm -rf "$T"
fi
echo "ai site tag present: $(grep -c G-JYMVCBRR72 $D/site/index.html)"
