#!/bin/sh
# Put the street things from art/export/things into the game, full and light.
T=$(mktemp -d); mkdir $T/b; mkdir -p public/things public/lite/things; python -I -X utf8 tools/lite.py ../art/export/things $T/b 1024 512
node tools/compress.mjs ../art/export/things public/things | tail -1 & node tools/compress.mjs $T/b public/lite/things | tail -1 & wait; rm -r $T
