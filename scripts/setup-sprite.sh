#!/bin/sh
# Run INSIDE the Sprite, from the project folder. Starts the agent, then saves
# the clean copy that every wipe goes back to. Run again after each code change.
set -e
rm -rf memory
sprite-env services create web --cmd node --args "$(pwd)/server/index.js" --http-port 8080
sprite-env checkpoints create --comment "clean-brain"
sprite-env checkpoints list
