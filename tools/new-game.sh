#!/bin/sh
# Start a new game from this template.
# Usage: tools/new-game.sh /path/to/new-game-folder
# Copies the engine (pinned at this checkout's version), the template config.js, critters.js,
# index.html and the assets folder. Then edit config.js and critters.js in the new folder.
set -e
[ -n "$1" ] || { echo "usage: tools/new-game.sh TARGET_DIR"; exit 1; }
here="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$1"
cp -r "$here/engine" "$here/assets" "$1/"
cp "$here/index.html" "$here/config.js" "$here/critters.js" "$1/"
echo "Created $1 on doku-engine $(grep -o "v[0-9.]*" "$here/engine/version.js")"
