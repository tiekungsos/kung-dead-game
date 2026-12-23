// What the night throws in: a weapon coming down under a parachute, and another survivor who turns up to help.
import * as THREE from 'three';
import { dress, type Gun, type GunId, type Hands } from './guns';
import { HEROES, type Hero, type HeroId } from './hero';
import type { World } from './siam';
import type { Fx } from './fx';

/** A crate under a striped canopy, trailing red smoke. Indoors it comes through the ceiling instead. */
export class Drop {
  group = new THREE.Group(); private canopy = new THREE.Group(); private hung = new THREE.Group(); private lamp: World['lamps'][number] | null = null; at = new THREE.Vector3(); state: 'none' | 'fall' | 'down' = 'none'; private v = 0; private t = 0; private swing = 0; private open = true; kind: GunId = 'minigun';
  constructor(private scene: THREE.Scene, private world: World, private fx: Fx) {
    const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 24, R = 6; for (let r = 0; r <= R; r++) for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI * 2, u = (r / R) * 1.45, puff = 1 + 0.07 * Math.abs(Math.sin(a * 6)) * (r / R); pos.push(Math.sin(u) * Math.cos(a) * 2.1 * puff, Math.cos(u) * 1.35, Math.sin(u) * Math.sin(a) * 2.1 * puff); const red = Math.floor(k / 2) % 2; col.push(...(red ? [0.75, 0.13, 0.03] : [0.72, 0.68, 0.58])); }
    for (let r = 0; r < R; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k; idx.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const cloth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x401008, emissiveIntensity: 0.5 })); this.canopy.add(cloth); const l: number[] = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; l.push(Math.cos(a) * 2.05, 0.2, Math.sin(a) * 2.05, 0, -2.5, 0); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); this.canopy.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x8a8578 }))); this.canopy.position.y = 3.1; this.group.add(this.canopy, this.hung); this.group.visible = false; scene.add(this.group);
  }
  start(gun: Gun, x: number, y: number, z: number, sky: boolean) {
    this.kind = gun.id; this.hung.clear(); const o = gun.model.clone(true); o.visible = true; const hide = new Set([...gun.hands, gun.grab].map((h) => gun.model.children.indexOf(h))); o.children.forEach((c, i) => { if (hide.has(i)) c.visible = false; }); o.position.set(0, 0.1, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1.15); o.traverse((q) => q.layers.set(0)); this.hung.add(o);
    this.at.set(x, y, z); const roof = this.world.space.over(x, z, y); this.group.position.set(x, sky ? y + 30 : Math.min(roof - 0.3, y + 4.4), z); this.canopy.visible = this.open = sky; this.canopy.scale.setScalar(1); this.v = sky ? -4.2 : 0; this.state = 'fall'; this.t = 0; this.group.visible = true; this.lamp = { x, y: this.group.position.y, z, c: 0xff3a20, k: 34, r: 17, bad: 1 }; this.world.lamps.push(this.lamp); if (!sky) for (let i = 0; i < 14; i++) this.fx.particle(this.group.position, (Math.random() - 0.5) * 3, -Math.random() * 2, (Math.random() - 0.5) * 3, 0.3, 0.29, 0.27, 0.6, 0.5, 1.6, 1.5, 1, 2, 1.5);
  }
  /** True on the frame it touches the ground. */
  step(dt: number, time: number) {
    if (this.state === 'none') return false; this.t += dt; const p = this.group.position; if (Math.random() < dt * 16) this.fx.particle(p, 0.3 + Math.random() * 0.3, 0.9 + Math.random() * 0.5, (Math.random() - 0.5) * 0.4, 0.42, 0.035, 0.025, 0.55, 0.35, 3.2, -0.3, 1, 3.4, 0.3); if (this.lamp) { this.lamp.x = p.x; this.lamp.y = p.y + 0.6; this.lamp.z = p.z; }
    if (this.state === 'down') { if (this.open) { const k = Math.max(0.02, 1 - (this.t / 1.6) ** 2); this.canopy.scale.set(1.25 - k * 0.25, k, 1.25 - k * 0.25); this.canopy.position.set((1 - k) * 1.2, 0.15 + 2.95 * k, 0); if (this.t > 9) this.canopy.visible = this.open = false; } return false; }
    this.swing = Math.sin(time * 1.3) * 0.09; this.group.rotation.set(this.open ? this.swing : 0, time * (this.open ? 0.35 : 0), this.open ? this.swing * 0.7 : 0); if (!this.open) this.v -= 9.8 * dt; p.y += this.v * dt; const g = this.world.ground(this.at.x, this.at.z, this.at.y); if (p.y > Math.max(g, 0) + 0.1) return false;
    p.y = Math.max(g, 0) + 0.02; this.group.rotation.set(0, 0, 0); this.state = 'down'; this.t = 0; this.hung.clear(); return true;
  }
  end() { if (this.lamp) { const i = this.world.lamps.indexOf(this.lamp); if (i >= 0) this.world.lamps.splice(i, 1); this.lamp = null; } this.state = 'none'; this.group.visible = false; this.canopy.position.set(0, 3.1, 0); }
}

export interface Prey { x: number; y: number; z: number }
const LINES: Record<HeroId, [string, string, string]> = { rescue: ['มาแล้วครับ กู้ภัยเก่งรายงานตัว', 'ทางนี้ปลอดภัย ไปต่อเลย', 'กระสุนหมด ผมขอถอยก่อน'], police: ['ตำรวจ! ก้มหัวไว้ ผมยิงคุ้มกันให้', 'อย่าหยุดเดิน', 'ผมต้องไปช่วยคนอื่นต่อ โชคดี'], rider: ['พี่วินมารับแล้วน้อง', 'ชิดขวาไว้ พี่คุมหลังให้', 'พี่ไปก่อนนะ เหลือกล่องยาไว้ให้'], auntie: ['ไอ้หนู! เจ๊มาช่วยแล้ว', 'ยิงมันเลย ไม่ต้องกลัว', 'เจ๊หมดกระสุนแล้ว ดูแลตัวเองด้วยนะ'] };
/** Follows you, shoots what comes near, leaves when the ammunition is gone. */
export class Ally {
  on = false; hero!: Hero; id: HeroId = 'police'; pos = new THREE.Vector3(); private vel = new THREE.Vector3(); private yaw = 0; private pitch = 0; private left = 0; private cool = 0; private burst = 0; private gun: THREE.Object3D | null = null; private muzzle = new THREE.Object3D(); private grip = new THREE.Object3D(); private fore = new THREE.Object3D(); private v = new THREE.Vector3(); private way = new THREE.Vector3(); private leaving = false; private side = 1; private talk = 0; kills = 0; private back = 0; private kind: Gun['id'] = 'rifle';
  constructor(private scene: THREE.Scene, private world: World) {}
  come(id: HeroId, hero: Hero, gun: Gun, at: THREE.Vector3, time: number) {
    this.on = true; this.id = id; this.kind = gun.id; this.hero = hero; this.pos.copy(at); this.vel.set(0, 0, 0); this.left = time; this.leaving = false; this.talk = 14; this.kills = 0; if (this.gun) this.scene.remove(this.gun); const o = gun.model.clone(true); o.visible = true; o.traverse((q) => q.layers.set(0)); const hide = new Set([...gun.hands, gun.grab].map((h) => gun.model.children.indexOf(h))); o.children.forEach((c, i) => { if (hide.has(i)) c.visible = false; }); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); this.gun = o; this.muzzle = o.getObjectByName('muzzle')!; this.grip = o.getObjectByName('grip')!; this.fore = o.getObjectByName('fore')!; this.scene.add(o); return `${HEROES[id].name}: ${LINES[id][0]}`;
  }
  /** Returns a line to say, if any. `shoot` is called with the muzzle and the target. */
  step(dt: number, player: THREE.Vector3, prey: Prey[], clear: (a: THREE.Vector3, b: Prey) => boolean, shoot: (from: THREE.Vector3, to: Prey) => void, seen: boolean): string | null {
    if (!this.on) return null; let say: string | null = null; this.left -= dt; if (this.left < 0 && !this.leaving) { this.leaving = true; this.left = 0; say = `${HEROES[this.id].name}: ${LINES[this.id][2]}`; } if ((this.talk -= dt) < 0 && !this.leaving) { this.talk = 30 + Math.random() * 20; say = `${HEROES[this.id].name}: ${LINES[this.id][1]}`; }
    const p = this.pos, dx = player.x - p.x, dz = player.z - p.z, d = Math.hypot(dx, dz); let foe: Prey | null = null, best = 24; for (const z of prey) { const q = Math.hypot(z.x - p.x, z.z - p.z); if (q < best && Math.abs(z.y - p.y) < 3 && clear(p, z)) { best = q; foe = z; } }
    let mx = 0, mz = 0; if (this.leaving) { mx = -dx / (d || 1); mz = -dz / (d || 1); } else if (d > (this.vel.lengthSq() > 1 ? 2.6 : 4.5) || Math.abs(player.y - p.y) > 1.4) { this.world.space.toward(p.x, p.y, p.z, this.way); if (this.way.y >= 0) { mx = this.way.x - p.x; mz = this.way.z - p.z; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; } } else if (d < 1.3) { mx = -dx / (d || 1); mz = -dz / (d || 1); } else if (foe && best < 2.4) { mx = p.x - foe.x; mz = p.z - foe.z; }
    const sp = this.leaving ? 4.6 : d > 9 ? 5.6 : d > 5 ? 4.4 : 2.6, k = Math.min(1, dt * 8); this.vel.x += (mx * sp - this.vel.x) * k; this.vel.z += (mz * sp - this.vel.z) * k; p.x += this.vel.x * dt; p.z += this.vel.z * dt; this.world.collide(p, 0.32); const g = this.world.ground(p.x, p.z, p.y); p.y += (g - p.y) * Math.min(1, dt * 12); if (d > 34 && !this.leaving) { p.set(player.x + this.side * 1.4, player.y, player.z); this.world.collide(p, 0.32); this.side *= -1; }
    const want = foe ? Math.atan2(-(foe.x - p.x), -(foe.z - p.z)) : Math.hypot(this.vel.x, this.vel.z) > 0.6 ? Math.atan2(-this.vel.x, -this.vel.z) : this.yaw, da = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += da * Math.min(1, dt * 9); this.pitch += ((foe ? Math.atan2(foe.y + 1.15 - p.y - 1.4, best) : 0) - this.pitch) * Math.min(1, dt * 9);
    this.hero.root.visible = true; this.hero.pose(dt, p, this.yaw, this.pitch, this.vel, Math.hypot(this.vel.x, this.vel.z), 0, 0, { gun: this.kind }); const o = this.gun!, f = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)), r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.back *= Math.exp(-dt * 18); this.hero.mount(o, this.kind, f, r, { back: this.back, aim: foe ? 1 : 0 }); o.rotation.set(this.pitch + this.back * 0.05, this.yaw, 0, 'YXZ'); this.hero.grasp(o, this.kind, this.grip, this.fore);
    this.cool -= dt; if (foe && !this.leaving && Math.abs(da) < 0.25 && this.cool < 0) { this.cool = 0.13; if (--this.burst < 0) { this.burst = 3 + Math.floor(Math.random() * 4); this.cool = 0.55 + Math.random() * 0.5; } else { this.back = 1; shoot(this.muzzle.getWorldPosition(new THREE.Vector3()), foe); } }
    if (this.leaving && (this.left < -14 || (this.left < -2.5 && !seen))) this.go(); return say;
  }
  go() { this.on = false; if (this.hero) this.hero.root.visible = false; if (this.gun) { this.scene.remove(this.gun); this.gun = null; } }
}
export type { Hands }; export { dress };
