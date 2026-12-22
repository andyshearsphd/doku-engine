#!/bin/sh
# Copy this checkout's engine/ into a game repo's engine/ folder and record the version.
# Usage: tools/sync.sh path/to/game-repo
# Also updates the ?v= cache stamps in the game's index.html (and in this repo's template), keeps engine/version.js
# the same as VERSION, and looks through the game's files for typos (tools/check-game.js).
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
game=${1:?usage: tools/sync.sh path/to/game-repo}
[ -f "$game/index.html" ] || { echo "no index.html in $game" >&2; exit 1; }
ver=$(cat "$here/VERSION")
echo "window.DOKU_ENGINE_VERSION = '$ver';" > "$here/engine/version.js"
sed -i "s#\(engine/[A-Za-z.]*\)?v=[0-9.]*#\1?v=$ver#g" "$here/index.html"
sh "$here/tools/stamp.sh" "$here" > /dev/null
rm -rf "$game/engine"
cp -R "$here/engine" "$game/engine"
cp "$here/VERSION" "$game/engine/VERSION"
sed -i "s#\(engine/[A-Za-z.]*\)?v=[0-9.]*#\1?v=$ver#g" "$game/index.html"
sh "$here/tools/stamp.sh" "$game"
echo "doku-engine $ver copied into $game/engine and the ?v= stamps updated"
if command -v node > /dev/null; then node "$here/tools/check-game.js" "$game"; else echo "node not found, so the typo check was skipped"; fi
echo "Now bump the game's own version (build in config.js), run tools/stamp.sh, test it, and commit."
