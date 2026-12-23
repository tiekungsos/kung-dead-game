// Living and dead bodies near the camera. Close zombies get flinches, head tracking, their own posture and blended
// clip changes on top of the baked animation; the dead become ragdolls that fall the way they were hit.
import * as THREE from 'three';
import type { HordeModel } from './horde';
import { WATER } from './space';

export const LIVE = 40, RAG = 54;
const N = 16, PART = ['Hips', 'Spine', 'neck', 'head_end', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const RAD = [0.1, 0.11, 0.07, 0.07, 0.07, 0.05, 0.05, 0.07, 0.05, 0.05, 0.09, 0.06, 0.05, 0.09, 0.06, 0.05];
const STICK = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 7], [2, 4], [2, 7], [0, 4], [0, 7], [0, 10], [0, 13], [10, 13], [1, 10], [1, 13], [4, 13], [7, 10], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15]];
/** Pairs that may not get closer than this share of their straight length: keeps necks, knees and elbows from folding flat. */
const APART: [number, number, number][] = [[3, 1, 0.8], [3, 4, 0.75], [3, 7, 0.75], [10, 12, 0.62], [13, 15, 0.62], [1, 11, 0.84], [1, 14, 0.84], [2, 11, 0.8], [2, 14, 0.8], [4, 6, 0.45], [7, 9, 0.45], [11, 14, 0.7], [12, 15, 0.8], [2, 0, 0.9]];
/** Pairs that may not get further apart than a living joint allows: elbows from hips (arms never fly straight up), knee from knee and foot from foot (no splits). Lengths are in thighs, or in the reach of an arm held level. */
const SPAN: [number, number, 'arm' | 'thigh', number][] = [[5, 0, 'arm', 0.94], [8, 0, 'arm', 0.94], [11, 14, 'thigh', 1.15], [12, 15, 'thigh', 1.6]];
/** Which point carries which: a limb is dragged along by the one before it, the way flesh and tendons do. */
const UPON = [1, 1, 1, 2, 1, 4, 5, 1, 7, 8, 0, 10, 11, 0, 13, 14];
const HIT: Record<string, number> = { head: 3, body: 1, core: 1, armL: 5, armR: 8, legL: 11, legR: 14 };

export interface Pose { reach: number; fp: number; fpv: number; fy: number; fyv: number; fr: number; frv: number; look: number; lean: number; clip: string; fade: number; from: Float32Array | null; fromJ: Float32Array | null; row: number; last?: Float32Array; lastJ?: Float32Array; style: [number, number, number, number, number]; flail: number }
export const newPose = (): Pose => ({ reach: 0, fp: 0, fpv: 0, fy: 0, fyv: 0, fr: 0, frv: 0, look: 0, lean: 0, clip: '', fade: 0, from: null, fromJ: null, row: -1, style: [Math.random() * 0.3 - 0.06, (Math.random() - 0.5) * 0.34, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.45, Math.random() * 6], flail: 0 });
/** A settled body: its row in the bone texture, where its hips and chest lie, whether it leans on a wall or lies face down. */
export interface Rest { row: number; x: number; z: number; cx: number; cz: number; sit: boolean; prone: boolean; high: number }
export interface Push { x: number; y: number; z: number; part: string }
interface Doll { owner: object; row: number; p: Float32Array; q: Float32Array; rest: Float32Array; min: Float32Array; stiff: Float32Array; span: Float32Array; thigh: number; m: THREE.Matrix4; inv: THREE.Matrix4; M0: Float32Array; J0: Float32Array; pel: THREE.Quaternion; chest: THREE.Quaternion; dir: THREE.Vector3[]; t: number; calm: number; asleep: boolean; wet: boolean; hit: boolean; goal: Goal | null }
interface Goal { from: Float32Array; row: number; m: THREE.Matrix4; t: number; secs: number }
/** When each point starts and stops moving while a body gets up: feet first, then hips, the head last; hands push off the floor. */
const RISE: [number, number][] = [[0.14, 0.86], [0.2, 0.93], [0.26, 0.97], [0.34, 1], [0.24, 0.95], [0.42, 1], [0.5, 1], [0.24, 0.95], [0.42, 1], [0.5, 1], [0.12, 0.84], [0.04, 0.7], [0, 0.45], [0.12, 0.84], [0.08, 0.78], [0.1, 0.56]];

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), mt = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();

export class Bodies {
  private idx: number[]; private dolls: (Doll | null)[] = Array(RAG).fill(null); private used = 0; private dirtyLo = 1e9; private dirtyHi = -1; private D: THREE.Matrix4[]; private Q: THREE.Quaternion[]; private F: THREE.Vector3[]; private b: Record<string, number> = {};
  ground: (x: number, z: number, y: number) => number = () => 0; push: (p: THREE.Vector3) => void = () => {}; onLand: (p: THREE.Vector3, wet: boolean, v: number) => void = () => {};
  constructor(private h: HordeModel) { this.idx = PART.map((n) => h.names.indexOf(n)); h.names.forEach((n, i) => (this.b[n] = i)); this.D = h.names.map(() => new THREE.Matrix4()); this.Q = h.names.map(() => new THREE.Quaternion()); this.F = h.names.map(() => new THREE.Vector3()); }
  begin() { this.used = 0; }
  private touch(row: number) { this.dirtyLo = Math.min(this.dirtyLo, row); this.dirtyHi = Math.max(this.dirtyHi, row); }
  /** Send only the changed rows to the GPU. */
  flush() { if (this.dirtyHi < 0) return; this.h.upload(this.dirtyLo, this.dirtyHi); this.dirtyLo = 1e9; this.dirtyHi = -1; }

  strike(p: Pose, dirX: number, dirZ: number, yaw: number, part: string, power: number) {
    const s = Math.sin(yaw), k = Math.cos(yaw), lx = dirX * k - dirZ * s, lz = dirX * s + dirZ * k, side = part === 'armL' || part === 'legL' ? 1 : part === 'armR' || part === 'legR' ? -1 : Math.random() < 0.5 ? 0.6 : -0.6, up = part === 'head' ? 1.5 : part === 'body' || part === 'core' ? 1 : 0.6;
    p.fpv = Math.max(-16, Math.min(16, p.fpv + lz * power * 2.4 * up)); p.frv += -lx * power * 1.6; p.fyv += side * -lz * power * 2.6; p.flail = Math.min(1, p.flail + power * 0.16);
  }

  /** Pose one nearby zombie; returns its row, or the baked row when the budget is spent. */
  live(p: Pose, row: number, clip: string, dt: number, look: number, turn: number, time: number, limp = false, reach = 0) {
    if (this.used >= LIVE) { p.row = -1; p.clip = clip; p.from = null; return row; }
    const h = this.h, n = h.jointCount, out = h.extra + this.used++, B = h.bones, J = h.joints, r0 = Math.floor(row), f = row - r0, o = out * n * 16, oj = out * n * 3, i0 = r0 * n * 16, i1 = i0 + n * 16, j0 = r0 * n * 3, j1 = j0 + n * 3;
    if (p.clip && p.clip !== clip && p.last) { p.from = p.last.slice(); p.fromJ = p.lastJ!.slice(); p.fade = 1; } p.clip = clip;
    p.fade = Math.max(0, p.fade - dt * (clip === 'claw' ? 7 : 4.2)); const fd = p.from && p.fade > 0 ? p.fade * p.fade * (3 - 2 * p.fade) : 0; if (!fd) { p.from = p.fromJ = null; }
    const steps = Math.max(1, Math.ceil(dt / 0.01)), s = dt / steps; for (let i = 0; i < steps; i++) { p.fpv += (-130 * p.fp - 13 * p.fpv) * s; p.fp += p.fpv * s; p.fyv += (-110 * p.fy - 12 * p.fyv) * s; p.fy += p.fyv * s; p.frv += (-120 * p.fr - 13 * p.frv) * s; p.fr += p.frv * s; }
    p.look += (Math.max(-0.95, Math.min(0.95, look)) - p.look) * Math.min(1, dt * 3.4); p.lean += (Math.max(-0.22, Math.min(0.22, turn * 0.09)) - p.lean) * Math.min(1, dt * 5); p.flail *= Math.exp(-dt * 3.5); p.reach += (reach - p.reach) * Math.min(1, dt * 4);
    const [hunch, tilt, armL, armR, ph] = p.style, k = limp ? 0.25 : clip[1] === '_' ? 0.45 : 1,  wob = Math.sin(time * 1.7 + ph) * 0.04, tw = Math.sin(time * 9 + ph * 3) * 0.03 * (Math.sin(time * 0.9 + ph * 2) > 0.75 ? 2.4 : 0.25);
    const hang = (side: string) => Math.min(1, Math.max(0, (J[j0 + this.b[side + 'Arm'] * 3 + 1] - J[j0 + this.b[side + 'Hand'] * 3 + 1] + 0.05) / 0.4)), rl = p.reach * hang('Left'), rr = p.reach * hang('Right'); // an arm the actor already holds out is not lifted over the head
    for (let j = 0; j < n; j++) {
      const D = this.D[j], par = h.parent[j], name = h.names[j]; if (par >= 0) D.copy(this.D[par]); else D.identity();
      const at = (e: number) => { const v = J[j0 + j * 3 + e] * (1 - f) + J[j1 + j * 3 + e] * f; return fd ? v + (p.fromJ![j * 3 + e] - v) * fd : v; }; a.set(at(0), at(1), at(2)); let rx = 0, ry = 0, rz = 0;
      if (name === 'Hips') { rz = p.lean * 0.5 + p.fr * 0.25; rx = p.fp * 0.12; } else if (name === 'Spine02') { rx = hunch * 0.5 * k + p.fp * 0.3; ry = p.fy * 0.3; rz = tilt * 0.25 * k + p.fr * 0.4; } else if (name === 'Spine') { rx = hunch * 0.5 * k + p.fp * 0.4; ry = p.fy * 0.7 + p.look * 0.2; rz = p.lean + p.fr * 0.4 + wob; }
      else if (name === 'neck') { ry = p.look * 0.35; rx = -hunch * 0.6 * k + p.fp * 0.35 - p.reach * 0.22; rz = tilt * 0.6 * k + p.fr * 0.4; } else if (name === 'Head') { ry = p.look * 0.45 + tw; rx = -hunch * 0.3 * k + p.fp * 0.6 - p.reach * 0.2; rz = tilt * 0.6 * k + tw; }
      else if (name === 'LeftArm') { rx = armL * k - p.fp * 0.8 - rl * (1.12 + 0.2 * Math.sin(time * 5.1 + ph)); rz = p.flail * 0.7 - rl * 0.12; } else if (name === 'RightArm') { rx = armR * k - p.fp * 0.8 - rr * (0.86 + 0.24 * Math.sin(time * 4.3 + ph * 2)); rz = -p.flail * 0.7 + rr * 0.12; } else if (name === 'LeftForeArm' || name === 'RightForeArm') rx = -p.flail * 0.8 + wob * 2 - p.reach * 0.25;
      const l = this.F[j].copy(a).applyMatrix4(D);
      if (rx || ry || rz) { q1.setFromAxisAngle(Y, ry).multiply(q2.setFromAxisAngle(X, rx)).multiply(q3.setFromAxisAngle(Z, rz)); mt.makeRotationFromQuaternion(q1); D.premultiply(this.T.makeTranslation(-l.x, -l.y, -l.z)).premultiply(mt).premultiply(this.T.makeTranslation(l.x, l.y, l.z)); }
      const E = mt.elements; for (let e = 0; e < 16; e++) { const v = B[i0 + j * 16 + e] * (1 - f) + B[i1 + j * 16 + e] * f; E[e] = fd ? v + (p.from![j * 16 + e] - v) * fd : v; }
      mt.premultiply(D).toArray(B, o + j * 16); J[oj + j * 3] = l.x; J[oj + j * 3 + 1] = l.y; J[oj + j * 3 + 2] = l.z;
    }
    p.last ??= new Float32Array(n * 16); p.lastJ ??= new Float32Array(n * 3); p.last.set(B.subarray(o, o + n * 16)); p.lastJ.set(J.subarray(oj, oj + n * 3)); p.row = out; this.touch(out); return out;
  }
  private T = new THREE.Matrix4();

  // ---------- ragdolls ----------
  private frame(p: THREE.Vector3[] | null, l: number, r: number, lo: number, hi: number, get: (i: number, o: THREE.Vector3) => THREE.Vector3, out: THREE.Quaternion) { get(l, a).sub(get(r, b)).normalize(); get(hi, c).sub(get(lo, b)); c.addScaledVector(a, -c.dot(a)).normalize(); d.crossVectors(a, c); mt.makeBasis(a, c, d); void p; return out.setFromRotationMatrix(mt); }
  drop(owner: object, row: number, m: THREE.Matrix4, vel: THREE.Vector3, hits: Push[]): number {
    let s = this.dolls.findIndex((x) => !x); if (s < 0) return -1; const h = this.h, n = h.jointCount, r = Math.floor(row), out = h.extra + LIVE + s, M0 = h.bones.slice(r * n * 16, (r + 1) * n * 16), J0 = h.joints.slice(r * n * 3, (r + 1) * n * 3), get = (i: number, o: THREE.Vector3) => o.fromArray(J0, this.idx[i] * 3);
    const p = new Float32Array(N * 3), rest = new Float32Array(STICK.length), min = new Float32Array(APART.length), stiff = new Float32Array(APART.length); for (let i = 0; i < N; i++) get(i, a).applyMatrix4(m).toArray(p, i * 3);
    const len = (i: number, j: number) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]); STICK.forEach(([i, j], k) => (rest[k] = len(i, j)));
    const full: Record<string, number> = { '10,12': len(10, 11) + len(11, 12), '13,15': len(13, 14) + len(14, 15), '4,6': len(4, 5) + len(5, 6), '7,9': len(7, 8) + len(8, 9), '11,14': 0.16, '12,15': 0.16, '1,11': len(1, 0) + len(10, 11), '1,14': len(1, 0) + len(13, 14), '2,11': len(2, 0) + len(10, 11), '2,14': len(2, 0) + len(13, 14) }; APART.forEach(([i, j], z) => (stiff[z] = Math.min((full[`${i},${j}`] ?? len(i, j)) * 0.96, len(i, j)))); APART.forEach(([i, j, k], z) => (min[z] = Math.min((full[`${i},${j}`] ?? len(i, j)) * k, len(i, j) * 0.98)));
    const q = p.slice(), dt = 1 / 120; for (let i = 0; i < N; i++) for (const [e, v] of [vel.x, vel.y, vel.z].entries()) q[i * 3 + e] -= v * dt;
    // Several rounds at once push harder, but a body is never kicked into a somersault.
    let sx = 0, sy = 0, sz = 0; for (const u of hits) { sx += u.x; sy += u.y; sz += u.z; } const boom = sy > 2.5, lift = Math.min(1, 2.5 / Math.max(0.01, sy * Math.min(1, 5 / Math.max(0.01, Math.hypot(sx, sy, sz))))), cap = Math.min(1, (boom ? 5 : 3.1) / Math.max(0.01, Math.hypot(sx, sy, sz)));
    for (const u of hits) { const at = HIT[u.part] ?? 1; for (let i = 0; i < N; i++) { const g = i === at ? 1 : len(i, at) < 0.35 ? 0.5 : i >= 10 ? (boom ? 0.72 : u.part[0] === 'l' ? 0.4 : [0.42, 0.24, 0.08][(i - 10) % 3]) : i === 0 ? (boom ? 0.8 : 0.5) : boom ? 0.85 : 0.66; q[i * 3] -= u.x * g * cap * dt; q[i * 3 + 1] -= u.y * g * cap * lift * dt; q[i * 3 + 2] -= u.z * g * cap * dt; } }
    const thigh = len(10, 11), span = new Float32Array(SPAN.map(([i, j, k, f]) => Math.max(k === 'arm' ? 0 : len(i, j), (k === 'thigh' ? thigh : Math.hypot(len(0, 1), len(4, 5) + 0.17)) * f)));
    const doll: Doll = { owner, row: out, p, q, rest, min, stiff, span, thigh, m: m.clone(), inv: m.clone().invert(), M0, J0, pel: this.frame(null, 10, 13, 0, 1, get, new THREE.Quaternion()).clone().invert(), chest: this.frame(null, 4, 7, 0, 2, get, new THREE.Quaternion()).clone().invert(), dir: [], t: 0, calm: 0, asleep: false, wet: false, hit: false, goal: null };
    this.dolls[s] = doll; this.write(doll); return out;
  }
  /** The dead lying about the city: people dropped from many stances until they come to rest, and kept as fixed poses. */
  settle(count: number): Rest[] {
    const ground = this.ground, push = this.push, land = this.onLand, h = this.h, n = h.jointCount, out: Rest[] = [], rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), from: [string, number][] = [['i_zombie', 0], ['w_drunk', 0], ['r_drunk', 0], ['w_limp', 0], ['claw', 0], ['w_old', 0], ['p_run', 0], ['crawl', 0]]; this.onLand = () => {}; this.ground = () => 50;
    for (let k = 0; k < count; k++) {
      // half start from a fall already caught on film and are pushed about, a quarter topple stiff, a quarter slide down a wall
      const way = k % 4, sit = way === 3, c = h.clips[(way < 2 ? 'shot' : sit ? 'i_zombie' : from[Math.floor(rnd() * from.length)][0]) as never] as { start: number; frames: number }, row = c.start + (way < 2 ? Math.floor(c.frames * (0.86 + rnd() * 0.1)) : Math.floor(rnd() * (c.frames - 2))), a0 = rnd() * 6.28, sp = way < 2 ? 2 + rnd() * 2.4 : 3.2 + rnd() * 1.6, turned = way === 0, m = new THREE.Matrix4().makeTranslation(0, turned ? 50.4 : 50, 0).multiply(new THREE.Matrix4().makeRotationZ(turned ? Math.PI : 0)), who = {}, part = ['armL', 'armR', 'legL', 'legR', 'head', 'body'], hits: Push[] = sit ? [] : way < 2 ? [0, 1, 2].map(() => ({ x: Math.sin(a0 + rnd() * 2) * sp, y: 0.6 + rnd() * 1.6, z: Math.cos(a0 + rnd() * 2) * sp, part: part[Math.floor(rnd() * 4)] })) : [{ x: Math.sin(a0) * sp, y: 0.5, z: Math.cos(a0) * sp, part: rnd() < 0.6 ? 'head' : 'body' }];
      const id = this.drop(who, row, m, new THREE.Vector3(way === 2 ? Math.sin(a0) * 0.7 : 0, 0, way === 2 ? Math.cos(a0) * 0.7 : 0), hits); if (id < 0) break; const s = this.dolls.find((d) => d?.owner === who)!; this.push = () => {};
      const lean = (rnd() - 0.5) * 0.34, foot = (e: number) => (rnd() < 0.35 ? [e * 0.14, 0.4, 0.42, e * 0.16, 0.07, 0.5 + rnd() * 0.12] : [e * (0.13 + rnd() * 0.08), 0.12, 0.56, e * (0.16 + rnd() * 0.2), 0.08, 0.97]), L = foot(1), R = foot(-1), pins: [number, number, number, number][] = [[0, 0, 0.12, 0.16], [1, lean * 0.45, 0.4, 0.12], [2, lean, 0.6, 0.13], [11, L[0], L[1], L[2]], [12, L[3], L[4], L[5]], [14, R[0], R[1], R[2]], [15, R[3], R[4], R[5]], [10, 0.09, 0.12, 0.17], [13, -0.09, 0.12, 0.17]];
      for (let i = 0; i < 620; i++) { s.t += 1 / 120; this.solve(s, 1 / 120); if (sit) { for (const [q, x, y, z] of pins) { const o = q * 3, f = i < 60 ? 0.12 : 0.3; for (const [e, v] of [x, 50 + y, z].entries()) { const d = (v - s.p[o + e]) * f; s.p[o + e] += d; s.q[o + e] += d * 0.92; } } for (let q = 0; q < N; q++) if (s.p[q * 3 + 2] < 0.1 && q < 10) s.p[q * 3 + 2] = 0.1; } } this.write(s);
      const to = h.extra + LIVE + RAG + 2 + k; h.bones.copyWithin(to * n * 16, id * n * 16, (id + 1) * n * 16); h.joints.copyWithin(to * n * 3, id * n * 3, (id + 1) * n * 3); this.free(who); this.touch(to);
      { const F = new THREE.Matrix4().makeTranslation(0, -50, 0).multiply(m); for (let j = 0; j < n; j++) { mt.fromArray(h.bones, (to * n + j) * 16).premultiply(F).toArray(h.bones, (to * n + j) * 16); a.fromArray(h.joints, (to * n + j) * 3).applyMatrix4(F).toArray(h.joints, (to * n + j) * 3); } }
      const J = (i: number) => new THREE.Vector3().fromArray(h.joints, (to * n + this.idx[i]) * 3), hip = J(0), neck = J(2), up = J(4).sub(J(7)).cross(neck.clone().sub(hip)).normalize(); out.push({ row: to, x: hip.x, z: hip.z, cx: (hip.x + neck.x) / 2, cz: (hip.z + neck.z) / 2, sit, prone: up.y < -0.5, high: neck.y });
    }
    this.ground = ground; this.push = push; this.onLand = land; return out;
  }
  free(owner: object) { const i = this.dolls.findIndex((x) => x?.owner === owner); if (i >= 0) this.dolls[i] = null; }
  /** Explosions and stray rounds shove the dead too. */
  shove(at: THREE.Vector3, r: number, power: number) { for (const s of this.dolls) if (s) for (let i = 0; i < N; i++) { const x = s.p[i * 3] - at.x, y = s.p[i * 3 + 1] - at.y + 0.5, z = s.p[i * 3 + 2] - at.z, l = Math.hypot(x, y, z); if (l < r) { const k = ((1 - l / r) * power) / 120 / Math.max(0.2, l); s.q[i * 3] -= x * k; s.q[i * 3 + 1] -= y * k; s.q[i * 3 + 2] -= z * k; s.asleep = false; s.t = Math.min(s.t, 3); s.calm = 0; } } }
  /** Feet do not pass through the fallen: whoever walks into a body moves the part that is in the way. */
  tread(w: { x: number; y: number; z: number; vx: number; vz: number; r: number; heavy: number }[]) { for (const s of this.dolls) if (s && !s.goal) for (const t of w) { const sp = Math.hypot(t.vx, t.vz); if (sp < 0.4 || Math.abs(s.p[0] - t.x) > 1.6 || Math.abs(s.p[2] - t.z) > 1.6 || Math.abs(s.p[1] - t.y) > 1.2) continue; for (let i = 0; i < N; i++) { const o = i * 3, x = s.p[o] - t.x, z = s.p[o + 2] - t.z, l = Math.hypot(x, z), R = t.r + 0.04; if (l > R || s.p[o + 1] > t.y + 0.55) continue; const k = (R - l) * 0.22 * Math.min(1.4, t.heavy) / Math.max(0.05, l); s.p[o] += x * k + t.vx * 0.0011; s.p[o + 2] += z * k + t.vz * 0.0011; s.p[o + 1] += 0.0012; s.asleep = false; s.calm = 0; s.t = Math.min(s.t, 4); } } }
  /** Bodies on the move, for what they run into: place and speed of the hips. */
  movers(see: (x: number, y: number, z: number, vx: number, vy: number, vz: number, owner: object) => void) { for (const s of this.dolls) if (s && !s.asleep && !s.goal) { const v = 120, x = (s.p[0] - s.q[0]) * v, y = (s.p[1] - s.q[1]) * v, z = (s.p[2] - s.q[2]) * v; if (x * x + z * z > 0.6) see(s.p[0], s.p[1], s.p[2], x, y, z, s.owner); } }
  centre(owner: object, out: THREE.Vector3) { const s = this.dolls.find((x) => x?.owner === owner); return s ? out.fromArray(s.p, 0) : null; }
  /** Let a fixed body start moving from exactly how it lay. */
  wake(row: number, pose: Pose, f: THREE.Matrix4) { const h = this.h, n = h.jointCount; pose.last = new Float32Array(n * 16); pose.lastJ = new Float32Array(n * 3); for (let j = 0; j < n; j++) { mt.fromArray(h.bones, (row * n + j) * 16).premultiply(f).toArray(pose.last, j * 16); a.fromArray(h.joints, (row * n + j) * 3).applyMatrix4(f).toArray(pose.lastJ, j * 3); } pose.clip = 'ragdoll'; }
  /** Hand a ragdoll back to the animation: its last pose, expressed in the zombie's new frame, to blend from. */
  rise(owner: object, m: THREE.Matrix4, pose: Pose) {
    const s = this.dolls.find((x) => x?.owner === owner); if (!s) return; const h = this.h, n = h.jointCount, T = m.clone().invert().multiply(s.m); pose.last = new Float32Array(n * 16); pose.lastJ = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) { mt.fromArray(h.bones, (s.row * n + j) * 16).premultiply(T).toArray(pose.last, j * 16); a.fromArray(h.joints, (s.row * n + j) * 3).applyMatrix4(T).toArray(pose.lastJ, j * 3); } pose.clip = 'ragdoll'; this.free(owner);
  }
  /** Which way a body that lies there would face once it sat or pushed itself up. */
  facing(owner: object) { const s = this.dolls.find((x) => x?.owner === owner); if (!s) return 0; const p = s.p; a.set(p[12] - p[21], p[13] - p[22], p[14] - p[23]); b.set(p[6] - p[0], p[7] - p[1], p[8] - p[2]); const k = a.cross(b).y > 0 ? -1 : 1; return Math.atan2(b.x * k, b.z * k); }
  /** Get up from however it lies, joint by joint, into row `row` standing at `m`. */
  raise(owner: object, m: THREE.Matrix4, row: number, secs: number) { const s = this.dolls.find((x) => x?.owner === owner); if (!s) return false; s.goal = { from: s.p.slice(), row: Math.floor(row), m: m.clone(), t: 0, secs }; s.m.copy(m); s.inv.copy(m).invert(); /* drawn from its new place at once, or it would jump by as far as it slid */ this.write(s); s.asleep = false; s.t = 2; return true; }
  /** Shot while getting up: it drops again from exactly there. */
  limp(owner: object, hits: Push[]) { const s = this.dolls.find((x) => x?.owner === owner); if (!s?.goal) return; s.goal = null; s.t = s.calm = 0; s.hit = false; s.q.set(s.p); for (const u of hits.slice(0, 3)) for (let i = 0; i < 10; i++) { s.q[i * 3] -= (u.x * 0.3) / 120; s.q[i * 3 + 2] -= (u.z * 0.3) / 120; } }
  private climb(s: Doll, dt: number) {
    const g = s.goal!, n = this.h.jointCount; g.t = Math.min(1, g.t + dt / g.secs); s.q.set(s.p);
    for (let i = 0; i < N; i++) { const [f, t] = RISE[i], u = Math.min(1, Math.max(0, (g.t - f) / (t - f))), k = u * u * (3 - 2 * u), o = i * 3; a.fromArray(this.h.joints, (g.row * n + this.idx[i]) * 3).applyMatrix4(g.m); for (let e = 0; e < 3; e++) s.p[o + e] = g.from[o + e] + ((e ? (e > 1 ? a.z : a.y) : a.x) - g.from[o + e]) * k; s.p[o + 1] += (i === 12 || i === 15 ? 0.05 : 0) * Math.sin(Math.PI * k); }
    this.join(s, 0, 14); this.write(s);
  }
  step(dt: number, alive: Set<object>) {
    for (let i = 0; i < RAG; i++) {
      const s = this.dolls[i]; if (!s) continue; if (!alive.has(s.owner)) { this.dolls[i] = null; continue; } if (s.goal) { this.climb(s, dt); continue; } if (s.asleep) continue; s.t += dt;
      const n = Math.min(6, Math.max(1, Math.round(dt * 120))), h = dt / n; let fast = 0; for (let k = 0; k < n; k++) fast = this.solve(s, h); s.calm = fast < 0.12 ? s.calm + dt : 0; if (s.t > 7 || (s.t > 1 && s.calm > 0.5)) s.asleep = true; this.write(s);
    }
  }
  private solve(s: Doll, h: number) {
    const { p, q } = s, drag = Math.exp(-(s.t < 0.25 ? 2.2 : 0.7) * h), k = h * 120; let fast = 0; const tone = Math.max(0, 1 - s.t / 0.75); // muscles hold for a moment, so the hit tips the body before it goes slack
    for (let i = 0; i < N; i++) {
      const o = i * 3, wet = p[o + 1] < WATER && this.ground(p[o], p[o + 2], p[o + 1]) < WATER, w = wet ? Math.exp(-5.5 * h) : 1; let vx = (p[o] - q[o]) * drag * w, vy = (p[o + 1] - q[o + 1]) * drag * w, vz = (p[o + 2] - q[o + 2]) * drag * w; const v = Math.hypot(vx, vy, vz) / h; fast = Math.max(fast, v); if (v > 9) { const c = 9 / v; vx *= c; vy *= c; vz *= c; }
      if (wet && !s.wet && vy / h < -0.8) { s.wet = true; this.onLand(a.set(p[o], WATER, p[o + 2]), true, -vy / h); }
      const float = wet ? (i <= 2 || i === 4 || i === 7 ? 15 : 10.4) * Math.min(1, (WATER - p[o + 1]) / 0.12) : 0; q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2]; p[o] += vx; p[o + 1] += vy + (float - 9.8) * h * h; p[o + 2] += vz; void k;
    }
    const hold = 1 - Math.exp(-(s.t < 0.7 ? 7 : 3.2) * h); for (let i = 0; i < N; i++) { const o = i * 3, u = UPON[i] * 3; if (u !== o) for (let e = 0; e < 3; e++) q[o + e] -= (p[u + e] - q[u + e] - (p[o + e] - q[o + e])) * hold; }
    this.join(s, h, 9, tone);
    for (const i of [0, 3, 6, 9, 12, 15]) { a.set(p[i * 3], p[i * 3 + 1] - 0.5, p[i * 3 + 2]); const x = a.x, z = a.z; this.push(a); p[i * 3] += a.x - x; p[i * 3 + 2] += a.z - z; } return fast;
  }
  /** Bones keep their length, joints their range, and nothing sinks into the floor. */
  private join(s: Doll, h: number, times: number, tone = 0) {
    const { p, q } = s;
    for (let it = 0; it < times; it++) {
      for (let c = 0; c < STICK.length; c++) this.pull(p, STICK[c][0] * 3, STICK[c][1] * 3, s.rest[c], 1);
      for (let c = 0; c < APART.length; c++) this.pull(p, APART[c][0] * 3, APART[c][1] * 3, s.min[c] + (s.stiff[c] - s.min[c]) * tone, 2);
      for (let c = 0; c < SPAN.length; c++) this.pull(p, SPAN[c][0] * 3, SPAN[c][1] * 3, Math.max(s.span[c], 0), 3);
      // knees bend forwards
      a.set(p[30] - p[39], p[31] - p[40], p[32] - p[41]); b.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]); d.crossVectors(a, b).normalize(); this.hinge(p, 30, 33, 36, 1); this.hinge(p, 39, 42, 45, 1);
      // and thighs hardly swing back past the hips
      for (const [u, k] of [[30, 33], [39, 42]]) { const back = (p[k] - p[u]) * d.x + (p[k + 1] - p[u + 1]) * d.y + (p[k + 2] - p[u + 2]) * d.z + 0.3 * s.thigh; if (back < 0) for (let e = 0; e < 3; e++) { const v = (e ? (e > 1 ? d.z : d.y) : d.x) * back * 0.25; p[k + e] -= v; p[u + e] += v; } }
      for (let i = 0; i < N; i++) { const o = i * 3, g = this.ground(p[o], p[o + 2], p[o + 1]) + RAD[i]; if (p[o + 1] < g) { if (!s.hit && h > 0 && i < 4 && it === 0) { const v = (q[o + 1] - p[o + 1]) / h; if (v > 0.8) { s.hit = true; this.onLand(a.set(p[o], g, p[o + 2]), false, v); } } p[o + 1] = g; q[o] += (p[o] - q[o]) * 0.09; q[o + 2] += (p[o + 2] - q[o + 2]) * 0.09; if (q[o + 1] > g) q[o + 1] = g + (q[o + 1] - g) * 0.2; } }
    }
  }
  private pull(p: Float32Array, i: number, j: number, len: number, mode: number) { const x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.hypot(x, y, z) || 1e-5; if ((mode === 2 && l > len) || (mode === 3 && l < len)) return; const k = ((l - len) / l) * 0.5; p[i] += x * k; p[i + 1] += y * k; p[i + 2] += z * k; p[j] -= x * k; p[j + 1] -= y * k; p[j + 2] -= z * k; }
  private hinge(p: Float32Array, i: number, m: number, j: number, sign: number) { const k = ((p[m] - (p[i] + p[j]) / 2) * d.x + (p[m + 1] - (p[i + 1] + p[j + 1]) / 2) * d.y + (p[m + 2] - (p[i + 2] + p[j + 2]) / 2) * d.z) * sign; if (k > -0.01) return; const f = -(k + 0.01) * 0.5 * sign; for (let e = 0; e < 3; e++) { const v = (e ? (e > 1 ? d.z : d.y) : d.x) * f * 0.5; p[m + e] += v; p[i + e] -= v * 0.5; p[j + e] -= v * 0.5; } } // equal and opposite, so joints never create motion

  /** Turn the points back into bone matrices: hips and chest are full frames, limbs follow with the least twist. */
  private write(s: Doll) {
    const h = this.h, n = h.jointCount, get = (i: number, o: THREE.Vector3) => o.fromArray(s.p, i * 3).applyMatrix4(s.inv), Q = this.Q, F = this.F, J0 = s.J0, I = this.b, pel = this.frame(null, 10, 13, 0, 1, get, new THREE.Quaternion()).multiply(s.pel), chest = this.frame(null, 4, 7, 0, 2, get, new THREE.Quaternion()).multiply(s.chest);
    const swing = (from: number, to: number, base: THREE.Quaternion, out: THREE.Quaternion) => { a.fromArray(J0, this.idx[to] * 3).sub(b.fromArray(J0, this.idx[from] * 3)).normalize().applyQuaternion(base); get(to, c).sub(get(from, b)).normalize(); return out.setFromUnitVectors(a, c).multiply(base); };
    const head = swing(2, 3, chest, new THREE.Quaternion());
    for (let j = 0; j < n; j++) Q[j].copy(chest); Q[I.Hips].copy(pel); Q[I.Spine02].slerpQuaternions(pel, chest, 0.33); Q[I.Spine01].slerpQuaternions(pel, chest, 0.67); Q[I.neck].slerpQuaternions(chest, head, 0.5); for (const k of ['Head', 'head_end', 'headfront']) if (k in I) Q[I[k]].copy(head);
    for (const [side, sh, hip] of [['Left', 4, 10], ['Right', 7, 13]] as const) { swing(sh, sh + 1, chest, Q[I[side + 'Arm']]); swing(sh + 1, sh + 2, Q[I[side + 'Arm']], Q[I[side + 'ForeArm']]); Q[I[side + 'Hand']].copy(Q[I[side + 'ForeArm']]); swing(hip, hip + 1, pel, Q[I[side + 'UpLeg']]); swing(hip + 1, hip + 2, Q[I[side + 'UpLeg']], Q[I[side + 'Leg']]); Q[I[side + 'Foot']].copy(Q[I[side + 'Leg']]); Q[I[side + 'ToeBase']].copy(Q[I[side + 'Leg']]); }
    for (let j = 0; j < n; j++) {
      const par = h.parent[j]; a.fromArray(J0, j * 3); if (par < 0 || j === I.Hips) get(0, F[j]); else F[j].copy(a).sub(b.fromArray(J0, par * 3)).applyQuaternion(Q[par]).add(F[par]);
      mt.fromArray(s.M0, j * 16).premultiply(this.T.makeTranslation(-a.x, -a.y, -a.z)).premultiply(this.R.makeRotationFromQuaternion(Q[j])).premultiply(this.T.makeTranslation(F[j].x, F[j].y, F[j].z)).toArray(h.bones, (s.row * n + j) * 16); F[j].toArray(h.joints, (s.row * n + j) * 3);
    } this.touch(s.row);
  }
  private R = new THREE.Matrix4();
  get count() { return this.dolls.reduce((x, y) => x + (y ? 1 : 0), 0); }
}
