// The playable survivor: chosen body, idle and run clips, and hands that reach for the weapon.
import * as THREE from 'three';
import { L } from './lang';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGlb } from './load';
import { Spring } from './viewmodel';
import type { GunId } from './guns';

import { FLESH_COMMON, FLESH_LIGHT, FLESH_NORMAL, FLESH_ROUGH } from './skin';

export type HeroId = 'rescue' | 'police' | 'rider' | 'auntie';
export const HEROES: Record<HeroId, { name: string; perk: string; heal?: number; tough?: number; speed?: number; pay?: number }> = {
  rescue: { get name() { return L('Keng the Rescuer', 'เก่ง กู้ภัย'); }, get perk() { return L('Heals twice as fast', 'ฟื้นพลังเร็วขึ้นเท่าตัว'); }, heal: 2 }, police: { get name() { return L('Captain Din', 'ผู้กองดิน'); }, get perk() { return L('Bites hurt 25% less', 'โดนกัดเจ็บน้อยลง 25%'); }, tough: 1.33 }, rider: { get name() { return L('Win the Rider', 'พี่วิน'); }, get perk() { return L('Runs 12% faster', 'วิ่งเร็วขึ้น 12%'); }, speed: 1.12 }, auntie: { get name() { return L('Auntie Muay', 'เจ๊หมวย'); }, get perk() { return L('Earns 25% more', 'ได้เงินเพิ่ม 25%'); }, pay: 1.25 },
};

/** Nobody is the same height: the bodies share one skeleton, so the whole figure is scaled. */
const TALL: Record<HeroId, number> = { rescue: 1.01, police: 1, rider: 0.98, auntie: 0.91 };
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** What the arms and back are doing. twist: chest turned by a blow, positive to the left. */
export interface Stance { gun?: GunId; aim?: number; sprint?: number; twist?: number; /** 0 to 1: standing at ease with it rather than ready to fire */ calm?: number; /** 0 weapon lowered, 1 at the eye */ up?: number }
/** Where the weapon hangs: distance from its origin back to the butt; 0 for one held out in both hands, -1 for one carried at the hip. */
const BUTT: Record<GunId, number> = { pistol: 0, smg: 0.21, rifle: 0.3, shotgun: 0.42, lmg: 0.43, launcher: 0.29, flamer: 0.25, arc: 0.31, minigun: -1, saw: -1 };
/** The boots reach this far under the ankle; the borrowed clips were made for a flatter shoe. */
const SOLE = 0.121, SUNK = 0.045;
const MOVES = ['h_fw', 'h_run', 'h_bw', 'h_sl', 'h_sr'] as const; type Step = (typeof MOVES)[number];
/** Ways to stand about, from real people; for the menu. */
export type Still = 'h_idle' | 'm_back' | 'm_akimbo' | 'm_pockets' | 'm_folded' | 'm_wave' | 'm_proud' | 'm_angry';
const STILLS: Still[] = ['m_back', 'm_akimbo', 'm_pockets', 'm_folded', 'm_wave', 'm_proud', 'm_angry'];
const TURNED = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

export class Hero {
  private static kept = new Map<HeroId, Promise<THREE.Object3D>>(); private static motion: Promise<{ hips: THREE.Vector3; clips: THREE.AnimationClip[]; info: Record<string, { speed: number; seconds: number }> }> | null = null; private static phase = new Map<string, number>();
  root = new THREE.Group(); private cache = new Map<HeroId, THREE.Object3D>(); private body: THREE.Object3D | null = null; private mixer!: THREE.AnimationMixer; private idle!: THREE.AnimationAction; private steps!: Record<Step, THREE.AnimationAction>; private info!: Record<string, { speed: number; seconds: number }>;
  /** where the hips rest in the borrowed clips and in this body */ private lent = new THREE.Vector3(); private own = new THREE.Vector3(); private grip = new Map<string, THREE.Quaternion>(); private closed = { Left: 0.4, Right: 0.4 };
  private stills = new Map<Still, THREE.AnimationAction>(); private last = new Map<string, THREE.Quaternion>();
  /** the trunk comes after the feet: lean fore and aft, sideways, and a give in the knees */ private swayF = new Spring(85, 11); private swayS = new Spring(85, 11); private give = new Spring(150, 13); private was = new THREE.Vector3(); private wasYaw = 0; private wasAir = 0;
  private fast = 0; private blend = 0; private df = 1; private ds = 0; private beat = 0; private bones = new Map<string, THREE.Object3D>(); private want: HeroId = 'rescue'; private clean = new Map<string, THREE.Quaternion>(); private seat: THREE.Vector3 | null = null; private palm = new Map<string, THREE.Matrix4>(); private long = 1; private high = 0; private turnIn = 0;
  constructor(scene: THREE.Scene, private shadows: boolean, private poses = false) { scene.add(this.root); }

  async use(id: HeroId) {
    this.want = id; let body = this.cache.get(id);
    if (!body) { const kept = Hero.kept.get(id) ?? loadGlb(`cast/${id}.glb`).then((g) => g.scene); Hero.kept.set(id, kept); body = cloneSkinned(await kept) as THREE.Object3D; /* one copy of the shapes and pictures, a skeleton for each */ body.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.frustumCulled = false; m.castShadow = this.shadows; const k = m.material as THREE.MeshStandardMaterial; k.envMapIntensity = m.geometry.attributes._zone ? 1.5 : 0.9; k.transparent = false; k.alphaTest = 0.42; k.depthWrite = true; if (m.geometry.attributes._zone) { m.geometry.setAttribute('zone', m.geometry.attributes._zone); k.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone; varying float vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FLESH_COMMON).replace('#include <normal_fragment_maps>', FLESH_NORMAL).replace('#include <roughnessmap_fragment>', FLESH_ROUGH).replace('#include <lights_fragment_end>', FLESH_LIGHT); }; } } }); this.cache.set(id, body); }
    if (this.want !== id) return; this.root.clear(); this.root.add(body); this.body = body; body.scale.setScalar(TALL[id]); this.bones.clear(); this.clean.clear(); this.seat = null; body.traverse((o) => this.bones.set(o.name, o)); this.mixer = new THREE.AnimationMixer(body);
    await this.learn(); if (this.want !== id) return;
  }
  /** Real people hurrying in five directions (100STYLE); all steps are lined up on the moment the left foot is highest. */
  private async learn() {
    Hero.motion ??= Promise.all([loadGlb('cast/hero_moves.glb'), fetch('cast/hero_moves.json').then((r) => r.json())]).then(([g, info]) => { let h: THREE.Object3D | null = null; g.scene.traverse((o) => { if (o.name === 'Hips') h = o; }); return { hips: h!.position.clone() as THREE.Vector3, clips: g.animations, info }; }); const { hips, clips, info } = await Hero.motion; this.info = info; this.lent.copy(hips); this.own.copy(this.bone('Hips').position); this.grip.clear(); for (const n of ['LeftFingers', 'LeftTips', 'RightFingers', 'RightTips', 'LeftHand', 'RightHand']) this.grip.set(n, this.bone(n).quaternion.clone()); const act = (n: string) => this.mixer.clipAction(clips.find((k) => k.name === n)!);
    this.steps = Object.fromEntries(MOVES.map((n) => [n, act(n)])) as Record<Step, THREE.AnimationAction>; this.idle = act('h_idle');
    for (const n of MOVES) if (!Hero.phase.has(n)) { const k = this.steps[n], T = k.getClip().duration; k.play().setEffectiveWeight(1); let best = -9, at = 0; for (let i = 0; i < 32; i++) { k.time = (i / 32) * T; this.mixer.update(0); this.body!.updateMatrixWorld(true); const y = this.bone('LeftFoot').getWorldPosition(a).y - this.body!.getWorldPosition(b).y; if (y > best) { best = y; at = i / 32; } } Hero.phase.set(n, at); k.stop(); }
    for (const n of MOVES) this.steps[n].play().setEffectiveWeight(0).setEffectiveTimeScale(0); this.idle.play().setEffectiveWeight(1); this.stills.clear(); this.stills.set('h_idle', this.idle); this.last.clear(); this.feel(); if (this.poses) for (const n of STILLS) this.stills.set(n, act(n).play().setEffectiveWeight(0));
  }
  /** Which way the fingers and the palm of each hand face in the model's own rest pose. */
  private feel() {
    let sk: THREE.Skeleton | null = null; this.body!.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) sk ??= (o as THREE.SkinnedMesh).skeleton; }); const S = sk! as THREE.Skeleton, bind = (n: string) => S.boneInverses[S.bones.findIndex((k) => k.name === n)].clone().invert();
    for (const s of ['Left', 'Right'] as const) { const m = bind(s + 'Fingers'), d = new THREE.Vector3().setFromMatrixColumn(m, 1), n = new THREE.Vector3().setFromMatrixColumn(m, 2); this.palm.set(s, new THREE.Matrix4().extractRotation(bind(s + 'Hand')).invert().multiply(basis(d, n))); } // the finger bones were laid along the fingers with the palm on one side
  }
  bone(n: string) { return this.bones.get(n)!; }
  get size() { return this.body?.scale.x ?? 1; }
  get ready() { return !!this.body && !!this.idle; }

  pose(dt: number, p: THREE.Vector3, yaw: number, pitch: number, vel: THREE.Vector3, speed: number, low = 0, air = 0, st: Stance = {}) {
    if (!this.body || !this.idle) return; const k = (v: number) => Math.min(1, dt * v), sprint = st.sprint ?? 0, id = st.gun ?? 'rifle';
    this.blend += (clamp(speed / 1.1) - this.blend) * k(9); const fwd = -(vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)), side = vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw); if (speed > 0.3) { this.df += (fwd / speed - this.df) * k(9); this.ds += (side / speed - this.ds) * k(9); }
    const inv = 1 / Math.max(dt, 0.004), af = clamp(-((vel.x - this.was.x) * Math.sin(yaw) + (vel.z - this.was.z) * Math.cos(yaw)) * inv * 0.012, -0.2, 0.2), as = clamp(((vel.x - this.was.x) * Math.cos(yaw) - (vel.z - this.was.z) * Math.sin(yaw)) * inv * 0.012, -0.2, 0.2), wy = Math.atan2(Math.sin(yaw - this.wasYaw), Math.cos(yaw - this.wasYaw)) * inv; this.was.copy(vel); this.wasYaw = yaw; if (this.wasAir > 0.55 && air < this.wasAir - 0.02 && this.give.v > -0.4) this.give.v -= 1.5; this.wasAir = air;
    const lf = this.swayF.step(dt, af), ls = this.swayS.step(dt, as - clamp(wy * speed * 0.011, -0.13, 0.13)), sink = clamp(-this.give.step(dt), 0, 0.16);
    this.fast += (clamp((speed - 3.2) / 1.3) - this.fast) * k(6); this.long += ((id === 'pistol' ? 0 : BUTT[id] < 0 ? 0.35 : 1) - this.long) * k(8); this.turnIn += ((st.twist ?? 0) - this.turnIn) * k(22); const up = (this.high = st.up ?? 1) * (1 - sprint);
    // --- steps: the share of every direction, one shared beat, and a longer stride before a hurried one
    const F = Math.max(0, this.df), W: Record<Step, number> = { h_fw: F * (1 - this.fast), h_run: F * this.fast, h_bw: Math.max(0, -this.df), h_sl: Math.max(0, -this.ds), h_sr: Math.max(0, this.ds) }, sum = MOVES.reduce((n, m) => n + W[m], 0) || 1; let pace = 0, secs = 0; for (const m of MOVES) { W[m] /= sum; pace += W[m] * this.info[m].speed; secs += W[m] * this.info[m].seconds; }
    const need = speed / Math.max(0.3, pace), stride = clamp(need / 1.3, 0.5, 1.22 + this.fast * 0.2), rate = clamp(need / stride, 0.75, 2.1); this.beat = (this.beat + (dt * rate) / Math.max(0.3, secs)) % 1; this.idle.setEffectiveWeight(1 - this.blend); for (const m of MOVES) { const act = this.steps[m]; act.setEffectiveWeight(W[m] * this.blend); act.time = ((this.beat + Hero.phase.get(m)!) % 1) * act.getClip().duration; }
    if (this.stills.size > 1) for (const [n, act] of this.stills) if (n !== 'h_idle') act.setEffectiveWeight(0); this.fresh(dt);
    // --- a shooter's stance: hips and shoulders bladed so the supporting side leads, chest a little forward, eyes level
    const calm = 1 - (st.calm ?? 0) * 0.6, right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), blade = calm * (0.12 + this.long * 0.1 + up * (0.1 + this.long * 0.22)) * (1 - this.blend * 0.6) * (1 - sprint * 0.8), chest = calm * (0.04 + this.long * (0.12 + up * 0.24)) * (1 - sprint * 0.55) - this.turnIn, ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); this.root.position.copy(p); this.root.rotation.y = yaw + Math.PI - blade; this.root.updateMatrixWorld(true);
    const back = this.bone('Spine').getWorldPosition(b).sub(this.bone('Hips').getWorldPosition(a)), lean = (0.035 + up * 0.32) * calm + this.blend * 0.05 * Math.sign(this.df + 0.3) + sprint * 0.12 + low * 0.2 + lf + sink * 0.9 - Math.atan2(back.dot(ahead), back.y); // whatever the borrowed walk does with its back, ours leans as a shooter does
    this.legs(p, yaw, Math.min(1, low + sink * 2.4), air, stride, vel, speed, lean * 0.45, ls * 0.5); // the hips take part of the lean, so the waist does not fold

    this.spin('Spine02', UP, (blade - chest) * 0.3); this.spin('Spine01', UP, (blade - chest) * 0.35); this.spin('Spine', UP, (blade - chest) * 0.35); this.spin('Spine02', right, -lean * 0.22); this.spin('Spine01', right, -lean * 0.2 + pitch * 0.2); this.spin('Spine', right, -lean * 0.13 + pitch * 0.32); if (Math.abs(ls) > 0.002) { this.spin('Spine01', ahead, ls * 0.45); this.spin('neck', ahead, -ls * 0.6); }
    const aim = st.aim ?? 0, cheek = up * (0.75 + aim * 0.25) * this.long, face = lean * 0.45; /* the chin comes forward and the eyes stay on the sights */
    if (up > 0.02) { this.spin('LeftShoulder', ahead, up * 0.13); this.spin('RightShoulder', ahead, -up * 0.13); } this.spin('neck', UP, chest * 0.45); this.spin('Head', UP, chest * 0.5); this.spin('neck', right, (0.02 + sprint * 0.06 + low * 0.1) - up * 0.04 + face * 0.4 + pitch * 0.18); this.spin('Head', right, (0.02 + sprint * 0.06 + low * 0.1) + up * 0.05 + face * 0.6 + pitch * 0.25 - cheek * 0.05); if (cheek > 0.02) this.spin('Head', new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), cheek * 0.2);
  }
  /** Standing at ease in one of the borrowed ways, looking at `gaze`. */
  stand(dt: number, p: THREE.Vector3, yaw: number, how: Still, gaze: THREE.Vector3) {
    if (!this.body || !this.idle) return; for (const m of MOVES) this.steps[m].setEffectiveWeight(0); this.blend = 0;
    const on = this.stills.has(how) ? how : 'h_idle'; for (const [n, act] of this.stills) act.setEffectiveWeight(n === on ? 1 : 0); this.fresh(dt); this.root.position.copy(p); this.root.rotation.y = yaw + Math.PI; this.root.updateMatrixWorld(true); { const hips = this.bone('Hips'); hips.getWorldPosition(a).y += SUNK; hips.position.copy(hips.parent!.worldToLocal(a)); hips.updateWorldMatrix(false, true); }
    const head = this.bone('Head'), f = this.root.getWorldDirection(new THREE.Vector3()), to = gaze.clone().sub(head.getWorldPosition(a)); const turn = clamp(Math.atan2(to.x, to.z) - Math.atan2(f.x, f.z), -0.7, 0.7), right = new THREE.Vector3(-f.z, 0, f.x); this.spin('neck', UP, turn * 0.4); this.spin('Head', UP, turn * 0.4); this.spin('Head', right, clamp(Math.atan2(to.y - 0.08, Math.hypot(to.x, to.z)), -0.3, 0.3) * 0.7); const loose = how === 'm_wave' ? 0.12 : how === 'm_angry' ? 0.9 : 0.36; this.clench('Left', loose, 0.08); this.clench('Right', loose, 0.08);
  }
  /** Begin a greeting just before its hand is highest. */
  cue(how: Still) { const act = this.stills.get(how); if (!act || !this.body) return; const T = act.getClip().duration; for (const [n, k] of this.stills) k.setEffectiveWeight(n === how ? 1 : 0); let best = -9, at = 0; for (let i = 0; i < 24; i++) { act.time = (i / 24) * T; this.fresh(0); this.root.updateMatrixWorld(true); const y = Math.max(this.bone('LeftHand').getWorldPosition(a).y, this.bone('RightHand').getWorldPosition(b).y); if (y > best) { best = y; at = act.time; } } act.time = (at - 0.7 + T) % T; }
  /** Close or loosen a hand: 0.35 hangs loose, 1 holds a grip. */
  private clench(side: 'Left' | 'Right', to: number, rate = 0.25) { const k = (this.closed[side] += (to - this.closed[side]) * rate); for (const [n, a] of [['Fingers', 1.05], ['Tips', 1.25]] as const) { const o = this.bone(side + n); o.quaternion.copy(this.grip.get(side + n)!).multiply(q.setFromAxisAngle(X, a * k)); } }
  private mode = ''; private from = new Map<string, THREE.Quaternion>(); private sat = new THREE.Vector3(); private lastSat = new THREE.Vector3(); private f = 1;
  /** Pass from one way of standing to another the way a body does: slow to start, slow to stop. Returns how far along it is. */
  settle(mode: string, dt: number, secs: number) {
    const hips = this.bone('Hips'); if (mode !== this.mode) { this.f = this.mode && this.last.size ? 0 : 1; this.mode = mode; for (const [n, v] of this.last) (this.from.get(n) ?? this.from.set(n, new THREE.Quaternion()).get(n)!).copy(v); this.sat.copy(this.lastSat); }
    this.f = Math.min(1, this.f + dt / secs); const w = this.f * this.f * this.f * (this.f * (this.f * 6 - 15) + 10); for (const n of TURNED) { const o = this.bone(n); if (w < 1) { const v = this.from.get(n); if (v) o.quaternion.copy(q.copy(v).slerp(o.quaternion, w)); } (this.last.get(n) ?? this.last.set(n, new THREE.Quaternion()).get(n)!).copy(o.quaternion); }
    if (w < 1) hips.position.lerpVectors(this.sat, hips.position, w); this.lastSat.copy(hips.position); this.root.updateMatrixWorld(true); return w;
  }
  /** Where the right hand is, for a weapon that travels with it. */
  hand(m: THREE.Matrix4) { return m.copy(this.bone('RightHand').matrixWorld); }
  /** The mixer skips bones whose clip value did not change, so undo last frame's aiming first or it piles up. */
  private fresh(dt: number) { for (const [n, v] of this.clean) this.bone(n).quaternion.copy(v); if (this.seat) this.bone('Hips').position.copy(this.seat); this.mixer.update(dt); (this.seat ??= new THREE.Vector3()).copy(this.bone('Hips').position); this.bone('Hips').position.sub(this.lent).multiplyScalar(this.own.length() / this.lent.length()).add(this.own); for (const n of TURNED) { const v = this.clean.get(n); if (v) v.copy(this.bone(n).quaternion); else this.clean.set(n, this.bone(n).quaternion.clone()); } }
  /** Feet where the step put them, stretched to the real speed; when standing, shoulder width with the supporting foot ahead; hips sink and the knees take it. */
  private legs(p: THREE.Vector3, yaw: number, low: number, air: number, stride: number, vel: THREE.Vector3, speed: number, tilt: number, roll = 0) {
    const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), hips = this.bone('Hips'), m = this.blend, still = (1 - m) * (1 - low) * (1 - air), way = speed > 0.3 ? new THREE.Vector3(vel.x, 0, vel.z).normalize() : ahead, L = this.long; const at = (['Left', 'Right'] as const).map((s) => { const f = this.bone(s + 'Foot'); return { p: f.getWorldPosition(new THREE.Vector3()), q: f.getWorldQuaternion(new THREE.Quaternion()) }; });
    hips.getWorldPosition(a); a.y += SUNK + 0.03 * still * (1 - this.high * 0.45); a.y -= 0.38 * low + Math.max(0, stride - 1) * 0.07 * m + 0.012 * m; a.addScaledVector(ahead, -0.015 * still); hips.parent!.worldToLocal(a); hips.position.copy(a); hips.updateWorldMatrix(false, true); this.spin('Hips', right, -tilt); if (roll) this.spin('Hips', ahead, roll);
    (['Left', 'Right'] as const).forEach((s, i) => {
      const f = at[i].p, sg = i ? 1 : -1, along = (f.x - p.x) * way.x + (f.z - p.z) * way.z; f.addScaledVector(way, (along * (stride - 1) + Math.max(0, this.df) * 0.15) * m); // the borrowed runner leans far over his feet; ours stands over them
      f.addScaledVector(ahead, (i ? -0.13 : 0.15) * (0.3 + L * 0.2 + this.high * 0.5) * still + (i ? -0.2 : 0.2) * low + (i ? -0.16 : 0.12) * air).addScaledVector(right, sg * (0.035 * still + 0.05 * low)); f.y = Math.max(f.y + SUNK, p.y + SOLE) + (i ? 0.34 : 0.2) * air; // a sole never goes through the floor
      this.limb(s + 'UpLeg', s + 'Leg', s + 'Foot', f, ahead.clone().addScaledVector(right, sg * (0.18 + 0.12 * low))); const o = this.bone(s + 'Foot'); q.setFromAxisAngle(right, i ? -0.95 * low * (1 - m) - 0.4 * air : -0.3 * air); q2.setFromAxisAngle(UP, still * (i ? -0.22 : 0.3)); o.parent!.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q).multiply(q2).multiply(at[i].q)); o.updateWorldMatrix(false, true);
    });
  }
  private spin(n: string, axis: THREE.Vector3, angle: number) { const o = this.bone(n); q.setFromAxisAngle(axis, angle); o.getWorldQuaternion(q2); o.parent!.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q).multiply(q2)); o.updateWorldMatrix(false, true); }
  private turn(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { q.setFromUnitVectors(from.normalize(), to.normalize()); o.getWorldQuaternion(q2); o.parent!.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q).multiply(q2)); o.updateWorldMatrix(false, true); }
  private reach(side: 'Left' | 'Right', goal: THREE.Vector3, pole: THREE.Vector3) {
    this.limb(side + 'Arm', side + 'ForeArm', side + 'Hand', goal, pole);
  }
  private limb(un: string, fn: string, hn: string, goal: THREE.Vector3, pole: THREE.Vector3) {
    const u = this.bone(un), f = this.bone(fn), h = this.bone(hn); u.getWorldPosition(a); f.getWorldPosition(b); h.getWorldPosition(c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c), dir = goal.clone().sub(a), d = Math.min(dir.length(), (l1 + l2) * 0.995); dir.normalize();
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), rise = Math.sqrt(Math.max(0, l1 * l1 - k * k)), out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), end = a.clone().addScaledVector(dir, d); this.turn(u, b.clone().sub(a), dir.clone().multiplyScalar(k).addScaledVector(out, rise)); f.getWorldPosition(b); h.getWorldPosition(c); this.turn(f, c.clone().sub(b), end.sub(b));
  }
  /** Put a weapon where it belongs: butt in the shoulder, a pistol out in front of the chest, heavy things at the hip. */
  mount(o: THREE.Object3D, id: GunId, fwd: THREE.Vector3, right: THREE.Vector3, s: { aim?: number; back?: number; run?: number; busy?: number; up?: number } = {}) {
    const aim = s.aim ?? 0, down = 1 - (s.up ?? 1), back = s.back ?? 0, run = s.run ?? 0, busy = s.busy ?? 0, z = BUTT[id]; if (!this.body) return;
    if (z > 0) { this.bone('RightArm').getWorldPosition(o.position); o.position.addScaledVector(right, -0.055 - run * 0.05 - down * 0.02).addScaledVector(fwd, z + 0.03 - back * 0.045 - run * 0.03 - down * 0.04); o.position.y += 0.03 + aim * 0.01 - run * 0.15 - busy * 0.06 - down * (1 - run) * 0.14; }
    else { this.bone('neck').getWorldPosition(o.position); if (z < 0) { o.position.addScaledVector(right, 0.17).addScaledVector(fwd, 0.24 - back * 0.03); o.position.y -= 0.42; } else { o.position.addScaledVector(right, 0.055 - down * 0.015).addScaledVector(fwd, 0.5 - back * 0.05 - run * 0.06 - busy * 0.12 - down * 0.17); o.position.y += 0.085 - busy * 0.08 - down * 0.36; } }
  }
  /** Turn a weapon that already points where its owner looks: muzzle down and a little across when it is lowered, across the chest at a run. */
  hang(o: THREE.Object3D, id: GunId, up: number, run = 0) { const d = (1 - up) * (1 - run), z = BUTT[id], heavy = z < 0; o.rotateX(-d * (heavy ? 0.12 : z ? 0.62 : 0.8) - run * (heavy ? 0.15 : 0.55)); o.rotateY(d * (heavy ? 0.05 : z ? 0.34 : 0.12) + run * (heavy ? 0.1 : 0.6)); }
  /** Both hands on the weapon, palms and fingers the way a hand really closes on it. `grip` and `fore` are its markers. */
  grasp(o: THREE.Object3D, id: GunId, grip: THREE.Object3D, fore: THREE.Object3D, free: THREE.Vector3 | null = null, carry = false) {
    if (!this.body || !this.palm.size) return; o.updateMatrixWorld(true); const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); o.matrixWorld.extractBasis(x, y, z); x.normalize(); y.normalize(); z.normalize().negate(); const g = grip.getWorldPosition(new THREE.Vector3()), h = fore.getWorldPosition(new THREE.Vector3()), mix = (f: number, r: number, u: number) => new THREE.Vector3().addScaledVector(z, f).addScaledVector(x, r).addScaledVector(y, u).normalize();
    const wood = id === 'shotgun', rf = wood ? mix(0.93, -0.1, -0.3) : mix(0.97, -0.08, -0.16); this.take('Right', g.clone().addScaledVector(rf, -0.085).addScaledVector(x, wood ? 0.032 : 0.026).addScaledVector(y, wood ? 0.004 : 0), rf, x.clone().negate()); this.clench('Right', id === 'pistol' ? 0.82 : 0.95); if (!carry) this.clench('Left', id === 'pistol' ? 1 : free ? 0.4 : 0.88);
    if (free) { this.reach('Left', free, new THREE.Vector3(0, -1, 0).addScaledVector(x, -0.5)); return; }
    // Carried across the chest the free arm comes in from the muzzle side, so the hand lies across the weapon from below: palm up, fingers closing round the far side.
    if (carry) { this.clench('Left', id === 'pistol' ? 0.34 : 0.85); if (id === 'pistol') return; const post = id === 'smg' || id === 'launcher', f = post ? mix(0.3, 0.95, 0.05) : mix(-0.05, 0.97, 0.2); if (post) this.take('Left', h.clone().addScaledVector(f, -0.08).addScaledVector(z, 0.034), f, z.clone().negate().addScaledVector(x, 0.3)); else this.take('Left', h.clone().addScaledVector(f, -0.075).addScaledVector(y, -0.04), f, y, z.clone().multiplyScalar(0.4)); return; }
    if (id === 'pistol') { const f = mix(0.93, 0.35, -0.1); /* the palm lies over the right hand's fingertips, the knuckles are ahead of the grip */ this.take('Left', g.clone().addScaledVector(x, -0.074).addScaledVector(z, -0.05).addScaledVector(y, -0.012), f, x); }
    else if (id === 'smg' || id === 'launcher') { const f = mix(0.97, 0.1, -0.1); this.take('Left', h.clone().addScaledVector(f, -0.085).addScaledVector(x, -0.028), f, x); }
    else if (id === 'saw') { const f = mix(0.35, 0.85, -0.2); this.take('Left', h.clone().addScaledVector(f, -0.08).addScaledVector(y, 0.03), f, y.clone().negate()); }
    else { const f = mix(0.74, 0.62, 0.12); this.take('Left', h.clone().addScaledVector(f, -0.075).addScaledVector(y, -0.04), f, y, z); }
  }
  /** A blade or a bar in the right hand, both hands on a heavy one, the free arm up on guard otherwise. `t` is the tool: y along it, -z its edge. */
  wield(t: THREE.Object3D, second: number, guard: THREE.Vector3) {
    if (!this.body || !this.palm.size) return; const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); t.updateMatrixWorld(true); t.matrixWorld.extractBasis(x, y, z); x.normalize(); y.normalize(); z.normalize().negate(); const g = t.getWorldPosition(new THREE.Vector3()), f = z.clone().addScaledVector(y, 0.35).normalize(); this.take('Right', g.clone().addScaledVector(f, -0.08).addScaledVector(x, 0.02), f, x.clone().negate()); this.clench('Right', 1.05); this.clench('Left', second > 0 ? 1.05 : 0.7);
    if (second > 0) this.take('Left', g.clone().addScaledVector(y, -second).addScaledVector(f, -0.08).addScaledVector(x, -0.02), f, x); else { const r = this.outward(1), n = new THREE.Vector3().crossVectors(UP, r); this.take('Left', guard, n.clone().multiplyScalar(0.55).addScaledVector(UP, 0.8).addScaledVector(r, 0.25), r.clone().addScaledVector(n, 0.3)); }
  }
  private outward(s: number) { return this.bone('RightArm').getWorldPosition(b).sub(this.bone('LeftArm').getWorldPosition(c)).setY(0).normalize().clone().multiplyScalar(s); }
  /** Wrist to `goal`; the collar bone gives way before the arm is stretched; then the hand turns, as far as a wrist can. `slide` lets a hand sit further back on the fore-end. */
  private take(side: 'Left' | 'Right', goal: THREE.Vector3, fingers: THREE.Vector3, palm: THREE.Vector3, slide: THREE.Vector3 | null = null, bend: THREE.Vector3 | null = null) {
    const u = this.bone(side + 'Arm'), l = u.getWorldPosition(a).distanceTo(this.bone(side + 'ForeArm').getWorldPosition(b)) + b.distanceTo(this.bone(side + 'Hand').getWorldPosition(c)), s = side === 'Left' ? -1 : 1; let over = a.distanceTo(goal) - l * 0.965; if (over > 0) { this.spin(side + 'Shoulder', UP, -s * -1 * Math.min(0.5, over / 0.13)); over = u.getWorldPosition(a).distanceTo(goal) - l * 0.985; if (slide) for (let i = 0, left = 0.3; i < 4 && over > 0.002 && left > 0; i++) { const d = Math.min(left, over * 1.3); goal.addScaledVector(slide, -d); left -= d; over = a.distanceTo(goal) - l * 0.985; } }
    this.reach(side, goal, bend ?? new THREE.Vector3(0, -1, 0).addScaledVector(this.outward(s), side === 'Right' ? 0.62 : 0.3)); const h = this.bone(side + 'Hand'), want = new THREE.Quaternion().setFromRotationMatrix(basis(fingers, palm).multiply(this.palm.get(side)!.clone().invert()));
    // turning a palm over is done by the forearm, not by the wrist
    { h.quaternion.copy(this.grip.get(side + 'Hand')!); h.updateWorldMatrix(false, true); const along = h.getWorldPosition(new THREE.Vector3()).sub(this.bone(side + 'ForeArm').getWorldPosition(b)).normalize(), d = h.getWorldQuaternion(q2).invert().premultiply(want); let t = 2 * Math.atan2(d.x * along.x + d.y * along.y + d.z * along.z, d.w); if (t > Math.PI) t -= Math.PI * 2; if (t < -Math.PI) t += Math.PI * 2; this.spin(side + 'ForeArm', along, clamp(t * 0.7, -1.35, 1.35)); }
    h.getWorldQuaternion(q2); q.copy(want); const far = q2.angleTo(q); q2.slerp(q, far < 0.01 ? 1 : Math.min(1, 1.2 / far)); h.parent!.getWorldQuaternion(q3).invert(); h.quaternion.copy(q3.multiply(q2)); h.updateWorldMatrix(false, true);
  }
  /** Arms hanging the way they do when nobody is thinking about them. */
  relax() {
    if (!this.body || !this.palm.size) return; const s = this.root.position, y = this.root.rotation.y, r = new THREE.Vector3(Math.cos(y), 0, -Math.sin(y)), f = new THREE.Vector3(Math.sin(y), 0, Math.cos(y)), t = this.body.scale.x;
    for (const [n, k] of [['Left', 1], ['Right', -1]] as const) this.take(n, s.clone().addScaledVector(r, 0.235 * k * t).addScaledVector(f, 0.03).add(new THREE.Vector3(0, 0.87 * t, 0)), new THREE.Vector3(0, -1, 0).addScaledVector(f, 0.12), r.clone().multiplyScalar(-k), null, f.clone().negate().addScaledVector(r, 0.35 * k));
  }
}
/** Rotation whose x runs along the fingers and whose y comes out of the palm. */
function basis(f: THREE.Vector3, n: THREE.Vector3) { const x = f.clone().normalize(), y = n.clone().addScaledVector(x, -n.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)); }
