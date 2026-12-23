// What there is to do in this match, where that is, and how to get there: the escape as a line with three stops, the circle to
// stand in, the crates, the boss.
import * as THREE from 'three';
import type { World } from './siam';
import { RULES, type ModeId } from '../server/modes.mjs';
import { both, L, t, type Both } from './lang';

/** What each way of playing asks for, step by step. */
export const STEPS: Record<ModeId, Both[]> = { escape: [both('Find 3 fuses', 'เก็บฟิวส์ 3 ตัว'), both('Power up the station', 'ใส่ฟิวส์เปิดไฟสถานี'), both('Catch the last train', 'ขึ้นรถไฟขบวนสุดท้าย')], stand: [both('Stay alive', 'อยู่ให้รอด')], zone: [both('Stand in the light', 'ยืนในวงแสง')], hunt: [both('Bring down the boss', 'ล้มบอส')], loot: [both('Grab supply crates', 'เก็บลังเสบียง')] };
export interface Crate { id: number; p: THREE.Vector3; o: THREE.Object3D | null }
export const floorName = (p: THREE.Vector3) => { const mall = p.z < -19 && p.z > -121 && p.x > -26 && p.x < 87, on = Math.abs(p.x) < 118 && p.z > -12 && p.z < 13; return p.y > 17 ? L('Platforms 3 and 4', 'ชานชาลา ๓ และ ๔') : p.y > 11 ? (mall ? L('Mall, level 1', 'ห้าง ชั้น 1') : L('Platforms 1 and 2', 'ชานชาลา ๑ และ ๒')) : p.y > 5 ? (mall ? L('Mall, level M', 'ห้าง ชั้น M') : on ? L('Ticket hall', 'ชั้นขายตั๋ว') : L('Skywalk', 'สกายวอล์ค')) : mall && p.z < -44 ? L('Mall, level G', 'ห้าง ชั้น G') : p.z > 14 && p.x > -270 && p.x < 180 ? L('Siam Square', 'สยามสแควร์') : L('Rama I Road', 'ถนนพระราม ๑'); };

export class Mission {
  mode: ModeId = 'escape'; stage = 0; got = [false, false, false]; hold = 0; /** the circle, and how many there have been */ zone: THREE.Vector3 | null = null; zones = 0; crates: Crate[] = []; mine = 0; bosses = 0; prey: THREE.Vector3 | null = null; /** seconds gone and left, by the referee's clock */ past = 0; rest = 300; inside = false; private ring: THREE.Mesh; private lights: THREE.Mesh[] = []; path: THREE.Vector3[] = []; left = 0; private items: THREE.Group[] = []; private cabinet!: THREE.Group; private arrows: THREE.InstancedMesh; private t = 0; private beacon: THREE.Mesh;
  constructor(private world: World, scene: THREE.Scene) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xff9d1a, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x4fc0ff, emissiveIntensity: 1.6, roughness: 0.1 }), at = (...o: THREE.Mesh[]) => { const g = new THREE.Group(); g.add(...o); scene.add(g); this.items.push(g); return g; }, mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); return o; };
    void brass;
    for (const f of world.spots.fuse) at(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 14), glass), mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 14), brass, 0, 0.14), mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 14), brass, 0, -0.14)).position.copy(f).add(new THREE.Vector3(0, 1.15, 0));
    { // the fuse box the mission needs, wherever it stands this round
      const p = world.spots.panel, g = new THREE.Group(), box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); }, skin = new THREE.MeshStandardMaterial({ color: 0x5b6a62, metalness: 0.6, roughness: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x101312, roughness: 0.8 }), lamp = new THREE.MeshStandardMaterial({ color: 0x300, emissive: 0xff3a1c, emissiveIntensity: 3 });
      box(0.9, 1.75, 0.34, 0, 0.875, -0.55, skin); box(0.76, 1.3, 0.02, 0, 0.98, -0.375, dark); for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) box(0.07, 0.15, 0.05, -0.29 + q * 0.115, 0.5 + r * 0.29, -0.36, r === 3 && q > 2 ? dark : skin); for (const x of [-0.12, 0, 0.12]) box(0.05, 0.05, 0.05, x, 1.68, -0.37, lamp); const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.6, 0.03).translate(0.43, 0, 0), skin); door.position.set(0.44, 0.92, -0.38); door.rotation.y = -1.9 + Math.PI / 2; g.add(door); g.position.copy(p); scene.add(g); this.cabinet = g;
    }
    // tactile-yellow chevrons laid along the way
    const s = new THREE.Shape([[-0.3, -0.18], [0, 0.12], [0.3, -0.18], [0.3, 0.06], [0, 0.36], [-0.3, 0.06]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); this.arrows = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.08, 0.12), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 16); this.arrows.frustumCulled = false; this.arrows.layers.set(1); this.arrows.count = 0; scene.add(this.arrows);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 24, 1, true).translate(0, 1.6, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float a=pow(1.-u.y,2.)*(.35+.25*sin(t*4.-u.y*9.)); gl_FragColor=vec4(vec3(1.,.72,.1)*a,a); }' })); this.beacon.layers.set(1); scene.add(this.beacon);
    for (let i = 1; i < RULES.crates; i++) { const b = new THREE.Mesh(this.beacon.geometry, this.beacon.material); b.layers.set(1); b.visible = false; scene.add(b); this.lights.push(b); }
    // the circle: a low wall of light, brighter near the ground, that turns green when you are in it
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(RULES.zoneR, RULES.zoneR, 2.4, 72, 1, true).translate(0, 1.2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, 0.72, 0.1) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; uniform vec3 c; void main(){ float a=pow(1.-u.y,3.)*.55+smoothstep(.03,.0,u.y)*.8; a*=.75+.25*sin(u.x*150.8+t*2.); gl_FragColor=vec4(c*a,a); }' })); this.ring.layers.set(1); this.ring.visible = false; scene.add(this.ring); this.sync();
  }
  /** Holding out while the station's power comes up. */
  get defending() { return this.mode === 'escape' && this.stage === 1 && this.hold > 0; }
  get done() { return this.mode === 'escape' && this.stage > 2; }
  /** How bad the night is by now, 0 to 4: by step in the escape, by the clock otherwise. */
  get grade() { return this.mode === 'escape' ? Math.min(4, 1 + this.stage * 1.5 + (this.past > 180 ? 1 : 0)) : Math.min(4, 0.8 + (3.6 * this.past) / Math.max(1, this.past + this.rest)); }
  get wave() { return Math.floor(this.past / RULES.wave) + 1; }
  /** Is there one place to go to? */
  get goal(): THREE.Vector3 | null { return this.done || this.defending ? null : this.mode === 'escape' ? this.at(this.eye) : this.mode === 'zone' ? this.zone : this.mode === 'loot' ? this.closest(this.eye) : this.mode === 'hunt' ? this.prey : null; }
  private eye = new THREE.Vector3();
  private closest(from: THREE.Vector3) { let b: THREE.Vector3 | null = null, d = 1e9; for (const c of this.crates) { const q = Math.hypot(c.p.x - from.x, (c.p.y - from.y) * 5, c.p.z - from.z); if (q < d) { d = q; b = c.p; } } return b; }
  private at(from: THREE.Vector3): THREE.Vector3 { const s = this.world.spots; if (this.stage) return this.stage === 1 ? s.panel : s.train; let b = s.fuse[0], d = 1e9; s.fuse.forEach((f, i) => { const q = Math.hypot(f.x - from.x, (f.y - from.y) * 5, f.z - from.z); if (!this.got[i] && q < d) { d = q; b = f; } }); return b; }
  /** Where the next thing is, or where you stand when there is none. */
  target(from: THREE.Vector3): THREE.Vector3 { this.eye.copy(from); return this.goal ?? from; }
  where(from: THREE.Vector3) { return floorName(this.target(from)); }
  /** The corner of the screen: a number, what to do, a line about it, and how far along it is. */
  head(from: THREE.Vector3): { n: string; title: string; note: string; f: number } {
    const g = this.goal, spot = g ? floorName(g) : '', got = this.got.filter(Boolean).length, title = t(STEPS[this.mode][Math.min(this.stage, STEPS[this.mode].length - 1)]); void from;
    if (this.mode === 'escape') return this.defending ? { n: '2', title: L('Power is coming, hold on', 'ไฟกำลังมา ต้านไว้'), note: L(`Stay near the fuse box, ${Math.ceil(this.hold)} s to go`, `อีก ${Math.ceil(this.hold)} วินาที อยู่ใกล้ตู้ไฟ`), f: 1 - this.hold / RULES.hold } : { n: String(this.stage + 1), title, note: this.stage === 0 ? L(`${got} of 3. Next: ${spot}`, `ได้แล้ว ${got} จาก 3 ตัว ตัวถัดไปอยู่${spot}`) : L(`Go to: ${spot}`, `อยู่ที่${spot}`), f: this.stage === 0 ? got / 3 : 0 };
    if (this.mode === 'stand') return { n: String(Math.min(6, this.wave)), title: L(`Wave ${Math.min(6, this.wave)} of 6`, `คลื่นที่ ${Math.min(6, this.wave)} จาก 6`), note: L('Kill as many as you can', 'ฆ่าให้ได้มากสุด'), f: (this.past % RULES.wave) / RULES.wave };
    if (this.mode === 'zone') { const w = Math.max(0, Math.ceil(RULES.zoneEvery - (this.past % RULES.zoneEvery))); return { n: String(w), title: this.inside ? L('In the light, scoring', 'อยู่ในวง ได้แต้มอยู่') : title, note: this.inside ? L('Hold it. The light moves at zero', 'ยันไว้ วงย้ายเมื่อเลขหมด') : spot ? L(`The light is at: ${spot}`, `วงอยู่ที่${spot}`) : L('The first light is coming', 'รอวงแรก'), f: 1 - w / RULES.zoneEvery }; }
    if (this.mode === 'hunt') return { n: String(Math.min(RULES.bosses, this.bosses + 1)), title: this.prey ? L(`Boss ${Math.min(RULES.bosses, this.bosses + 1)} of ${RULES.bosses}`, `บอสตัวที่ ${Math.min(RULES.bosses, this.bosses + 1)} จาก ${RULES.bosses}`) : L('The next boss is coming', 'บอสตัวต่อไปกำลังมา'), note: this.prey ? L('Shoot the glowing growths on it', 'ยิงก้อนเรืองแสงบนตัวมัน') : L('Stock up on ammo', 'เก็บกระสุนให้พร้อม'), f: this.bosses / RULES.bosses };
    return { n: String(this.mine), title, note: spot ? L(`Nearest crate: ${spot}`, `ลังใกล้สุดอยู่${spot}`) : L('More crates on the way', 'ลังใหม่กำลังมา'), f: 0 };
  }
  sync() { this.items.forEach((o, i) => (o.visible = this.mode === 'escape' && this.stage === 0 && !this.got[i])); this.cabinet.visible = this.mode === 'escape'; }
  next() { this.stage++; this.sync(); }
  /** Start over in another way of playing. */
  begin(mode: ModeId) { this.mode = mode; this.stage = this.hold = this.zones = this.mine = this.bosses = this.past = 0; this.got = [false, false, false]; this.zone = this.prey = null; for (const c of this.crates) c.o?.removeFromParent(); this.crates = []; this.path = []; this.place(); this.sync(); }
  /** Put the fuses and the box over their spots after the spots have moved. */
  place() { const s = this.world.spots; this.items.forEach((o, i) => { const p = s.fuse[i]; o.position.set(p.x, p.y + 1.15, p.z); }); this.cabinet.position.copy(s.panel); }

  step(dt: number, time: number, p: THREE.Vector3) {
    for (const o of this.items) o.rotation.y = time * 1.6; this.eye.copy(p); const goal = this.goal, u = (this.beacon.material as THREE.ShaderMaterial).uniforms, walk = goal !== null && this.mode !== 'hunt'; u.t.value = time; this.beacon.visible = walk && this.mode !== 'zone'; if (goal) this.beacon.position.copy(goal);
    if (this.mode === 'loot') this.lights.forEach((b, i) => { const c = this.crates.filter((q) => q.p !== goal)[i]; b.visible = !!c; if (c) b.position.copy(c.p); }); for (const c of this.crates) if (c.o) c.o.rotation.y += dt * 0.5;
    this.inside = !!this.zone && Math.hypot(p.x - this.zone.x, p.z - this.zone.z) < RULES.zoneR && Math.abs(p.y - this.zone.y) < 3; this.ring.visible = !!this.zone && this.mode === 'zone'; if (this.zone) { this.ring.position.copy(this.zone); const m = (this.ring.material as THREE.ShaderMaterial).uniforms; m.t.value = time; (m.c.value as THREE.Color).setRGB(...((this.inside ? [0.25, 1, 0.45] : [1, 0.72, 0.1]) as [number, number, number])); }
    if ((this.t -= dt) < 0) { this.t = 0.2; if (goal && walk) { this.world.space.aim(goal.x, goal.y, goal.z); const r = this.world.space.route(p.x, p.y, p.z, 46); this.path = r.path; this.left = r.left < 0 ? Math.round(p.distanceTo(goal)) : r.left; } else { this.path = []; this.left = goal ? Math.round(p.distanceTo(goal)) : 0; } }
    let n = 0; if (this.path.length) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), shift = (time * 1.6) % 2.4; for (let k = 0; k < 14; k++) { const s = 2.2 + k * 2.4 + shift, i = Math.floor(s), a = this.path[i], b = this.path[Math.min(i + 3, this.path.length - 1)], c = this.path[Math.max(0, i - 2)]; if (!a || !b || b === c) break; const f = s - i, d = this.path[i + 1] ?? a, dx = b.x - c.x, dz = b.z - c.z, x = a.x + (d.x - a.x) * f, z = a.z + (d.z - a.z) * f, y = this.world.space.surface(x, z, Math.max(a.y, d.y) + 0.2); e.set(Math.atan2(b.y - c.y, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0); const k1 = Math.min(1, k * 0.5 + 0.3) * (k > 11 ? 0.5 : 1); m.compose(new THREE.Vector3(x, y + 0.05, z), q.setFromEuler(e), new THREE.Vector3(k1, 1, k1)); this.arrows.setMatrixAt(n++, m); } } this.arrows.count = n; this.arrows.instanceMatrix.needsUpdate = true;
  }
  /** Point a few metres ahead on the route: which way to turn. */
  ahead(p: THREE.Vector3) { return this.path[Math.min(7, this.path.length - 1)] ?? this.target(p); }
}
