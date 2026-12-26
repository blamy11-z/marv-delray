#!/bin/sh
# Run once inside the Sprite, in the folder of the project. It can be run again after a change.
# The service is the site and the show. The two automations cover the night and nothing else: the first midnight is at
# 10:00 UTC on December 31, the last one at 12:00 UTC on January 1. The rest of the year he sleeps until somebody visits.
set -e
command -v ffmpeg >/dev/null || { sudo apt-get update -qq; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends ffmpeg >/dev/null; }
[ -s web/fonts/geist-mono.woff2 ] || node scripts/fonts.js
node scripts/stock.js || echo "no spare recordings yet, run scripts/stock.js again later"
sprite-env services create http --http-port 8080 --restart always --dir "$PWD" -- node agent/server.js
for a in "dec-31|5,20,35,50 9-23 31 12 *" "jan-1|5,20,35,50 0-11 1 1 *"; do
  sprite-env automation create "${a%%|*}" --cron "${a#*|}" --exec --timeout 1200 --after sleep_if_woken -- /bin/sh -lc "cd '$PWD' && node agent/tick.js"
done
