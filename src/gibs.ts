// What comes off the dead: forearms, shins and heads that are really theirs, raw ends with bone in them, and lumps of meat.
// A severed part is the same body drawn once more with everything else folded away, carried by two weighted points, so it
// tumbles, hits walls and comes to lie flat. Lumps are small bodies of their own. All of it is counted and recycled.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIMB, type HordeModel, type Skin } from './horde';
import { WATER } from './space';

/** Tells the body shader to draw one limb and nothing else. */
export const ONLY = 256;
/** Mask bit of a body that is gone altogether. */
export const GONE = 64;
export type LimbName = keyof typeof LIMB;
export const LIMBS = Object.keys(LIMB) as LimbName[];
export interface Owner { skin: Skin; m: THREE.Matrix4; row: number; mask: number; tint: number; blood: number; dye: readonly number[]; scale: number }
interface Part { limb: number; bit: number; skin: Skin; row: number; tint: number; blood: number; dye: readonly number[]; base: THREE.Matrix4; m: THREE.Matrix4; a: THREE.Vector3; b: THREE.Vector3; a0: THREE.Vector3; b0: THREE.Vector3; dir: THREE.Vector3; mid: THREE.Vector3; q: THREE.Quaternion; long: number; ra: number; rb: number; roll: number; rollV: number; t: number; calm: number; asleep: boolean; drip: number; marks: number }
interface Lump { k: number; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; s: number; r: number; t: number; still: boolean; mark: boolean }
const PARTS = 36, KINDS = 4, EACH = 54, CAPS = 110, LIFE = 26;
/** Thickness of each limb where it was cut, in the order of LIMB. */
const THICK = [0.043, 0.043, 0.058, 0.058, 0.058];
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), rnd = (k = 1) => (Math.random() - 0.5) * 2 * k;
const noise = (x: number, y: number, z: number) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const RAW = [0.105, 0.007, 0.007], DARK = [0.036, 0.003, 0.004], FAT = [0.2, 0.1, 0.045], BONE = [0.4, 0.33, 0.24];

function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number[]) { const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, C = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) C.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); n.setAttribute('color', new THREE.BufferAttribute(C, 3)); n.deleteAttribute('uv'); return n; }
function rough(g: THREE.BufferGeometry, k: number, f = 9) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const r = 1 + k * (Math.sin(a.x * f * 1.7 + a.y * f) + Math.sin(a.y * f * 1.3 - a.z * f * 2.1 + 2) + Math.sin(a.z * f * 2.7 + a.x * f * 0.8 + 4)) / 3; p.setXYZ(i, a.x * r, a.y * r, a.z * r); } g.computeVertexNormals(); return g; }
const meat = (x: number, y: number, z: number) => { const n = noise(Math.round(x * 6), Math.round(y * 6), Math.round(z * 6)), k = n > 0.95 ? FAT : n > 0.42 ? RAW : DARK; return k.map((v) => v * (0.7 + 0.6 * noise(x * 31, y * 17, z * 23))); }, bone = (x: number, y: number, z: number) => BONE.map((v, i) => v * (i ? 1 : 1.05) * (0.75 + 0.35 * noise(x * 9, y * 5, z * 7)));
const ball = (x: number, y: number, z: number, k: number, d = 3) => rough(new THREE.IcosahedronGeometry(1, d), k).scale(x, y, z), stick = (r0: number, r1: number, h: number) => rough(new THREE.CylinderGeometry(r0, r1, h, 7, 3), 0.12, 6);
/** Four kinds of lump about two units across: a clod, a strip of muscle, meat on a broken bone, a piece of rib cage. */
function lumps() {
  const rib = (o: number) => paint(new THREE.TorusGeometry(0.9, 0.075, 5, 9, 1.9).rotateY(Math.PI / 2).translate(o, -0.35, 0), bone);
  return [
    paint(ball(1, 0.72, 0.85, 0.42), meat), paint(ball(1.5, 0.36, 0.52, 0.4), meat),
    mergeGeometries([paint(ball(0.8, 0.62, 0.62, 0.4).translate(-0.35, 0, 0), meat), paint(stick(0.17, 0.2, 2).rotateZ(Math.PI / 2 + 0.1).translate(0.45, 0.05, 0), bone), paint(ball(0.3, 0.27, 0.27, 0.3, 2).translate(1.4, 0.16, 0), bone)])!,
    mergeGeometries([rib(-0.55), rib(-0.05), rib(0.45), paint(ball(0.95, 0.3, 0.55, 0.4).translate(-0.05, 0.5, 0.15), meat)])!,
  ];
}
/** A raw end, one unit wide, facing up: torn rim, wet muscle in rings, fat under the skin and the bone standing out of it. */
function stump() {
  const g = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), p = g.attributes.position; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const r = Math.hypot(a.x, a.z), w = Math.atan2(a.z, a.x), rag = 0.12 * Math.sin(w * 5 + 1) + 0.09 * Math.sin(w * 11 + 2); p.setXYZ(i, a.x * (1.04 + rag * r), a.y * 0.3 * (1 + 0.5 * Math.sin(a.x * 9) * Math.cos(a.z * 8)) + (r > 0.9 ? 0.24 * Math.sin(w * 7) : 0), a.z * (1.04 + rag * r)); } g.computeVertexNormals();
  return mergeGeometries([paint(g, (x, y, z) => { const r = Math.hypot(x, z); return r > 0.93 ? DARK : r > 0.8 && noise(Math.round(Math.atan2(z, x) * 5), 1, 2) > 0.45 ? FAT : meat(x * 1.3, y, z * 1.3); }), paint(rough(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 8, 2), 0.16, 7).translate(0.08, 0.28, 0.04), bone), paint(ball(0.13, 0.1, 0.13, 0.3, 1).translate(0.08, 0.64, 0.04), () => DARK)])!;
}

export class Gibs {
  parts: Part[] = []; private lumps: Lump[] = []; private mesh: THREE.InstancedMesh[]; private cap: THREE.InstancedMesh; private capN = 0; private next = 0;
  ground: (x: number, z: number, y: number) => number = () => 0; push: (p: THREE.Vector3, r: number) => void = () => {};
  /** a wet thing meeting the floor or the flood */ onLand: (p: THREE.Vector3, wet: boolean, v: number, big: boolean) => void = () => {}; /** blood left behind: in the air, and where it lands */ onDrip: (p: THREE.Vector3, v: THREE.Vector3) => void = () => {}; onMark: (p: THREE.Vector3, size: number) => void = () => {};
  constructor(scene: THREE.Scene, private model: HordeModel, private high: boolean) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0, envMapIntensity: 0.9 });
    mat.onBeforeCompile = (s) => { // wet through: shine breaks up over fibres, and some of it is clotted
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; float gh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); } float gF;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ngF = gn(vL * vec3(4., 13., 13.)) * .6 + gn(vL * 27.) * .4; diffuseColor.rgb *= .45 + 1.1 * gF; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .003, .004), smoothstep(.45, .7, gn(vL * 3.1 + 5.)) * .8);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.24, .66, smoothstep(.3, .7, gn(vL * 6. + 2.)));')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), hh = gF * .012; normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2)); }');
    }; mat.customProgramCacheKey = () => 'gib';
    const make = (g: THREE.BufferGeometry, n: number) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = high; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    this.mesh = lumps().map((g) => make(g, EACH)); this.cap = make(stump(), CAPS); this.cap.castShadow = false;
  }
  clear() { this.parts.length = 0; this.lumps.length = 0; }

  /** Take a limb off: it leaves from exactly where it was, thrown by `v`. The owner's mask must be changed by the caller. */
  sever(z: Owner, limb: LimbName, v: THREE.Vector3) {
    const l = LIMBS.indexOf(limb), { model } = this, ref = model.frame('i_zombie', 0, true); if (this.parts.length >= (this.high ? PARTS : 14)) this.parts.shift();
    // a body in the pose it had is not kept, so the piece takes a standing pose and is moved to where the limb is now
    const now = model.boneAt(model.limbBone[l], z.row, M).premultiply(z.m), base = now.clone().multiply(model.boneAt(model.limbBone[l], ref, M2).invert()), at = model.cuts[l].clone().applyMatrix4(now), tip = a.copy(model.cuts[l]).addScaledVector(model.limbDir[l], model.limbLong[l]).applyMatrix4(now).clone(), long = at.distanceTo(tip), h = 1 / 120, spin = limb === 'head' ? 1.4 : 2.6;
    const p: Part = { limb: l, bit: LIMB[limb], skin: z.skin, row: ref, tint: z.tint, blood: Math.max(0.55, z.blood), dye: z.dye, base, m: base.clone(), a: at, b: tip, a0: at.clone().addScaledVector(v, -h), b0: tip.clone().addScaledVector(v, -h).add(b.set(rnd(spin), rnd(spin) - 0.6, rnd(spin)).multiplyScalar(-h)), dir: tip.clone().sub(at).normalize(), mid: at.clone().add(tip).multiplyScalar(0.5), q: new THREE.Quaternion(), long, ra: (limb === 'head' ? 0.085 : THICK[l] * 0.95) * z.scale, rb: (limb === 'head' ? 0.1 : l > 1 ? 0.06 : 0.04) * z.scale, roll: 0, rollV: rnd(9), t: 0, calm: 0, asleep: false, drip: 0, marks: 0 };
    this.parts.push(p);
  }
  /** Lumps of meat out of `p`, mostly the way `v` points. */
  burst(p: THREE.Vector3, v: THREE.Vector3, n: number, size = 1, wild = 2.6, kinds = [0, 0, 1, 1, 2]) {
    for (let i = 0; i < (this.high ? n : Math.ceil(n / 2)); i++) { const k = kinds[Math.floor(Math.random() * kinds.length)], s = size * (k === 3 ? 0.075 + Math.random() * 0.03 : 0.018 + Math.random() ** 2 * 0.042); const l: Lump = { k, p: p.clone().add(a.set(rnd(0.12), rnd(0.16), rnd(0.12))), v: v.clone().multiplyScalar(0.35 + Math.random() * 0.9).add(b.set(rnd(wild), Math.random() * wild * 1.1, rnd(wild))), q: new THREE.Quaternion().setFromAxisAngle(a.set(rnd(), rnd(), rnd()).normalize(), Math.random() * 6), w: new THREE.Vector3(rnd(14), rnd(14), rnd(14)), s, r: s * (k === 1 ? 0.38 : 0.62), t: 0, still: false, mark: Math.random() < 0.55 }; this.lumps.push(l); }
    while (this.lumps.length > (this.high ? 170 : 60)) this.lumps.shift();
  }
  /** Shove what lies about: blasts and feet. */
  shove(at: THREE.Vector3, r: number, power: number) { for (const p of this.parts) { const d = p.mid.distanceTo(at); if (d > r) continue; const k = ((1 - d / r) * power) / 120; a.copy(p.mid).sub(at).normalize().multiplyScalar(k); a.y += k * 0.7; p.a0.sub(a); p.b0.addScaledVector(a, -1.3); p.asleep = false; p.calm = 0; } for (const l of this.lumps) { const d = l.p.distanceTo(at); if (d > r) continue; l.v.addScaledVector(a.copy(l.p).sub(at).normalize(), (1 - d / r) * power); l.v.y += (1 - d / r) * power * 0.6; l.still = false; } }

  step(dt: number, feet: { x: number; y: number; z: number; vx: number; vz: number; r: number }[] = []) {
    const n = Math.min(5, Math.max(1, Math.round(dt * 120))), h = dt / n;
    for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.t += dt; if (p.t > LIFE) { this.parts.splice(i, 1); continue; }
      for (const f of feet) { const dx = p.mid.x - f.x, dz = p.mid.z - f.z, l = Math.hypot(dx, dz), sp = Math.hypot(f.vx, f.vz); if (l > f.r + 0.12 || sp < 0.5 || Math.abs(p.mid.y - f.y) > 0.4) continue; const k = 0.5 / 120; p.a0.x -= f.vx * k; p.a0.z -= f.vz * k; p.b0.x -= f.vx * k * 1.3; p.b0.z -= f.vz * k * 1.3; p.a0.y -= 0.25 / 120; p.asleep = false; p.calm = 0; }
      if (p.asleep) continue; let fast = 0; for (let s = 0; s < n; s++) fast = this.solve(p, h); p.calm = fast < 0.16 ? p.calm + dt : 0; if (p.calm > 0.4) p.asleep = true; this.place(p, dt);
      if (!p.asleep && fast > 1.2 && (p.drip -= dt) < 0) { p.drip = 0.035; this.onDrip(p.a, b.copy(p.a).sub(p.a0).multiplyScalar(60)); }
    }
    for (let i = this.lumps.length - 1; i >= 0; i--) { const l = this.lumps[i]; l.t += dt; if (l.t > LIFE - 6) { this.lumps.splice(i, 1); continue; } if (l.still) continue; l.v.y -= 9.8 * dt; l.p.addScaledVector(l.v, dt); const w = l.w.length(); if (w > 0.05) l.q.premultiply(q.setFromAxisAngle(a.copy(l.w).divideScalar(w), w * dt));
      c.copy(l.p); c.y -= 0.4; const x = c.x, z = c.z; this.push(c, 0.05); if (c.x !== x || c.z !== z) { a.set(c.x - x, 0, c.z - z).normalize(); const into = l.v.dot(a); if (into < 0) l.v.addScaledVector(a, -into * 1.2); l.v.multiplyScalar(0.6); l.p.x = c.x; l.p.z = c.z; }
      const g = this.ground(l.p.x, l.p.z, l.p.y + 0.25), wet = g < WATER - 0.05; if (wet && l.p.y < WATER) { if (l.v.y < -1) this.onLand(l.p, true, -l.v.y, false); l.v.multiplyScalar(Math.exp(-6 * dt)); l.v.y -= 0.4 * dt; if (l.p.y < g) l.still = true; continue; }
      if (l.p.y < g + l.r) { l.p.y = g + l.r; const v = -l.v.y; if (v > 1.4) { this.onLand(l.p, false, v, false); if (l.mark) { l.mark = false; this.onMark(l.p, 0.16 + l.s * 5); } } if (v > 1) { l.v.y = v * 0.16; l.v.x *= 0.45; l.v.z *= 0.45; l.w.multiplyScalar(0.4); } else { l.v.set(l.v.x * 0.2, 0, l.v.z * 0.2); if (l.v.lengthSq() < 0.02) l.still = true; l.w.multiplyScalar(0.2); } } }
  }
  /** Two points, one heavier end, and the stick between them. */
  private solve(p: Part, h: number) {
    let fast = 0; for (const [now, was, r] of [[p.a, p.a0, p.ra], [p.b, p.b0, p.rb]] as const) {
      const g = this.ground(now.x, now.z, now.y + 0.25), sea = g < WATER - 0.05 && now.y < WATER; a.copy(now).sub(was); const v = a.length() / h; fast = Math.max(fast, v); if (v > 11) a.multiplyScalar(11 / v); a.multiplyScalar(sea ? Math.exp(-5 * h) : Math.exp(-0.4 * h)); if (sea && a.y / h < -1.2 && p.marks < 9) { p.marks = 9; this.onLand(now, true, -a.y / h, true); }
      was.copy(now); now.add(a); now.y -= (sea ? (now.y > WATER - 0.06 ? 1.5 : -1.2) : 9.8) * h * h; c.set(now.x, now.y - 0.4, now.z); const x = c.x, z = c.z; this.push(c, r); now.x += c.x - x; now.z += c.z - z;
      if (now.y < g + r) { const hit = -a.y / h; if (hit > 1.3) { this.onLand(now, false, hit, true); if (p.marks++ < 4) this.onMark(now, 0.3 + Math.random() * 0.3); } now.y = g + r; was.y = now.y + Math.min(0, a.y) * 0.22; const f = p.limb === 4 ? 0.975 : 0.86; was.x = now.x - a.x * f; was.z = now.z - a.z * f; p.rollV *= 0.96; }
    }
    a.copy(p.b).sub(p.a); const l = a.length() || 1e-4, k = (l - p.long) / l / 2; p.a.addScaledVector(a, k); p.b.addScaledVector(a, -k); return fast;
  }
  private place(p: Part, dt: number) {
    a.copy(p.b).sub(p.a).normalize(); q.setFromUnitVectors(p.dir, a); p.q.premultiply(q); p.dir.copy(a); p.roll = p.rollV * dt; if (Math.abs(p.roll) > 1e-4) p.q.premultiply(q.setFromAxisAngle(a, p.roll)); p.rollV *= Math.exp(-dt * 1.2);
    if (p.limb === 4) { b.copy(p.a).add(p.b).multiplyScalar(0.5).sub(p.mid).setY(0); void b; } const cut = c.copy(this.model.cuts[p.limb]); this.model.boneAt(this.model.limbBone[p.limb], p.row, M2); cut.applyMatrix4(M2).applyMatrix4(p.base); p.m.makeTranslation(p.a.x, p.a.y, p.a.z).multiply(M.makeRotationFromQuaternion(p.q)).multiply(M.makeTranslation(-cut.x, -cut.y, -cut.z)).multiply(p.base); p.mid.copy(p.a).add(p.b).multiplyScalar(0.5);
  }

  begin() { this.capN = 0; }
  /** Raw ends of a body that has lost something. */
  wounds(z: Owner, skip = 0) { for (let l = 0; l < 5; l++) if (z.mask & (1 << l) && !(skip & (1 << l))) { this.model.boneAt(this.model.cutBone[l], z.row, M).premultiply(z.m); this.end(M, l, 1, z.scale); } }
  private end(m: THREE.Matrix4, l: number, way: number, s: number) { if (this.capN >= CAPS) return; q.setFromUnitVectors(Y, a.copy(this.model.limbDir[l]).multiplyScalar(way)); const r = THICK[l] * 1.12; void s; M2.compose(b.copy(this.model.cuts[l]).addScaledVector(this.model.limbDir[l], way * -0.012), q, S.set(r, r, r)).premultiply(m); this.cap.setMatrixAt(this.capN++, M2); }
  /** Draw every piece; `level` chooses the detail for a distance. */
  draw(eye: THREE.Vector3, level: (d: number) => number) {
    for (const p of this.parts) { const d = p.mid.distanceTo(eye); if (d > 40) continue; if (p.t > LIFE - 2) p.m.elements[13] -= 0.0025; this.model.add(p.skin, level(d), p.m, p.row, ONLY | p.bit, p.tint, -1, p.blood, p.dye); if (d < 18) { this.model.boneAt(this.model.limbBone[p.limb], p.row, M).premultiply(p.m); this.end(M, p.limb, -1, 1); } }
    const n = Array(KINDS).fill(0); for (const l of this.lumps) { if (n[l.k] >= EACH) continue; const s = l.s * Math.min(1, (LIFE - 6 - l.t) * 0.8); this.mesh[l.k].setMatrixAt(n[l.k]++, M.compose(l.p, l.q, S.setScalar(Math.max(0.001, s)))); }
    this.mesh.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = n[i] > 0; }); this.cap.count = this.capN; this.cap.visible = this.capN > 0; this.cap.instanceMatrix.needsUpdate = this.capN > 0;
  }
  get count() { return [this.parts.length, this.lumps.length, this.capN]; }
}
