// The run through Siam station as a line with five stops. Knows what to do now, where that is, and how to get there.
import * as THREE from 'three';
import { World, M, P1 } from './siam';
import { CURB } from './space';

export interface Task { name: string; place: string; hint: string }
export const TASKS: Task[] = [
  { name: 'หากุญแจตู้ไฟ', place: '', hint: '' },
  { name: 'เก็บฟิวส์ 3 ตัว', place: '', hint: '' },
  { name: 'สตาร์ตเครื่องปั่นไฟ', place: '', hint: '' },
  { name: 'ใส่ฟิวส์เปิดไฟสถานี', place: '', hint: '' },
  { name: 'ขึ้นรถไฟขบวนสุดท้าย', place: 'ชานชาลา ๑', hint: 'รถไฟจอดรออยู่ชั้นบน' },
];
export const floorName = (p: THREE.Vector3) => { const mall = p.z < -19 && p.z > -121 && p.x > -26 && p.x < 87, on = Math.abs(p.x) < 118 && p.z > -12 && p.z < 13; return p.y > 17 ? 'ชานชาลา ๓ และ ๔' : p.y > 11 ? (mall ? 'ห้าง ชั้น 1' : 'ชานชาลา ๑ และ ๒') : p.y > 5 ? (mall ? 'ห้าง ชั้น M' : on ? 'ชั้นขายตั๋ว' : 'สกายวอล์ค') : mall && p.z < -44 ? 'ห้าง ชั้น G' : p.z > 14 && p.x > -270 && p.x < 180 ? 'สยามสแควร์' : 'ถนนพระราม ๑'; };

export class Mission {
  stage = 0; got = [false, false, false]; hold = 0; path: THREE.Vector3[] = []; left = 0; private items: THREE.Group[] = []; private cabinet!: THREE.Group; private arrows: THREE.InstancedMesh; private t = 0; private beacon: THREE.Mesh; private route = 0;
  constructor(private world: World, scene: THREE.Scene) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xff9d1a, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x4fc0ff, emissiveIntensity: 1.6, roughness: 0.1 }), at = (...o: THREE.Mesh[]) => { const g = new THREE.Group(); g.add(...o); scene.add(g); this.items.push(g); return g; }, mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); return o; };
    at(mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 18), brass, 0, 0.1), mesh(new THREE.BoxGeometry(0.035, 0.24, 0.03), brass, 0, -0.1), mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), brass, 0.05, -0.19)).position.copy(world.spots.office).add(new THREE.Vector3(0, 1.15, 0));
    for (const f of world.spots.fuse) at(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 14), glass), mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 14), brass, 0, 0.14), mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.07, 14), brass, 0, -0.14)).position.copy(f).add(new THREE.Vector3(0, 1.15, 0));
    { // the fuse box the mission needs, wherever it stands this round
      const p = world.spots.panel, g = new THREE.Group(), box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); }, skin = new THREE.MeshStandardMaterial({ color: 0x5b6a62, metalness: 0.6, roughness: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: 0x101312, roughness: 0.8 }), lamp = new THREE.MeshStandardMaterial({ color: 0x300, emissive: 0xff3a1c, emissiveIntensity: 3 });
      box(0.9, 1.75, 0.34, 0, 0.875, -0.55, skin); box(0.76, 1.3, 0.02, 0, 0.98, -0.375, dark); for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) box(0.07, 0.15, 0.05, -0.29 + q * 0.115, 0.5 + r * 0.29, -0.36, r === 3 && q > 2 ? dark : skin); for (const x of [-0.12, 0, 0.12]) box(0.05, 0.05, 0.05, x, 1.68, -0.37, lamp); const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.6, 0.03).translate(0.43, 0, 0), skin); door.position.set(0.44, 0.92, -0.38); door.rotation.y = -1.9 + Math.PI / 2; g.add(door); g.position.copy(p); scene.add(g); this.cabinet = g;
    }
    // tactile-yellow chevrons laid along the way
    const s = new THREE.Shape([[-0.3, -0.18], [0, 0.12], [0.3, -0.18], [0.3, 0.06], [0, 0.36], [-0.3, 0.06]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); this.arrows = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.08, 0.12), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 16); this.arrows.frustumCulled = false; this.arrows.layers.set(1); this.arrows.count = 0; scene.add(this.arrows);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 24, 1, true).translate(0, 1.6, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float a=pow(1.-u.y,2.)*(.35+.25*sin(t*4.-u.y*9.)); gl_FragColor=vec4(vec3(1.,.72,.1)*a,a); }' })); this.beacon.layers.set(1); scene.add(this.beacon); this.sync();
  }
  get defending() { return this.stage === 2 && this.hold > 0; }
  get task() { return TASKS[Math.min(this.stage, 4)]; }
  /** Where the next thing is, in words: the spots change every round. */
  where(from: THREE.Vector3) { return floorName(this.target(from)); }
  /** Where the current step happens. */
  target(from: THREE.Vector3): THREE.Vector3 { const s = this.world.spots; if (this.stage === 1) { let b = s.fuse[0], d = 1e9; s.fuse.forEach((f, i) => { const q = Math.hypot(f.x - from.x, (f.y - from.y) * 14, f.z - from.z); if (!this.got[i] && q < d) { d = q; b = f; } }); return b; } return [s.office, s.fuse[0], s.generator, s.panel, s.train][Math.min(this.stage, 4)]; }
  /** Progress inside the step, in words. */
  note(from: THREE.Vector3) { if (this.stage === 1) return `ได้แล้ว ${this.got.filter(Boolean).length} จาก 3 ตัว ตัวถัดไปอยู่${this.where(from)}`; if (this.defending) return `ต้านไว้อีก ${Math.ceil(this.hold)} วินาที`; return this.stage === 4 ? this.task.hint : `อยู่ที่${this.where(from)}`; }
  sync() { this.items.forEach((o, i) => (o.visible = i === 0 ? this.stage === 0 : this.stage === 1 && !this.got[i - 1])); this.route = 0; }
  next() { this.stage++; this.sync(); }
  /** Put the key and the fuses back over their spots after the spots have moved. */
  place() { const s = this.world.spots; this.items.forEach((o, i) => { const p = i ? s.fuse[i - 1] : s.office; o.position.set(p.x, p.y + 1.15, p.z); }); this.cabinet.position.copy(s.panel); }

  step(dt: number, time: number, p: THREE.Vector3) {
    for (const o of this.items) o.rotation.y = time * 1.6; const goal = this.target(p), u = (this.beacon.material as THREE.ShaderMaterial).uniforms; u.t.value = time; this.beacon.position.copy(goal); this.beacon.visible = !this.defending && this.stage < 5; if ((this.t -= dt) < 0) { this.t = 0.2; if (this.stage < 5) { this.world.space.aim(goal.x, goal.y, goal.z); const r = this.world.space.route(p.x, p.y, p.z, 46); this.path = r.path; this.left = r.left < 0 ? Math.round(p.distanceTo(goal)) : r.left; } }
    let n = 0; if (!this.defending && this.stage < 5) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), shift = (time * 1.6) % 2.4; for (let k = 0; k < 14; k++) { const s = 2.2 + k * 2.4 + shift, i = Math.floor(s), a = this.path[i], b = this.path[Math.min(i + 3, this.path.length - 1)], c = this.path[Math.max(0, i - 2)]; if (!a || !b || b === c) break; const f = s - i, d = this.path[i + 1] ?? a, dx = b.x - c.x, dz = b.z - c.z, x = a.x + (d.x - a.x) * f, z = a.z + (d.z - a.z) * f, y = this.world.space.surface(x, z, Math.max(a.y, d.y) + 0.2); e.set(Math.atan2(b.y - c.y, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0); const k1 = Math.min(1, k * 0.5 + 0.3) * (k > 11 ? 0.5 : 1); m.compose(new THREE.Vector3(x, y + 0.05, z), q.setFromEuler(e), new THREE.Vector3(k1, 1, k1)); this.arrows.setMatrixAt(n++, m); } } this.arrows.count = n; this.arrows.instanceMatrix.needsUpdate = true; void this.route; void M; void P1; void CURB;
  }
  /** Point a few metres ahead on the route: which way to turn. */
  ahead(p: THREE.Vector3) { return this.path[Math.min(7, this.path.length - 1)] ?? this.target(p); }
}
