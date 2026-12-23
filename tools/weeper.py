"""The weeping woman of the game out of her raw takes: blender -b -P tools/weeper.py -- ../art/downloads/weeper public/voices
Every take is trimmed, given a second throat a little lower and out of step, the room of an empty station, and for the screams a breath that is sucked in backwards."""
import aud, glob, json, os, re, sys, wave
import numpy as np
src, out = sys.argv[sys.argv.index("--") + 1:][:2]; SR = 32000; rg = np.random.default_rng(5)
def load(f): s = aud.Sound.file(f); r, _ = s.specs; x = s.data().astype(np.float32); x = x.reshape(len(x), -1).mean(1); n = int(len(x) * SR / r); m = min(len(x) // 2, n // 2); F = np.fft.rfft(x)[: m + 1]; return np.fft.irfft(F, n).astype(np.float32) * (n / len(x))
def trim(x): h = SR // 100; e = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)); on = np.nonzero(e > e.max() * .03)[0]; return x[max(0, on[0] - 2) * h: (on[-1] + 6) * h]
def lower(x, k, w=1600):
    """The same length, `k` times the pitch: grains read slower, laid over each other."""
    hop = w // 4; W = np.hanning(w); n = len(x); y = np.zeros(n + w); c = np.zeros(n + w); i = 0
    while i < n - w:
        a = i; best = a
        if i: # line the grain up with what is there, so it does not flutter
            ref = y[i:i + 400]; best = max(range(max(0, a - 160), min(n - int(w * k) - 2, a + 160), 8), key=lambda q: float(np.dot(ref, np.interp(np.arange(400) * k + q, np.arange(q, q + int(400 * k) + 2), x[q:q + int(400 * k) + 2]))) if q + int(400 * k) + 2 < n else -1e9, default=a)
        g = np.interp(np.arange(w) * k, np.arange(int(w * k) + 2), np.pad(x[best:best + int(w * k) + 2], (0, max(0, int(w * k) + 2 - len(x[best:best + int(w * k) + 2]))))); y[i:i + w] += g * W; c[i:i + w] += W; i += hop
    return (y / np.maximum(c, .3))[:n].astype(np.float32)
def scream(x, secs, top):
    """A shout is a word; a scream is what is left when the word is over. The loudest vowel is held, driven up to `top` times its pitch, and torn: 70 beats a second is what the ear takes for terror."""
    h = SR // 100; e = np.sqrt((x[: len(x) // h * h].reshape(-1, h) ** 2).mean(1)); m = int(np.argmax(np.convolve(e, np.ones(16) / 16, "same"))) * h; g = x[max(0, m - int(.11 * SR)): m + int(.11 * SR)]; n = int(secs * SR); w = 1100; hop = w // 4; W = np.hanning(w); y = np.zeros(n + w); c = np.zeros(n + w); i = 0; jit = np.convolve(rg.normal(size=n // 400 + 40), np.ones(8) / 8, "same") * .05
    while i < n:
        u = i / n; k = (1.35 + (top - 1.35) * min(1, u / .16) - .55 * max(0, (u - .62) / .38) ** 1.4) * (1 + jit[i // 400]) * (1 + .018 * np.sin(i / SR * 2 * np.pi * 6.5)); L = int(w * k) + 2; room_ = max(1, len(g) - L - 420)
        a0 = int((.5 + .45 * np.sin(i / SR * 5)) * max(0, room_ - 330)) if room_ > 340 else 0; best = a0
        if i:
            ref = y[i:i + 380]; t_ = np.arange(380) * k; best = max(range(a0, min(a0 + 330, room_), 3), key=lambda q: float(np.dot(ref, np.interp(t_ + q, np.arange(len(g)), g))), default=a0)
        y[i:i + w] += np.interp(np.arange(w) * k + best, np.arange(len(g)), g) * W; c[i:i + w] += W; i += hop
    y = (y / np.maximum(c, .3))[:n]; t = np.arange(n) / SR; r = 72 + 14 * np.interp(t, np.linspace(0, secs, 24), rg.normal(size=24)); tear = .5 + .5 * np.sin(2 * np.pi * np.cumsum(r) / SR); y = y / np.abs(y).max() * (1 - np.clip((t - .12) / .3, 0, 1) * .62 * tear); y = np.tanh(y * 3.4)
    b = np.fft.rfft(rg.normal(size=n)); hz = np.fft.rfftfreq(n, 1 / SR); b = np.fft.irfft(b * np.exp(-((hz - 4200) / 2200) ** 2), n); b /= np.abs(b).max(); env = np.minimum(1, t / .05) * np.clip((secs - t) / .5, 0, 1) ** .8; return ((y * .8 + b * .3 * (.4 + .6 * tear)) * env).astype(np.float32)
def room(x, secs, bright, wet):
    n = int(SR * secs); t = np.arange(n) / SR; h = rg.normal(size=n) * np.exp(-t * 6.9 / secs); F = np.fft.rfft(h); hz = np.fft.rfftfreq(n, 1 / SR); h = np.fft.irfft(F * np.exp(-(hz / bright) ** 2) * np.clip(hz / 250, 0, 1), n); h /= np.sqrt((h ** 2).sum()); m = len(x) + n; X = np.fft.rfft(x, m) * np.fft.rfft(h, m); return np.pad(x, (0, n)) + np.fft.irfft(X, m) * wet
def cut(x, lo, hi): F = np.fft.rfft(x); hz = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F * np.clip((hz - lo) / 60, 0, 1) * np.exp(-(hz / hi) ** 4), len(x))
idx = json.load(open(os.path.join(out, "voices.json")))
for k in ("weep", "shriek", "wail", "fade", "laugh"): idx[k] = []
for f in sorted(glob.glob(os.path.join(src, "*.mp3"))):
    n = os.path.basename(f)[:-4]; k = re.sub(r"\d", "", n); x = trim(load(f)); x = x / max(1e-6, np.abs(x).max())
    if k == "weep": y = x * .9 + np.roll(lower(x, .74), int(.05 * SR)) * .3; y = room(y, 1.9, 3600, .55); lv = .16
    elif k == "shriek": q = int(n[-1]); v = scream(x, (1.5, 1.9, 1.25, 1.7)[q], (2.5, 2.9, 2.7, 3.2)[q]); y = v * .8 + np.roll(scream(x, len(v) / SR, 2.05), int(.03 * SR)) * .45 + np.interp(np.arange(len(v)) * .5, np.arange(len(v)), v) * .3; y = room(y, 2.1, 6500, .42); r = room(v[: int(.4 * SR)], .5, 5000, 1.0)[::-1][-int(.38 * SR):]; r = r / np.abs(r).max() * np.linspace(0, 1, len(r)) ** 2.2 * .45; y = np.concatenate([r, y / np.abs(y).max()]); lv = .27
    elif k == "wail": o = int(np.argmax(np.abs(x))); v = scream(x, .55, 2.3) * .55; x = np.pad(x, (0, len(v))); x[: len(v)] += v; y = x + np.roll(lower(x, .7), int(.02 * SR)) * .45; y = room(y, 1.5, 5000, .45); lv = .22
    elif k == "fade": v = scream(x, 2.0, 1.9) * np.linspace(1, 0, 2 * SR) ** 1.2 * .8; x = np.concatenate([np.zeros(int(.9 * SR), np.float32), x * .8]); x[: len(v)] += v[: len(x)]; y = x + np.roll(lower(x, .6), int(.04 * SR)) * .6; y = room(y, 3.2, 3200, .9); lv = .2
    else: y = x + np.roll(lower(x, .8), int(.07 * SR)) * .4; y = room(y, 2.0, 3800, .7); lv = .17
    y = cut(y, 120, 11000); h = 480; e = np.sqrt(np.convolve(y ** 2, np.ones(h) / h, "same")); y = y / max(1e-6, np.percentile(e, 85)) * lv; y = np.tanh(y * 1.15) * .9; b = int(.35 * SR); y[-b:] *= np.linspace(1, 0, b) ** 1.5; y[:80] *= np.linspace(0, 1, 80); q = np.nonzero(np.abs(y) > .004)[0]; y = y[: q[-1] + 200]
    t = os.path.join(src, n + ".tmp.wav"); w = wave.open(t, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
    aud.Sound(t).write(os.path.join(out, n + ".mp3"), aud.RATE_44100, aud.CHANNELS_MONO, aud.FORMAT_S16, aud.CONTAINER_MP3, aud.CODEC_MP3, 72000); os.remove(t); idx[k].append(n + ".mp3"); print("V", n, round(len(y) / SR, 2), "s peak", round(float(np.abs(y).max()), 2), "raw", round(len(x) / SR, 2))
json.dump(idx, open(os.path.join(out, "voices.json"), "w"))
