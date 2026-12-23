#!/bin/sh
# Rebuild public/ and public/lite/ from the full-size exports in art/export. Run from prototype/.
set -e
A=../art/export; T=$(mktemp -d)
for d in cast guns city; do node tools/compress.mjs $A/$d public/$d & done
HEROES="rescue police rider auntie"
mkdir -p "$T/z" "$T/h"; cp $A/cast/*.glb "$T/z"; for h in $HEROES; do mv "$T/z/$h.glb" "$T/h"; done
python -I -X utf8 tools/lite.py "$T/z" "$T/z2" 512 512 fold & python -I -X utf8 tools/lite.py "$T/h" "$T/z2" 1024 512 & python -I -X utf8 tools/lite.py $A/guns "$T/g2" 1024 512 &
wait
node tools/compress.mjs "$T/z2" public/lite/cast & node tools/compress.mjs "$T/g2" public/lite/guns & wait
rm -f public/city/bay_*.glb; rm -r "$T"; du -sm public public/lite
