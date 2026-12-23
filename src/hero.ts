// The playable survivor: chosen body, idle and run clips, and hands that reach for the weapon.
import * as THREE from 'three';
import { L } from './lang';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGlb } from './load';
import { Spring } from './viewmodel';
import { short, type GunId } from './guns';

import { FLESH_COMMON, FLESH_LIGHT, FLESH_NORMAL, FLESH_ROUGH } from './skin';

export type HeroId = 'rescue' | 'police' | 'rider' | 'auntie';
export const HEROES: Record<HeroId, { name: string; perk: string; heal?: number; tough?: number; speed?: number; pay?: number }> = {
  rescue: { get name() { return L('Keng the Rescuer', 'เก่ง กู้ภัย'); }, get perk() { return L('Heals twice as fast', 'ฟื้นพลังเร็วขึ้นเท่าตัว'); }, heal: 2 }, police: { get name() { return L('Captain Din', 'ผู้กองดิน'); }, get perk() { return L('Bites hurt 25% less', 'โดนกัดเจ็บน้อยลง 25%'); }, tough: 1.33 }, rider: { get name() { return L('Win the Rider', 'พี่วิน'); }, get perk() { return L('Runs 12% faster', 'วิ่งเร็วขึ้น 12%'); }, speed: 1.12 }, auntie: { get name() { return L('Auntie Muay', 'เจ๊หมวย'); }, get perk() { return L('Earns 25% more', 'ได้เงินเพิ่ม 25%'); }, pay: 1.25 },
};

/** Nobody is the same height: the bodies share one skeleton, so the whole figure is scaled. */
const TALL: Record<HeroId, number> = { rescue: 1.01, police: 1, rider: 0.98, auntie: 0.91 };
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), b2 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** What the arms and back are doing. twist: chest turned by a blow, positive to the left. */
export interface Stance { gun?: GunId; aim?: number; sprint?: number; twist?: number; /** 0 to 1: standing at ease with it rather than ready to fire */ calm?: number; /** 0 weapon lowered, 1 at the eye */ up?: number;
  /** running low on the hip of one's trousers */ slide?: number; /** a blow or a throw: which, how far along (0 to 1), and where in it the blow lands */ blow?: { n: Blow; u: number; hit: number } | null; /** weapon or tool in one hand only, so the arms may swing */ one?: boolean; /** seconds since this person fell */ fallen?: number; /** the kick of the last shot */ kick?: number }
/** Cuts from the right, from above, from the left, and a throw. */
export type Blow = 'h_cut' | 'h_chop' | 'h_backcut' | 'h_throw'; export const BLOWS: Blow[] = ['h_cut', 'h_chop', 'h_backcut'];
/** Where the weapon hangs: distance from its origin back to the butt; 0 for one held out in both hands, -1 for one carried at the hip. */
const BUTT: Record<GunId, number> = { pistol: 0, smg: 0.21, rifle: 0.3, shotgun: 0.42, lmg: 0.43, launcher: 0.29, flamer: 0.25, arc: 0.31, minigun: -1, saw: -1, ak: 0.3, revolver: 0, sniper: 0.4, double: 0.2, crossbow: 0.3 };
/** The boots reach this far under the ankle. */
const SOLE = 0.08;
const MOVES = ['h_walk', 'h_jog', 'h_run', 'h_ready', 'h_back', 'h_rev', 'h_left', 'h_right', 'h_creep'] as const; type Step = (typeof MOVES)[number];
/** Done once and then over. Each is kept in two halves: legs go on walking while the arms strike. */
const DEEDS = ['h_jump', 'h_leap', 'h_cut', 'h_chop', 'h_backcut', 'h_throw', 'h_die'] as const; type Deed = (typeof DEEDS)[number]; const LEGS = /^(Hips|LeftUpLeg|LeftLeg|LeftFoot|LeftToe|RightUpLeg|RightLeg|RightFoot|RightToe)/;
interface Note { speed: number; seconds: number; off?: number; on?: number; hit?: number }
/** A foot that has been put down stays where it was put, and leaves the ground to go somewhere else. */
interface Foot { down: boolean; x: number; z: number; turn: number; ex: number; ez: number; et: number; s: number; fx: number; fz: number; ft: number; lift: number; g: number; /** where the borrowed step had its ball a moment ago, and how fast it goes over the ground */ px: number; pz: number; v: number }
const foot = (): Foot => ({ down: false, x: 0, z: 0, turn: 0, ex: 0, ez: 0, et: 0, s: 1, fx: 0, fz: 0, ft: 0, lift: 0, g: NaN, px: NaN, pz: 0, v: 0 }), wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v)), ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const SIDE = ['Left', 'Right'] as const;
/** Ways to stand about, from real people; for the menu. */
export type Still = 'h_idle' | 'm_back' | 'm_akimbo' | 'm_pockets' | 'm_folded' | 'm_wave' | 'm_proud' | 'm_angry';
const STILLS: Still[] = ['m_back', 'm_akimbo', 'm_pockets', 'm_folded', 'm_wave', 'm_proud', 'm_angry'];
const TURNED = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

export class Hero {
  private static kept = new Map<HeroId, Promise<THREE.Object3D>>(); private static motion: Promise<{ hips: THREE.Vector3; clips: THREE.AnimationClip[]; info: Record<string, Note> }> | null = null; private static phase = new Map<string, number>();
  root = new THREE.Group(); private cache = new Map<HeroId, THREE.Object3D>(); private body: THREE.Object3D | null = null; private mixer!: THREE.AnimationMixer; private idle!: THREE.AnimationAction; private steps!: Record<Step, THREE.AnimationAction>; private info!: Record<string, Note>; private low!: THREE.AnimationAction; private deeds = new Map<string, THREE.AnimationAction>();
  /** the ground under a foot, if somebody knows it */ static floor: ((x: number, z: number, y: number) => number) | null = null;
  /** where the hips rest in the borrowed clips and in this body */ private lent = new THREE.Vector3(); private own = new THREE.Vector3(); private grip = new Map<string, THREE.Quaternion>(); private closed = { Left: 0.4, Right: 0.4 };
  private stills = new Map<Still, THREE.AnimationAction>(); private last = new Map<string, THREE.Quaternion>();
  /** the trunk comes after the feet: lean fore and aft, sideways, and a give in the knees */ private swayF = new Spring(85, 11); private swayS = new Spring(85, 11); private give = new Spring(150, 13); private was = new THREE.Vector3(); private wasYaw = 0; 
  private blend = 0; private face = NaN; private hip = 0; private away = 1; private crouch = 0; private tall = 0; private strike = 0; private struck: Blow = 'h_cut'; private glide = 0; private aloft = 0; private leapt: 'h_jump' | 'h_leap' = 'h_jump'; private landT = 9; private vy = 0; private wasY = NaN; private dieT = 0; private free = 0; private sinkY = 0; private midY = 0.9; private feet = [foot(), foot()]; private brow = new THREE.Quaternion(); private jolt = new Spring(260, 20); private wince = new Spring(120, 12); private fk = { Left: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, Right: { p: new THREE.Vector3(), q: new THREE.Quaternion() } }; private slack = { Left: 0, Right: 0 }; private beat = 0; private bones = new Map<string, THREE.Object3D>(); private want: HeroId = 'rescue'; private clean = new Map<string, THREE.Quaternion>(); private seat: THREE.Vector3 | null = null; private palm = new Map<string, THREE.Matrix4>(); private long = 1; private high = 0; private turnIn = 0;
  constructor(scene: THREE.Scene, private shadows: boolean, private poses = false) { scene.add(this.root); }

  async use(id: HeroId) {
    this.want = id; let body = this.cache.get(id);
    if (!body) { const kept = Hero.kept.get(id) ?? loadGlb(`cast/${id}.glb`).then((g) => g.scene); Hero.kept.set(id, kept); body = cloneSkinned(await kept) as THREE.Object3D; /* one copy of the shapes and pictures, a skeleton for each */ body.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.frustumCulled = false; m.castShadow = this.shadows; const k = m.material as THREE.MeshStandardMaterial; k.envMapIntensity = m.geometry.attributes._zone ? 1.5 : 0.9; k.transparent = false; k.alphaTest = 0.42; k.depthWrite = true; if (m.geometry.attributes._zone) { m.geometry.setAttribute('zone', m.geometry.attributes._zone); k.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone; varying float vZone;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FLESH_COMMON).replace('#include <normal_fragment_maps>', FLESH_NORMAL).replace('#include <roughnessmap_fragment>', FLESH_ROUGH).replace('#include <lights_fragment_end>', FLESH_LIGHT); }; } } }); this.cache.set(id, body); }
    if (this.want !== id) return; this.root.clear(); this.root.add(body); this.body = body; body.scale.setScalar(TALL[id]); this.bones.clear(); this.clean.clear(); this.seat = null; body.traverse((o) => this.bones.set(o.name, o)); this.mixer = new THREE.AnimationMixer(body);
    await this.learn(); if (this.want !== id) return;
  }
  /** Real people (100STYLE, CMU, Quaternius; see art/tools/make_human.py); all steps are lined up on the moment the left foot is highest. */
  private async learn() {
    Hero.motion ??= Promise.all([loadGlb('cast/hero_moves.glb'), fetch('cast/hero_moves.json').then((r) => r.json())]).then(([g, info]) => { let h: THREE.Object3D | null = null; g.scene.traverse((o) => { if (o.name === 'Hips') h = o; }); const clips = [...g.animations]; { const r = clips.find((c) => c.name === 'h_walk')!.clone(); r.name = 'h_rev'; clips.push(r); info.h_rev = info.h_walk; } /* going backwards quickly is walking played the other way round */ for (const n of DEEDS) { const k = clips.find((c) => c.name === n)!; for (const [end, legs] of [['+', false], ['-', true]] as const) clips.push(new THREE.AnimationClip(n + end, k.duration, k.tracks.filter((t) => LEGS.test(t.name) === legs))); } return { hips: h!.position.clone() as THREE.Vector3, clips, info }; });
    const { hips, clips, info } = await Hero.motion; this.info = info; this.lent.copy(hips); this.own.copy(this.bone('Hips').position); this.grip.clear(); for (const n of ['LeftFingers', 'LeftTips', 'RightFingers', 'RightTips', 'LeftHand', 'RightHand']) this.grip.set(n, this.bone(n).quaternion.clone()); const act = (n: string) => this.mixer.clipAction(clips.find((k) => k.name === n)!);
    this.steps = Object.fromEntries(MOVES.map((n) => [n, act(n)])) as Record<Step, THREE.AnimationAction>; this.idle = act('h_idle'); this.low = act('h_low');
    for (const n of MOVES) if (!Hero.phase.has(n)) { const k = this.steps[n], T = k.getClip().duration; k.play().setEffectiveWeight(1); let best = -9, at = 0; for (let i = 0; i < 32; i++) { k.time = (i / 32) * T; this.mixer.update(0); this.body!.updateMatrixWorld(true); const y = this.bone('LeftFoot').getWorldPosition(a).y - this.body!.getWorldPosition(b).y; if (y > best) { best = y; at = i / 32; } } Hero.phase.set(n, at); k.stop(); }
    for (const n of MOVES) this.steps[n].play().setEffectiveWeight(0).setEffectiveTimeScale(0); for (const n of DEEDS) for (const e of ['+', '-']) this.deeds.set(n + e, act(n + e).play().setEffectiveWeight(0).setEffectiveTimeScale(0)); this.idle.play().setEffectiveWeight(1); this.low.play().setEffectiveWeight(0); this.stills.clear(); this.stills.set('h_idle', this.idle); this.last.clear(); this.feel(); if (this.poses) for (const n of STILLS) this.stills.set(n, act(n).play().setEffectiveWeight(0)); this.feet = [foot(), foot()]; this.face = NaN; this.wasY = NaN;
  }
  /** Which way the fingers and the palm of each hand face in the model's own rest pose. */
  private feel() {
    let sk: THREE.Skeleton | null = null; this.body!.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) sk ??= (o as THREE.SkinnedMesh).skeleton; }); const S = sk! as THREE.Skeleton, bind = (n: string) => S.boneInverses[S.bones.findIndex((k) => k.name === n)].clone().invert();
    for (const s of ['Left', 'Right'] as const) { const m = bind(s + 'Fingers'), d = new THREE.Vector3().setFromMatrixColumn(m, 1), n = new THREE.Vector3().setFromMatrixColumn(m, 2); this.palm.set(s, new THREE.Matrix4().extractRotation(bind(s + 'Hand')).invert().multiply(basis(d, n))); } // the finger bones were laid along the fingers with the palm on one side
    new THREE.Matrix4().extractRotation(bind('Head')).decompose(a, this.brow, b);
  }
  bone(n: string) { return this.bones.get(n)!; }
  get size() { return this.body?.scale.x ?? 1; }
  get ready() { return !!this.body && !!this.idle; }

  /** A blow taken: `from` is the way it pushes, as a heading; the trunk folds round it and the knees give. */
  flinch(yaw: number, from: number, n = 1) { const d = wrap(from - yaw); this.swayF.v += Math.cos(d) * 1.5 * n; this.swayS.v += Math.sin(d) * 1.5 * n; this.wince.v += (Math.random() < 0.5 ? -1 : 1) * 1.8 * n; this.give.v -= 0.9 * n; }
  /** How much of a deed the body does: more than one share, because the mixer divides by the sum. */
  private do(n: Deed, t: number, arms: number, legs: number) { for (const [e, w] of [['+', arms], ['-', legs]] as const) { const k = this.deeds.get(n + e)!; if (w < 0.004) { k.setEffectiveWeight(0); continue; } k.setEffectiveWeight(Math.min(80, w / Math.max(0.0125, 1 - w))); k.time = clamp(t, 0, k.getClip().duration - 0.001); } }

  pose(dt: number, p: THREE.Vector3, yaw: number, pitch: number, vel: THREE.Vector3, speed: number, low = 0, air = 0, st: Stance = {}) {
    if (!this.body || !this.idle) return; const k = (v: number) => Math.min(1, dt * v), sprint = st.sprint ?? 0, id = st.gun ?? 'rifle'; for (const act of this.deeds.values()) act.setEffectiveWeight(0);
    if (st.fallen !== undefined) { this.fallen(dt, p, yaw, st.fallen); return; } if (this.dieT) { this.dieT = 0; this.face = NaN; this.wasY = NaN; this.feet = [foot(), foot()]; }
    if (Number.isNaN(this.face)) { this.face = yaw; this.was.copy(vel); this.wasYaw = yaw; } if (Number.isNaN(this.wasY)) this.wasY = p.y; const aloft = air > 0.5, up = (this.high = st.up ?? 1) * (1 - sprint);
    // --- how fast, and which way seen from the chest: 0 ahead, positive to the left
    this.blend += (clamp(speed / 0.9) * (st.slide ? 0 : 1) - this.blend) * k(speed > 0.5 ? 11 : 8); const m = this.blend, inv = 1 / Math.max(dt, 0.004), ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), fv = vel.x * ahead.x + vel.z * ahead.z, rv = vel.x * right.x + vel.z * right.z, way = speed > 0.3 ? Math.atan2(-rv, fv) : 0;
    // --- people turn their hips the way they go and keep the chest on what they look at; past the side they step backwards instead
    this.away = Math.abs(way) > (this.away < 0 ? 1.6 : 1.95) ? -1 : 1; const going = this.away < 0 ? wrap(way - Math.PI) : way, most = up > 0.5 ? 0.42 : 0.85; this.hip += (clamp(going * (up > 0.5 ? 0.5 : 0.75), -most, most) * m - this.hip) * k(9);
    // --- standing, the feet stay while the chest turns, and follow when it has gone too far
    { const off = wrap(yaw - this.face), hold = 0.62 * (1 - m) * (1 - low * 0.5); if (Math.abs(off) > hold || this.turning) { this.turning = Math.abs(off) > 0.06; this.face += off * k(m > 0.3 ? 16 : 7); } const now = wrap(yaw - this.face), cap = 0.95; if (Math.abs(now) > cap) this.face = yaw - Math.sign(now) * cap; }
    // --- the trunk follows the feet: speeding up leans into it, stopping sits back, a bend leans inward
    const af = clamp(((vel.x - this.was.x) * ahead.x + (vel.z - this.was.z) * ahead.z) * inv * 0.014, -0.24, 0.22), as = clamp(((vel.x - this.was.x) * right.x + (vel.z - this.was.z) * right.z) * inv * 0.012, -0.2, 0.2), wy = wrap(yaw - this.wasYaw) * inv; this.was.copy(vel); this.wasYaw = yaw;
    const lf = this.swayF.step(dt, af), ls = this.swayS.step(dt, as - clamp(wy * speed * 0.011, -0.13, 0.13)), hurt = this.wince.step(dt), kick = this.jolt.step(dt, st.kick ?? 0); this.long += ((short(id) ? 0 : BUTT[id] < 0 ? 0.35 : 1) - this.long) * k(8); this.turnIn += ((st.twist ?? 0) - this.turnIn) * k(22); this.crouch += (low - this.crouch) * k(16); this.glide += ((st.slide ?? 0) - this.glide) * k(st.slide ? 14 : 8);
    // --- in the air and down again: the leap follows the height really reached, the landing takes as long as knees need
    const vy = (p.y - this.wasY) * inv; this.vy += (vy - this.vy) * k(30); this.wasY = p.y; if (aloft && this.landT > 0) { if (this.landT > 0.12) this.leapt = speed > 2.1 && fv > 0 ? 'h_leap' : 'h_jump'; this.landT = 0; } else if (!aloft) { if (this.landT === 0) this.give.v -= clamp(-this.vy, 1, 7) * 0.24; this.landT += dt; }
    this.aloft += ((aloft ? 1 : 0) - this.aloft) * k(aloft ? 22 : 40); const note = this.info[this.leapt], sink = clamp(-this.give.step(dt), 0, 0.2), rest = clamp(1 - this.landT / (m > 0.5 ? 0.24 : 0.52)), jump = aloft ? this.aloft : rest * rest * (3 - 2 * rest);
    // --- steps: a share for every way and pace, one beat for all of them, longer strides before quicker ones
    const left = going - this.hip, F = Math.max(0, Math.cos(left)) ** 1.5, S = Math.max(0, Math.abs(Math.sin(left)) - 0.12), jog = ease((speed - 1.55) / 0.95), run = ease((speed - 3.3) / 1.5), ready = up * (1 - ease((speed - 0.9) / 0.9)) * 0.8, W = Object.fromEntries(MOVES.map((n) => [n, 0])) as Record<Step, number>, c = this.crouch;
    if (this.away > 0) { W.h_walk = F * (1 - jog) * (1 - ready); W.h_ready = F * (1 - jog) * ready; W.h_jog = F * jog * (1 - run); W.h_run = F * jog * run; } else { const q = ease((speed - 0.8) / 0.8); W.h_back = F * (1 - q); W.h_rev = F * q; } W[(this.away > 0 ? left : -left) > 0 ? 'h_left' : 'h_right'] = S * 0.9; { let n = 0; for (const x of MOVES) n += W[x]; for (const x of MOVES) W[x] *= (1 - c) / (n || 1); W.h_creep = c; }
    let pace = 0, secs = 0; for (const x of MOVES) { pace += W[x] * this.info[x].speed; secs += W[x] * this.info[x].seconds; } const need = speed / Math.max(0.3, pace), stride = clamp(need ** 0.62, 0.55, 1.62), rate = clamp(need / stride, 0.55, 1.75); this.beat = (this.beat + (aloft ? 0 : (dt * rate) / Math.max(0.3, secs))) % 1;
    this.idle.setEffectiveWeight((1 - m) * (1 - c)); this.low.setEffectiveWeight((1 - m) * c); for (const x of MOVES) { const act = this.steps[x]; act.setEffectiveWeight(W[x] * m); act.time = (((x === 'h_rev' ? 1 - this.beat : this.beat) + Hero.phase.get(x)!) % 1) * act.getClip().duration; } if (this.stills.size > 1) for (const [n, act] of this.stills) if (n !== 'h_idle') act.setEffectiveWeight(0);
    // --- deeds: a leap, a blow, a throw
    if (jump > 0.004) { const rise = clamp((4.3 - this.vy) / 8.6, 0, 0.9), t = aloft ? note.off! + (note.on! - note.off!) * rise : note.on! + this.landT * 1.25; this.do(this.leapt, t, jump * (this.leapt === 'h_leap' ? 0.45 : 0.6), jump); }
    { const B = st.blow, w = B ? ease(B.u / 0.16) * (1 - ease((B.u - 0.76) / 0.24)) : 0; this.strike = w; if (B) { this.struck = B.n; const q = this.info[B.n], h = q.hit!, t = B.u < B.hit ? (h * B.u) / B.hit : h + ((q.seconds - h) * (B.u - B.hit)) / (1 - B.hit); this.do(B.n, t, w, w * (1 - ease(m * 1.4)) * (1 - c) * (1 - jump)); } } this.fresh(dt);
    // --- a shooter's stance: hips and shoulders bladed so the supporting side leads, chest a little forward, eyes level
    const strike = this.strike, calm = 1 - (st.calm ?? 0) * 0.6, own = 1 - strike, blade = own * calm * (0.12 + this.long * 0.1 + up * (0.1 + this.long * 0.22)) * (1 - m * 0.75) * (1 - c * 0.7), chest = own * calm * (0.04 + this.long * (0.12 + up * 0.24)) * (1 - sprint) - this.turnIn - hurt * 0.5 + kick * 0.05 * this.long, turned = wrap(this.face - yaw) + this.hip; this.root.position.copy(p); this.root.rotation.y = yaw + Math.PI + turned - blade; this.root.updateMatrixWorld(true);
    // the borrowed back keeps its own rhythm; only its average is brought to how far ours should lean
    const back = this.bone('Spine').getWorldPosition(b).sub(this.bone('Hips').getWorldPosition(a)), tilt = Math.atan2(back.dot(ahead), back.y); this.tall += (tilt - this.tall) * Math.min(1, dt * 5 + (this.last.size || this.tall ? 0 : 1)); const wish = 0.03 + up * (0.2 + 0.1 * (1 - m)) * calm + m * (0.02 + 0.05 * jog + 0.07 * run) * (this.away > 0 ? 1 : 0.2) + c * 0.34 * (1 - up * 0.35) - this.glide * 0.75, lean = (wish - this.tall) * (1 - jump * 0.6) * (1 - strike * 0.75) + lf + sink * 0.8 - kick * 0.035;
    this.legs(dt, p, yaw, stride, vel, speed, lean * 0.4, ls * 0.5, sink, jump, aloft); // the hips take part of the lean, so the waist does not fold
    const twist = blade - turned - chest; this.spin('Spine02', UP, twist * 0.28); this.spin('Spine01', UP, twist * 0.36); this.spin('Spine', UP, twist * 0.36); this.spin('Spine02', right, -lean * 0.22); this.spin('Spine01', right, -lean * 0.22 + pitch * 0.2 * own); this.spin('Spine', right, -lean * 0.16 + pitch * 0.32 * own); if (Math.abs(ls) > 0.002) { this.spin('Spine01', ahead, ls * 0.45); this.spin('neck', ahead, -ls * 0.6); }
    // --- whatever the body does, the head stays level and looks where its owner looks
    if (up > 0.02) { this.spin('LeftShoulder', ahead, up * 0.13); this.spin('RightShoulder', ahead, -up * 0.13 + kick * 0.05); } const cheek = up * (0.75 + (st.aim ?? 0) * 0.25) * this.long; this.spin('neck', UP, chest * 0.3); { const o = this.bone('Head'); q.setFromAxisAngle(UP, yaw + Math.PI - hurt * 0.25).multiply(q3.setFromAxisAngle(X, -pitch * 0.9 + 0.05 + sink * 0.5 + cheek * 0.05)).multiply(this.brow); o.getWorldQuaternion(q2); q2.slerp(q, 0.8 * (1 - strike * 0.35) * (1 - jump * 0.3)); o.parent!.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q2)); o.updateWorldMatrix(false, true); } if (cheek > 0.02) this.spin('Head', ahead, cheek * 0.2);
    // --- what the arms would do if they held nothing, for when they are let go
    for (const s of SIDE) { const h = this.bone(s + 'Hand'); h.getWorldPosition(this.fk[s].p); h.getWorldQuaternion(this.fk[s].q); } this.free += ((st.one ? sprint * (1 - this.glide) : 0) - this.free) * k(9); this.slack.Right = Math.max(this.free, strike); this.slack.Left = Math.max(this.free, strike * (st.one === false ? 0 : 1));
  }
  private turning = false;
  /** Going down: struck, knees giving, sitting back, flat. Nobody holds anything up any more. */
  private fallen(dt: number, p: THREE.Vector3, yaw: number, t: number) {
    const first = !this.dieT; this.dieT = Math.max(1e-3, t); if (first) for (const n of TURNED) (this.from.get(n) ?? this.from.set(n, new THREE.Quaternion()).get(n)!).copy(this.bone(n).quaternion); this.idle.setEffectiveWeight(1); this.low.setEffectiveWeight(0); for (const x of MOVES) this.steps[x].setEffectiveWeight(0); this.do('h_die', 0.28 + t * 1.15, 1, 1); this.fresh(dt); this.root.position.copy(p); this.root.rotation.y = yaw + Math.PI; const w = ease(t / 0.22); if (w < 1) for (const n of TURNED) { const o = this.bone(n), v = this.from.get(n); if (v) o.quaternion.copy(q.copy(v).slerp(o.quaternion, w)); }
    this.root.updateMatrixWorld(true); const hips = this.bone('Hips'); hips.getWorldPosition(a); a.y = Math.max(a.y, p.y + 0.1); hips.position.copy(hips.parent!.worldToLocal(a)); hips.updateWorldMatrix(false, true); for (const s of SIDE) { const h = this.bone(s + 'Hand'); h.getWorldPosition(this.fk[s].p); h.getWorldQuaternion(this.fk[s].q); this.slack[s] = 1; this.clench(s, 0.45, 0.1); }
  }
  /** Standing at ease in one of the borrowed ways, looking at `gaze`. */
  stand(dt: number, p: THREE.Vector3, yaw: number, how: Still, gaze: THREE.Vector3) {
    if (!this.body || !this.idle) return; for (const m of MOVES) this.steps[m].setEffectiveWeight(0); for (const act of this.deeds.values()) act.setEffectiveWeight(0); this.low.setEffectiveWeight(0); this.blend = 0; this.face = NaN; this.feet = [foot(), foot()]; this.slack.Left = this.slack.Right = 0;
    const on = this.stills.has(how) ? how : 'h_idle'; for (const [n, act] of this.stills) act.setEffectiveWeight(n === on ? 1 : 0); this.fresh(dt); this.root.position.copy(p); this.root.rotation.y = yaw + Math.PI; this.root.updateMatrixWorld(true); { const hips = this.bone('Hips'); hips.getWorldPosition(a); hips.position.copy(hips.parent!.worldToLocal(a)); hips.updateWorldMatrix(false, true); }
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
  /** The left hip, where the next magazine is. */
  pouch(v: THREE.Vector3) { const h = this.bone('LeftUpLeg').getWorldPosition(v), y = this.wasYaw; h.x += -Math.sin(y) * 0.12 - Math.cos(y) * 0.1; h.z += -Math.cos(y) * 0.12 + Math.sin(y) * 0.1; h.y += 0.12; return h; }
  /** Where the left hand is while somebody else loads: off the fore-end, to the belt, and back up to the well in front of the grip. */
  feed(o: THREE.Object3D, grip: THREE.Object3D, fore: THREE.Object3D, u: number) { const g = grip.getWorldPosition(new THREE.Vector3()), h = fore.getWorldPosition(new THREE.Vector3()), well = g.clone().lerp(h, 0.36).addScaledVector(UP, -0.1), p = this.pouch(new THREE.Vector3()), K = [h, well, p, well, h], T = [0.06, 0.2, 0.42, 0.68, 0.94]; if (u <= T[0]) return h; for (let i = 1; i < 5; i++) if (u < T[i]) return K[i - 1].clone().lerp(K[i], ease((u - T[i - 1]) / (T[i] - T[i - 1]))); return h; }
  /** Where the right hand is, for a weapon that travels with it. */
  hand(m: THREE.Matrix4) { return m.copy(this.bone('RightHand').matrixWorld); }
  /** The mixer skips bones whose clip value did not change, so undo last frame's aiming first or it piles up. */
  private fresh(dt: number) { for (const [n, v] of this.clean) this.bone(n).quaternion.copy(v); if (this.seat) this.bone('Hips').position.copy(this.seat); this.mixer.update(dt); (this.seat ??= new THREE.Vector3()).copy(this.bone('Hips').position); this.bone('Hips').position.sub(this.lent).multiplyScalar(this.own.length() / this.lent.length()).add(this.own); for (const n of TURNED) { const v = this.clean.get(n); if (v) v.copy(this.bone(n).quaternion); else this.clean.set(n, this.bone(n).quaternion.clone()); } }
  /** Feet where the step put them, stretched to the real speed, and held where they touch the ground; when standing, shoulder width with the supporting foot ahead. */
  private legs(dt: number, p: THREE.Vector3, yaw: number, stride: number, vel: THREE.Vector3, speed: number, tilt: number, roll: number, sink: number, jump: number, aloft: boolean) {
    const turn = this.root.rotation.y, hf = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), hr = new THREE.Vector3(-hf.z, 0, hf.x), ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), hips = this.bone('Hips'), m = this.blend * (1 - jump), c = this.crouch, busy = Math.max(jump, this.strike), still = (1 - this.blend) * (1 - c) * (1 - busy), way = speed > 0.3 ? new THREE.Vector3(vel.x, 0, vel.z).normalize() : ahead, L = this.long, sl = this.glide, tm = Math.min(1, dt * 14);
    const at = SIDE.map((s) => { const f = this.bone(s + 'Foot'), o = f.getWorldPosition(new THREE.Vector3()); return { p: o, q: f.getWorldQuaternion(new THREE.Quaternion()), toe: this.bone(s + 'ToeBase').getWorldPosition(new THREE.Vector3()).sub(o) }; }); let deep = 0;
    // --- where each foot should be
    const goal = at.map(({ p: f, toe }, i) => {
      const F = this.feet[i], sg = i ? 1 : -1; if (c > 0.02 && this.blend > 0.02) { const v = (f.x - p.x) * hf.x + (f.z - p.z) * hf.z, mean = i ? -0.12 : 0.16, w = c * this.blend; f.addScaledVector(hf, -(v - mean) * w).addScaledVector(way, (v - mean) * w); } // the creeping step is taken whichever way one creeps
      const along = (f.x - p.x) * way.x + (f.z - p.z) * way.z; f.addScaledVector(way, along * (stride - 1) * m).addScaledVector(ahead, (i ? -0.13 : 0.15) * (0.3 + L * 0.2 + this.high * 0.5) * still).addScaledVector(right, sg * 0.035 * still);
      const g = aloft || !Hero.floor ? p.y : clamp(Hero.floor(f.x + toe.x * 0.5, f.z + toe.z * 0.5, p.y + 0.3), p.y - 0.42, p.y + 0.4); F.g = Number.isNaN(F.g) || Math.abs(F.g - g) > 1 ? g : F.g + (g - F.g) * tm; f.y += F.g - p.y; deep = Math.min(deep, F.g - p.y); return f;
    }); this.sinkY += (deep - this.sinkY) * Math.min(1, dt * 10);
    // --- a planted foot is held by its ball, so the heel can lift and roll over it
    goal.forEach((f, i) => {
      const F = this.feet[i], O = this.feet[1 - i], { toe } = at[i], bx = f.x + toe.x, bz = f.z + toe.z, going = Number.isNaN(F.px) || dt <= 0 ? 0 : Math.hypot(bx - F.px, bz - F.pz) / dt; F.px = bx; F.pz = bz; F.v += (Math.min(12, going) - F.v) * Math.min(1, dt * 40); const touch = f.y + toe.y - F.g < 0.062 && (this.blend < 0.35 || F.v < 0.3 + speed * (F.down ? 0.75 : 0.32)) && !aloft && jump < 0.5 && sl < 0.3, stand = this.blend < 0.35, fade = Math.exp(-dt * 11);
      if (F.s < 1) { F.s = Math.min(1, F.s + dt / 0.27); const w = 1 - ease(F.s); F.ex = F.fx * w; F.ez = F.fz * w; F.et = F.ft * w; F.lift = Math.sin(F.s * Math.PI) * Math.min(1, (Math.hypot(F.fx, F.fz) + Math.abs(F.ft) * 0.25) / 0.16) * 0.075; if (F.s >= 1) F.down = false; } // a small step to where it ought to stand
      else if (touch) {
        F.lift *= fade; if (!F.down) { F.down = true; F.x = bx + F.ex; F.z = bz + F.ez; F.turn = turn + F.et; } F.ex = F.x - bx; F.ez = F.z - bz; F.et = wrap(F.turn - turn); let off = Math.hypot(F.ex, F.ez); if (off > 0.9) { off = F.ex = F.ez = F.et = 0; F.down = false; } // carried off to somewhere else
        if (stand && !busy) { if ((off > 0.11 || Math.abs(F.et) > 0.42) && O.s >= 1) { F.s = 0; F.fx = F.ex; F.fz = F.ez; F.ft = F.et; } else if (off > 0.5) F.down = false; } else if (off > 0.3 + speed * 0.03 || Math.abs(F.et) > 0.6) { F.down = false; F.ex *= 0.8; F.ez *= 0.8; F.et *= 0.8; }
      } else { F.down = false; F.ex *= fade; F.ez *= fade; F.et *= fade; F.lift += (0.055 * c * m - F.lift) * (1 - fade); } // creeping, the free foot is still picked up
      f.x += F.ex; f.z += F.ez; f.y += F.lift; if (Math.abs(F.et) > 0.001) { a.copy(toe).applyAxisAngle(UP, F.et); f.x += toe.x - a.x; f.z += toe.z - a.z; } f.y = Math.max(f.y, F.g + SOLE); // a sole never goes through the floor
    });
    hips.getWorldPosition(a); this.midY += (a.y - p.y - this.midY) * Math.min(1, dt * 4); a.y += (a.y - p.y - this.midY) * 0.6 * ease((speed - 3.3) / 1.5) * m; a.y += -0.008 * still - Math.max(0, stride - 1) * 0.05 * m - sink * 0.75 - 0.012 * this.high * m + this.sinkY; a.addScaledVector(ahead, -0.015 * still); if (sl > 0.01) { a.y += (p.y + 0.31 - a.y) * sl; a.addScaledVector(way, -0.2 * sl); } hips.parent!.worldToLocal(a); hips.position.copy(a); hips.updateWorldMatrix(false, true); this.spin('Hips', right, -tilt); if (roll) this.spin('Hips', ahead, roll);
    goal.forEach((f, i) => {
      const s = SIDE[i], sg = i ? 1 : -1, F = this.feet[i]; if (sl > 0.01) f.lerp(a.copy(p).addScaledVector(way, i ? 0.2 : 0.8).addScaledVector(right, i ? 0.2 : -0.06).setY(F.g + SOLE + (i ? 0.02 : 0.05)), sl); // sliding: one leg out in front, the other folded under
      if (F.down && this.blend > 0.35) { const u = this.bone(s + 'UpLeg').getWorldPosition(a), l = u.distanceTo(this.bone(s + 'Leg').getWorldPosition(b)) + b.distanceTo(this.bone(s + 'Foot').getWorldPosition(b2)); if (u.distanceTo(f) > l * 0.99) F.down = false; } // no leg is longer than it is: the foot comes away
      const pole = hf.clone().addScaledVector(hr, sg * (0.16 + 0.1 * c)); if (i && sl > 0.01) pole.lerp(a.copy(right).addScaledVector(way, 0.6).setY(0.7), sl); this.limb(s + 'UpLeg', s + 'Leg', s + 'Foot', f, pole);
      const o = this.bone(s + 'Foot'); q.setFromAxisAngle(right, sl * (i ? -0.9 : 0.75)); q2.setFromAxisAngle(UP, still * (i ? -0.22 : 0.3) + F.et); o.parent!.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q).multiply(q2).multiply(at[i].q)); o.updateWorldMatrix(false, true);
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
    const aim = s.aim ?? 0, down = 1 - (s.up ?? 1), back = s.back ?? 0, run = s.run ?? 0, busy = s.busy ?? 0, z = BUTT[id]; if (!this.body) return; // it hangs from shoulders that move, and so moves with every step
    if (z > 0) { this.bone('RightArm').getWorldPosition(o.position); o.position.addScaledVector(right, -0.055 - run * 0.05 - down * 0.02).addScaledVector(fwd, z + 0.03 - back * 0.045 - run * 0.03 - down * 0.04); o.position.y += 0.03 + aim * 0.01 - run * 0.15 - busy * 0.06 - down * (1 - run) * 0.14; }
    else { this.bone('neck').getWorldPosition(o.position); if (z < 0) { o.position.addScaledVector(right, 0.17).addScaledVector(fwd, 0.24 - back * 0.03); o.position.y -= 0.42; } else { o.position.addScaledVector(right, 0.055 - down * 0.015).addScaledVector(fwd, 0.5 - back * 0.05 - run * 0.06 - busy * 0.12 - down * 0.17); o.position.y += 0.085 - busy * 0.08 - down * 0.36; } }
  }
  /** Turn a weapon that already points where its owner looks: muzzle down and a little across when it is lowered, across the chest at a run. */
  hang(o: THREE.Object3D, id: GunId, up: number, run = 0) { const d = (1 - up) * (1 - run), z = BUTT[id], heavy = z < 0; o.rotateX(-d * (heavy ? 0.12 : z ? 0.62 : 0.8) - run * (heavy ? 0.15 : 0.55)); o.rotateY(d * (heavy ? 0.05 : z ? 0.34 : 0.12) + run * (heavy ? 0.1 : 0.6)); }
  /** The shoulders swing against the hips at a run, and what is carried across the chest swings with them. */
  swing(o: THREE.Object3D, run: number) { if (!this.body || run < 0.01) return; const w = this.bone('LeftArm').getWorldPosition(a).sub(this.bone('RightArm').getWorldPosition(b)), y = this.wasYaw, t = clamp(Math.atan2(w.x * Math.sin(y) + w.z * Math.cos(y), -w.x * Math.cos(y) + w.z * Math.sin(y)), -0.6, 0.6); o.quaternion.premultiply(q.setFromAxisAngle(UP, -t * run * 0.8)); }
  /** Let the weapon go where the free right hand takes it: arms pumping at a run, or falling. */
  tote(o: THREE.Object3D, grip: THREE.Object3D, all = 0) {
    const w = Math.max(all, this.free); if (!this.body || w < 0.01 || !this.palm.size) return; const h = this.fk.Right, m = new THREE.Matrix4().makeRotationFromQuaternion(h.q).multiply(this.palm.get('Right')!), f = new THREE.Vector3(), n = new THREE.Vector3(); m.extractBasis(f, n, c); const x = n.clone().negate(), z = f.clone().addScaledVector(x, 0.08).normalize().negate(), y = new THREE.Vector3().crossVectors(z, x).normalize(); x.crossVectors(y, z); q.setFromRotationMatrix(m.makeBasis(x, y, z)); const at = h.p.clone().addScaledVector(f, 0.085).addScaledVector(x, -0.026).sub(a.copy(grip.position).multiplyScalar(o.scale.x).applyQuaternion(q)); o.position.lerp(at, w); o.quaternion.slerp(q, w); o.updateMatrixWorld(true);
  }
  /** The tool in a hand that is really swinging it; `t` comes in placed for a guard, and is taken over by the blow. */
  brandish(t: THREE.Object3D) {
    const w = Math.max(this.strike, this.free); if (!this.body || w < 0.01 || !this.palm.size) return; const h = this.fk.Right, m = new THREE.Matrix4().makeRotationFromQuaternion(h.q).multiply(this.palm.get('Right')!), f = new THREE.Vector3(), n = new THREE.Vector3(); m.extractBasis(f, n, c); const x = n.negate(), u = new THREE.Vector3().crossVectors(x, f), y = f.clone().multiplyScalar(0.33).addScaledVector(u, 0.944), z = f.clone().multiplyScalar(-0.944).addScaledVector(u, 0.33); q.setFromRotationMatrix(m.makeBasis(x, y, z)); t.position.lerp(h.p.clone().addScaledVector(f, 0.08).addScaledVector(x, -0.02), w); t.quaternion.slerp(q, w); t.updateMatrixWorld(true);
  }
  /** Both hands on the weapon, palms and fingers the way a hand really closes on it. `grip` and `fore` are its markers. */
  grasp(o: THREE.Object3D, id: GunId, grip: THREE.Object3D, fore: THREE.Object3D, free: THREE.Vector3 | null = null, carry = false) {
    if (!this.body || !this.palm.size) return; o.updateMatrixWorld(true); const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); o.matrixWorld.extractBasis(x, y, z); x.normalize(); y.normalize(); z.normalize().negate(); const g = grip.getWorldPosition(new THREE.Vector3()), h = fore.getWorldPosition(new THREE.Vector3()), mix = (f: number, r: number, u: number) => new THREE.Vector3().addScaledVector(z, f).addScaledVector(x, r).addScaledVector(y, u).normalize();
    const wood = id === 'shotgun' || id === 'sniper' || id === 'double', rf = wood ? mix(0.93, -0.1, -0.3) : mix(0.97, -0.08, -0.16); this.take('Right', g.clone().addScaledVector(rf, -0.085).addScaledVector(x, wood ? 0.032 : 0.026).addScaledVector(y, wood ? 0.004 : 0), rf, x.clone().negate()); this.clench('Right', short(id) ? 0.82 : 0.95); if (!carry) this.clench('Left', short(id) ? 1 : free ? 0.4 : 0.88);
    if (free) { this.reach('Left', free, new THREE.Vector3(0, -1, 0).addScaledVector(x, -0.5)); return; }
    // Carried across the chest the free arm comes in from the muzzle side, so the hand lies across the weapon from below: palm up, fingers closing round the far side.
    if (carry) { this.clench('Left', short(id) ? 0.34 : 0.85); if (short(id)) return; const post = id === 'smg' || id === 'launcher', f = post ? mix(0.3, 0.95, 0.05) : mix(-0.05, 0.97, 0.2); if (post) this.take('Left', h.clone().addScaledVector(f, -0.08).addScaledVector(z, 0.034), f, z.clone().negate().addScaledVector(x, 0.3)); else this.take('Left', h.clone().addScaledVector(f, -0.075).addScaledVector(y, -0.04), f, y, z.clone().multiplyScalar(0.4)); return; }
    if (short(id)) { const f = mix(0.93, 0.35, -0.1); /* the palm lies over the right hand's fingertips, the knuckles are ahead of the grip */ this.take('Left', g.clone().addScaledVector(x, -0.074).addScaledVector(z, -0.05).addScaledVector(y, -0.012), f, x); }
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
    const loose = side === 'Left' ? this.slack.Left : 0; if (loose > 0.01) goal.lerp(this.fk[side].p, loose);
    const u = this.bone(side + 'Arm'), l = u.getWorldPosition(a).distanceTo(this.bone(side + 'ForeArm').getWorldPosition(b)) + b.distanceTo(this.bone(side + 'Hand').getWorldPosition(c)), s = side === 'Left' ? -1 : 1; let over = a.distanceTo(goal) - l * 0.965; if (over > 0) { this.spin(side + 'Shoulder', UP, -s * -1 * Math.min(0.5, over / 0.13)); over = u.getWorldPosition(a).distanceTo(goal) - l * 0.985; if (slide) for (let i = 0, left = 0.3; i < 4 && over > 0.002 && left > 0; i++) { const d = Math.min(left, over * 1.3); goal.addScaledVector(slide, -d); left -= d; over = a.distanceTo(goal) - l * 0.985; } }
    this.reach(side, goal, bend ?? new THREE.Vector3(0, -1, 0).addScaledVector(this.outward(s), side === 'Right' ? 0.62 : 0.3)); const h = this.bone(side + 'Hand'), want = new THREE.Quaternion().setFromRotationMatrix(basis(fingers, palm).multiply(this.palm.get(side)!.clone().invert())); if (loose > 0.01) want.slerp(this.fk[side].q, loose);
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
