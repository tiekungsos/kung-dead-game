// Small recorded-style sounds built sample by sample: metal parts, cloth, flesh, boots, and human throats.
type Buf = Float32Array;
const R = Math.random, make = (sr: number, s: number) => new Float32Array(Math.ceil(sr * s));
const finish = (x: Buf, peak = 0.9) => { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const n = Math.min(400, x.length >> 2); for (let i = 0; i < x.length; i++) x[i] *= (peak / m) * Math.min(1, (x.length - i) / n); return x; };
/** Two-pole resonator, retuned as it runs. */
class Res { a = 0; b = 0; y1 = 0; y2 = 0; g = 1; set(f: number, bw: number, sr: number) { const r = Math.exp((-Math.PI * bw) / sr); this.a = 2 * r * Math.cos((2 * Math.PI * f) / sr); this.b = -r * r; this.g = 1 - r; } run(x: number) { const y = x * this.g + this.a * this.y1 + this.b * this.y2; this.y2 = this.y1; this.y1 = y; return y; } }

/** Struck metal: a noise contact, then stiff-bar partials that die at different speeds. */
function strike(x: Buf, sr: number, at: number, f: number, len: number, vol: number, dull = 1) {
  const o = Math.floor(at * sr), P = [1, 1.51, 2.23, 2.89, 3.74, 5.12].map((k) => [f * k * (0.97 + R() * 0.06), len * (0.5 + R() * 0.8) / Math.sqrt(k), (0.4 + R() * 0.6) / k ** (0.55 * dull), R() * 6]); let lp = 0;
  for (let i = 0; o + i < x.length && i < sr * len * 7; i++) { const t = i / sr; let v = 0; for (const [w, d, g, p] of P) if (w < sr * 0.45) v += Math.sin(6.2832 * w * t + p) * Math.exp(-t / d) * g; lp += 0.5 * (R() * 2 - 1 - lp); x[o + i] += vol * (v * 0.32 * (1 - Math.exp(-t / 0.0002)) + (R() * 2 - 1 - lp * dull * 0.6) * Math.exp(-t / 0.0022) * 1.1); }
}
/** Sliding or brushing: filtered noise whose level wanders like a hand does. */
function rub(x: Buf, sr: number, at: number, len: number, lo: number, hi: number, vol: number, grain = 40) {
  const o = Math.floor(at * sr), n = Math.floor(len * sr); let a = 0, b = 0, g = 0, to = 0; const ka = 1 - Math.exp((-6.283 * hi) / sr), kb = 1 - Math.exp((-6.283 * lo) / sr);
  for (let i = 0; i < n && o + i < x.length; i++) { if (R() < grain / sr) to = R(); g += (to - g) * 0.004; a += ka * (R() * 2 - 1 - a); b += kb * (a - b); x[o + i] += (a - b) * (0.25 + g) * Math.sin((Math.PI * i) / n) ** 0.7 * vol * 3; }
}
function thump(x: Buf, sr: number, at: number, f: number, len: number, vol: number) { const o = Math.floor(at * sr); let p = 0; for (let i = 0; o + i < x.length && i < len * sr * 6; i++) { const t = i / sr; p += (6.283 * f * (1 + 1.3 * Math.exp(-t / 0.012))) / sr; x[o + i] += Math.sin(p) * Math.exp(-t / len) * (1 - Math.exp(-t / 0.001)) * vol; } }
/** Wet tissue: bubbles opening and closing. */
function wet(x: Buf, sr: number, at: number, len: number, vol: number, n = 14) { for (let k = 0; k < n; k++) { const o = Math.floor((at + R() ** 1.6 * len) * sr), f = 260 + R() * 1500, d = 0.004 + R() * 0.014, up = 0.6 + R() * 1.6; let p = 0; for (let i = 0; i < d * 6 * sr && o + i < x.length; i++) { const t = i / sr; p += (6.283 * f * (1 + (up * t) / d / 6)) / sr; x[o + i] += Math.sin(p) * Math.exp(-t / d) * (1 - Math.exp(-t / 0.0007)) * vol * (0.3 + R() * 0.05) * (1 - (k / n) * 0.5); } } }

export const FOLEY: Record<string, (sr: number) => Buf> = {
  magout: (s) => { const x = make(s, 0.3); strike(x, s, 0.002, 2300, 0.012, 0.8); rub(x, s, 0.02, 0.13, 900, 5200, 0.8, 90); strike(x, s, 0.1, 1450, 0.018, 0.35); return finish(x, 0.6); },
  magin: (s) => { const x = make(s, 0.32); rub(x, s, 0, 0.09, 800, 4500, 0.7, 90); strike(x, s, 0.085, 1250, 0.02, 1, 1.3); strike(x, s, 0.1, 2700, 0.014, 0.8); thump(x, s, 0.085, 150, 0.02, 0.8); return finish(x, 0.85); },
  slap: (s) => { const x = make(s, 0.2); thump(x, s, 0, 190, 0.016, 1); rub(x, s, 0, 0.03, 300, 2600, 1.4); strike(x, s, 0.004, 1700, 0.012, 0.35, 1.4); return finish(x, 0.6); },
  boltback: (s) => { const x = make(s, 0.28); strike(x, s, 0, 2600, 0.009, 0.4); rub(x, s, 0.005, 0.09, 1500, 7500, 0.9, 160); strike(x, s, 0.088, 1850, 0.022, 1); return finish(x, 0.8); },
  boltfwd: (s) => { const x = make(s, 0.3); rub(x, s, 0, 0.03, 1800, 8000, 0.7, 200); strike(x, s, 0.028, 1550, 0.026, 1.1); strike(x, s, 0.036, 3300, 0.016, 0.8); thump(x, s, 0.028, 170, 0.018, 0.7); return finish(x, 0.95); },
  pumpback: (s) => { const x = make(s, 0.3); rub(x, s, 0, 0.1, 700, 5200, 1, 120); strike(x, s, 0.092, 980, 0.028, 1, 1.2); strike(x, s, 0.098, 2100, 0.018, 0.6); thump(x, s, 0.092, 130, 0.03, 0.7); return finish(x, 0.95); },
  pumpfwd: (s) => { const x = make(s, 0.3); rub(x, s, 0, 0.07, 800, 5600, 0.9, 120); strike(x, s, 0.066, 1240, 0.03, 1.1, 1.1); strike(x, s, 0.076, 2750, 0.018, 0.7); thump(x, s, 0.066, 155, 0.03, 0.8); return finish(x, 1); },
  shell: (s) => { const x = make(s, 0.22); rub(x, s, 0, 0.06, 600, 3200, 0.8, 80); strike(x, s, 0.058, 2050, 0.012, 0.9, 1.2); thump(x, s, 0.056, 210, 0.012, 0.4); return finish(x, 0.6); },
  open: (s) => { const x = make(s, 0.4); strike(x, s, 0, 2100, 0.014, 0.7); rub(x, s, 0.02, 0.16, 500, 2600, 0.6, 60); strike(x, s, 0.19, 900, 0.04, 0.9, 1.1); return finish(x, 0.75); },
  close: (s) => { const x = make(s, 0.4); strike(x, s, 0.01, 720, 0.045, 1.2, 1.1); strike(x, s, 0.016, 1900, 0.02, 0.8); thump(x, s, 0.01, 120, 0.035, 1.1); return finish(x, 1); },
  cloth: (s) => { const x = make(s, 0.36); rub(x, s, 0, 0.32, 350, 3300, 1, 26); return finish(x, 0.3); },
  dry: (s) => { const x = make(s, 0.12); strike(x, s, 0, 2900, 0.006, 1); strike(x, s, 0.012, 1700, 0.007, 0.4); return finish(x, 0.5); },
  reset: (s) => { const x = make(s, 0.05); strike(x, s, 0, 3600, 0.004, 1); return finish(x, 0.14); },
  flesh: (s) => { const x = make(s, 0.24); thump(x, s, 0, 120 + R() * 40, 0.02, 1.1); rub(x, s, 0, 0.045, 250, 2300, 1.8, 200); wet(x, s, 0.006, 0.09, 1.1); return finish(x, 0.85); },
  skull: (s) => { const x = make(s, 0.32); thump(x, s, 0, 180, 0.014, 0.9); for (let i = 0; i < 6; i++) strike(x, s, R() * 0.035, 900 + R() * 1500, 0.004, 0.7, 1.7); rub(x, s, 0, 0.035, 500, 5200, 1.7, 300); wet(x, s, 0.012, 0.16, 1.4, 22); return finish(x, 1); },
  gore: (s) => { const x = make(s, 0.6); thump(x, s, 0, 85, 0.045, 1.1); rub(x, s, 0, 0.13, 180, 1700, 1.8, 160); wet(x, s, 0.01, 0.42, 1.5, 46); return finish(x, 1); },
  bodyfall: (s) => { const x = make(s, 0.45); thump(x, s, 0, 70, 0.045, 1.2); thump(x, s, 0.07 + R() * 0.05, 95, 0.03, 0.6); rub(x, s, 0, 0.16, 150, 1100, 1.4, 60); rub(x, s, 0.09, 0.2, 400, 2600, 0.4, 40); return finish(x, 0.9); },
  boot: (s) => { const x = make(s, 0.24); thump(x, s, 0, 88 + R() * 20, 0.018, 1); rub(x, s, 0, 0.03, 200, 1800, 1); thump(x, s, 0.055 + R() * 0.02, 130, 0.01, 0.35); rub(x, s, 0.05, 0.07, 900, 4200, 0.28, 120); return finish(x, 0.75); },
  wade: (s) => { const x = make(s, 0.55); rub(x, s, 0, 0.13, 220, 1700, 1.4, 90); rub(x, s, 0.1, 0.36, 700, 4200, 0.45, 60); wet(x, s, 0.03, 0.36, 0.55, 26); thump(x, s, 0, 75, 0.03, 0.7); return finish(x, 0.75); },
  gear: (s) => { const x = make(s, 0.2); rub(x, s, 0, 0.16, 500, 3500, 0.8, 40); strike(x, s, 0.03 + R() * 0.05, 2600 + R() * 900, 0.006, 0.18); return finish(x, 0.28); },
  chip: (s) => { const x = make(s, 0.3); rub(x, s, 0, 0.022, 700, 7000, 2, 400); thump(x, s, 0, 240, 0.008, 0.8); for (let i = 0; i < 9; i++) strike(x, s, 0.03 + R() * 0.2, 2200 + R() * 3200, 0.002, 0.16 * R(), 1.8); return finish(x, 0.9); },
  ping: (s) => { const x = make(s, 0.7); strike(x, s, 0, 1700 + R() * 1400, 0.07, 1); rub(x, s, 0, 0.02, 1500, 9000, 1.5, 300); return finish(x, 0.8); },
  tick: (s) => { const x = make(s, 0.07); strike(x, s, 0, 2100, 0.005, 1, 1.4); thump(x, s, 0, 420, 0.006, 0.8); return finish(x, 0.6); },
  down: (s) => { const x = make(s, 0.14); strike(x, s, 0, 1250, 0.012, 0.9, 1.5); thump(x, s, 0, 230, 0.018, 1); return finish(x, 0.8); },
};

export type Cry = 'groan' | 'rage' | 'death' | 'pain';
/** A throat: uneven vocal-fold pulses and breath pushed through moving mouth resonances, with fluid in the way. */
export function voice(sr: number, kind: Cry, high: boolean): Buf {
  const dur = kind === 'groan' ? 1.3 + R() * 1.1 : kind === 'rage' ? 0.8 + R() * 0.5 : kind === 'death' ? 0.9 + R() * 0.6 : 0.3 + R() * 0.15, x = make(sr, dur + 0.12), scale = high ? 1.17 : 0.93 + R() * 0.1, f0 = (kind === 'groan' ? 68 + R() * 34 : kind === 'rage' ? 135 + R() * 75 : 105 + R() * 45) * (high ? 1.75 : 1);
  const V: number[][] = [[360, 780, 2300, 3300], [560, 960, 2450, 3400], [740, 1220, 2550, 3500], [480, 1500, 2500, 3450], [310, 640, 2200, 3250]], pick = () => V[Math.floor(R() * V.length)], path = kind === 'rage' ? [V[1], V[2], V[2], V[3]] : [pick(), V[1], pick(), V[4]];
  const F = [new Res(), new Res(), new Res(), new Res()], bw = [95, 120, 190, 260], amp = [1, 0.75, 0.34, 0.18], peak = kind === 'rage' ? 1.55 + R() * 0.5 : kind === 'groan' ? 1.12 + R() * 0.22 : 1.3, rough = kind === 'rage' ? 0.55 : 0.32, breath = kind === 'death' ? 0.9 : kind === 'rage' ? 0.55 : 0.4;
  let ph = 0, jit = 1, shim = 1, half = 0, gur = 0, gurTo = 0, hp = 0, last = 0, nz = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr / dur, u = Math.min(1, t); if (i % 32 === 0) { const q = u * (path.length - 1), k = Math.min(path.length - 2, Math.floor(q)), f = q - k, m = f * f * (3 - 2 * f); for (let n = 0; n < 4; n++) F[n].set((path[k][n] + (path[k + 1][n] - path[k][n]) * m) * scale, bw[n] * (1 + rough), sr); }
    const bend = kind === 'groan' ? 1 + (peak - 1) * Math.sin(Math.PI * Math.min(1, u * 1.25)) - 0.3 * Math.max(0, u - 0.6) : kind === 'death' ? 1.35 - 0.8 * u : 1 + (peak - 1) * Math.sin(Math.PI * Math.sqrt(u)) - 0.25 * u * u; ph += (f0 * bend * jit) / sr;
    if (ph >= 1) { ph -= 1; half ^= 1; jit = 1 + (R() - 0.5) * (0.05 + rough * 0.16); shim = (0.75 + R() * 0.5) * (half ? 1 : 1 - rough * 0.75); }
    const g = ph < 0.62 ? Math.sin((Math.PI * ph) / 0.62) ** 2 : 0, flow = g * shim, dg = (flow - last) * (sr / 9000) * 4; last = flow; if (R() < 26 / sr) gurTo = R(); gur += (gurTo - gur) * 0.003; nz += 0.55 * (R() * 2 - 1 - nz);
    const e = Math.min(1, t * (kind === 'rage' ? 16 : 7)) * Math.max(0, 1 - Math.max(0, t - 0.55) / 0.5) ** 1.3, src = (dg * (1 - breath * 0.35) + nz * breath * (0.22 + 0.5 * g)) * (0.55 + 0.75 * gur); let y = 0; for (let n = 0; n < 4; n++) y += F[n].run(src) * amp[n] * (n ? 7 : 5); hp += 0.02 * (y - hp); x[i] = Math.tanh((y - hp) * (1.6 + rough * 3)) * e;
  }
  if (kind !== 'rage') wet(x, sr, 0.05, dur * 0.8, 0.07, 12); return finish(x, 0.9);
}
