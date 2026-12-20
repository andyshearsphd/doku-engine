#!/bin/sh
# Start a new game from this template.
# Usage: tools/new-game.sh /path/to/new-game-folder
# Copies the template config.js, critters.js, index.html and assets, then syncs in the engine.
set -e
[ -n "$1" ] || { echo "usage: tools/new-game.sh TARGET_DIR"; exit 1; }
here="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$1"
cp -r "$here/assets" "$1/"
cp "$here/index.html" "$here/config.js" "$here/critters.js" "$1/"
sh "$here/tools/sync.sh" "$1"
echo "Created $1. Edit config.js and critters.js next."
