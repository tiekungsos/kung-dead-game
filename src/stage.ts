// The opening picture: the survivors stand in flooded Rama I Road, with the game's name as a drowned, lit sign behind them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Hero, HEROES, type HeroId, type Still } from './hero';
import { copyOf, type Gun } from './guns';

const W = 0.58, S = 0.185, B = 0.165;
type P2 = [number, number];
const poly = (...p: P2[]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), rect = (a: number, b: number, c: number, d: number) => poly([a, b], [c, b], [c, d], [a, d]);
/** A stroke with level ends. */
const bar = (x0: number, y0: number, x1: number, y1: number, t = 0.215) => poly([x0, y0], [x0 + t, y0], [x1 + t, y1], [x1, y1]);
/** Straight on the left, rounded by r on the right. */
const bowl = <T extends THREE.Path>(p: T, a: number, b: number, c: number, d: number, r: number) => { p.moveTo(a, b); p.lineTo(c - r, b); p.quadraticCurveTo(c, b, c, b + r); p.lineTo(c, d - r); p.quadraticCurveTo(c, d, c - r, d); p.lineTo(a, d); p.closePath(); return p; };
const holed = (s: THREE.Shape, h: THREE.Path) => { s.holes.push(h); return s; };
const cup = (flip: boolean) => { const f = (y: number) => (flip ? 1 - y : y), s = new THREE.Shape(), r = 0.2, i = 0.05; s.moveTo(0, f(1)); s.lineTo(0, f(r)); s.quadraticCurveTo(0, f(0), r, f(0)); s.lineTo(W - r, f(0)); s.quadraticCurveTo(W, f(0), W, f(r)); s.lineTo(W, f(1)); s.lineTo(W - S, f(1)); s.lineTo(W - S, f(B + i)); s.quadraticCurveTo(W - S, f(B), W - S - i, f(B)); s.lineTo(S + i, f(B)); s.quadraticCurveTo(S, f(B), S, f(B + i)); s.lineTo(S, f(1)); s.closePath(); return s; };
export const GLYPH: Record<string, () => THREE.Shape[]> = {
  K: () => [rect(0, 0, S, 1), bar(S - 0.03, 0.3, W - 0.2, 1), bar(W - 0.205, 0, S + 0.03, 0.56)], N: () => [rect(0, 0, S, 1), rect(W - S, 0, W, 1), bar(W - 0.215, 0, 0, 1)],
  R: () => [rect(0, 0, S, 0.42), holed(bowl(new THREE.Shape(), 0, 0.4, W, 1, 0.2), bowl(new THREE.Path(), S, 0.4 + B * 0.9, W - S, 1 - B, 0.06)), bar(W - 0.2, 0, W - 0.33, 0.44)],
  O: () => {
    const outer = new THREE.Shape(), inner = new THREE.Path();
    outer.absellipse(W / 2, 0.5, W / 2, 0.5, 0, Math.PI * 2, false, 0);
    inner.absellipse(W / 2, 0.5, W / 2 - S, 0.5 - B, 0, Math.PI * 2, true, 0);
    return [holed(outer, inner)];
  },
  V: () => [bar(0, 1, (W - S) / 2, 0, S), bar(W - S, 1, (W - S) / 2, 0, S)],
  Y: () => [bar(0, 1, (W - S) / 2, 0.43, S), bar(W - S, 1, (W - S) / 2, 0.43, S), rect((W - S) / 2, 0, (W + S) / 2, 0.45)],
  D: () => [holed(bowl(new THREE.Shape(), 0, 0, W, 1, 0.22), bowl(new THREE.Path(), S, B, W - S, 1 - B, 0.07))], U: () => [cup(false)], A: () => [cup(true), rect(S - 0.01, 0.27, W - S + 0.01, 0.27 + B)],
  I: () => [rect(0, 0, S, 1)], T: () => [rect((W - S) / 2, 0, (W + S) / 2, 1), rect(0, 1 - B, W, 1)], C: () => [rect(0, 0, S, 1), rect(S - 0.01, 0, W, B), rect(S - 0.01, 1 - B, W, 1), rect(W - S, 0, W, 0.32), rect(W - S, 0.68, W, 1)], S: () => [rect(0, 0, W, B), rect(0, 1 - B, W, 1), rect(0, 0.42, W, 0.42 + B), rect(0, 0.42, S, 1), rect(W - S, 0, W, 0.5)],
  E: () => [rect(0, 0, S, 1), rect(S - 0.01, 0, W - 0.05, B), rect(S - 0.01, 0.42, W - 0.1, 0.42 + B), rect(S - 0.01, 1 - B, W - 0.05, 1)],
  G: () => { const s = new THREE.Shape(), r = 0.2, i = 0.05; s.moveTo(W, 0.68); s.lineTo(W, 1 - r); s.quadraticCurveTo(W, 1, W - r, 1); s.lineTo(r, 1); s.quadraticCurveTo(0, 1, 0, 1 - r); s.lineTo(0, r); s.quadraticCurveTo(0, 0, r, 0); s.lineTo(W - r, 0); s.quadraticCurveTo(W, 0, W, r); s.lineTo(W, 0.55); s.lineTo(W * 0.5, 0.55); s.lineTo(W * 0.5, 0.55 - B); s.lineTo(W - S, 0.55 - B); s.lineTo(W - S, B + i); s.quadraticCurveTo(W - S, B, W - S - i, B); s.lineTo(S + i, B); s.quadraticCurveTo(S, B, S, B + i); s.lineTo(S, 1 - B - i); s.quadraticCurveTo(S, 1 - B, S + i, 1 - B); s.lineTo(W - S - i, 1 - B); s.quadraticCurveTo(W - S, 1 - B, W - S, 1 - B - i); s.lineTo(W - S, 0.68); s.closePath(); return [s]; },
};

export const IDS = Object.keys(HEROES) as HeroId[];
const AT = new THREE.Vector3(-150, 0, 2);
interface Acting { t: number; held: ReturnType<typeof copyOf> | null }

/** How each of them passes the time, and how they answer when you point at them. */
const WAIT: Record<HeroId, Still> = { rescue: 'm_folded', police: 'm_back', rider: 'm_pockets', auntie: 'm_akimbo' };
const GREET: Record<HeroId, { how: Still; last: number }> = { rescue: { how: 'm_wave', last: 2.2 }, police: { how: 'm_proud', last: 1.9 }, rider: { how: 'm_akimbo', last: 1.8 }, auntie: { how: 'm_angry', last: 2.4 } };

export class Stage {
  readonly cast: Record<HeroId, Hero>; private sign = new THREE.Group(); private tubes: { m: THREE.MeshStandardMaterial; bad: number }[] = []; private step = new Map<HeroId, number>(); private look = new THREE.Vector3(); private v = new THREE.Vector3(); private still = new THREE.Vector3(); private legs: THREE.Object3D[] = []; private sway = 0;
  constructor(scene: THREE.Scene, private make: () => Hero) {
    this.cast = Object.fromEntries(IDS.map((id) => [id, make()])) as Record<HeroId, Hero>;
    const steel = new THREE.MeshStandardMaterial({ color: 0x23282a, metalness: 0.7, roughness: 0.55 });
    ['KRUNG', 'DEAD'].forEach((word, line) => [...word].forEach((ch, i) => {
      const parts = GLYPH[ch]().map((s) => new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 1, curveSegments: 7 })), face = new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: 0.4, emissive: 0xdcebe2, emissiveIntensity: 1 });
      face.onBeforeCompile = (s) => { // rain streaks, a silt line where the flood once stood, and the tubes behind the acrylic
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position + vec3(modelMatrix[3].z * .7, modelMatrix[3].y, 0.); vH = (modelMatrix * vec4(position, 1.)).y;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying float vH; float sh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat st = sn(vec2(vO.x * 26., vO.y * 1.6)) * .6 + sn(vO.xy * vec2(70., 5.)) * .4; float bl = sn(vO.xy * 7.); float tube = .72 + .28 * pow(abs(sin(vO.y * 25.)), .6); float silt = smoothstep(1.35, .8, vH + (bl - .5) * .4); totalEmissiveRadiance *= tube * mix(1., .34, smoothstep(.5, .85, st * .75 + bl * .3)) * mix(vec3(1.), vec3(.34, .26, .15), silt * .8);');
      };
      const g = mergeGeometries(parts, true)!; const caps: number[] = [], sides: number[] = []; g.clearGroups(); let at = 0; for (const p of parts) { for (const q of p.groups) (q.materialIndex ? sides : caps).push(at + q.start, q.count); at += p.attributes.position.count; } for (let k = 0; k < caps.length; k += 2) g.addGroup(caps[k], caps[k + 1], 0); for (let k = 0; k < sides.length; k += 2) g.addGroup(sides[k], sides[k + 1], 1);
      const o = new THREE.Mesh(g, [face, steel]); o.position.set(i * (W + 0.085) , line ? 0 : 1.09, 0); if (line && ch === 'A') { o.rotation.z = -0.09; o.position.y = -0.035; } this.sign.add(o); this.tubes.push({ m: face, bad: line && i === 3 ? 1 : !line && i === 1 ? 0.45 : 0 });
    }));
    for (const x of [0.1, 1.25, 2.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3, 0.045).translate(0, -0.55, -0.1), steel); this.sign.add(p); this.legs.push(p); } for (const y of [0.3, 0.8, 1.35, 1.85]) this.sign.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.035, 0.035).translate(1.6, y, -0.07), steel));
    this.sign.rotation.y = -Math.PI / 2; scene.add(this.sign);
  }
  /** The big name gives way to the room list. */
  title = true;
  show(v: boolean, only?: HeroId) { if (!v) { for (const A of [...this.acting.values(), ...this.crew.values()]) { A.held?.o.removeFromParent(); A.held = null; } for (const c of this.crew.values()) c.hero.root.visible = false; } this.sign.visible = v && this.title; for (const id of IDS) this.cast[id].root.visible = v || id === only; }

  /** Everybody in the room, as they have dressed themselves: who they chose to be and what they carry. */
  crew = new Map<number, Acting & { hero: Hero; id: HeroId | ''; head: THREE.Vector3 }>();
  /** They wait instead of greeting: there is nothing to greet. */ hushed = false;
  squad(dt: number, cam: THREE.PerspectiveCamera, torch: THREE.SpotLight, seats: { id: number; hero: HeroId; gun: Gun; here: boolean }[], me: number, ground: (x: number, z: number) => number) {
    this.show(true); this.sign.visible = false; for (const id of IDS) this.cast[id].root.visible = false; for (const [id, c] of this.crew) if (!seats.some((s) => s.id === id)) { c.hero.root.removeFromParent(); c.held?.o.removeFromParent(); this.crew.delete(id); }
    const wide = innerWidth / innerHeight, tall = wide < 1, n = seats.length, row = tall ? (n > 4 ? Math.ceil(n / 2) : n) : n, step = tall ? 0.78 : n > 5 ? 0.82 : 0.98, half = Math.max(1.5, ((row - 1) * step) / 2 + 0.75); this.sway += dt; cam.fov = 40; const far = Math.max(tall ? 7.2 : 4.4, (half * (n > 4 ? 1.1 : 1)) / (Math.tan(0.349) * wide)); // step back until everyone is in the picture
    cam.position.set(AT.x, 1.42 + Math.sin(this.sway * 0.31) * 0.02, AT.z + Math.sin(this.sway * 0.17) * 0.1); this.look.set(AT.x + far, tall ? -0.62 : 0.98, AT.z - (tall || n > 4 ? 0 : far * 0.17)); cam.lookAt(this.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); torch.position.set(AT.x - 0.4, 3.3, AT.z - 1.1); torch.target.position.set(AT.x + far, 1, AT.z); torch.intensity = 26 + far * 5;
    seats.forEach((s, i) => {
      let c = this.crew.get(s.id); if (!c) this.crew.set(s.id, (c = { t: 0, held: null, hero: this.make(), id: '', head: new THREE.Vector3() })); if (c.id !== s.hero) { c.id = s.hero; c.t = 0; void c.hero.use(s.hero); }
      const back = i >= row ? 1 : 0, k = i - back * row, m = back ? n - row : row, x = AT.x + far + back * 1.15 - (s.id === me ? 0.28 : 0) + Math.abs(k - (m - 1) / 2) * 0.1, z = AT.z + (k - (m - 1) / 2) * step + back * step * 0.5; this.v.set(x, ground(x, z), z); c.hero.root.visible = s.here && c.hero.ready; if (c.held && !s.here) c.held.o.visible = false; if (s.here) this.act(c.hero, s.hero, !this.hushed, dt * (0.92 + (s.id % 5) * 0.05), Math.atan2(cam.position.x - x, cam.position.z - z) + Math.PI, cam.position, s.gun, c); c.head.set(x, this.v.y + 1.77 * (c.hero.size || 1), z);
    });
  }

  /** The end of the night: the same people, seen from a little further off, and closer as the seconds pass. Gives how far away they stand. */
  last(dt: number, cam: THREE.PerspectiveCamera, torch: THREE.SpotLight, seats: { id: number; hero: HeroId; gun: Gun; here: boolean }[], first: number, ground: (x: number, z: number) => number, since: number, won: boolean) {
    this.hushed = !won; this.squad(dt, cam, torch, seats, first, ground); const far = this.look.x - AT.x, k = 1 - Math.min(1, since / 9), tall = innerWidth < innerHeight; cam.fov = 43; cam.position.x = AT.x + 0.35 - 1.5 * k * k * k; cam.position.y = 1.3; this.look.y = tall ? 0.55 : 1.42; this.look.z = AT.z; cam.lookAt(this.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    torch.position.set(AT.x + 0.2, won ? 2.6 : 3.6, AT.z + 1.5); torch.target.position.set(AT.x + far, won ? 1.1 : 1.3, AT.z); torch.intensity = (won ? 15 : 17) + far * 3; return AT.x + far;
  }
  frame(dt: number, time: number, cam: THREE.PerspectiveCamera, torch: THREE.SpotLight, pick: HeroId, ground: (x: number, z: number) => number, gun: Gun) {
    this.show(true); const tall = innerWidth < innerHeight, short = innerHeight < 500, k = tall ? 2.35 : 3.5; this.sway += dt;
    const wide = innerWidth / innerHeight; cam.fov = tall ? 52 : wide < 1.72 ? 2 * Math.atan(0.73 / wide) * 57.3 : 46; /* a squarer frame sees as far to the sides, so nobody is cut off */ cam.position.set(AT.x + (tall ? -1.6 : 0), 1.32 + Math.sin(this.sway * 0.31) * 0.03, AT.z + Math.sin(this.sway * 0.17) * 0.16); this.look.set(AT.x + 20, tall ? 1.5 : short ? 1.7 : 2.5, AT.z + (tall ? 0.6 : 0)); cam.lookAt(this.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    this.sign.scale.setScalar(k); this.sign.position.set(AT.x + 17, tall ? 2.3 : 0.12, tall ? AT.z - 3.25 : AT.z - 9.6);
    for (const t of this.tubes) { const n = Math.sin(time * 23) + Math.sin(time * 41.3) + Math.sin(time * 7.1), on = t.bad === 1 ? (n > 0.9 ? 1 : 0.06) : t.bad ? (n > 2.2 ? 0.35 : 1) : 1; t.m.emissiveIntensity += (on * 0.5 - t.m.emissiveIntensity) * Math.min(1, dt * 40); }
    IDS.forEach((id, i) => { const h = this.cast[id], s = (this.step.get(id) ?? 0) + ((id === pick ? 1 : 0) - (this.step.get(id) ?? 0)) * Math.min(1, dt * 5); this.step.set(id, s); const j = i - 1.5, far = (tall ? 5.4 : 5.1) + Math.abs(j) * 0.18, near = 1 - (s * 0.75) / far, x = AT.x + far * near, z = AT.z + (tall ? j * 0.8 + 0.15 : 1.72 + j * 0.8) * near; this.v.set(x, ground(x, z), z); this.act(h, id, id === pick, dt * (0.9 + i * 0.07), Math.atan2(cam.position.x - x, cam.position.z - z) + Math.PI, cam.position, gun, this.acting.get(id) ?? this.acting.set(id, { t: 0, held: null }).get(id)!); });
    const c = this.cast[pick].root.position; torch.position.set(cam.position.x + 0.6, 2.7, cam.position.z + (tall ? 1.6 : 0.2)); torch.target.position.set(c.x, 1.15, c.z); torch.intensity = 25;
  }
  private acting = new Map<HeroId, Acting>(); private f = new THREE.Vector3(); private r = new THREE.Vector3(); private q = new THREE.Vector3(); private H = new THREE.Matrix4(); private G = new THREE.Matrix4();
  /** Everybody waits in their own way. The one you choose answers with a movement recorded from a real person, then brings up the weapon you picked. */
  private act(h: Hero, id: HeroId, on: boolean, dt: number, yaw: number, eye: THREE.Vector3, gun: Gun, A: Acting) {
    if (!h.ready) return; const t = on ? A.t + dt : 0, g = GREET[id]; A.t = t; if (A.held && (!on || t <= dt)) A.held.o.visible = false; if (on && t <= dt) h.cue(g.how);
    if (!on || t < g.last) { h.stand(dt, this.v, yaw, on ? g.how : WAIT[id], eye); h.settle(on ? 'greet' : 'wait', dt, on ? 0.7 : 0.9); return; }
    if (A.held?.id !== gun.id) { A.held?.o.removeFromParent(); A.held = copyOf(gun); h.root.parent!.add(A.held.o); } const w = A.held!, o = w.o;
    h.pose(dt, this.v, yaw, 0, this.still, 0, 0, 0, { gun: gun.id, calm: 1, up: 0 }); this.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); this.r.set(Math.cos(yaw), 0, -Math.sin(yaw)); const short = gun.id === 'pistol' || gun.id === 'revolver', T = h.root.position; // carried across the body: the grip by the ribs, the muzzle down and to the left, the stock clear of the shoulder
    // a pistol hangs in one hand beside the thigh, the other arm at rest
    o.rotation.set(short ? -1.28 : -0.5, yaw + (short ? 0.12 : 0.85), 0, 'YXZ'); o.position.set(0, 0, 0); o.updateMatrixWorld(true); w.grip.getWorldPosition(this.q); const tall = h.size; o.position.copy(T).addScaledVector(this.r, short ? 0.245 : 0.12).addScaledVector(this.f, short ? 0.1 : 0.27).sub(this.q); o.position.y += (short ? 0.8 : 1.12) * tall; if (short) h.relax(); h.grasp(o, gun.id, w.grip, w.fore, null, true);
    // the weapon rides in the right hand all the way up; the left comes to meet it
    o.updateMatrixWorld(true); h.hand(this.H).invert(); this.G.multiplyMatrices(this.H, o.matrixWorld); const k = h.settle('hold', dt, 1); h.hand(this.H).multiply(this.G).decompose(o.position, o.quaternion, o.scale); o.scale.setScalar(1); o.visible = h.root.visible && k > 0.04;
  }
  /** Which survivor is under a point of the screen. */
  under(px: number, cam: THREE.Camera): HeroId | null { let best: HeroId | null = null, d = innerWidth < innerHeight ? 70 : 90; for (const id of IDS) { this.v.copy(this.cast[id].root.position).setY(1.2).project(cam); const q = Math.abs(((this.v.x + 1) / 2) * innerWidth - px); if (q < d) { d = q; best = id; } } return best; }
}
