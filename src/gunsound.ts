// Recorded gunshots (CC0, The Free Firearm Sound Library) over a street echo; the modelled ones below cover loading and explosions.
// Several takes are rendered per weapon at load, so repeated fire never sounds like one sample.
// `public/shots` replaces a weapon's takes as soon as it has loaded (built by art/tools/make_shots.py).
import type { GunId as AnyGun } from './guns';
/** The flame thrower and the arc gun make their own noise in audio.ts. */
type GunId = Exclude<AnyGun, 'flamer' | 'arc' | 'minigun' | 'saw' | 'crossbow'>;

interface Recipe { blast: number; crack: number; body: number; bodyLen: number; bright: number; sub: number; subHz: number; subLen: number; mech: number[]; metal: number; drive: number; tail: number; gain: number }
const R: Record<'boom' | GunId, Recipe> = {
  // blast = pressure pulse length in ms, crack = supersonic snap, mech = action noises in ms after the shot
  pistol: { blast: 0.55, crack: 0.25, body: 0.8, bodyLen: 0.05, bright: 6200, sub: 0.55, subHz: 92, subLen: 0.07, mech: [22, 48], metal: 0.32, drive: 2.6, tail: 0.5, gain: 0.8 },
  smg: { blast: 0.5, crack: 0.2, body: 0.75, bodyLen: 0.036, bright: 6800, sub: 0.45, subHz: 104, subLen: 0.05, mech: [16, 34], metal: 0.42, drive: 2.4, tail: 0.38, gain: 0.7 },
  rifle: { blast: 0.8, crack: 0.75, body: 1, bodyLen: 0.062, bright: 7600, sub: 0.75, subHz: 78, subLen: 0.09, mech: [24, 52], metal: 0.36, drive: 3.4, tail: 0.75, gain: 0.92 },
  shotgun: { blast: 1.9, crack: 0.15, body: 1.15, bodyLen: 0.125, bright: 4300, sub: 1.15, subHz: 58, subLen: 0.17, mech: [], metal: 0, drive: 3.8, tail: 1, gain: 1.05 },
  lmg: { blast: 1.05, crack: 0.7, body: 1.05, bodyLen: 0.07, bright: 6300, sub: 0.95, subHz: 68, subLen: 0.1, mech: [20, 44, 61], metal: 0.55, drive: 3.7, tail: 0.85, gain: 0.98 },
  ak: { blast: 0.95, crack: 0.65, body: 1.1, bodyLen: 0.072, bright: 6400, sub: 0.9, subHz: 70, subLen: 0.1, mech: [28, 62], metal: 0.5, drive: 3.6, tail: 0.85, gain: 0.96 },
  revolver: { blast: 0.9, crack: 0.45, body: 1, bodyLen: 0.075, bright: 6000, sub: 0.85, subHz: 76, subLen: 0.1, mech: [], metal: 0, drive: 3.3, tail: 0.8, gain: 1 },
  sniper: { blast: 1.5, crack: 0.95, body: 1.2, bodyLen: 0.1, bright: 7000, sub: 1.15, subHz: 60, subLen: 0.16, mech: [], metal: 0, drive: 3.9, tail: 1.3, gain: 1.1 },
  double: { blast: 2.2, crack: 0.12, body: 1.25, bodyLen: 0.15, bright: 3900, sub: 1.3, subHz: 52, subLen: 0.2, mech: [], metal: 0, drive: 4, tail: 1.1, gain: 1.12 },
  launcher: { blast: 3.4, crack: 0, body: 0.5, bodyLen: 0.09, bright: 1500, sub: 1.25, subHz: 74, subLen: 0.16, mech: [95], metal: 0.45, drive: 1.9, tail: 0.35, gain: 0.95 },
  boom: { blast: 6.5, crack: 0.1, body: 1.4, bodyLen: 0.42, bright: 2600, sub: 1.7, subHz: 42, subLen: 0.5, mech: [], metal: 0, drive: 4.2, tail: 1.5, gain: 1.15 },
};
const TAKES = 5;
/** Real shots are one tall spike; pushing them into the soft clipper brings up the body, as a mastered recording would. */
const PUSH: Partial<Record<GunId | 'boom', number>> = { pistol: 2.1, smg: 1.9, rifle: 2.3, shotgun: 3.6, lmg: 2.4, ak: 2.4, revolver: 2.5, sniper: 2.9, double: 3.7 };

function render(sr: number, r: Recipe) {
  const v = () => 1 + (Math.random() - 0.5) * 0.16, dur = Math.max(0.2, r.bodyLen * 5 + r.subLen * 2 + (r.mech.length ? r.mech[r.mech.length - 1] / 1000 + 0.09 : 0)), n = Math.ceil(dur * sr), x = new Float32Array(n);
  const T = (r.blast / 1000) * v(), ground = 0.0032 * v(), k = Math.ceil(T * 9 * sr);
  // Blast wave: instant overpressure, exponential fall through a negative phase; the ground sends a duller copy.
  for (const [at, g] of [[0, 1], [ground, -0.55], [ground * 2.7, 0.3]] as const) { const o = Math.floor(at * sr); for (let i = 0; i < k && o + i < n; i++) { const t = i / sr / T; x[o + i] += 1.5 * g * (1 - t) * Math.exp(-t * 0.95); } }
  if (r.crack) { const o = Math.floor(0.0006 * sr), w = Math.max(6, Math.floor(0.00024 * sr)); for (let i = 0; i < w * 2; i++) x[o + i] += r.crack * 1.6 * (1 - i / w); }
  // Escaping gas: noise whose brightness collapses within a few hundredths of a second, with random crackle.
  let lp = 0, lp2 = 0, hp = 0, puff = 1; const len = r.bodyLen * v(), top = r.bright * v();
  for (let i = 0; i < n; i++) {
    const t = i / sr, e = Math.exp(-t / len) * (1 - Math.exp(-t / 0.00035)); if (e < 1e-4 && t > 0.01) break; const fc = 170 + top * Math.exp(-t / (len * 0.55)), a = 1 - Math.exp((-2 * Math.PI * fc) / sr);
    if (Math.random() < 260 / sr) puff = 0.45 + Math.random() * 1.1; lp += a * (Math.random() * 2 - 1 - lp); lp2 += a * (lp - lp2); hp += 0.012 * (lp2 - hp); x[i] += (lp2 - hp) * e * puff * r.body * 3.1;
  }
  // Chest thump: a falling sine.
  let ph = 0; const f0 = r.subHz * v(); for (let i = 0; i < n; i++) { const t = i / sr; ph += (2 * Math.PI * f0 * (0.55 + 1.5 * Math.exp(-t / 0.018))) / sr; x[i] += Math.sin(ph) * Math.exp(-t / r.subLen) * (1 - Math.exp(-t / 0.0018)) * r.sub * 0.85; }
  for (let i = 0; i < n; i++) { // saturate for weight, then shape again so the crack stays the loudest moment and the body gets out of the way
    const t = i / sr; x[i] = (Math.tanh(x[i] * r.drive) / Math.tanh(r.drive)) * (0.5 + 0.5 * Math.exp(-t / 0.007)) * Math.exp(-Math.max(0, t - 0.012) / (r.bodyLen * 1.25 + r.subLen * 0.25)); }
  // Bolt and carrier: short ringing metal modes under a click.
  for (const ms of r.mech) { const o = Math.floor((ms / 1000) * v() * sr); for (const [f, q, g] of [[1750, 0.012, 0.6], [2900, 0.016, 0.8], [4650, 0.011, 0.7], [7100, 0.007, 0.5]]) { const w = 2 * Math.PI * f * v(), p = Math.random() * 6; for (let i = 0; o + i < n && i < sr * 0.08; i++) x[o + i] += Math.sin((w * i) / sr + p) * Math.exp(-i / sr / q) * g * r.metal * 0.28; } for (let i = 0; o + i < n && i < sr * 0.004; i++) x[o + i] += (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.0012)) * r.metal * 0.5; }
  const fade = Math.floor(sr * 0.01); for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade; return x;
}

/** Echo of a wet concrete street: slaps off both rows of shophouses, then a darkening wash. */
function street(ctx: BaseAudioContext) {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.4), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, a = 1 - Math.exp((-2 * Math.PI * (350 + 4200 * Math.exp(-t / 0.28))) / sr); lp += a * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.exp(-t / 0.42) * (1 - Math.exp(-t / 0.05)) * 0.2; }
    for (const [ms, g] of [[31, 0.5], [44, 0.62], [71, 0.36], [96, 0.42], [139, 0.3], [188, 0.24], [262, 0.2], [371, 0.14], [520, 0.09]]) { const o = Math.floor(((ms + (c ? 5.5 : 0) + Math.random() * 3) / 1000) * sr); let y = 0; const w = Math.floor(sr * (0.002 + ms * 0.00002)); for (let i = 0; i < w * 5 && o + i < n; i++) { y += 0.25 * (Math.random() * 2 - 1 - y); d[o + i] += y * Math.exp(-i / w) * g * (c === (ms % 2 | 0) ? 1 : 0.6); } }
  }
  return b;
}

export class GunSound {
  static buffers(ctx: BaseAudioContext) {
    const dry = new Map<string, AudioBuffer[]>();
    for (const id of Object.keys(R)) dry.set(id, Array.from({ length: TAKES }, () => { const x = render(ctx.sampleRate, R[id as GunId]), b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); return b; }));
    return dry;
  }
  private last = new Map<string, number>(); private real = new Set<string>(); private send: GainNode; private out: GainNode;
  constructor(private ctx: AudioContext, to: AudioNode, private duck: AudioParam, private dry = GunSound.buffers(ctx)) {
    this.out = ctx.createGain(); const clip = ctx.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6; curve[i] = Math.tanh(x * 1.15); } clip.curve = curve; clip.oversample = '2x'; this.out.connect(clip).connect(to);
    const echo = ctx.createConvolver(); echo.buffer = street(ctx); this.send = ctx.createGain(); this.send.connect(echo).connect(clip);
    void this.record();
  }
  private async record() {
    const decode = async (path: string) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(path);
      return this.ctx.decodeAudioData(await response.arrayBuffer());
    };
    // Fetch each take independently so a missing asset never disables another weapon.
    const add = async (id: string, path: string) => {
      try {
        const take = await decode(path);
        if (!this.real.has(id)) {
          this.dry.set(id, []);
          this.real.add(id);
        }
        this.dry.get(id)!.push(take);
      } catch { /* Keep the other takes or the modelled fallback. */ }
    };
    for (const id of [...Object.keys(R), 'minigun']) {
      void add(id, `sfx/${id === 'pistol' ? 'gun' : id}.mp3`);
    }
    try {
      const all = await (await fetch('shots/shots.json')).json() as Record<string, string[]>;
      for (const [id, files] of Object.entries(all)) {
        for (const file of files) void add(id, 'shots/' + file);
      }
    } catch (e) { console.warn('Standard gunshot bank unavailable', e); }
  }
  /** Reflections off real geometry, a push of low end you feel, and the action cycling. */
  private around(id: GunId | 'boom', buf: AudioBuffer, vol: number, t: number, r: Recipe) {
    const c = this.ctx; for (const w of this.walls) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = buf; s.playbackRate.value = 0.985; f.type = 'lowpass'; f.frequency.value = 900 + 5200 / (1 + w.d * 0.16); g.gain.value = (vol * 0.5 * Math.min(1.3, 0.7 + r.tail * 0.5)) / (1 + w.d * 0.16); p.pan.value = w.pan; s.connect(f).connect(g).connect(p).connect(this.out); s.start(t + (w.d * 2) / 343); }
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(r.subHz * 1.25, t); o.frequency.exponentialRampToValueAtTime(r.subHz * 0.5, t + 0.12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.34 * r.sub, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + r.subLen * 2.2); o.connect(g).connect(this.out); o.start(t); o.stop(t + r.subLen * 2.3);
  }
  /** One extra layer from another weapon's recording, slowed for size. */
  private layer(id: GunId, rate: number, vol: number, cut: number, to: AudioNode) { const l = this.dry.get(id)!, s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = rate; g.gain.value = vol; f.type = 'lowpass'; f.frequency.value = cut; s.connect(f).connect(g).connect(to); s.start(); }
  /** Walls around the shooter: distance in metres and pan. Each one answers after the sound has gone there and back. */
  walls: { d: number; pan: number }[] = []; open = 1;
  play(weapon: GunId | 'boom' | 'minigun', vol = 1, pan = 0, far = 0) {
    const id = weapon === 'minigun' ? 'lmg' : weapon;
    const bank = this.real.has(weapon) ? weapon : id;
    const c = this.ctx, t = c.currentTime, takes = this.dry.get(bank)!, r = R[id]; let k = Math.floor(Math.random() * takes.length); if (k === this.last.get(bank)) k = (k + 1) % takes.length; this.last.set(bank, k);
    const s = c.createBufferSource(); s.buffer = takes[k]; s.playbackRate.value = 0.97 + Math.random() * 0.06; const g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000 * Math.exp(-far * 2.6) + 400; g.gain.value = r.gain * vol * (0.94 + Math.random() * 0.12); p.pan.value = pan + (Math.random() - 0.5) * 0.06;
    const real = this.real.has(bank);
    if (real) { const low = c.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 130; low.gain.value = id === 'shotgun' || id === 'lmg' ? 9 : 6; s.connect(low).connect(f); } else s.connect(f); f.connect(g); g.connect(p).connect(this.out); const e = c.createGain(); e.gain.value = r.tail * (1 + far * 0.8) * (real ? 0.55 : 1); e.gain.value *= 0.35 + 0.65 * this.open; g.connect(e).connect(this.send); const wait = far * 45 / 343; s.start(t + wait); if (real) g.gain.value *= PUSH[id] ?? 1;
    if (!far) this.around(id, takes[k], g.gain.value, t, r);
    if (id === 'boom' && this.real.has('shotgun')) { this.layer('shotgun', 0.42, 1.1, 2600, g); this.layer('lmg', 0.55, 0.7, 3800, g); } else if (id === 'launcher' && this.real.has('shotgun')) this.layer('shotgun', 0.62, 0.6, 1500, g);
    // Everything else drops for a moment, as ears do.
    this.duck.cancelScheduledValues(t); this.duck.setValueAtTime(0.42, t); this.duck.linearRampToValueAtTime(1, t + 0.32);
  }
}
