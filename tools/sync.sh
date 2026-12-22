#!/bin/sh
# Copy this checkout's engine/ into a game repo's engine/ folder and record the version.
# Usage: tools/sync.sh path/to/game-repo
# Also updates the ?v= cache stamps on the engine files in the game's index.html.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
game=${1:?usage: tools/sync.sh path/to/game-repo}
[ -f "$game/index.html" ] || { echo "no index.html in $game" >&2; exit 1; }
ver=$(cat "$here/VERSION")
rm -rf "$game/engine"
cp -R "$here/engine" "$game/engine"
cp "$here/VERSION" "$game/engine/VERSION"
echo "window.DOKU_ENGINE_VERSION = '$ver';" > "$game/engine/version.js"
sed -i "s#\(engine/[A-Za-z.]*\)?v=[0-9.]*#\1?v=$ver#g" "$game/index.html"
sh "$here/tools/stamp.sh" "$game"
echo "doku-engine $ver copied into $game/engine and the ?v= stamps updated"
echo "Now test the game, bump its own version (build in config.js), and commit."
