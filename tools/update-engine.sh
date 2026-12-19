#!/bin/sh
# Update an existing game to this checkout's engine version, on purpose.
# Usage: tools/update-engine.sh /path/to/game-folder
# Replaces only the game's engine/ folder and the engine ?v= stamp in its index.html.
# Your config.js, critters.js, assets and index.html head are left alone.
set -e
[ -n "$1" ] || { echo "usage: tools/update-engine.sh GAME_DIR"; exit 1; }
here="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$1/index.html" ] || { echo "no index.html in $1"; exit 1; }
rm -rf "$1/engine"
cp -r "$here/engine" "$1/engine"
ver="$(grep -o "[0-9][0-9.]*" "$here/engine/version.js" | head -1)"
sed -i "s#engine/doku.css?v=[0-9.]*#engine/doku.css?v=$ver#" "$1/index.html"
echo "Updated $1 to doku-engine v$ver. Check the game, then bump its own version and push."
