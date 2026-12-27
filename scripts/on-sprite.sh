#!/usr/bin/env bash
# Runs on the Sprite. Started by deploy.sh.
set -uo pipefail
APP=/home/sprite/dropped-stitch
cd /home/sprite
rm -rf "$APP" && mkdir -p "$APP" && tar xzf ds.tgz -C "$APP" || exit 1
rm -f ds.tgz check.sh
sprite-env services restart web >/dev/null 2>&1 ||
  sprite-env services create web --cmd node --args "$APP/server/index.js" --http-port 8080 >/dev/null
for _ in $(seq 20); do curl -sf localhost:8080/api/brain >/dev/null && break; sleep 0.5; done

T='{"id":"11111111-1111-4111-8111-111111111111","text":"Call me: Ada\nI love: hot soup"}'
echo "--- save";  curl -s localhost:8080/api/remember -d "$T"
echo; echo "--- ask"; curl -s localhost:8080/api/ask -d "$T"
echo; echo "--- log"; tail -n 4 /.sprite/logs/services/web.log

rm -rf "$APP/memory"            # the clean copy must not know anyone
ID="clean-$(date +%s)"
echo "$ID" > "$APP/clean-id"; sync
echo "--- clean copy $ID"
sprite-env checkpoint create "$ID" --comment "clean-brain"
sprite-env checkpoint list
