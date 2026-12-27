#!/usr/bin/env bash
# Runs on the Sprite. Started by deploy.sh.
set -uo pipefail
APP=/home/sprite/dropped-stitch
cd /home/sprite
rm -rf "$APP" && mkdir -p "$APP" && tar xzf ds.tgz -C "$APP" || exit 1
rm -f ds.tgz check.sh
boot() { curl -sf -m 3 localhost:8080/api/brain | sed 's/.*"boot":"\([^"]*\)".*/\1/'; }
renewed() { for _ in $(seq 20); do NOW=$(boot); [ -n "$NOW" ] && [ "$NOW" != "$OLD" ] && return 0; sleep 0.5; done; return 1; }

# A restart can be accepted without happening, so check that the program is new.
OLD=$(boot)
sprite-env services restart web >/dev/null 2>&1 ||
  sprite-env services create web --cmd node --args "$APP/server/index.js" --http-port 8080 >/dev/null
renewed || { pkill -f "$APP/server/index.js"; renewed; } ||
  { echo "The new version did not start. Nothing was saved."; tail -n 15 /.sprite/logs/services/web.log; exit 1; }
echo "--- new version is running"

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
