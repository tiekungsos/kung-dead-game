// First-person weapon motion. Everything is layered on top of one resting pose: breathing, look lag, steps, sprint,
// landing, aiming, recoil and a keyed reload. The head leads and the weapon follows a moment later.
import * as THREE from 'three';
import { KNOB, type Gun, type GunId } from './guns';

/** Damped spring: push `v`, read `x`. */
export class Spring {
  x = 0; v = 0;
  constructor(public k: number, public c: number) {}
  step(dt: number, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.k * (to - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}
const ease = (t: number) => t * t * (3 - 2 * t), clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Value of a keyed track [time, ...values] with eased segments. */
function track(keys: number[][], t: number, out: number[]) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++; const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], f = b[0] > a[0] ? ease(clamp((t - a[0]) / (b[0] - a[0]))) : 0;
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * f; return out;
}

/** heft: slower, heavier motion. rack: how far the action travels. grab / knob: where the left hand takes the magazine and the charging handle. */
/** hip: where the weapon rests when not aiming (right, up, forward) and how far it turns in towards the middle */
interface Feel { hip: [number, number, number, number, number]; heft: number; aim: number; rack: number; back: number; rise: number; roll: number; grab: number[]; knob: number[]; port?: number[] }
const FEEL: Record<GunId, Feel> = {
  pistol: { hip: [0.07, -0.125, -0.42, 0.07, 0.04], heft: 0.55, aim: 17, rack: 0.034, back: 1.5, rise: 5.2, roll: 1.6, grab: [0, -0.125, 0.1], knob: [-0.012, 0.045, 0.075] },
  smg: { hip: [0.115, -0.15, -0.35, 0.07, 0.03], heft: 0.75, aim: 15, rack: 0.036, back: 1.15, rise: 1.7, roll: 1.4, grab: [0, -0.15, -0.08], knob: [-0.045, 0.06, -0.115] },
  rifle: { hip: [0.125, -0.165, -0.28, 0.075, 0.035], heft: 1, aim: 12.5, rack: 0.03, back: 1.7, rise: 2.1, roll: 1.5, grab: [0, -0.115, -0.1], knob: [-0.02, 0.06, 0.1] },
  shotgun: { hip: [0.13, -0.165, -0.28, 0.08, 0.04], heft: 1.15, aim: 11, rack: 0.05, back: 3.6, rise: 8.2, roll: 2.6, grab: [0, 0, 0], knob: [0, 0, 0], port: [0, -0.035, -0.02] },
  lmg: { hip: [0.14, -0.18, -0.27, 0.065, 0.03], heft: 1.7, aim: 8, rack: 0.04, back: 1.9, rise: 1.8, roll: 1.9, grab: [-0.03, -0.09, -0.09], knob: [0.03, 0.05, -0.09] },
  flamer: { hip: [0.13, -0.165, -0.31, 0.06, 0.03], heft: 1.3, aim: 9, rack: 0, back: 0.12, rise: 0.12, roll: 0.35, grab: [0, -0.03, 0.1], knob: [0, 0, 0] },
  arc: { hip: [0.13, -0.17, -0.27, 0.065, 0.03], heft: 1.3, aim: 9, rack: 0, back: 2.4, rise: 3.4, roll: 2.4, grab: [0, -0.02, 0.1], knob: [0, 0, 0] },
  minigun: { hip: [0.15, -0.23, -0.34, 0.03, 0.02], heft: 2.1, aim: 7, rack: 0, back: 0.7, rise: 0.55, roll: 1.1, grab: [0, 0, 0], knob: [0, 0, 0] },
  saw: { hip: [0.13, -0.24, -0.4, 0.13, 0.1], heft: 1.3, aim: 9, rack: 0, back: 0.12, rise: 0.16, roll: 0.7, grab: [0, 0, 0], knob: [0, 0, 0] },
  ak: { hip: [0.125, -0.165, -0.28, 0.075, 0.035], heft: 1.1, aim: 11.5, rack: 0.05, back: 2.5, rise: 3.1, roll: 2.1, grab: [0, -0.11, -0.1], knob: [0.03, 0.06, -0.05] },
  revolver: { hip: [0.07, -0.125, -0.42, 0.07, 0.04], heft: 0.7, aim: 14.5, rack: 0, back: 2.6, rise: 11, roll: 3.4, grab: [0, 0, 0], knob: [0, 0, 0], port: [-0.03, 0.03, 0.02] },
  sniper: { hip: [0.13, -0.17, -0.27, 0.075, 0.035], heft: 1.35, aim: 8.5, rack: 0.055, back: 4.2, rise: 7.2, roll: 2, grab: [0, -0.05, -0.06], knob: [0.05, 0.035, 0.03] },
  double: { hip: [0.12, -0.16, -0.33, 0.08, 0.05], heft: 0.95, aim: 13, rack: 0, back: 4.6, rise: 12, roll: 4, grab: [0, 0, 0], knob: [0, 0, 0], port: [-0.01, 0.045, -0.05] },
  crossbow: { hip: [0.125, -0.17, -0.29, 0.07, 0.035], heft: 1.05, aim: 11, rack: 0, back: 0.7, rise: 0.6, roll: 0.9, grab: [0, 0.03, -0.06], knob: [0, 0.05, -0.02] },
  launcher: { hip: [0.13, -0.165, -0.33, 0.065, 0.03], heft: 1.35, aim: 9, rack: 0, back: 3.2, rise: 7.5, roll: 1.8, grab: [0, 0, 0], knob: [0, 0, 0], port: [-0.05, 0.0, 0.0] },
};
export type Foley = 'cloth' | 'magout' | 'magin' | 'slap' | 'boltback' | 'boltfwd' | 'shell' | 'open' | 'close' | 'pumpback' | 'pumpfwd';
export interface ViewIn { dyaw: number; dpitch: number; aim: number; speed: number; stamina: number; strafe: number; bob: number; sprint: number; slide: number; crouch: number; air: boolean; cool: number; time: number }

export class ViewModel {
  /** Camera offsets the main loop adds to the look direction. */
  cam = { pitch: 0, yaw: 0, roll: 0 };
  back = new Spring(520, 30); private rise = new Spring(330, 24); private climb = new Spring(60, 13); private roll = new Spring(280, 17); private side = new Spring(300, 20); private lagX = new Spring(150, 17); private lagY = new Spring(150, 17); private lean = new Spring(70, 13); private dip = new Spring(130, 13); private kick = new Spring(380, 19); private kickRoll = new Spring(260, 16);
  /** How hard the arms are working to hold it down, and which way it is dragging. */ private strain = 0; private pull = 0;
  private boltT = 9; private drawT = 9; private old: Gun | null = null; private boltHeld = false; private drum = 0; private drumTo = 0;
  /** Current reload: time, length, whether the weapon ran dry, shells to load one at a time. */
  rel: { t: number; len: number; dry: boolean; shells: number; done: Set<string> } | null = null;
  on: (e: Foley) => void = () => {}; onMag: (all: boolean) => void = () => {}; onDrop: (mag: THREE.Object3D) => void = () => {};

  start(gun: Gun) {
    const dry = gun.ammo <= 0, f = FEEL[gun.id], shells = f.port ? Math.min(gun.mag - gun.ammo, gun.spare) : 0, len = f.port ? 0.38 + shells * (gun.id === 'shotgun' ? 0.4 : gun.id === 'double' ? 0.42 : gun.id === 'revolver' ? 0.27 : 0.36) + (gun.pump && dry ? 0.62 : 0.28) : gun.reload + (dry ? 0.52 : 0);
    this.rel = { t: 0, len, dry, shells, done: new Set() }; this.on('cloth'); return len;
  }
  stop() { this.rel = null; }
  /** How the weapon is being turned about while it is loaded: three shifts, then three turns. */
  get work() { return this.rel ? this.o : null; }
  draw(from: Gun) { this.old = from; this.drawT = 0; this.rel = null; this.on('cloth'); }
  /** An engine running in the hands. */
  rumble(k: number) { this.strain = Math.max(this.strain, k); }
  dipBy(v: number) { this.dip.v -= v; }
  /** What the third-person body copies: look lag and the way the weapon is being thrown about. */
  lag = { x: 0, y: 0 }; sway = { x: 0, y: 0, z: 0 };
  land(v: number) { this.dip.v -= v * 0.32; }
  aimSpeed(gun: Gun) { return FEEL[gun.id].aim; }

  fire(gun: Gun, aim: number, left: number) {
    const f = FEEL[gun.id], j = () => Math.random() - 0.5, steady = 1 - aim * 0.3; this.strain = Math.min(1, this.strain + (gun.auto ? 0.11 : 0.3)); this.back.v += f.back * (1.05 + Math.random() * 0.5); this.rise.v += f.rise * (1 - aim * 0.5) * (0.9 + Math.random() * 0.7); this.climb.v += f.rise * 0.24 * (1 - aim * 0.55); this.roll.v += f.roll * j() * 5 * steady; this.side.v += f.back * (j() * 1.1 + this.pull * 0.5) * steady; this.pull = clamp(this.pull + j() * 0.9, -0.8, 0.8);
    this.kick.v += f.back * 0.17 + gun.kick * 9; this.kickRoll.v += j() * (0.35 + gun.kick * 22); this.boltT = 0; this.boltHeld = left <= 0 && (gun.id === 'pistol' || gun.id === 'rifle'); if (gun.id === 'launcher' || gun.id === 'revolver') this.drumTo += Math.PI / 3;
  }

  update(dt: number, hand: THREE.Group, gun: Gun, guns: Gun[], i: ViewIn, scale: number) {
    const f = FEEL[gun.id], h = 1 / Math.sqrt(f.heft), a = ease(clamp(i.aim)), free = 1 - a, w = Math.max(dt, 1e-4);
    // --- springs
    const lx = this.lagX.step(dt, clamp((i.dyaw / w) * 0.017 * Math.sqrt(f.heft), -0.11, 0.11)), ly = this.lagY.step(dt, clamp((i.dpitch / w) * 0.015 * Math.sqrt(f.heft), -0.09, 0.09)), lean = this.lean.step(dt, i.strafe), dip = this.dip.step(dt, i.air ? 0.02 : 0);
    const back = this.back.step(dt), rise = this.rise.step(dt), climb = this.climb.step(dt), roll = this.roll.step(dt), side = this.side.step(dt); this.cam.pitch = this.kick.step(dt) * 0.06 + dip * 0.35; this.cam.roll = this.kickRoll.step(dt) * 0.05 - lean * 0.012 + i.slide * 0.05;
    this.lag.x = lx; this.lag.y = ly; this.sway.x = rise * 0.06 + climb * 0.12 + Math.sin(i.time * 57) * 0.012 * this.strain; this.sway.y = side * 0.05 + (Math.sin(i.time * 43) * 0.012 + this.pull * 0.02) * this.strain; this.sway.z = roll * 0.04;
    // --- breathing: muscles, not a ship deck
    const t = i.time, br = 0.0024 * (1 - a * 0.72) * (1 + (1 - Math.min(1, i.stamina / 60)) * 1.6), bx = (Math.sin(t * 0.83) + 0.45 * Math.sin(t * 2.17 + 1)) * br, by = (Math.sin(t * 1.31 + 0.6) + 0.4 * Math.sin(t * 3.1)) * br;
    // --- steps: figure of eight, with a heel jolt; running swings the whole weapon
    const go = clamp(i.speed / 3.7), st = i.sprint * (1 - i.slide), walk = go * (1 - st) * (1 - a * 0.86), s1 = Math.sin(i.bob), s2 = Math.sin(i.bob * 2), jolt = Math.max(0, Math.sin(i.bob * 2 + 0.9)) ** 6;
    let px = bx + s1 * (0.0075 * walk + 0.021 * st), py = by - Math.abs(s1) * (0.008 * walk + 0.017 * st) - jolt * 0.0025 * walk, pz = s2 * 0.0025 * walk + s1 * 0.012 * st;
    let rx = by * 2.2 + s2 * (0.006 * walk + 0.03 * st) + rise * 0.095 + climb * 0.2 - ly * 0.9 + dip * 0.8, ry = -bx * 2 + s1 * (0.008 * walk + 0.05 * st) + side * 0.08 + lx * 0.95, rz = s1 * (0.013 * walk + 0.045 * st) + roll * 0.05 - lean * 0.05 * (1 - a * 0.6) + lx * 0.7;
    px += lx * 0.18 * (1 - a * 0.75) - lean * 0.006 * free + side * 0.006; py += ly * -0.12 * (1 - a * 0.75) + dip * 0.35 * (1 - a * 0.5) + rise * 0.003;
    // --- holding down automatic fire: the whole weapon shudders and wanders off the line
    this.strain = Math.max(0, this.strain - dt * 2.1); { const q = this.strain * (1 - a * 0.52) * f.heft ** 0.3; px += (Math.sin(t * 71) + Math.sin(t * 47.3 + 2)) * 0.0021 * q + this.pull * 0.004 * q; py += (Math.sin(t * 63 + 1) + Math.sin(t * 38.1)) * 0.0019 * q; rx += Math.sin(t * 57) * 0.007 * q + 0.012 * q; ry += (Math.sin(t * 43 + 3) * 0.009 + this.pull * 0.018) * q; rz += Math.sin(t * 52 + 1) * 0.016 * q; }
    // --- sprint: muzzle down and across the body; slide and crouch: canted
    px += -0.035 * st - 0.02 * i.slide; py += -0.045 * st - 0.012 * i.crouch * free; pz += 0.045 * st; rx += -0.3 * st; ry += 0.62 * st + 0.1 * i.slide; rz += 0.2 * st + (0.24 * i.slide + 0.05 * i.crouch) * free;
    // --- aiming travels in a shallow scoop
    const scoop = Math.sin(Math.PI * clamp(i.aim)) * 0.012 * f.heft; py -= scoop; rz += scoop * 4;
    // --- weapon change
    this.drawT += dt; const down = 0.13 + 0.03 * f.heft, up = 0.24 + 0.12 * f.heft; let show = gun; if (this.old && this.drawT < down) { show = this.old; const k = ease(this.drawT / down); py -= 0.24 * k; rx -= 0.7 * k; rz += 0.3 * k; } else if (this.drawT < down + up) { this.old = null; const k = 1 - (this.drawT - down) / up, e = k * k * k; py -= 0.26 * e; rx -= 0.85 * e + Math.sin(k * Math.PI) * -0.07; rz -= 0.35 * e; ry += 0.25 * e; } else this.old = null;
    for (const g of guns) g.model.visible = g === show; if (gun.id === 'crossbow' && gun.bolt && !this.rel) gun.bolt.visible = gun.ammo > 0;
    // --- reload
    const m = this.reload(dt, gun, f), keep = 1 - a * 0.55; px += m[0] * keep; py += m[1] * keep; pz += m[2] * keep; rx += m[3] * keep; ry += m[4] * keep; rz += m[5] * keep; this.cam.roll += m[5] * 0.045; this.cam.pitch += m[3] * 0.03;
    // --- action, pump, drum
    this.boltT += dt; const travel = this.boltT < 0.085 ? (this.boltT < 0.022 ? this.boltT / 0.022 : 1 - (this.boltT - 0.022) / 0.063) : 0; if (gun.bolt) gun.bolt.position.z = f.rack * Math.max(travel, this.boltHeld ? 0.9 : 0, m[6]);
    this.drum += (this.drumTo - this.drum) * Math.min(1, dt * 16); if ((gun.id === 'launcher' || gun.id === 'revolver') && gun.mag_) gun.mag_.rotation.z = this.drum;
    if (gun.boltAction && !this.rel && gun.bolt) { // lift, back, forward, down: the hand leaves the grip to do it
      const u = i.cool > 0 ? 1 - i.cool / gun.rate : 1, lift = ease(clamp((u - 0.3) / 0.12)) * (1 - ease(clamp((u - 0.78) / 0.1))), pull = ease(clamp((u - 0.42) / 0.14)) * (1 - ease(clamp((u - 0.6) / 0.16))), hold = ease(clamp((u - 0.18) / 0.12)) * (1 - ease(clamp((u - 0.88) / 0.12))), R = gun.hands[1]; gun.bolt.rotation.z = lift * 0.95; gun.bolt.position.z = pull * f.rack; R.position.set(gun.rest.x + (KNOB[0] + 0.012 - gun.rest.x) * hold, gun.rest.y + (KNOB[1] + lift * 0.035 - gun.rest.y) * hold, gun.rest.z + (KNOB[2] + pull * f.rack - gun.rest.z) * hold); rz -= hold * 0.1; rx += hold * 0.05 - pull * 0.02; py -= hold * 0.012; ry += hold * 0.04;
    }
    if (gun.pump && !this.rel) { const p = i.cool > 0 ? Math.sin(clamp((1 - i.cool / gun.rate - 0.3) / 0.52) * Math.PI) : 0; gun.pump_!.position.z = p * 0.085; gun.left.position.copy(gun.home).setZ(gun.home.z + p * 0.085); if (gun.bolt) gun.bolt.position.z = p * 0.05; rx += p * 0.05; rz -= p * 0.09; py -= p * 0.008; }
    // --- compose: hip and sights are two anchors, everything else is an offset
    const e = 1 - a * 0.9; hand.position.set((f.hip[0] + px) * free + px * a * 0.35, (f.hip[1] + py) * free + (py * 0.4 - gun.aim.y * scale) * a, f.hip[2] * free - gun.eye * a + pz + back * 0.034 * (1 - a * 0.35)); hand.rotation.set(f.hip[4] * free + rx * (e * 0.85 + 0.15) * (1 - a * 0.25), f.hip[3] * free + ry * e, rz * (1 - a * 0.65));
  }

  /** Returns [x, y, z, pitch, yaw, roll, action] and moves the left hand and the magazine. */
  private o = [0, 0, 0, 0, 0, 0, 0]; private h = [0, 0, 0, 0, 0, 0]; private g = [0, 0, 0, 0];
  private reload(dt: number, gun: Gun, f: Feel) {
    const r = this.rel, o = this.o, left = gun.left, grab = gun.grab; if (!r) { o.fill(0); left.visible = true; grab.visible = false; left.position.copy(gun.home); left.rotation.z = 0; if (gun.mag_ && !f.port) { gun.mag_.position.set(0, 0, 0); gun.mag_.rotation.x = 0; gun.mag_.visible = true; } if (gun.cover) gun.cover.rotation.x = 0; return o; }
    r.t += dt; const t = r.t, hit = (n: string, at: number, go: () => void) => { if (t >= at && !r.done.has(n)) { r.done.add(n); go(); } }, H = gun.home, A = f.grab, K = f.knob;
    const place = (at: number[], closed: boolean) => { const n = closed ? grab : left; left.visible = !closed; grab.visible = closed; n.position.set(at[0], at[1], at[2]); n.rotation.z = at[3] ?? 0; };
    if (f.port) { // one round at a time
      const L = f.port, each = gun.id === 'shotgun' ? 0.4 : gun.id === 'double' ? 0.42 : gun.id === 'revolver' ? 0.27 : 0.36, end = 0.38 + r.shells * each; const tip = clamp(t / 0.32) * (1 - clamp((t - end) / 0.26)), k = ease(tip), beat = t > 0.3 && t < end ? ((t - 0.3) / each) % 1 : 0, push = Math.max(0, Math.sin(clamp((beat - 0.45) / 0.4) * Math.PI));
      o[0] = -0.07 * k; o[1] = (0.075 + push * 0.008) * k; o[2] = 0.02 * k; o[3] = 0.3 * k + push * 0.025; o[4] = 0.34 * k; o[5] = -0.7 * k - push * 0.03; o[6] = 0;
      if (gun.id === 'double' && gun.pump_) { gun.pump_.rotation.x = -0.62 * k; hit('op', 0.12, () => { this.on('open'); this.dip.v -= 0.2; }); hit('cl', end + 0.16, () => { this.on('close'); this.dip.v -= 0.35; }); } if (gun.id === 'revolver' && gun.mag_) { gun.mag_.position.x = -0.034 * k; hit('op', 0.14, () => this.on('open')); hit('cl', end + 0.14, () => this.on('close')); }
      const fetch = beat < 0.5 ? Math.cos(clamp(beat / 0.5) * Math.PI) * -0.5 + 0.5 : 1 - ease(clamp((beat - 0.72) / 0.28)); const inWork = ease(clamp(t / 0.28)) * (1 - ease(clamp((t - end) / 0.24))); place([H.x + (L[0] + -0.05 * (1 - fetch) - H.x) * inWork, H.y + (L[1] - 0.2 * (1 - fetch) - H.y) * inWork, H.z + (L[2] + 0.1 * (1 - fetch) - H.z) * inWork], inWork > 0.5 && !gun.foreGrip);
      for (let n = 0; n < r.shells; n++) hit('s' + n, 0.3 + each * (n + 0.62), () => { this.on('shell'); this.onMag(false); if (gun.id === 'launcher' || gun.id === 'revolver') this.drumTo += Math.PI / 3; });
      if (gun.pump && r.dry) { const p = Math.sin(clamp((t - end - 0.1) / 0.36) * Math.PI); gun.pump_!.position.z = p * 0.085; if (t > end + 0.05) left.position.z = H.z + p * 0.085; hit('pb', end + 0.12, () => this.on('pumpback')); hit('pf', end + 0.32, () => this.on('pumpfwd')); }
    } else {
      const B = gun.reload, lmg = gun.id === 'lmg', c = lmg ? 0.16 : 0, u = (v: number) => (c + v * (0.93 - c)) * B, rack = u(0.86), home = B + (r.dry ? 0.5 : 0);
      track([[0, 0, 0, 0, 0, 0, 0], [u(0.13), -0.05, 0.06, -0.02, 0.3, 0.3, -0.36], [u(0.3), -0.062, 0.078, -0.025, 0.37, 0.36, -0.46], [u(0.56), -0.055, 0.068, -0.02, 0.3, 0.33, -0.42], [u(0.68), -0.05, 0.09, -0.02, 0.4, 0.31, -0.36], [u(0.76), -0.042, 0.058, -0.01, 0.27, 0.26, -0.28], ...(r.dry ? [[rack + 0.1, -0.03, 0.03, 0.01, 0.1, 0.05, 0.3], [rack + 0.24, -0.026, 0.024, 0.035, 0.15, 0.03, 0.36], [rack + 0.33, 0, 0, 0.005, -0.03, -0.03, 0.1]] : []), [home, 0, 0, 0, 0, 0, 0]], t, o); o[6] = 0;
      // magazine: out, away, new one in with a little overshoot
      const drop = r.dry && !lmg, M = track([[0, 0, 0, 0, 0], [u(0.17), 0, 0, 0, 0], [u(0.21), 0, -0.02, 0, 0], [u(0.34), -0.05, -0.32, 0.1, 0.5], [u(0.42), -0.05, -0.34, 0.1, 0.5], [u(0.58), -0.012, -0.075, 0.018, 0.2], [u(0.64), 0, -0.035, 0, 0], [u(0.69), 0, 0.004, 0, 0], [u(0.72), 0, 0, 0, 0]], t, this.g);
      if (gun.mag_) { gun.mag_.position.set(M[0], M[1], M[2]); gun.mag_.rotation.x = M[3] * 0.5; gun.mag_.visible = !(drop && t > u(0.2) && t < u(0.42)); }
      const q = this.h, handKeys = [[0, H.x, H.y, H.z, 0], [u(0.13), A[0], A[1], A[2], 0], [u(0.2), A[0], A[1], A[2], 0], ...(drop ? [[u(0.3), A[0] - 0.05, A[1] - 0.2, A[2] + 0.12, 0]] : []), [u(0.38), A[0] - 0.05, A[1] - 0.33, A[2] + 0.1, 0], [u(0.58), A[0] - 0.012, A[1] - 0.075, A[2] + 0.018, 0], [u(0.69), A[0], A[1] + 0.004, A[2], 0], [u(0.74), A[0], A[1] - 0.05, A[2], 0], [u(0.785), A[0], A[1] - 0.01, A[2], 0], ...(r.dry ? [[rack, K[0], K[1], K[2] - 0.01, 0.5], [rack + 0.06, K[0], K[1], K[2], 0.5], [rack + 0.17, K[0], K[1], K[2] + f.rack, 0.5], [rack + 0.21, K[0] - 0.02, K[1] + 0.01, K[2] + f.rack + 0.02, 0.4]] : []), [home - 0.03, H.x, H.y, H.z, 0]];
      track(handKeys, t, q); place(q, !gun.foreGrip && t > u(0.07) && t < home - 0.12); if (gun.foreGrip) left.rotation.z = q[3];
      if (r.dry) { const p = t < rack + 0.06 ? 0 : t < rack + 0.17 ? ease((t - rack - 0.06) / 0.11) : t < rack + 0.21 ? 1 - (t - rack - 0.17) / 0.04 : 0; o[6] = p; if (t > rack + 0.17) this.boltHeld = false; hit('bb', rack + 0.08, () => this.on('boltback')); hit('bf', rack + 0.2, () => { this.on('boltfwd'); this.back.v += 0.35; }); }
      if (gun.cover) { gun.cover.rotation.x = -1.15 * ease(clamp((t - 0.22) / 0.3)) * (1 - ease(clamp((t - u(0.78)) / 0.2))); hit('op', 0.24, () => this.on('open')); hit('cl', u(0.78) + 0.17, () => { this.on('close'); this.dip.v -= 0.25; }); }
      hit('mo', u(0.175), () => { this.on('magout'); if (drop && gun.mag_) this.onDrop(gun.mag_); }); if (gun.id === 'crossbow' && gun.bolt) gun.bolt.visible = t > u(0.6); hit('mi', u(0.665), () => { this.on('magin'); this.onMag(true); this.dip.v += 0.2; }); hit('sl', u(0.785), () => { this.on('slap'); this.dip.v += 0.16; });
    }
    if (t >= r.len) this.rel = null; return o;
  }
}
