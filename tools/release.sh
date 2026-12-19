#!/bin/sh
# Cut an engine release: stamp the version, commit and tag.
# Usage: tools/release.sh 1.1.0     (no leading v)
set -e
[ -n "$1" ] || { echo "usage: tools/release.sh X.Y.Z"; exit 1; }
cd "$(dirname "$0")/.."
echo "window.DOKU_ENGINE_VERSION = 'v$1';" > engine/version.js
sed -i "s#engine/doku.css?v=[0-9.]*#engine/doku.css?v=$1#" index.html
git add -A
git commit -m "Release v$1"
git tag -a "v$1" -m "doku-engine v$1"
echo "Tagged v$1. Push with: git push origin main --tags"
