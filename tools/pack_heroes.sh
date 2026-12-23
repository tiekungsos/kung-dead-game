#!/bin/sh
# Put the four survivors from art/export/cast into the game, full and light.
T=$(mktemp -d); mkdir $T/a $T/b; cp ../art/export/cast/rescue.glb ../art/export/cast/police.glb ../art/export/cast/rider.glb ../art/export/cast/auntie.glb $T/a; python -I -X utf8 tools/lite.py $T/a $T/b 1024 512
node tools/compress.mjs $T/a public/cast | tail -1 & node tools/compress.mjs $T/b public/lite/cast | tail -1 & wait; rm -r $T
