#!/bin/sh
# Put the game's build number on its own files in index.html, so an update is never mixed
# with cached old files. Run after every change to build in config.js.
# Also writes the colors of the strip behind the phone's clock (tools/bar.js).
# Usage: tools/stamp.sh path/to/game-repo
set -e
game=${1:?usage: tools/stamp.sh path/to/game-repo}
build=$(grep -o 'build: *"[^"]*"' "$game/config.js" | head -1 | sed 's/.*"\(.*\)"/\1/')
[ -n "$build" ] || { echo "no build in $game/config.js" >&2; exit 1; }
sed -i -E "s#(src=\"(config|original|critters|scenes|minis[a-z-]*)\.js)(\?v=[^\"]*)?\"#\1?v=$build\"#g" "$game/index.html"
if command -v node > /dev/null; then node "$(dirname "$0")/bar.js" "$game"; else echo "node not found, so the clock strip colors were not updated"; fi
echo "stamped $game/index.html with $build"
