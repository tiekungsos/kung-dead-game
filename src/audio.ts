// Gunshots are recordings (see gunsound.ts). Zombie voices are recordings too (public/voices, built by art/tools/make_voices.py). Handling, footsteps and impacts are built in foley.ts.
import type { Vector3 } from 'three';
import { GunSound } from './gunsound';
import { Score, type Mood } from './score';
import { KINDS, type Kind } from './horde';
import type { GunId } from './guns';
import { FOLEY, voice, type Cry } from './foley';

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode; private noise!: AudioBuffer; private master!: GainNode; guns!: GunSound; private takes = new Map<string, AudioBuffer[]>(); private ears!: BiquadFilterNode;
  private ear = { x: 0, z: 0, yaw: 0 };
  private voices = 0; score: Score | null = null; private tune = 0.8; private engine: { o: OscillatorNode[]; n: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode; kind: string } | null = null; private nextOdd = 6;

  private bed: { g: GainNode; f: BiquadFilterNode; city: GainNode; indoor: GainNode; recorded: boolean } | null = null;
  /** Keep rain intensity and indoor shelter independent of asset load order. */
  rain(k: number, inside: boolean) {
    if (!this.bed || !this.ctx) return;
    const t = this.ctx.currentTime, { g, f, city, indoor, recorded } = this.bed;
    g.gain.setTargetAtTime((recorded ? 0.18 : 0.045) * Math.min(1, k * 1.3) * (inside ? 0.6 : 1), t, 0.8);
    f.frequency.setTargetAtTime(inside ? 900 : recorded ? 10500 : 1700 + 1200 * k, t, 0.8);
    indoor.gain.setTargetAtTime(inside ? 0.1 : 0, t, 0.55);
    city.gain.setTargetAtTime(inside ? 0.035 : 0.085, t, 0.8);
  }
  private street(c: AudioContext) {
    const g = c.createGain(), city = c.createGain(), indoor = c.createGain(), f = c.createBiquadFilter();
    g.gain.value = city.gain.value = indoor.gain.value = 0;
    f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.4;
    f.connect(g).connect(this.out); city.connect(this.out); indoor.connect(this.out);
    const bed = { g, city, indoor, f, recorded: false };
    this.bed = bed;
    const loop = (buffer: AudioBuffer, to: AudioNode) => {
      const source = c.createBufferSource();
      source.buffer = buffer; source.loop = true; source.connect(to); source.start();
    };
    void this.fetch('sfx/indoor.mp3').then(b => { if (b) loop(b, indoor); });
    void this.fetch('sfx/city.mp3').then(b => { if (b) loop(b, city); });
    void this.fetch('sfx/rain.mp3').then(b => {
      if (b) { bed.recorded = true; f.type = 'lowpass'; }
      loop(b ?? this.noise, f);
    });
  }
  private bank?: Map<string, AudioBuffer[]>;
  preload() {
    if (this.ctx || this.bank || typeof OfflineAudioContext === 'undefined') return;
    const c = new OfflineAudioContext(1, 1, 48000);
    const bank = GunSound.buffers(c);
    this.prepare(c);
    this.bank = bank;
  }
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    const comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = 1; this.master = c.createGain(); this.master.gain.value = 0.6; this.ears = c.createBiquadFilter(); this.ears.type = 'lowpass'; this.ears.frequency.value = 20000; this.out.connect(comp).connect(this.master).connect(this.ears).connect(c.destination); if (!this.bank) this.prepare(c); this.guns = new GunSound(c, this.master, this.out.gain, this.bank); this.bank = undefined; this.score = new Score(c, this.ears, this.tune); setTimeout(() => this.room(), 1500); // the echo is made before anybody speaks, not while they do
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.street(c);
    // Bound the download and decode queue on mobile. Each effect has a local fallback.
    const queue = [
      'zombie', 'boss', 'ghost', 'combat', 'thunder', 'jump', 'land', 'med', 'hurt',
      'boot', 'wade', 'gear', 'magin', 'boltback', 'metal', 'wood', 'rubble', 'shatter',
      'fire', 'arc', 'crossbow', 'saw', 'flamer', ...KINDS.filter(k => k !== 'drowned' && k !== 'swimmer'),
    ];
    const load = async () => {
      for (let key; (key = queue.shift());) {
        const buffer = await this.fetch(`sfx/${key}.mp3`);
        if (!buffer) continue;
        const takes = this.takes.get(key);
        if (takes) takes.push(buffer);
        else this.takes.set(key, [buffer]);
      }
    };
    for (let i = 0; i < 4; i++) void load();
    // Low drone
    for (const hz of [38.9, 39.1]) { // the note the music stands on
      const o = c.createOscillator(); o.frequency.value = hz; const q = c.createGain(); q.gain.value = 0.018; o.connect(q).connect(this.out); o.start(); }
  }
  private prepare(c: BaseAudioContext) {
    const add = (k: string, x: Float32Array, sr: number) => { const b = c.createBuffer(1, x.length, sr); b.copyToChannel(x as Float32Array<ArrayBuffer>, 0); (this.takes.get(k) ?? this.takes.set(k, []).get(k)!).push(b); };
    for (const k in FOLEY) for (let i = 0; i < (['flesh', 'boot', 'wade', 'stone', 'gear', 'ric', 'sheet', 'brass'].includes(k) ? 5 : ['wood', 'tub', 'brick', 'steel', 'shatter'].includes(k) ? 3 : 2); i++) add(k, FOLEY[k](c.sampleRate), c.sampleRate);
    void this.voicesFrom(c).catch(() => { // no recordings: fall back to the modelled throat
    const jobs: [Cry, boolean][] = []; for (const h of [false]) for (const [k, n] of [['groan', 5], ['rage', 4], ['death', 3], ['pain', 3]] as const) for (let i = 0; i < n; i++) jobs.push([k, h]); const next = () => { const j = jobs.shift(); if (!j) return; add(j[0], voice(22050, j[0], j[1]), 22050); setTimeout(next, 8); }; next(); });
  }
  private async voicesFrom(c: BaseAudioContext) { const all = (await (await fetch('voices/voices.json')).json()) as Record<string, string[]>; for (const [k, files] of Object.entries(all)) this.takes.set(k, await Promise.all(files.map(async (f) => c.decodeAudioData(await (await fetch('voices/' + f)).arrayBuffer())))); }
  private lastTake = new Map<string, number>();
  private sample(k: string, p: Vector3 | null, vol: number, range = 14, rate = 1, dull = 0, delay = 0) {
    const takes = this.takes.get(k);
    if (!takes?.length || !(rate > 0 && rate < 50)) return;
    const n = this.at(p, vol, range);
    if (!n) return;
    const c = this.ctx!, s = c.createBufferSource();
    // Draw uniformly from the other takes, including while fallback voices load.
    const last = this.lastTake.get(k);
    const skip = last !== undefined && last < takes.length && takes.length > 1;
    let i = Math.floor(Math.random() * (takes.length - Number(skip)));
    if (skip && i >= last) i++;
    this.lastTake.set(k, i);
    s.buffer = takes[i];
    s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);

    const dx = p ? p.x - this.ear.x : 0, dz = p ? p.z - this.ear.z : 0;
    const d = Math.hypot(dx, dz);
    // Facing is -Z at zero yaw. Soften high frequencies behind the listener.
    const rear = d > 0.5 ? Math.max(0, (dx * Math.sin(this.ear.yaw) + dz * Math.cos(this.ear.yaw)) / d) : 0;
    if (d > 4 || dull || rear > 0) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      const distanceCut = d > 4 ? 14000 / (1 + d * 0.12) : c.sampleRate / 2;
      f.frequency.value = Math.min(dull || Infinity, distanceCut, c.sampleRate / 2 / (1 + 3 * rear));
      f.Q.value = -3;
      s.connect(f).connect(n);
    } else s.connect(n);
    // Local actions stay immediate. Limit latency for distant combat cues.
    s.start(c.currentTime + delay + Math.min(d / 343, 0.15));
    this.voices++;
    s.onended = () => this.voices--;
  }
  private nextFire = 0;
  /** Fire snapping, at `d` metres. */
  crackle(d: number) {
    if (!this.ctx || d > 16) return;
    if (this.takes.has('fire')) {
      if (this.ctx.currentTime >= this.nextFire) {
        this.sample('fire', null, 0.32 / (1 + (d / 5) ** 2));
        this.nextFire = this.ctx.currentTime + 1.2;
      }
      return;
    } const n = this.at(null, 0.16 / (1 + (d / 5) ** 2)); if (n) { this.burst(n, 'bandpass', 1400 + Math.random() * 3000, 700, 0.02 + Math.random() * 0.04, 1); if (Math.random() < 0.3) this.burst(n, 'lowpass', 420, 160, 0.4, 0.7); } }
  /** The mains failing: a relay slams, the hum winds down. */
  powerDown() { const n = this.at(null, 0.5); if (!n) return; this.burst(n, 'lowpass', 900, 70, 0.35, 1); this.tone(n, 'sine', 50, 21, 2.2, 0.5); this.tone(n, 'sawtooth', 100, 30, 1.4, 0.12); }
  powerUp() { const n = this.at(null, 0.3); if (!n) return; for (let i = 0; i < 5; i++) this.burst(n, 'highpass', 5200, 3000, 0.03, 0.5, i * 0.09 + Math.random() * 0.05); this.tone(n, 'square', 100, 100, 0.5, 0.06); }
  /** Something behind you: a short breath, close. */
  breath(p: Vector3) { const n = this.at(p, 0.55, 7); if (!n) return; this.burst(n, 'bandpass', 520, 1500, 0.5, 0.7); this.burst(n, 'bandpass', 1300, 380, 0.9, 0.6, 0.55); }
  foley(k: string, vol = 0.5) { this.sample(k, null, vol); }
  walls(w: { d: number; pan: number }[], open: number) { if (this.guns) { this.guns.walls = w; this.guns.open = open; } }
  /** A blast close by: hearing drops out and comes back. */
  daze(k: number) { if (!this.ctx) return; const t = this.ctx.currentTime, f = this.ears.frequency; f.cancelScheduledValues(t); f.setValueAtTime(700 + 5000 * (1 - k), t); f.exponentialRampToValueAtTime(20000, t + 1 + 2.4 * k); const n = this.at(null, 0.03 * k); if (n) this.tone(n, 'sine', 5200, 5150, 2.2 * k + 0.3, 1); }
  bodyfall(p: Vector3, wet: boolean, v: number) { if (wet) { this.sample('wade', p, Math.min(1, v * 0.3), 16, 0.8); this.splash(p, 0.25); } else this.sample('bodyfall', p, Math.min(1, v * 0.25), 14); }
  /** `pitch` belongs to the zombie: every body keeps its own throat. */
  cry(p: Vector3, k: Cry, pitch: number) {
    if (k === 'rage' && this.takes.has('zombie') && Math.random() < 0.35) {
      this.sample('zombie', p, 0.95, 15, pitch);
      return;
    }
    this.sample(k, p, k === 'groan' ? 0.75 : k === 'rage' ? 0.95 : 0.8, k === 'groan' ? 10 : 15, pitch); }
  mute(v: boolean) { if (this.ctx) this.master.gain.value = v ? 0 : 0.6; this.score?.sleep(v); if (v) this.motor(null, 0); }
  music(m: Mood) { this.score?.set(m); this.score?.step(); }
  set tuneVolume(v: number) { this.tune = v; if (this.score) this.score.volume = v; }
  /** An engine that keeps running while it is held: the chainsaw's two-stroke or the minigun's motor. `k` is throttle, 0 to 1. */
  motor(kind: 'saw' | 'spin' | null, k: number) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (this.engine && this.engine.kind !== kind) { const e = this.engine; e.g.gain.setTargetAtTime(0, t, 0.08); for (const o of [...e.o, e.n]) o.stop(t + 0.5); this.engine = null; } if (!kind) return;
    if (!this.engine) { const g = c.createGain(), f = c.createBiquadFilter(), n = c.createBufferSource(), sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 3.5); sh.curve = cv; g.gain.value = 0; f.type = kind === 'saw' ? 'lowpass' : 'bandpass'; f.Q.value = 1.2; const saw = kind === 'saw' && this.takes.get('saw')?.[0];
    n.buffer = saw || this.noise; n.loop = true;
    const ng = c.createGain(); ng.gain.value = kind === 'saw' ? 0.35 : 0.5; n.connect(ng).connect(sh); const o = (kind === 'saw' ? ['sawtooth', 'square', 'sawtooth'] : ['triangle', 'sawtooth']).map((w, i) => { const q = c.createOscillator(); q.type = w as OscillatorType; const m = c.createGain(); m.gain.value = 0.5 / (i + 1); q.connect(m).connect(sh); q.start(); return q; }); sh.connect(f).connect(g).connect(this.out); n.start(); this.engine = { o, n, f, g, kind }; }
    const e = this.engine, wob = 1 + (Math.random() - 0.5) * (kind === 'saw' ? 0.09 : 0.01), hz = (kind === 'saw' ? 34 + 92 * k : 60 + 420 * k) * wob; if (kind === 'saw') e.n.playbackRate.setTargetAtTime(0.72 + k * 0.4, t, 0.04); e.o.forEach((o, i) => o.frequency.setTargetAtTime(hz * [1, 0.5, 2.02][i], t, 0.03)); e.f.frequency.setTargetAtTime(kind === 'saw' ? 700 + 3000 * k : 500 + 1500 * k, t, 0.05); e.g.gain.setTargetAtTime(kind === 'saw' ? 0.07 + 0.2 * k : 0.13 * k, t, 0.05);
  }
  /** Every throat at once: a low hum while they stand frozen, then the scream that lets them go. */
  chorus(ps: Vector3[], loud: boolean) { ps.slice(0, 7).forEach((p, i) => setTimeout(() => this.sample(loud ? 'rage' : 'groan', p, loud ? 1.3 : 0.9, 30, loud ? 0.8 + i * 0.12 : 0.34 + i * 0.035), i * (loud ? 45 : 260))); const n = this.at(null, loud ? 0.5 : 0.32); if (!n) return; if (loud) { for (const f of [311, 330, 466, 494, 1244]) this.tone(n, 'sawtooth', f * 0.7, f * 1.06, 1.5, 0.11); this.burst(n, 'bandpass', 900, 4200, 1.1, 0.5); this.tone(n, 'sine', 52, 30, 1.6, 0.9); } else for (const f of [58, 61.5, 87, 92.3, 1310]) this.tone(n, 'triangle', f, f * 1.03, 4.6, f > 1000 ? 0.03 : 0.42); }
  /** Rotor blades somewhere above, then the drop. */
  chopper() { const n = this.at(null, 0.5); if (n) for (let i = 0; i < 34; i++) { const q = Math.sin((i / 34) * Math.PI); this.burst(n, 'lowpass', 240, 60, 0.09, 0.7 * q, i * 0.105); } }
  /** The building and the city, now and then: a drip, bending steel, a siren that nobody answers, wind. */
  odd(dt: number, inside: boolean) {
    if (!this.ctx || (this.nextOdd -= dt) > 0) return; this.nextOdd = 1.6 + Math.random() * 5; const pan = this.ctx.createStereoPanner(), g = this.ctx.createGain(); pan.pan.value = Math.random() * 1.6 - 0.8; g.gain.value = 1; g.connect(pan).connect(this.out); const r = Math.random();
    if (r < (inside ? 0.55 : 0.2)) { const f = 900 + Math.random() * 1400, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) this.tone(g, 'sine', f * (1 + i * 0.1), f * 1.9, 0.07, 0.07 / (1 + e * 1.6), i * 0.5 + e * 0.13); }
    else if (r < 0.68) { const f = 70 + Math.random() * 90, l = 1 + Math.random() * 1.6; this.tone(g, 'sawtooth', f, f * (0.7 + Math.random() * 0.7), l, 0.025); this.tone(g, 'triangle', f * 4.7, f * 3.9, l * 0.9, 0.022, 0.1); this.tone(g, 'triangle', f * 6.1, f * 6.9, l * 0.7, 0.014, 0.3); }
    else if (r < 0.76 && !inside) for (let i = 0; i < 5; i++) { this.tone(g, 'sine', 520, 820, 0.9, 0.018, i * 1.8); this.tone(g, 'sine', 820, 520, 0.9, 0.018, i * 1.8 + 0.9); }
    else if (r < 0.88) { this.burst(g, 'bandpass', 260 + Math.random() * 200, 480, 2.4, 0.09); this.burst(g, 'bandpass', 500, 220, 2.6, 0.08, 1.9); }
    else { this.tone(g, 'sine', 48, 27, 0.9, 0.3); this.burst(g, 'lowpass', 190, 50, 1.1, 0.24); }
  }
  listen(p: Vector3, yaw: number) { this.ear = { x: p.x, z: p.z, yaw }; }

  /** Output node placed in the world: volume by distance, pan by direction. */
  private at(p: Vector3 | null, vol: number, range = 14): AudioNode | null {
    if (!this.ctx || this.voices > 28) return null;
    const g = this.ctx.createGain(), pan = this.ctx.createStereoPanner(); let v = vol;
    if (p) { if (!Number.isFinite(p.x + p.z + this.ear.x + this.ear.z + this.ear.yaw)) return null;
      const dx = p.x - this.ear.x, dz = p.z - this.ear.z, d = Math.hypot(dx, dz); v *= 1 / (1 + (d / range) ** 2 * 4);
      if (d > 0.5) pan.pan.value = ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d) * 0.8;
    }
    if (!(v >= 0.004 && v < 1e3)) return null; // also when it is no number at all
    g.gain.value = v; g.connect(pan).connect(this.out); return g;
  }
  private burst(to: AudioNode, type: BiquadFilterType, f0: number, f1: number, len: number, vol: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + len); this.voices++; s.onended = () => this.voices--;
  }
  private tone(to: AudioNode, type: OscillatorType, f0: number, f1: number, len: number, vol: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len); this.voices++; o.onended = () => this.voices--;
  }

  shot(id: GunId) {
    if (!this.ctx) return;
    if ((id === 'arc' || id === 'flamer' || id === 'crossbow') && this.takes.has(id)) {
      this.sample(id, null, id === 'flamer' ? 0.32 : 0.95);
      return;
    }
    if (id === 'flamer') { const n = this.at(null, 0.42); if (n) { this.burst(n, 'bandpass', 900 + Math.random() * 500, 420, 0.13, 0.7); this.burst(n, 'lowpass', 260, 120, 0.16, 0.8); } return; } if (id === 'arc') { const n = this.at(null, 0.8); if (n) { this.burst(n, 'highpass', 6500, 1800, 0.22, 1); for (let i = 0; i < 5; i++) this.tone(n, 'square', 160 + Math.random() * 240, 60, 0.07, 0.3, i * 0.035); this.tone(n, 'sine', 90, 34, 0.5, 0.7); } return; } if (id === 'saw') return; if (id === 'crossbow') { this.sample('twang', null, 0.8); return; } this.guns.play(id); }
  /** Somebody else's rifle. */
  shotAt(p: Vector3, id: GunId = 'rifle') {
    if (!this.ctx) return;
    if (id === 'arc' || id === 'flamer' || id === 'saw' || id === 'crossbow') {
      this.sample(id === 'crossbow' && !this.takes.has(id) ? 'twang' : id, p, id === 'flamer' || id === 'saw' ? 0.2 : 0.6, 16);
      return;
    }
     const dx = p.x - this.ear.x, dz = p.z - this.ear.z, d = Math.hypot(dx, dz) || 1; this.guns.play(id, 0.55 / (1 + (d / 14) ** 1.5), ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d) * 0.7, Math.min(1, d / 40)); }
  /** Air parted by something heavy, and what it does when it lands. */
  whoosh(heavy: number) { const n = this.at(null, 0.4 + heavy * 0.25); if (n) this.burst(n, 'bandpass', 420 + 500 * (1 - heavy), 1500 - 700 * heavy, 0.2 + heavy * 0.1, 0.8, 0.05); }
  thwack(p: Vector3, blade: boolean) { this.sample(this.takes.has('combat') ? 'combat' : 'flesh', p, 1, 10); this.sample('gore', p, blade ? 0.7 : 0.45, 10); const n = this.at(p, 0.9, 9); if (n) { this.tone(n, 'sine', blade ? 130 : 95, 45, 0.12, 0.9); this.burst(n, blade ? 'highpass' : 'lowpass', blade ? 3600 : 900, blade ? 1500 : 160, 0.07, 0.6); } }
  clang(p: Vector3) { this.sample('steel', p, 0.6, 11); }
  glass(p: Vector3) { this.sample('shatter', p, 0.9, 18); }
  pickup(k: 'ammo' | 'med' | 'arm') { this.sample(k === 'ammo' ? 'magin' : k === 'med' ? (this.takes.has('med') ? 'med' : 'cloth') : 'gear', null, 0.8); if (k === 'med') this.sample('gear', null, 0.4); }
  casing(p: Vector3, wet: boolean, shell: boolean) { const n = this.at(p, wet ? 0.05 : 0.1, 6); if (!n) return; if (wet) { this.burst(n, 'bandpass', 1500, 900, 0.05, 1); return; } this.sample(shell ? 'hull' : 'brass', p, 0.3, 7); }
  /** What a round does to what it hits; at a flat angle it may sing off into the night. */
  impact(p: Vector3, on: string, flat = 0) { this.sample(on === 'metal' && this.takes.has('metal') ? 'metal' : on === 'metal' ? (Math.random() < 0.6 ? 'sheet' : 'steel') : on === 'wood' ? 'wood' : on === 'brick' ? 'brick' : on === 'glass' ? 'shatter' : 'stone', p, on === 'metal' ? 0.62 : 0.6, 14); if (on !== 'wood' && on !== 'glass' && Math.random() < 0.05 + flat * 0.4) this.sample('ric', p, 0.5, 20, 0.85 + Math.random() * 0.4); }
  break(p: Vector3, how: 'glass' | 'wood' | 'plastic' | 'foam' | 'metal' | 'wall') { if (how === 'wall') { this.sample('rubble', p, 1.5, 26); this.sample('brick', p, 1, 20, 0.7); } else if (how === 'glass') this.sample('shatter', p, 0.95, 18); else if (how === 'wood') { this.sample('wood', p, 1, 15, 0.8); this.sample('wood', p, 0.6, 15, 1.4); } else if (how === 'metal') this.sample('sheet', p, 0.8, 15, 0.8); else if (how === 'foam') { this.sample('foam', p, 0.9, 12); this.sample('foam', p, 0.6, 12, 1.4); } else { this.sample('tub', p, 0.95, 14, 0.9); this.sample('wood', p, 0.45, 12, 1.7); } }
  /** Somebody crying, round a corner, who has been under water for a week. */
  /** The weeping woman: recorded crying, her scream, what she does when she is hurt, when she goes, and the laugh. */
  weep(p: Vector3, vol = 1) { this.sample('weep', p, 1.15 * vol, 26); }
  apparition(p: Vector3) { this.sample(this.takes.has('ghost') ? 'ghost' : 'wail', p, 0.8, 28); }
  shriek(p: Vector3) { this.sample(this.takes.has('siren') ? 'siren' : 'shriek', p, 1.55, 44); }
  wail(p: Vector3) { this.sample('wail', p, 1.1, 24); }
  fade(p: Vector3) { this.sample('fade', p, 1.4, 34); }
  giggle(p: Vector3) { this.sample('laugh', p, 1.1, 20); }
  sob(p: Vector3) { if (this.takes.has('weep')) { this.weep(p); return; } const n = this.at(p, 0.8, 20); if (!n) return; const f = 520 + Math.random() * 60; for (let i = 0; i < 4; i++) { const t = i * 0.34 + Math.random() * 0.05, k = 1 - i * 0.12; this.tone(n, 'triangle', f * (1.16 - i * 0.05) * k, f * 0.82 * k, 0.26, 0.3, t); this.tone(n, 'sine', f * 2.02 * k, f * 1.6 * k, 0.22, 0.09, t); this.burst(n, 'bandpass', 1900, 1100, 0.16, 0.16, t); } this.burst(n, 'bandpass', 900, 2400, 0.42, 0.22, 1.5); }
  gurgle(p: Vector3) { this.sample('gore', p, 0.5, 14, 0.62); this.cry(p, 'pain', 0.7); }
  /** A pea whistle, blown by somebody who means it. */
  whistle(p: Vector3) { const n = this.at(p, 0.55, 30); if (!n) return; const c = this.ctx!; for (const [f, g] of [[2380, 0.5], [2890, 0.4], [5270, 0.1]] as const) for (const [d, l] of [[0, 0.28], [0.34, 0.75]] as const) { const t = c.currentTime + d, o = c.createOscillator(), a = c.createGain(), w = c.createOscillator(), wg = c.createGain(); o.frequency.value = f; w.frequency.value = 38; wg.gain.value = 95; w.connect(wg).connect(o.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.02); a.gain.setValueAtTime(g, t + l - 0.05); a.gain.linearRampToValueAtTime(0, t + l); o.connect(a).connect(n); o.start(t); w.start(t); o.stop(t + l); w.stop(t + l); this.voices++; o.onended = () => this.voices--; } this.burst(n, 'highpass', 4000, 3500, 0.9, 0.12); }
  /** A small engine asked for everything at once. */
  rev(p: Vector3) { const n = this.at(p, 0.5, 16); if (!n) return; for (const [d, l, a, b] of [[0, 0.5, 70, 210], [0.45, 1.1, 120, 330]]) { this.tone(n, 'sawtooth', a, b, l, 0.4, d); this.tone(n, 'square', a / 2, b / 2, l, 0.3, d); this.burst(n, 'bandpass', a * 5, b * 5, l, 0.4, d); } }
  /** A big lamp struck: the relay, then the hum of it. */
  relay(p: Vector3) { const n = this.at(p, 0.9, 40); if (!n) return; this.burst(n, 'lowpass', 1300, 90, 0.3, 1); this.tone(n, 'sine', 62, 40, 0.5, 0.7); this.tone(n, 'sawtooth', 100, 100, 5, 0.035); this.tone(n, 'sawtooth', 200.7, 200.7, 5, 0.02); }
  /** A temple bell, far across the water: what a night here ends on. */
  bell(high = false) { const n = this.at(null, 0.85); if (!n) return; const f = high ? 236 : 148; for (const [k, g, l] of [[0.5, 0.5, 7], [1, 0.62, 5.6], [1.004, 0.4, 5.6], [1.19, 0.3, 3.8], [1.5, 0.2, 2.8], [2, 0.24, 2.4], [2.74, 0.13, 1.5], [3.76, 0.08, 0.9], [5.4, 0.05, 0.5]]) this.tone(n, 'sine', f * k, f * k * 0.998, l, g); this.burst(n, 'bandpass', 900, 300, 0.05, 0.35); }
  /** Your own heart, for some seconds. */
  heart(secs: number) { const n = this.at(null, 0.8); if (n) for (let t = 0; t < secs; t += 0.78) { this.tone(n, 'sine', 62, 34, 0.17, 1, t); this.tone(n, 'sine', 54, 30, 0.15, 0.7, t + 0.24); } }
  hiss(p: Vector3) { this.sample('hiss', p, 0.7, 12); }
  /** Flesh giving way: a wet tear, and the crack of what was inside it. */
  rip(p: Vector3, k = 0.75) { this.sample('gore', p, k, 18); this.sample('skull', p, k * 0.55, 14); const n = this.at(p, 0.6 * k, 14); if (n) this.burst(n, 'bandpass', 900, 260, 0.16, 0.8); }
  slap(p: Vector3, k: number) { if (k > 0.05) this.sample('flesh', p, k, 11); }
  hit(p: Vector3, head = false) { this.sample(head ? 'skull' : 'flesh', p, head ? 0.95 : 0.7, 18); }
  /** Quiet confirmation under the gunfire: a tick for a hit, a lower knock for a kill. */
  ding(dead = false) { this.sample(dead ? 'down' : 'tick', null, dead ? 0.3 : 0.17); }
  pop(p: Vector3) { this.sample('gore', p, 1, 22); const n = this.at(p, 0.9, 20); if (n) { this.burst(n, 'lowpass', 2600, 90, 0.55, 1); this.tone(n, 'sawtooth', 240, 30, 0.35, 0.4); this.burst(n, 'bandpass', 700, 2500, 0.25, 0.5, 0.05); } }
  boom(p: Vector3) { if (!this.ctx) return; const dx = p.x - this.ear.x, dz = p.z - this.ear.z, d = Math.hypot(dx, dz), far = Math.min(1, d / 45); this.guns.play('boom', 1.25 / (1 + (d / 16) ** 1.6), d > 0.5 ? ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d) * 0.7 : 0, far); const n = this.at(p, 0.35, 20); if (n) for (let i = 0; i < 14; i++) this.burst(n, 'bandpass', 900 + Math.random() * 2600, 500, 0.03 + Math.random() * 0.05, Math.random() * 0.6, 0.35 + Math.random() * 1.3); }
  thunder() {
    if (this.takes.has('thunder')) { this.sample('thunder', null, 1.1, 14, 1, 0, 0.55); return; }
    const n = this.at(null, 0.6); if (n) for (let i = 0; i < 4; i++) this.burst(n, 'lowpass', 420, 40, 1.8, 0.7 - i * 0.12, 0.5 + i * 0.38 + Math.random() * 0.2); }
  shock(p: Vector3) { const n = this.at(p, 0.8, 24); if (n) for (let i = 0; i < 14; i++) { this.tone(n, 'square', 90 + Math.random() * 60, 60, 0.1, 0.22, i * 0.16); this.burst(n, 'highpass', 4000, 2500, 0.07, 0.4, i * 0.16 + Math.random() * 0.1); } }
  groan(p: Vector3, fast: boolean, pitch = 1, kind?: Kind) {
    if (kind && this.takes.has(kind) && Math.random() < 0.6) {
      this.sample(kind, p, fast ? 0.85 : 0.6, fast ? 16 : 12, Math.min(1.2, Math.max(0.8, pitch)));
    } else this.cry(p, fast ? 'rage' : 'groan', pitch);
  }
  /** A light thing knocked about. */
  knock(p: Vector3, how: string, v: number) { const k = Math.min(1, v / 5); const own = ({ hollow: 'tub', soft: 'foam', metal: 'bottle', can: 'can', wood: 'wood', glass: 'can' } as Record<string, string>)[how]; if (own) { this.sample(own, p, 0.12 + 0.5 * k, 12, 1.08 - 0.12 * k, 1500 + 9000 * k); return; } const n = this.at(p, 0.1 + 0.4 * k, 11); if (!n) return; if (how === 'metal') { for (const [f, g] of [[390, 0.5], [1130, 0.3], [2470, 0.16]]) this.tone(n, 'sine', f * (0.94 + Math.random() * 0.12), f * 0.985, 0.1 + 0.28 * k, g); this.burst(n, 'highpass', 2600, 1400, 0.02, 0.5); } else if (how === 'hollow') { this.tone(n, 'triangle', 250 + Math.random() * 120, 170, 0.06, 0.55); this.burst(n, 'bandpass', 900 + Math.random() * 500, 420, 0.05, 0.9); } else this.burst(n, 'lowpass', 700, 160, 0.09, 1); }
  thud(p: Vector3) { const n = this.at(p, 1.1, 16); if (n) { this.tone(n, 'sine', 62, 26, 0.4, 1); this.burst(n, 'lowpass', 300, 50, 0.3, 0.7); } }
  roar(p: Vector3, kind?: Kind) {
    if (kind && this.takes.has(kind)) { this.sample(kind, p, 1, 42); return; }
    if (this.takes.has('boss')) { this.sample('boss', p, 0.85, 42); return; }
    this.sample('groan', p, 1.6, 42, 0.52); this.sample('rage', p, 1.3, 42, 0.45); const n = this.at(p, 0.8, 40); if (n) this.tone(n, 'sine', 58, 29, 1.8, 0.8); }
  /** Three charms held out; one taken; something well done. */
  offer() { const n = this.at(null, 0.3); if (n) [392, 523, 659, 784].forEach((f, i) => { this.tone(n, 'sine', f, f, 0.9, 0.5, i * 0.07); this.tone(n, 'triangle', f * 2, f * 2, 0.35, 0.14, i * 0.07); }); }
  taken() { const n = this.at(null, 0.42); if (!n) return; for (const [f, g, l] of [[294, 0.7, 1.6], [588, 0.4, 1.2], [882, 0.22, 0.8], [1470, 0.1, 0.5]] as const) this.tone(n, 'sine', f, f * 0.998, l, g); this.burst(n, 'highpass', 3800, 6800, 0.25, 0.16); }
  feat(k: number) { const n = this.at(null, 0.24); if (!n) return; const f = 520 + Math.min(420, k * 1.6); this.tone(n, 'triangle', f, f, 0.16, 0.7); this.tone(n, 'triangle', f * 1.5, f * 1.5, 0.3, 0.6, 0.08); }
  shock3(p: Vector3) { const n = this.at(p, 0.5, 26); if (n) { this.burst(n, 'highpass', 2600, 6200, 0.09, 0.8); this.tone(n, 'sawtooth', 190, 60, 0.12, 0.3); } }
  /** The ground itself. */
  quake(p: Vector3) { this.sample('rubble', p, 1.6, 40, 0.7); const n = this.at(p, 1.5, 46); if (n) { this.tone(n, 'sine', 52, 17, 1.9, 1); this.tone(n, 'triangle', 84, 24, 0.5, 0.8); this.burst(n, 'lowpass', 420, 36, 1.7, 1); this.burst(n, 'bandpass', 1100, 200, 0.4, 0.4, 0.04); } }
  hoof(p: Vector3) { const n = this.at(p, 1.2, 26); if (n) { this.tone(n, 'sine', 96, 34, 0.17, 1); this.burst(n, 'lowpass', 620, 90, 0.12, 0.8); } }
  snort(p: Vector3) { this.sample('groan', p, 1.2, 34, 0.42); const n = this.at(p, 1, 30); if (n) for (const d of [0, 0.42]) { this.burst(n, 'bandpass', 520, 170, 0.36, 1, d); this.burst(n, 'highpass', 2600, 1500, 0.3, 0.25, d); } }
  whip(p: Vector3) { const n = this.at(p, 1, 28); if (n) { this.burst(n, 'bandpass', 420, 2600, 0.17, 0.8); this.burst(n, 'highpass', 2400, 5200, 0.05, 0.7, 0.16); this.tone(n, 'sine', 70, 30, 0.3, 0.8, 0.17); } this.slap(p, 1); }
  swish(p: Vector3) { const n = this.at(p, 0.9, 24); if (n) this.burst(n, 'bandpass', 260, 900, 0.36, 1); }
  crumble(p: Vector3) { this.sample('rubble', p, 1.3, 30, 0.9); this.sample('brick', p, 0.8, 22, 0.8); }
  /** The hungry one has a mouth like a needle's eye: all that gets out is a whistle. */
  pipe(p: Vector3) { if (this.takes.has('pret')) { this.sample('pret', p, 0.85, 60); return; } const n = this.at(p, 0.34, 60); if (!n) return; for (const [f, g, d] of [[1420, 1, 0], [1431, 0.8, 0.02], [2130, 0.3, 0.05]] as const) { this.tone(n, 'sine', f, f * 1.32, 0.55, g, d); this.tone(n, 'sine', f * 1.32, f * 0.56, 1.5, g, d + 0.5); } this.burst(n, 'bandpass', 1700, 900, 1.9, 0.5); this.sample('wail', p, 0.7, 44, 1.5); }
  slime(p: Vector3) { this.sample('gore', p, 1.1, 26, 0.5); const n = this.at(p, 0.8, 30); if (n) for (let i = 0; i < 6; i++) this.tone(n, 'sine', 90 + Math.random() * 90, 40 + Math.random() * 30, 0.14, 0.7, i * 0.09 + Math.random() * 0.04); this.sample('groan', p, 1.1, 34, 0.5); }
  metal(p: Vector3) { this.sample('sheet', p, 1.4, 30, 0.8); this.sample('steel', p, 1, 26, 0.7); this.sample('shatter', p, 0.5, 18); }
  scream(p: Vector3, kind?: Kind) { if (kind && this.takes.has(kind)) { this.sample(kind, p, 1, 20); return; } this.sample('rage', p, 1.2, 20, 1.3); this.sample('rage', p, 0.7, 20, 1.62); }
  scuttle(p: Vector3) { const n = this.at(p, 0.5, 12); if (n) for (let i = 0; i < 6; i++) this.burst(n, 'bandpass', 3200, 2200, 0.025, 0.7, i * 0.07 + Math.random() * 0.03); }
  /** A recording by its address; null when it is not there or cannot be read. */
  async fetch(url: string): Promise<AudioBuffer | null> { for (let i = 0; i < 40 && !this.ctx; i++) await new Promise((r) => setTimeout(r, 250)); if (!this.ctx) return null; try { const r = await fetch(url); return r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? await this.ctx.decodeAudioData(await r.arrayBuffer()) : null; } catch { return null; } }
  private hall: ConvolverNode | null = null;
  /** The tail of a big tiled room, shared by everything that needs one. */
  private room() { if (this.hall) return this.hall; const c = this.ctx!, n = c.sampleRate * 2.6, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < c.sampleRate * 0.02 ? i / (c.sampleRate * 0.02) : 1); } this.hall = c.createConvolver(); this.hall.buffer = b; const g = c.createGain(); g.gain.value = 0.5; this.hall.connect(g).connect(this.out); return this.hall; }
  /** Somebody speaking: near (you or a friend), over the station's loudspeakers, or one of the dead calling from the dark. Returns a way to cut it short. */
  speak(a: AudioBuffer, p: Vector3 | null, how: 'near' | 'station' | 'lure' | 'ghost'): (() => void) | null {
    if (!this.ctx) return null; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner(), f = c.createBiquadFilter(), wet = c.createGain(); s.buffer = a; const dead = how === 'lure' || how === 'ghost'; if (p && !Number.isFinite(p.x + p.z)) return null; let v = how === 'station' ? 0.5 : how === 'lure' ? 1.35 : how === 'ghost' ? 0.8 : 1.35, d = 0;
    if (p) { const dx = p.x - this.ear.x, dz = p.z - this.ear.z; d = Math.hypot(dx, dz); v *= 1 / (1 + (d / (dead ? 15 : 12)) ** 2); if (d > 0.5) pan.pan.value = ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d) * 0.8; } if (v < 0.02) return null;
    if (how === 'station') { f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.7; wet.gain.value = 0.9; } else { f.type = 'lowpass'; f.frequency.value = 13000 / (1 + d * 0.14); wet.gain.value = how === 'lure' ? 0.95 : how === 'ghost' ? 0.5 : 0.16; }
    if (dead) { s.playbackRate.value = 0.84 + Math.random() * 0.06; const s2 = c.createBufferSource(), g2 = c.createGain(), p2 = c.createStereoPanner(); /* a second mouth, lower and late, from the other side */ s2.buffer = a; s2.playbackRate.value = s.playbackRate.value * 0.79; g2.gain.value = how === 'ghost' ? 0.3 : 0.22; p2.pan.value = -pan.pan.value || 0.6; s2.connect(g2).connect(p2).connect(g); s2.start(t + 0.11); s.onended = () => s2.stop(c.currentTime + 1.2); } else if (how === 'station') { /* a tired tape */ s.playbackRate.value = 0.95; s.playbackRate.linearRampToValueAtTime(0.9, t + a.duration * 1.1); }
    g.gain.value = v; s.connect(f).connect(g); g.connect(pan).connect(this.out); g.connect(wet).connect(this.room()); s.start(); if (how !== 'station') this.score?.duck(a.duration * (dead ? 1.25 : 1), dead ? 0.3 : 0.6); return () => { g.gain.setTargetAtTime(0, c.currentTime, 0.03); s.stop(Math.max(t, c.currentTime) + 0.15); };
  }
  splash(p: Vector3 | null, v = 0.2) { const n = this.at(p, v); if (n) this.burst(n, 'bandpass', 700, 1700, 0.22, 1); }
  /** One stride: boot or water, then the kit shifting on the body. */
  jump() { this.sample(this.takes.has('jump') ? 'jump' : 'gear', null, 0.5); }
  land(wet: boolean) {
    if (wet || !this.takes.has('land')) this.step(wet, 1);
    else this.sample('land', null, 0.55);
  }
  step(wet: boolean, hard: number) { this.sample(wet ? 'wade' : 'boot', null, (wet ? 0.3 : 0.26) * (0.6 + hard * 0.6)); this.sample('gear', null, 0.1 + hard * 0.16); }
  hurt() { if (this.takes.has('hurt')) { this.sample('hurt', null, 0.7); return; } const n = this.at(null, 0.6); if (n) { this.burst(n, 'lowpass', 500, 80, 0.2, 1); this.tone(n, 'sine', 120, 50, 0.2, 1); } }
  click() { this.sample('dry', null, 0.6); }
  alarm() { const n = this.at(null, 0.28); if (n) for (let i = 0; i < 6; i++) this.tone(n, 'square', i % 2 ? 520 : 680, i % 2 ? 500 : 660, 0.38, 0.4, i * 0.4); }
  chime() { const n = this.at(null, 0.35); if (n) [523, 659, 784].forEach((f, i) => this.tone(n, 'triangle', f, f, 0.35, 0.7, i * 0.1)); }
}
