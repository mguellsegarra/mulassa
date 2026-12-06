#!/bin/sh
# Rebuilds the pieces from original.png: re-ink at 4x (kept out of the repo), cut the layers, draw the maça.
# Then bake the atlases with the dev server running: node tools/bake.mjs http://<host>:<port> <playwright dir>
set -e
cd "$(dirname "$0")/.."
TMP=${TMPDIR:-/tmp}/diable-sprites; mkdir -p "$TMP"
PY="uv run -q --python 3.11 --with opencv-python-headless --with numpy --with scipy python"
$PY tools/clean.py original.png "$TMP/clean4x.png"
$PY tools/cut.py "$TMP/clean4x.png" pieces
$PY tools/maca.py "$TMP/clean4x.png" pieces
