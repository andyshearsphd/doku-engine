#!/bin/sh
# Put the game's build number on its own files in index.html, so an update is never mixed
# with cached old files. Run after every change to build in config.js.
# Usage: tools/stamp.sh path/to/game-repo
set -e
game=${1:?usage: tools/stamp.sh path/to/game-repo}
build=$(grep -o 'build: *"[^"]*"' "$game/config.js" | head -1 | sed 's/.*"\(.*\)"/\1/')
[ -n "$build" ] || { echo "no build in $game/config.js" >&2; exit 1; }
sed -i -E "s#(src=\"(config|critters|scenes)\.js)(\?v=[^\"]*)?\"#\1?v=$build\"#g" "$game/index.html"
echo "stamped $game/index.html with $build"
