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

/** A struck body: each way it can shake has its own pitch and its own time to die. What the ear takes for "tin" or "plank" is only which pitches, and how long. */
function modes(x: Buf, sr: number, at: number, M: readonly (readonly [number, number, number])[], vol: number, hard = 1, loose = 0.05) {
  const o = Math.floor(at * sr); for (const [f0, d0, g] of M) { const f = f0 * (1 + (R() - 0.5) * loose * 2), d = d0 * (0.8 + R() * 0.4); if (f > sr * 0.45) continue; const w = (6.2832 * f) / sr, n = Math.min(x.length - o, Math.floor(d * 6.5 * sr)), k = vol * g * (0.75 + R() * 0.5), up = 0.00025 / hard; for (let i = 0; i < n; i++) { const t = i / sr; x[o + i] += Math.sin(w * i) * Math.exp(-t / d) * (1 - Math.exp(-t / up)) * k; } }
}
/** The instant of contact itself: a click whose edge depends on how hard both sides are. */
function click(x: Buf, sr: number, at: number, len: number, cut: number, vol: number) { const o = Math.floor(at * sr), a = 1 - Math.exp((-6.283 * cut) / sr); let y = 0; for (let i = 0; o + i < x.length && i < len * sr * 7; i++) { y += a * (R() * 2 - 1 - y); x[o + i] += y * Math.exp(-i / sr / len) * vol; } }
/** Bits coming down: every piece hops lower and quicker until it lies still. */
function crumbs(x: Buf, sr: number, at: number, n: number, over: number, lo: number, hi: number, len: number, vol: number) { for (let k = 0; k < n; k++) { let t = at + R() ** 0.7 * over, gap = 0.05 + R() * 0.11, v = vol * (0.25 + R() * 0.75); const f = lo * (hi / lo) ** R(); for (let b = 0; b < 4 && t < x.length / sr - 0.01; b++) { modes(x, sr, t, [[f, len, 1], [f * 1.83, len * 0.6, 0.5], [f * 2.71, len * 0.4, 0.3]], v, 1, 0.02); click(x, sr, t, 0.0007, hi * 1.2, v * 0.6); t += gap; gap *= 0.62; v *= 0.55; } } }
const TIN = [[412, 0.09, 0.8], [655, 0.13, 1], [958, 0.11, 0.8], [1330, 0.16, 0.7], [1874, 0.12, 0.6], [2411, 0.1, 0.5], [3190, 0.07, 0.4], [4420, 0.05, 0.3], [6050, 0.03, 0.25]] as const;
const GIRDER = [[186, 0.16, 0.7], [523, 0.34, 1], [1027, 0.42, 0.8], [1698, 0.3, 0.6], [2537, 0.22, 0.5], [3541, 0.15, 0.4], [4712, 0.1, 0.3]] as const;
const PLANK = [[148, 0.03, 1], [297, 0.026, 0.9], [462, 0.02, 0.7], [735, 0.013, 0.5], [1180, 0.008, 0.4], [1920, 0.005, 0.25]] as const;
const TUB = [[176, 0.034, 1], [318, 0.028, 0.8], [544, 0.02, 0.6], [870, 0.012, 0.35], [1420, 0.007, 0.2]] as const;

export const FOLEY: Record<string, (sr: number) => Buf> = {
  /** A round into concrete: the slap, a puff of powder, grit raining down. */
  stone: (s) => { const x = make(s, 0.75); click(x, s, 0, 0.0009, 9000, 2.4); click(x, s, 0.0006, 0.007, 2600, 1.5); thump(x, s, 0, 170 + R() * 60, 0.012, 1); rub(x, s, 0.004, 0.07, 1200, 6500, 0.9, 260); crumbs(x, s, 0.05, 16, 0.42, 1700, 5200, 0.003, 0.17); return finish(x, 0.95); },
  /** Into plaster and brick: duller, with more coming down. */
  brick: (s) => { const x = make(s, 1); click(x, s, 0, 0.0016, 5200, 2); thump(x, s, 0, 120, 0.02, 1.1); rub(x, s, 0, 0.12, 500, 3600, 1.2, 200); crumbs(x, s, 0.04, 26, 0.6, 900, 3300, 0.004, 0.2); return finish(x, 0.95); },
  /** Sheet steel, and heavy steel. */
  sheet: (s) => { const x = make(s, 0.9), k = 0.8 + R() * 0.5; click(x, s, 0, 0.0006, 12000, 2.2); modes(x, s, 0, TIN.map(([f, d, g]) => [f * k, d, g] as const), 0.42, 2, 0.04); rub(x, s, 0.002, 0.05, 2200, 9000, 0.35, 400); thump(x, s, 0, 145 * k, 0.03, 0.6); return finish(x, 0.9); },
  steel: (s) => { const x = make(s, 1.5), k = 0.85 + R() * 0.4; click(x, s, 0, 0.0005, 14000, 2.4); modes(x, s, 0, GIRDER.map(([f, d, g]) => [f * k, d, g] as const), 0.3, 3, 0.03); return finish(x, 0.9); },
  wood: (s) => { const x = make(s, 0.45), k = 0.8 + R() * 0.6; click(x, s, 0, 0.0012, 6000, 1.8); modes(x, s, 0, PLANK.map(([f, d, g]) => [f * k, d, g] as const), 0.9, 1.4); for (let i = 0; i < 7; i++) click(x, s, 0.006 + R() ** 2 * 0.16, 0.001, 7000, 0.7 * R()); return finish(x, 0.9); },
  /** A plastic stool, a bucket: hollow, no ring. */
  tub: (s) => { const x = make(s, 0.35), k = 0.85 + R() * 0.7; click(x, s, 0, 0.0015, 3800, 1.1); modes(x, s, 0, TUB.map(([f, d, g]) => [f * k, d, g] as const), 0.9); if (R() < 0.5) modes(x, s, 0.05 + R() * 0.05, TUB.map(([f, d, g]) => [f * k * 1.1, d, g] as const), 0.35); return finish(x, 0.85); },
  foam: (s) => { const x = make(s, 0.3); thump(x, s, 0, 130, 0.016, 0.9); rub(x, s, 0, 0.05, 250, 1500, 1.1, 300); for (let i = 0; i < 6; i++) { const f = 900 + R() * 900; modes(x, s, 0.01 + R() * 0.08, [[f, 0.004, 0.3]], 0.5); } return finish(x, 0.7); },
  can: (s) => { const x = make(s, 0.6); let t = 0, g = 0.09, v = 1; for (let i = 0; i < 5; i++) { const k = 0.95 + R() * 0.1; click(x, s, t, 0.0005, 11000, v * 0.9); modes(x, s, t, [[1240 * k, 0.02, 0.8], [2130 * k, 0.026, 1], [3380 * k, 0.018, 0.8], [5230 * k, 0.012, 0.5]], v * 0.5, 2); t += g * (0.8 + R() * 0.4); g *= 0.66; v *= 0.6; } return finish(x, 0.7); },
  /** Gas bottle: a bell full of liquid. */
  bottle: (s) => { const x = make(s, 1.4), k = 0.92 + R() * 0.16; click(x, s, 0, 0.0008, 9000, 1.6); modes(x, s, 0, [[238 * k, 0.18, 0.7], [611 * k, 0.34, 1], [1130 * k, 0.28, 0.7], [1794 * k, 0.2, 0.45], [2650 * k, 0.12, 0.3]], 0.42, 2, 0.02); return finish(x, 0.9); },
  /** Glass giving way: the crack, then a sheet of shards arriving one after another. */
  shatter: (s) => { const x = make(s, 1.5); click(x, s, 0, 0.0006, 15000, 2.6); click(x, s, 0.003, 0.02, 9000, 1.6); for (let i = 0; i < 60; i++) { const t = 0.004 + R() ** 1.7 * 0.55, f = 2300 * 4.2 ** R(); modes(x, s, t, [[f, 0.012 + R() * 0.03, 1], [f * 1.67, 0.012, 0.6], [f * 2.33, 0.008, 0.35]], 0.16 * (1 - t) * (0.4 + R()), 3, 0.01); } crumbs(x, s, 0.25, 22, 0.75, 2800, 9000, 0.007, 0.14); return finish(x, 0.95); },
  /** A wall coming down. */
  rubble: (s) => { const x = make(s, 2.6); thump(x, s, 0, 46, 0.16, 1.4); for (let i = 0; i < 22; i++) { const t = R() ** 1.4 * 1.5; thump(x, s, t, 70 + R() * 120, 0.02 + R() * 0.03, 0.75 * (1 - t / 2)); click(x, s, t, 0.004, 1800 + R() * 2600, 0.8 * (1 - t / 2)); } rub(x, s, 0, 0.9, 180, 1900, 1.5, 70); rub(x, s, 0.5, 1.6, 900, 5200, 0.35, 60); crumbs(x, s, 0.3, 50, 1.9, 700, 3800, 0.005, 0.22); return finish(x, 1); },
  /** A bullet thrown off its line, tumbling away. */
  ric: (s) => { const x = make(s, 0.75), f0 = 3300 + R() * 1500, f1 = 900 + R() * 500, wob = 34 + R() * 30; click(x, s, 0, 0.0006, 12000, 1.4); let p = 0, y = 0; for (let i = 0; i < x.length; i++) { const t = i / s, f = f1 + (f0 - f1) * Math.exp(-t / 0.2); p += (6.283 * f * (1 + 0.012 * Math.sin(6.283 * wob * t))) / s; y += 0.35 * (R() * 2 - 1 - y); x[i] += (Math.sin(p) * 0.5 + Math.sin(p * 2.01) * 0.16 + y * 0.35 * Math.sin(p * 0.5)) * Math.exp(-t / 0.17) * (1 - Math.exp(-t / 0.004)) * (0.7 + 0.3 * Math.sin(6.283 * wob * t)); } return finish(x, 0.8); },
  /** Spent brass on a hard floor, and a paper-and-plastic hull. */
  brass: (s) => { const x = make(s, 0.75), f = 4100 + R() * 1500; let t = 0, g = 0.13, v = 1; for (let i = 0; i < 7; i++) { modes(x, s, t, [[f, 0.03, 0.9], [f * 1.52, 0.024, 0.7], [f * 2.31, 0.014, 0.5]], v * 0.6, 3, 0.02); click(x, s, t, 0.0004, 13000, v * 0.5); t += g * (0.85 + R() * 0.3); g *= 0.64; v *= 0.62; } return finish(x, 0.6); },
  hull: (s) => { const x = make(s, 0.5); let t = 0, g = 0.11, v = 1; for (let i = 0; i < 4; i++) { modes(x, s, t, [[820, 0.008, 1], [1530, 0.006, 0.6]], v); modes(x, s, t, [[3900, 0.012, 0.5]], v * 0.4, 2); t += g; g *= 0.6; v *= 0.5; } return finish(x, 0.5); },
  hiss: (s) => { const x = make(s, 1.6); let y = 0, z = 0; for (let i = 0; i < x.length; i++) { const t = i / s; y += 0.7 * (R() * 2 - 1 - y); z += 0.08 * (y - z); x[i] = (y - z) * (0.6 + 0.4 * Math.sin(t * 61) * Math.sin(t * 13)) * Math.min(1, t * 30); } return finish(x, 0.7); },
  /** The string of a crossbow let go. */
  twang: (s) => { const x = make(s, 0.4); thump(x, s, 0, 150, 0.02, 1.2); modes(x, s, 0, [[212, 0.05, 1], [437, 0.03, 0.6], [905, 0.016, 0.4], [1660, 0.01, 0.3]], 0.8, 1.5); click(x, s, 0, 0.002, 5000, 1.4); rub(x, s, 0.004, 0.09, 900, 5200, 0.5, 200); return finish(x, 0.95); },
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
