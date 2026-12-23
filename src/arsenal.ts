// What the player finds and swings: melee weapons, grenades, medicine, ammunition and the special guns, where they lie
// in the city, and the right arm that swings and throws. Models come from art/tools/make_arsenal.py.
import * as THREE from 'three';
import { L } from './lang';
import { loadGlb } from './load';
import { handSlot, type Gun, type GunId } from './guns';
import { Marks, markOf } from './marks';
import type { World } from './siam';
import { CURB } from './space';

export type MeleeId = 'knife' | 'machete' | 'bat' | 'pipe' | 'axe';
export interface Melee { id: MeleeId; label: string; damage: number; reach: number; arc: number; cleave: number; time: number; cost: number; shove: number; blade: boolean }
export const MELEE: Record<MeleeId, Melee> = {
  knife: { id: 'knife', get label() { return L('Knife', 'มีดพก'); }, damage: 62, reach: 1.75, arc: 0.9, cleave: 1, time: 0.42, cost: 7, shove: 2.2, blade: true },
  machete: { id: 'machete', get label() { return L('Machete', 'มีดพร้า'); }, damage: 95, reach: 2.2, arc: 1.5, cleave: 2, time: 0.56, cost: 11, shove: 3.2, blade: true },
  bat: { id: 'bat', get label() { return L('Nail bat', 'ไม้ตีตะปู'); }, damage: 88, reach: 2.35, arc: 1.7, cleave: 3, time: 0.66, cost: 13, shove: 8.5, blade: false },
  pipe: { id: 'pipe', get label() { return L('Steel pipe', 'ท่อเหล็ก'); }, damage: 78, reach: 2.2, arc: 1.4, cleave: 2, time: 0.54, cost: 10, shove: 6.5, blade: false },
  axe: { id: 'axe', get label() { return L('Fire axe', 'ขวานดับเพลิง'); }, damage: 210, reach: 2.3, arc: 1.3, cleave: 2, time: 0.86, cost: 19, shove: 7, blade: true },
};
export type Ammo = 'pistol' | 'rifle' | 'shell' | 'lmg' | 'launcher' | 'flamer' | 'arc' | 'bolt' | /** the pistol at the hip: it never runs out of magazines */ 'side' | 'none';
export const POOL_OF: Record<GunId, Ammo> = { ak: 'rifle', revolver: 'pistol', sniper: 'rifle', double: 'shell', crossbow: 'bolt', pistol: 'side', smg: 'pistol', rifle: 'rifle', shotgun: 'shell', lmg: 'lmg', launcher: 'launcher', flamer: 'flamer', arc: 'arc', minigun: 'none', saw: 'none' };
const MAX: Record<Ammo, number> = { pistol: 170, rifle: 180, shell: 42, lmg: 200, launcher: 18, flamer: 240, arc: 24, bolt: 30, side: 0, none: 0 };
/** What each choice of first weapon brings along. */
export const KITS: Partial<Record<GunId, { bag: Partial<Record<Ammo, number>>; note: string; medkit: number; frag: number }>> = { revolver: { bag: { pistol: 60 }, get note() { return L('Six heavy rounds, with extra medkits and grenades', 'หกนัดหนักๆ แถมกล่องยาและระเบิดเพิ่ม'); }, medkit: 3, frag: 4 }, ak: { bag: { rifle: 90 }, get note() { return L('Hits harder than the rifle, and kicks harder too', 'แรงกว่าไรเฟิล แต่ถีบกว่าด้วย'); }, medkit: 1, frag: 2 }, sniper: { bag: { rifle: 40 }, get note() { return L('One shot goes through a whole row', 'นัดเดียวทะลุทั้งแถว'); }, medkit: 1, frag: 3 }, crossbow: { bag: { bolt: 24 }, get note() { return L('Silent. The dead do not hear it, and bolts can be picked up again', 'เงียบ ซอมบี้ไม่ได้ยิน และเก็บลูกดอกคืนได้'); }, medkit: 2, frag: 3 }, smg: { bag: { pistol: 136 }, get note() { return L('Fires fast, best up close', 'ยิงเร็ว ระยะใกล้'); }, medkit: 1, frag: 2 }, rifle: { bag: { rifle: 90 }, get note() { return L('Accurate at any range', 'แม่น ยิงได้ทุกระยะ'); }, medkit: 1, frag: 2 }, shotgun: { bag: { shell: 24 }, get note() { return L('Hits hardest at arm’s length', 'แรงที่สุดในระยะประชิด'); }, medkit: 1, frag: 2 } };
export const SPECIAL: GunId[] = ['lmg', 'launcher', 'flamer', 'arc'];
type Thing = MeleeId | 'frag' | 'molotov' | 'medkit' | 'ammo_pistol' | 'ammo_rifle' | 'ammo_shell' | 'ammo_special';
export type Loot = Thing | `gun_${GunId}`;
const THINGS: Thing[] = ['knife', 'machete', 'bat', 'pipe', 'axe', 'frag', 'molotov', 'medkit', 'ammo_pistol', 'ammo_rifle', 'ammo_shell', 'ammo_special'];
interface Item { kind: Loot; x: number; y: number; z: number; m: THREE.Matrix4; gone: boolean; obj?: THREE.Object3D; fresh: number }
let seed = 1 + Math.floor(Math.random() * 2e9); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];

export const reseedLoot = (n: number) => { seed = 1 + (n % 2147483000); };
export class Arsenal {
  bag: Record<Ammo, number> = { pistol: 0, rifle: 0, shell: 0, lmg: 0, launcher: 0, flamer: 0, arc: 0, bolt: 0, side: 0, none: 0 }; owned = new Set<MeleeId>(['knife']); melee: MeleeId = 'knife'; throwing: 'frag' | 'molotov' = 'frag'; count = { frag: 2, molotov: 1, medkit: 1 }; endless = false;
  items: Item[] = []; models = new Map<Thing, THREE.Mesh>(); private inst = new Map<Thing, THREE.InstancedMesh>(); private at = new THREE.Vector3(1e9, 0, 0); private dirty = true; private scene!: THREE.Scene; private guns!: Gun[]; private marks!: Marks;
  async load(scene: THREE.Scene, guns: Gun[]) {
    this.scene = scene; this.guns = guns; this.marks = new Marks(scene); await Promise.all(THINGS.map(async (n) => { const g = (await loadGlb(`guns/${n}.glb`)).scene; g.updateMatrixWorld(true); let mesh: THREE.Mesh | null = null; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !mesh) mesh = m; }); const src = mesh! as THREE.Mesh, k = src.material as THREE.MeshStandardMaterial; k.envMapIntensity = 1.6; const geo = src.geometry.clone().applyMatrix4(src.matrixWorld), out = new THREE.Mesh(geo, k); this.models.set(n, out); const lit = k.clone(), im = new THREE.InstancedMesh(geo, lit, 40); lit.emissive.set(0xffffff); lit.emissiveMap = lit.map; lit.emissiveIntensity = 0.5; /* things to find catch the eye */ im.count = 0; im.frustumCulled = false; im.castShadow = false; scene.add(im); this.inst.set(n, im); }));
  }
  /** Lying the way a dropped thing lies: tools flat, boxes on their base. */
  private rest(kind: Loot, x: number, y: number, z: number, yaw: number) {
    const m = new THREE.Matrix4().makeRotationY(yaw); let lift = 0; if (kind in MELEE) { m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); lift = 0.022; } else if (kind === 'frag') { m.multiply(new THREE.Matrix4().makeRotationZ(1.3)); lift = 0.033; } else if (kind === 'molotov') lift = 0.11; else if (kind.startsWith('gun_')) { m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); lift = 0.035; } if (!kind.startsWith('gun_') && !(kind in MELEE)) { m.scale(new THREE.Vector3(1.35, 1.35, 1.35)); lift *= 1.35; } return m.setPosition(x, y + lift, z);
  }
  drop(kind: Loot, x: number, y: number, z: number, yaw = rnd() * 6.28) {
    const it: Item = { kind, x, y, z, m: this.rest(kind, x, y, z, yaw), gone: false, fresh: 0 }; if (kind.startsWith('gun_')) { const g = this.guns.find((q) => q.id === kind.slice(4))!, o = g.model.clone(true); o.visible = true; o.traverse((q) => q.layers.set(0)); const hide = new Set(g.hands.concat(g.grab).map((h) => g.model.children.indexOf(h))); o.children.forEach((c, i) => { if (hide.has(i)) c.visible = false; }); o.position.set(0, 0, 0); o.scale.setScalar(1); o.matrixAutoUpdate = false; o.matrix.copy(it.m); this.scene.add(o); it.obj = o; }
    this.items.push(it); this.dirty = true; return it;
  }
  /** Spread supplies where people would have left them, always somewhere you can walk to. */
  place(world: World) {
    const S = world.space, R = world.ruin, s = world.spots; S.aim(s.start.x, s.start.y, s.start.z); const ok = (x: number, y: number, z: number, r = 0.22) => S.reachable(x, z, y) && R.fits(x, z, y, r, r, 0, 0.12), put = (k: Loot, x: number, y: number, z: number, reach = 5) => { for (let i = 0; i < 90; i++) { const a = i * 2.4, d = reach * Math.sqrt(i / 90), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, h = S.surface(X, Z, y + 0.1); if (Math.abs(h - y) < 0.06 && ok(X, h, Z, k.startsWith('gun_') ? 0.3 : 0.18)) { this.drop(k, X, h, Z); return true; } } return false; };
    // round the start and every stop of the run: something to shoot, something to heal with, and a weapon worth the detour
    const some = <T,>(l: readonly T[], n: number) => { const q = [...l], o: T[] = []; while (o.length < n && q.length) o.push(q.splice(Math.floor(rnd() * q.length), 1)[0]); return o; }, stops = [s.start, s.office, ...s.fuse, s.generator, s.panel, s.train], big = some<Loot>(['gun_lmg', 'gun_launcher', 'gun_flamer', 'gun_arc', 'gun_lmg', 'gun_flamer', 'gun_launcher'], 7);
    stops.forEach((p, i) => { put('ammo_pistol', p.x, p.y, p.z, 7); put(pick(['ammo_rifle', 'ammo_shell']), p.x, p.y, p.z, 8); put('ammo_rifle', p.x, p.y, p.z, 9); put(i % 2 ? 'medkit' : pick(['frag', 'molotov']), p.x, p.y, p.z, 8); if (i) put(big[i - 1], p.x, p.y, p.z, 12); put(pick(['gun_smg', 'gun_shotgun', 'gun_rifle', 'gun_ak', 'gun_revolver', 'gun_sniper', 'gun_double', 'gun_crossbow']), p.x, p.y, p.z, 13); put(pick(['machete', 'bat', 'pipe', 'axe']), p.x, p.y, p.z, 11); if (i % 2) put('ammo_special', p.x, p.y, p.z, 11); });
    put('ammo_shell', s.start.x, s.start.y, s.start.z, 6); put('medkit', s.start.x, s.start.y, s.start.z, 9);
    const bagOf: Loot[] = ['ammo_pistol', 'ammo_pistol', 'ammo_pistol', 'ammo_rifle', 'ammo_rifle', 'ammo_rifle', 'ammo_shell', 'ammo_shell', 'medkit', 'medkit', 'medkit', 'frag', 'molotov', 'frag', 'bat', 'pipe', 'machete', 'axe', 'ammo_special', 'gun_smg', 'gun_shotgun', 'gun_rifle', 'gun_ak', 'gun_double', 'gun_revolver', 'gun_sniper', 'gun_crossbow'];
    const area = (n: number, x0: number, x1: number, z0: number, z1: number, y: number) => { for (let i = 0, k = 0; i < n * 14 && k < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), h = S.surface(x, z, y + 0.1); if (Math.abs(h - y) < 0.05 && !this.items.some((q) => Math.abs(q.y - h) < 2 && Math.hypot(q.x - x, q.z - z) < 5) && ok(x, h, z)) { this.drop(pick(bagOf), x, h, z); k++; } } };
    area(30, -100, 100, -9, 10, 6.6); area(14, -76, 78, -4, 5, 12.6); area(12, -76, 78, -4, 5, 18.5); area(22, -24, 85, -118, -48, 6.6); area(22, -24, 85, -118, -48, 12.6); area(20, -24, 85, -118, -48, CURB); area(140, -440, 280, -80, 210, CURB);
  }
  /** Draw only what is close; fresh drops first. */
  update(eye: THREE.Vector3, far: number, time = 0) {
    this.marks.begin(time, far); for (const q of this.items) if (!q.gone && q.y - eye.y < 0.9 && eye.y - q.y < 3.1 && Math.hypot(q.x - eye.x, q.z - eye.z) < far && !(q.kind in MELEE && this.owned.has(q.kind as MeleeId))) this.marks.add(markOf(q.kind), q.x, q.y + 0.06, q.z); this.marks.end();
    if (!this.dirty && this.at.distanceTo(eye) < 3) return; this.at.copy(eye); this.dirty = false; const n = new Map<Thing, number>(); for (const q of this.items) { const near = !q.gone && Math.abs(q.y - eye.y) < 9 && Math.hypot(q.x - eye.x, q.z - eye.z) < far; if (q.obj) { q.obj.visible = near; continue; } if (!near) continue; const im = this.inst.get(q.kind as Thing)!, k = n.get(q.kind as Thing) ?? 0; if (k >= 40) continue; im.setMatrixAt(k, q.m); n.set(q.kind as Thing, k + 1); }
    for (const [t, im] of this.inst) { im.count = n.get(t) ?? 0; im.visible = im.count > 0; im.instanceMatrix.needsUpdate = true; }
  }
  near(x: number, z: number, r: number) { return this.items.filter((q) => !q.gone && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r); }
  take(q: Item) { q.gone = true; this.dirty = true; if (q.obj) q.obj.visible = false; }
  spare(g: Gun) { return this.endless || g.id === 'pistol' ? 999 : this.bag[POOL_OF[g.id]]; }
  use(g: Gun, n: number) { if (!this.endless && g.id !== 'pistol') this.bag[POOL_OF[g.id]] = Math.max(0, this.bag[POOL_OF[g.id]] - n); }
  add(k: Ammo, n: number) { const was = this.bag[k]; this.bag[k] = Math.min(MAX[k], was + n); return this.bag[k] - was; }
  next() { const l = (Object.keys(MELEE) as MeleeId[]).filter((k) => this.owned.has(k)); this.melee = l[(l.indexOf(this.melee) + 1) % l.length]; return l.length > 1; }
}

/** Keys of a swing: time, hand position, where the tool points, where its edge faces. */
type Key = [number, number[], number[], number[]];
const REST: [number[], number[], number[]] = [[0.17, -0.25, -0.46], [-0.2, 0.92, -0.12], [-0.2, 0.42, -0.9]], OUT: [number[], number[], number[]] = [[0.34, -0.62, -0.3], [0.2, 0.8, -0.3], [0, 0.2, -1]];
const ARCS: Key[][] = [
  [[0.26, [0.29, 0.0, -0.42], [0.55, 0.82, 0.1], [-0.45, 0.3, -0.85]], [0.42, [0.08, -0.1, -0.54], [-0.05, 0.62, -0.78], [-0.8, 0.45, -0.4]], [0.56, [-0.24, -0.16, -0.46], [-0.62, 0.4, -0.7], [-0.85, -0.2, 0.3]], [0.7, [-0.27, -0.26, -0.42], [-0.8, 0.3, -0.4], [-0.7, -0.4, 0.4]]],
  [[0.26, [0.2, 0.07, -0.42], [0.22, 0.88, 0.42], [-0.15, 0.55, -0.85]], [0.42, [0.1, 0.0, -0.54], [-0.02, 0.66, -0.76], [-0.45, -0.5, -0.72]], [0.56, [-0.02, -0.26, -0.5], [-0.25, 0.1, -0.95], [-0.5, -0.8, -0.1]], [0.7, [-0.08, -0.34, -0.44], [-0.35, -0.2, -0.85], [-0.5, -0.8, 0.2]]],
  [[0.26, [-0.2, -0.02, -0.36], [-0.72, 0.62, 0.05], [0.35, 0.35, -0.86]], [0.42, [0.06, -0.12, -0.54], [-0.1, 0.6, -0.8], [0.45, 0.5, -0.7]], [0.56, [0.34, -0.14, -0.42], [0.66, 0.45, -0.55], [0.75, -0.1, 0.2]], [0.7, [0.42, -0.3, -0.36], [0.7, 0.5, -0.3], [0.5, 0, 0]]],
];
const LOB: Key[] = [[0.3, [0.32, 0.02, -0.16], [0.1, 0.9, 0.35], [0, 0.4, -0.9]], [0.46, [0.16, 0.12, -0.52], [0, 0.8, -0.6], [-0.1, -0.2, -1]], [0.62, [0.0, -0.22, -0.5], [-0.3, 0.3, -0.8], [-0.2, -0.9, -0.3]]];
const e3 = (t: number) => t * t * (3 - 2 * t);

/** The right arm with something in it. */
export class Swing {
  group = new THREE.Group(); fist!: THREE.Object3D; /** the left hand on a heavy tool */ other!: THREE.Object3D; /** how far down the handle it sits; 0 for one hand */ second = 0; private held = new Map<Thing, THREE.Object3D>(); t = 9; len = 1; private keys: Key[] = ARCS[0]; private hit = true; private n = 0; private up = 0; what: Thing = 'knife'; private p = new THREE.Vector3(); private d = new THREE.Vector3(); private e = new THREE.Vector3(); private x = new THREE.Vector3(); private z = new THREE.Vector3(); private m = new THREE.Matrix4(); lob = false; /** which of the three cuts */ which = 0; private gone = false;
  async load(a: Arsenal) { this.group.visible = false; this.fist = handSlot('fist'); this.fist.rotation.x = 0.34; /* the wrist gives a little, so the forearm comes up from below */ this.group.add(this.fist); this.other = handSlot('fist'); this.other.scale.x = -1; this.other.rotation.x = 0.34; this.other.visible = false; this.group.add(this.other); for (const [k, m] of a.models) if (k in MELEE || k === 'frag' || k === 'molotov') { const c = new THREE.Mesh(m.geometry, m.material); c.frustumCulled = false; c.visible = false; this.group.add(c); this.held.set(k, c); } }
  get busy() { return this.t < this.len; }
  start(w: Thing, len: number, lob = false) { this.what = w; this.len = len; this.t = 0; this.lob = lob; this.hit = this.gone = false; this.which = this.n % 3; this.keys = lob ? LOB : ARCS[this.n++ % 3]; }
  /** Returns true on the frame the blow lands or the thing leaves the hand. */
  update(dt: number, wield: Thing | null, sway: { x: number; y: number; bob: number; speed: number }) {
    const was = this.t / this.len; this.t += dt; const u = Math.min(1, this.t / this.len), on = u < 1 || wield !== null; this.up += ((wield !== null ? 1 : 0) - this.up) * Math.min(1, dt * 9); if (!on && this.up < 0.03) { this.group.visible = false; return false; } if (u >= 1 && wield) this.what = wield; this.group.visible = true; this.second = this.what === 'axe' ? 0.17 : this.what === 'bat' ? 0.095 : 0; this.other.visible = this.fist.visible && this.second > 0; this.other.position.y = -this.second;
    for (const [k, o] of this.held) o.visible = k === this.what && !(this.lob && this.gone && u < 1); const idle = REST.map((r, i) => r.map((v, j) => OUT[i][j] + (v - OUT[i][j]) * (wield ? this.up : 0))), K: Key[] = [[0, idle[0], idle[1], idle[2]], ...this.keys, [1, idle[0], idle[1], idle[2]]]; let i = 0; while (i < K.length - 2 && K[i + 1][0] <= u) i++; const f = u >= 1 ? 1 : e3(Math.min(1, (u - K[i][0]) / (K[i + 1][0] - K[i][0]))), L = (v: THREE.Vector3, q: number) => { const a = K[i][q] as number[], b = K[i + 1][q] as number[]; return v.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); };
    L(this.p, 1); L(this.d, 2).normalize(); L(this.e, 3); this.e.addScaledVector(this.d, -this.e.dot(this.d)).normalize(); this.z.copy(this.e).negate(); this.x.crossVectors(this.d, this.z); this.m.makeBasis(this.x, this.d, this.z); this.group.quaternion.setFromRotationMatrix(this.m); const k = Math.min(1, sway.speed / 4); this.group.position.copy(this.p).add(this.x.set(Math.sin(sway.bob) * 0.014 * k + sway.x * 0.25, -Math.abs(Math.sin(sway.bob)) * 0.014 * k + sway.y * 0.2, 0));
    const at = this.lob ? 0.44 : 0.38; if (!this.hit && was < at && u >= at) { this.hit = true; this.gone = true; return true; } return false;
  }
}
