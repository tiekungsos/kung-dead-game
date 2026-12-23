"""Voices as MP3 (plays everywhere, iPhones included): blender -b -P tools/voices_mp3.py -- <wav dir> <out dir>"""
import aud, glob, json, os, sys
src, out = sys.argv[sys.argv.index("--") + 1:][:2]
for f in glob.glob(os.path.join(src, "*.wav")):
    aud.Sound(f).write(os.path.join(out, os.path.basename(f)[:-3] + "mp3"), aud.RATE_44100, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 64000)
idx = json.load(open(os.path.join(src, "voices.json"))); json.dump({k: [x[:-3] + "mp3" for x in v] for k, v in idx.items()}, open(os.path.join(out, "voices.json"), "w"))
