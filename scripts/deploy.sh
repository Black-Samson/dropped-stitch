#!/usr/bin/env bash
# Run on your laptop from the project folder:  bash scripts/deploy.sh
# Sends the last commit to the Sprite, restarts the agent, asks it a test
# question, then saves the clean copy that every wipe goes back to.
set -euo pipefail
SPRITE="${SPRITE:-dropped-stitch}"
git archive --format=tar.gz -o /tmp/ds.tgz HEAD
fly sprites exec -s "$SPRITE" \
  --file /tmp/ds.tgz:/home/sprite/ds.tgz \
  --file scripts/on-sprite.sh:/home/sprite/on-sprite.sh \
  -- bash /home/sprite/on-sprite.sh
