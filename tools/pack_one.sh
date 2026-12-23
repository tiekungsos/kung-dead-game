#!/bin/sh
# Pack one of the cast for the game, full and light: sh tools/pack_one.sh siren. Run from prototype/.
set -e
T=$(mktemp -d); mkdir -p "$T/a" "$T/b" "$T/c" "$T/d"; cp ../art/export/cast/$1.glb "$T/a"; node tools/compress.mjs "$T/a" "$T/b"; python -I -X utf8 tools/lite.py "$T/a" "$T/c" 512 512 fold; node tools/compress.mjs "$T/c" "$T/d"; cp "$T/b/$1.glb" public/cast/; cp "$T/d/$1.glb" public/lite/cast/; rm -r "$T"
