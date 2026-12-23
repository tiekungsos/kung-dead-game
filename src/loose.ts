// The small things a flooded street is full of: plastic stools, foam boxes, gas bottles, cones, crates, buckets, bottles, bags.
// They are real bodies: kicked by feet, knocked over by the dead, thrown by blasts, holed by bullets, and they float when they can.
// Every seat has its own; they are scenery, so nothing about the match depends on where a bucket ended up.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WATER, type Space } from './space';
import type { Bit } from './shards';

type Part = [THREE.BufferGeometry, number];
interface Kind { geo: THREE.BufferGeometry; half: [number, number, number]; pts: THREE.Vector3[]; mass: number; bounce: number; rub: number; rough: number; metal: number; float: number; r: number; sound: 'soft' | 'hollow' | 'metal' | 'can' | 'wood' | 'bottle'; tint?: number[]; round?: boolean; /** what it takes before it breaks, into what, how many pieces, how long */ hp: number; bits: [Bit, number, number, number?][]; how: 'glass' | 'wood' | 'plastic' | 'foam' | 'metal'; water?: boolean; gas?: boolean }
interface Body { k: number; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; calm: number; asleep: boolean; wet: boolean; key: number; tint: THREE.Color; seed: number; said: number; hurt?: number; /** gas on its way out: seconds left, and where the hole is */ leak?: number; hole?: THREE.Vector3 }
export interface Walker { x: number; y: number; z: number; vx: number; vz: number; r: number; heavy: number }

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), lathe = (p: number[][], n = 20) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** Put coloured parts together; colours are how the thing looks when clean. */
function build(parts: Part[], smooth = true) {
  const l = parts.map(([g0, c]) => { const g = g0.index ? g0.toNonIndexed() : g0; if (!smooth) g.computeVertexNormals(); const n = g.attributes.position.count, C = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; });
  const g = mergeGeometries(l)!; g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** A leg that leans out towards the floor. */
const leg = (sx: number, sz: number) => { const g = new THREE.BoxGeometry(0.045, 0.4, 0.045, 1, 3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 0.4; p.setXYZ(i, p.getX(i) * (1.25 - t * 0.35) + sx * (0.115 + t * 0.05), p.getY(i) + 0.2, p.getZ(i) * (1.25 - t * 0.35) + sz * (0.115 + t * 0.05)); } g.computeVertexNormals(); return g; };
function sack() { const raw = new THREE.IcosahedronGeometry(0.27, 7); raw.deleteAttribute('normal'); raw.deleteAttribute('uv'); const g = mergeVertices(raw, 1e-4), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), up = Math.max(0, v.y / 0.27), f = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(v.x * 17 + v.y * 11) + (0.03 + 0.06 * up) * (1 - 2 * Math.abs(Math.sin(a * 6 + v.y * 7))) + 0.022 * (1 - 2 * Math.abs(Math.sin(v.y * 31 + a * 4 + v.x * 19))); v.multiplyScalar(f); if (v.y > 0.1) { const s = 1 - (v.y - 0.1) * 2.6; v.x *= Math.max(0.16, s); v.z *= Math.max(0.16, s); v.y += (v.y - 0.1) * 0.45; } if (v.y < -0.17) v.y = -0.17 + (v.y + 0.17) * 0.25; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
function crate() { const l: Part[] = [], c = 0xffffff, W = 0.4, D = 0.29, H = 0.26, t = 0.016; for (const y of [0.02, 0.1, 0.17, 0.245]) { const h = y > 0.2 ? 0.045 : 0.032; l.push([box(W, h, t, 0, y, D / 2), c], [box(W, h, t, 0, y, -D / 2), c], [box(t, h, D, W / 2, y, 0), c], [box(t, h, D, -W / 2, y, 0), c]); } for (const x of [-1, -0.33, 0.33, 1]) for (const z of [-1, 1]) l.push([box(0.03, H, t * 1.2, (x * W) / 2.08, H / 2, (z * D) / 2), c]); for (const z of [-0.5, 0.5]) for (const x of [-1, 1]) l.push([box(t * 1.2, H, 0.03, (x * W) / 2, H / 2, z * D), c]); for (let i = -3; i <= 3; i++) l.push([box(W, 0.01, 0.018, 0, 0.012, (i * D) / 7.4), c]); return build(l, false); }

/** Points of a body that touch the world: the corners of a box, or two rings of a round thing. */
const corners = ([x, y, z]: number[]) => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => new THREE.Vector3(a * x, b * y, c * z)))), rings = (y: number, lo: number, hi: number) => [[-y, lo], [y, hi]].flatMap(([h, r]) => [0, 1, 2, 3, 4, 5].map((i) => new THREE.Vector3(Math.cos(i * 1.0472) * r, h, Math.sin(i * 1.0472) * r)));
const kind = (geo: THREE.BufferGeometry, mass: number, o: Partial<Kind> & { ring?: [number, number] }): Kind => { const b = geo.boundingBox!, half: [number, number, number] = [b.max.x, b.max.y, b.max.z]; return { geo, half, mass, hp: 60, bits: [['chip', 14, 0.12]], how: 'plastic', bounce: 0.25, rub: 0.55, rough: 0.55, metal: 0, float: 1.7, r: geo.boundingSphere!.radius, sound: 'hollow', pts: o.ring ? rings(half[1], o.ring[0], o.ring[1]) : corners(half), round: !!o.ring, ...o }; };
const kinds = (): Kind[] => {
  const RED = 0xffffff;
  return [
    kind(build([[new THREE.BoxGeometry(0.29, 0.03, 0.29, 1, 1, 1).translate(0, 0.42, 0), RED], [box(0.27, 0.05, 0.02, 0, 0.385, 0.135), RED], [box(0.27, 0.05, 0.02, 0, 0.385, -0.135), RED], [box(0.02, 0.05, 0.27, 0.135, 0.385, 0), RED], [box(0.02, 0.05, 0.27, -0.135, 0.385, 0), RED], [leg(1, 1), RED], [leg(-1, 1), RED], [leg(1, -1), RED], [leg(-1, -1), RED]], false), 1.1, { hp: 70, bits: [['chip', 12, 0.13], ['splinter', 6, 0.26]], rough: 0.42, tint: [0xb01712, 0xb01712, 0x1846a0, 0x9c1a14, 0x0f6a48] }),
    kind(build([[box(0.52, 0.27, 0.36, 0, 0.135, 0), 0xe6e4da], [box(0.55, 0.055, 0.39, 0, 0.297, 0), 0xf1efe6], [box(0.48, 0.012, 0.32, 0, 0.33, 0), 0xd9d6ca]], false), 0.7, { hp: 34, bits: [['lump', 34, 0.05, 0xf0efe8], ['chip', 9, 0.17, 0xeceade]], how: 'foam', rough: 0.9, float: 6, sound: 'soft', bounce: 0.18 }),
    kind(build([[lathe([[0, 0], [0.13, 0], [0.15, 0.03], [0.155, 0.1], [0.155, 0.32], [0.145, 0.4], [0.11, 0.45], [0.05, 0.475], [0, 0.48]], 24), 0x6f7d78], [lathe([[0.125, -0.03], [0.14, -0.03], [0.14, 0.01], [0.125, 0.01]], 24), 0x59625f], [lathe([[0.1, 0.47], [0.112, 0.47], [0.112, 0.57], [0.1, 0.57]], 20), 0x59625f], [lathe([[0, 0.47], [0.02, 0.47], [0.024, 0.53], [0, 0.55]], 10), 0xb08a3a]]), 13, { hp: 105, bits: [['chip', 12, 0.16], ['lump', 4, 0.06]], how: 'metal', gas: true, rough: 0.45, metal: 0.75, float: 1.15, ring: [0.15, 0.15], sound: 'metal', bounce: 0.22, tint: [0x9fb0a6, 0xb4472e, 0x4e7a8c] }),
    kind(build([[box(0.36, 0.035, 0.36, 0, 0.017, 0), 0x171717], [lathe([[0.14, 0.035], [0.128, 0.1], [0.083, 0.34]], 22), 0xe2480f], [lathe([[0.0835, 0.34], [0.058, 0.47]], 22), 0xe9e7e0], [lathe([[0.058, 0.47], [0.03, 0.62], [0.027, 0.68], [0, 0.685]], 22), 0xe2480f]]), 2.2, { hp: 110, bits: [['chip', 14, 0.13, 0xd9470f], ['lump', 5, 0.05, 0xe9e7e0]], rough: 0.6, float: 1.5, sound: 'soft', bounce: 0.3 }),
    kind(crate(), 1.8, { hp: 80, bits: [['splinter', 18, 0.24], ['chip', 8, 0.09]], rough: 0.5, float: 1.3, tint: [0xc79a12, 0x146b3a, 0xa31e18, 0x1c4a94] }),
    kind(build([[lathe([[0, 0], [0.12, 0], [0.135, 0.02], [0.135, 0.13], [0.128, 0.14], [0.135, 0.15], [0.135, 0.27], [0.128, 0.28], [0.135, 0.29], [0.13, 0.36], [0.07, 0.42], [0.032, 0.435], [0.03, 0.49], [0, 0.49]], 24), 0x7fb0cf], [lathe([[0.034, 0.465], [0.036, 0.5], [0, 0.502]], 14), 0x2b5fae]]), 0.8, { hp: 40, bits: [['chip', 12, 0.14, 0x7fb0cf]], water: true, rough: 0.16, float: 8, ring: [0.13, 0.1], bounce: 0.38 }),
    kind(build([[lathe([[0, 0], [0.1, 0], [0.14, 0.27], [0.152, 0.275], [0.152, 0.29], [0.138, 0.29], [0.098, 0.012], [0, 0.012]], 24), 0xffffff]]), 0.6, { hp: 55, bits: [['chip', 13, 0.11]], rough: 0.4, float: 2.2, ring: [0.1, 0.15], tint: [0x1d4f9e, 0xb32018, 0x0f7a4a, 0x222222] }),
    kind(build([[box(0.42, 0.3, 0.32, 0, 0.15, 0), 0x8a6238], [box(0.42, 0.004, 0.05, 0, 0.302, 0), 0xb99a63], [box(0.4, 0.004, 0.13, 0, 0.35, 0.19).rotateX(0), 0x8f683d]].slice(0, 2) as Part[], false), 0.9, { hp: 45, bits: [['chip', 14, 0.2, 0x8a6238]], how: 'foam', rough: 0.95, float: 1.6, sound: 'soft', bounce: 0.08, rub: 0.75 }),
    kind(build([[sack(), 0x0d0e10]]), 4.5, { hp: 95, bits: [['chip', 16, 0.12, 0xb8b2a0], ['chip', 8, 0.16, 0x15161a], ['lump', 7, 0.05, 0x5a4a32]], how: 'foam', rough: 0.32, float: 1.6, sound: 'soft', bounce: 0.02, rub: 0.9 }),
    kind(build([[lathe([[0, 0], [0.03, 0], [0.034, 0.012], [0.034, 0.13], [0.03, 0.15], [0.014, 0.19], [0.013, 0.215], [0, 0.215]], 14), 0xa9c4c9], [lathe([[0.0345, 0.06], [0.0345, 0.12]], 14), 0x2f79b8], [lathe([[0.0145, 0.2], [0.015, 0.222], [0, 0.223]], 10), 0xd8d8d8]]), 0.12, { hp: 8, bits: [['glass', 14, 0.05, 0xa9c4c9]], how: 'glass', water: true, sound: 'can', rough: 0.12, float: 9, ring: [0.034, 0.02], bounce: 0.45 }),
    kind(build([[lathe([[0, 0], [0.03, 0], [0.033, 0.006], [0.033, 0.114], [0.029, 0.12], [0, 0.12]], 14), 0xffffff]]), 0.08, { rough: 0.3, metal: 0.8, float: 3, ring: [0.033, 0.033], hp: 22, bits: [['chip', 5, 0.05]], how: 'metal', water: true, sound: 'can', bounce: 0.4, tint: [0xb8231c, 0xc7a33a, 0x2a6b45, 0xb9bcc0] }),
  ];
};
/** What lies where: on dry floor, and in the flood. */
const DRY = [0, 0, 1, 2, 3, 4, 4, 5, 6, 7, 7, 7, 8, 8, 9, 9, 10, 10], AFLOAT = [0, 1, 1, 4, 5, 5, 6, 8, 9, 9, 9, 10];
const CAP = 34, CELL = 3.1, NEAR = 23, H = 1 / 120;
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3(), qi = new THREE.Quaternion(), dq = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
const hash = (x: number, y: number, z: number) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export class Loose {
  list: Body[] = []; private K = kinds(); private mesh: THREE.InstancedMesh[]; private at = new THREE.Vector3(1e9, 0, 0); private known = new Set<number>(); private soaked = { value: 0.8 };
  onHit: (p: THREE.Vector3, how: string, v: number) => void = () => {}; onSplash: (p: THREE.Vector3, v: number) => void = () => {}; onRipple: (x: number, z: number) => void = () => {}; /** it has come to pieces */ onBreak: (p: THREE.Vector3, q: THREE.Quaternion, k: { half: readonly number[]; bits: readonly (readonly [Bit, number, number, number?])[]; how: string; water?: boolean; gas?: boolean }, tint: THREE.Color, v: THREE.Vector3) => void = () => {}; onLeak: (p: THREE.Vector3, d: THREE.Vector3, start: boolean) => void = () => {};
  constructor(scene: THREE.Scene, private S: Space, private high: boolean) {
    this.mesh = this.K.map((k, i) => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k.rough, metalness: k.metal, side: i === 6 || i === 4 ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: 1.1 });
      m.onBeforeCompile = (s) => { s.uniforms.soaked = this.soaked; // mud from the flood, scuffs, and a skin of rain
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vS; varying vec3 vUpw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vS = fract(instanceMatrix[3].x * .37 + instanceMatrix[3].z * .11); vUpw = normalize((modelMatrix * instanceMatrix * vec4(normal, 0.)).xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vS; varying vec3 vUpw; uniform float soaked; float lh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float ln(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y), mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); } float mud;')
          .replace('#include <color_fragment>', '#include <color_fragment>\n{ float q = ln(vL * 9.) * .6 + ln(vL * 31.) * .4; mud = smoothstep(.46, .78, q + (.12 - vL.y) * .55); float scuff = smoothstep(.74, .8, ln(vL * vec3(70., 14., 70.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .058, .038), mud * .78); diffuseColor.rgb *= 1. - scuff * .35; diffuseColor.rgb *= .8 + .3 * ln(vL * 5. + 3.); }')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .92, mud * .8), roughnessFactor * .45, soaked * smoothstep(-.2, .8, vUpw.y) * .75);');
      }; m.customProgramCacheKey = () => 'loose';
      const o = new THREE.InstancedMesh(k.geo, m, CAP); o.count = 0; o.frustumCulled = false; o.castShadow = high; o.receiveShadow = high; o.name = 'loose' + i; o.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(o); return o;
    });
  }
  clear() { this.list.length = 0; this.known.clear(); this.at.set(1e9, 0, 0); this.draw(); }
  get awake() { return this.list.reduce((s, q) => s + (q.asleep ? 0 : 1), 0); }

  /** Lay things out round the player as they walk, always the same things in the same places; what is far behind is forgotten. */
  private scatter(p: THREE.Vector3) {
    this.at.copy(p); const { S, list } = this; for (let i = list.length - 1; i >= 0; i--) { const q = list[i]; if (Math.hypot(q.p.x - p.x, q.p.z - p.z) > NEAR + 9 || Math.abs(q.p.y - p.y) > 9) { this.known.delete(q.key); list.splice(i, 1); } }
    const count = this.K.map((_, k) => list.reduce((s, q) => s + (q.k === k ? 1 : 0), 0)), x0 = Math.floor((p.x - NEAR) / CELL), x1 = Math.floor((p.x + NEAR) / CELL), z0 = Math.floor((p.z - NEAR) / CELL), z1 = Math.floor((p.z + NEAR) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const r = hash(i, 7, j); if (r > (this.high ? 0.3 : 0.16)) continue; const group = r < 0.05 ? 4 : r < 0.1 ? 2 : 1; for (let g = 0; g < group; g++) {
        const h1 = hash(i, 11 + g, j), h2 = hash(j, 23 + g, i), x = (i + (g ? 0.3 + hash(i, 5 + g, j) * 0.4 : h1)) * CELL, z = (j + (g ? 0.3 + hash(j, 6 + g, i) * 0.4 : h2)) * CELL; if (Math.hypot(x - p.x, z - p.z) > NEAR) continue;
        const y = S.surface(x, z, p.y + 0.6); if (Math.abs(y - p.y) > 3) continue; const key = ((i + 400) * 1000 + j + 400) * 40 + g * 8 + (Math.round(y / 3) & 7); if (this.known.has(key)) continue;
        a.set(x, y, z); S.collide(a, 0.32); if (Math.hypot(a.x - x, a.z - z) > 0.01 || S.solid[S.cell(x, z)] > 50 && y < 2 || [0, 1.57, 3.14, 4.71].some((t) => Math.abs(S.surface(x + Math.cos(t) * 0.35, z + Math.sin(t) * 0.35, y + 0.2) - y) > 0.05)) continue;
        const wet = y < WATER - 0.1, l = wet ? AFLOAT : DRY, k = l[Math.floor(hash(i * 3 + g, 31, j) * l.length)], K = this.K[k]; if (count[k] >= CAP) continue; count[k]++; this.known.add(key);
        const fallen = hash(i, 41 + g, j) < (wet ? 0.92 : 0.5), q = new THREE.Quaternion().setFromAxisAngle(b.set(0, 1, 0), hash(i, 43 + g, j) * 6.28); if (fallen && k !== 8) q.multiply(dq.setFromAxisAngle(b.set(1, 0, 0), Math.PI / 2)); const t = K.tint;
        list.push({ k, p: new THREE.Vector3(x, (wet ? WATER : y) + (fallen && k !== 8 ? K.half[2] : K.half[1]) + (wet ? -0.06 : 0.004), z), q, v: new THREE.Vector3(), w: new THREE.Vector3(), calm: 0, asleep: !wet, wet, key, tint: new THREE.Color(t ? t[Math.floor(hash(i, 47 + g, j) * t.length)] : 0xffffff), seed: h1 * 9, said: 0 });
      }
    }
  }
  private inv(q: Body, x: THREE.Vector3) { const K = this.K[q.k], [hx, hy, hz] = K.half, m = K.mass / 3; qi.copy(q.q).invert(); x.applyQuaternion(qi); x.x /= m * (hy * hy + hz * hz) + 1e-5; x.y /= m * (hx * hx + hz * hz) + 1e-5; x.z /= m * (hx * hx + hy * hy) + 1e-5; return x.applyQuaternion(q.q); }
  /** A blow at a point: how much it moves and how much it turns follow from where it lands. */
  push(q: Body, at: THREE.Vector3, jx: number, jy: number, jz: number) { const m = this.K[q.k].mass; q.v.x += jx / m; q.v.y += jy / m; q.v.z += jz / m; e.copy(at).sub(q.p).cross(d.set(jx, jy, jz)); q.w.add(this.inv(q, e)); if (q.w.lengthSq() > 900) q.w.setLength(30); if (q.v.lengthSq() > 260) q.v.setLength(16); q.asleep = false; q.calm = 0; }
  private crack(q: Body, v: THREE.Vector3) { const i = this.list.indexOf(q); if (i < 0) return; this.list.splice(i, 1); this.onBreak(q.p.clone(), q.q.clone(), this.K[q.k], q.tint, v.clone().add(q.v)); }
  /** Something is done to it. Gas bottles vent first, and go off a moment later. */
  private wound(q: Body, dmg: number, v: THREE.Vector3, at: THREE.Vector3 | null) { const K = this.K[q.k]; if (q.leak) return; q.hurt = (q.hurt ?? 0) + dmg; if (K.gas) { if (q.hurt > 40) { q.leak = q.hurt > 200 ? 0.12 : 1.1 + Math.random() * 1.1; q.hole = at ? at.clone().sub(q.p).applyQuaternion(qi.copy(q.q).invert()) : new THREE.Vector3(0, K.half[1], 0); q.asleep = false; this.onLeak(q.p, v, true); } return; } if (q.hurt >= K.hp) this.crack(q, v); }
  blast(p: THREE.Vector3, r: number, power: number) { for (const q of [...this.list]) { a.copy(q.p).sub(p); const l = a.length(); if (l > r * 1.5) continue; const m = this.K[q.k].mass, k = power * (1 - l / (r * 1.5)) * Math.min(m, 1.2 + m * 0.42); a.divideScalar(l || 1); b.copy(q.p).addScaledVector(a, -this.K[q.k].r * 0.6); b.y -= 0.05; this.push(q, b, a.x * k, (Math.abs(a.y) * 0.5 + 0.55) * k, a.z * k); this.wound(q, power * 34 * Math.max(0, 1 - l / r), new THREE.Vector3(a.x, 0.5, a.z).multiplyScalar(power * 0.7), null); } }
  /** What a bullet meets before `far`; it is knocked away and the shot goes on. */
  shot(from: THREE.Vector3, dir: THREE.Vector3, far: number, power: number, dmg = 0): THREE.Vector3 | null {
    let best = far, hit: Body | null = null; for (const q of this.list) { const K = this.K[q.k]; a.copy(q.p).sub(from); const t = a.dot(dir); if (t < 0 || t - K.r > best || a.lengthSq() - t * t > K.r * K.r) continue; qi.copy(q.q).invert(); a.negate().applyQuaternion(qi); b.copy(dir).applyQuaternion(qi); let t0 = 0, t1 = best; for (const [o, v, s] of [[a.x, b.x, K.half[0]], [a.y, b.y, K.half[1]], [a.z, b.z, K.half[2]]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(o) > s) t1 = -1; continue; } const u0 = (-s - o) / v, u1 = (s - o) / v; t0 = Math.max(t0, Math.min(u0, u1)); t1 = Math.min(t1, Math.max(u0, u1)); } if (t1 > t0 && t0 < best) { best = t0; hit = q; } }
    if (!hit) return null; const at = from.clone().addScaledVector(dir, best), j = power * Math.min(1, 0.25 + this.K[hit.k].mass * 0.4); this.push(hit, at, dir.x * j, dir.y * j + j * 0.22, dir.z * j); this.onHit(at, this.K[hit.k].sound, 4); if (dmg) this.wound(hit, dmg, new THREE.Vector3().copy(dir).multiplyScalar(2.4), at); return at;
  }

  update(dt: number, time: number, me: THREE.Vector3, walkers: Walker[], wet: number) {
    this.soaked.value = wet; if (this.at.distanceToSquared(me) > 9) this.scatter(me);
    for (const w of walkers) { const sp = Math.hypot(w.vx, w.vz); for (const q of this.list) { // shins and boots
      const dx = q.p.x - w.x, dz = q.p.z - w.z, K = this.K[q.k], R = w.r + Math.min(0.22, K.r * 0.7), l = Math.hypot(dx, dz); if (l > R || q.p.y > w.y + 1.1 || q.p.y < w.y - 0.6) continue; const nx = l > 1e-3 ? dx / l : 1, nz = l > 1e-3 ? dz / l : 0, into = Math.max(sp * 0.35, w.vx * nx + w.vz * nz) - (q.v.x * nx + q.v.z * nz); q.p.x += nx * (R - l) * 0.5; q.p.z += nz * (R - l) * 0.5; if (into <= 0.05) continue;
      const j = into * 1.25 * Math.min(K.mass, w.heavy * 3.4); a.set(q.p.x - nx * K.r * 0.7, Math.max(w.y + 0.06, q.p.y - K.half[1] * 0.4) + Math.random() * 0.08, q.p.z - nz * K.r * 0.7 + (Math.random() - 0.5) * K.r * 0.5); this.push(q, a, nx * j, j * 0.16, nz * j); if (into > 1.2 && time - q.said > 0.35) { q.said = time; this.onHit(q.p, K.sound, into); }
    } }
    for (const q of [...this.list]) if (q.leak) { q.leak -= dt; const o = new THREE.Vector3().copy(q.hole!).applyQuaternion(q.q), d2 = o.clone().normalize(); this.push(q, o.add(q.p), -d2.x * dt * 150, -d2.y * dt * 90 + dt * 60, -d2.z * dt * 150); this.onLeak(o, d2, false); if (q.leak <= 0) { q.leak = 0; this.crack(q, new THREE.Vector3(0, 2, 0)); } }
    const steps = Math.min(5, Math.max(1, Math.round(dt / H))), h = dt / steps; for (const q of this.list) if (!q.asleep) for (let s = 0; s < steps; s++) this.solve(q, h, time);
    for (let i = 0; i < this.list.length; i++) { const q = this.list[i]; if (q.asleep) continue; for (let j = 0; j < this.list.length; j++) { const o = this.list[j]; if (o === q || (!o.asleep && j < i)) continue; const R = (this.K[q.k].r + this.K[o.k].r) * 0.72, dx = o.p.x - q.p.x, dy = o.p.y - q.p.y, dz = o.p.z - q.p.z, l2 = dx * dx + dy * dy + dz * dz; if (l2 > R * R || l2 < 1e-6) continue; const l = Math.sqrt(l2), m1 = this.K[q.k].mass, m2 = this.K[o.k].mass, k1 = m2 / (m1 + m2), into = ((q.v.x - o.v.x) * dx + (q.v.y - o.v.y) * dy + (q.v.z - o.v.z) * dz) / l, gap = (R - l) * 0.35; q.p.x -= (dx / l) * gap * k1; q.p.z -= (dz / l) * gap * k1; if (into > 0.12) { const J = (1.3 * into) / (1 / m1 + 1 / m2); c.set(q.p.x + (dx / l) * this.K[q.k].r * 0.7, q.p.y + (dy / l) * this.K[q.k].r * 0.7, q.p.z + (dz / l) * this.K[q.k].r * 0.7); const x = (dx / l) * J, y = (dy / l) * J, z = (dz / l) * J; this.push(q, c, -x, -y, -z); this.push(o, c, x, y, z); } } }
    this.draw();
  }
  private solve(q: Body, h: number, time: number) {
    const K = this.K[q.k], S = this.S; q.v.y -= 9.8 * h; let deep = 0;
    // water: every point that is under is lifted and held back, so things float the way they are shaped
    const bed = S.surface(q.p.x, q.p.z, q.p.y + 0.35), pool = bed < WATER - 0.1; if (pool && q.p.y - K.r < WATER + 0.02) {
      const wave = WATER + Math.sin(time * 1.3 + q.p.x * 0.9 + q.seed) * 0.012 + Math.sin(time * 0.9 + q.p.z * 1.1) * 0.01, share = 1 / K.pts.length; for (const l of K.pts) { a.copy(l).applyQuaternion(q.q); const under = Math.min(1, (wave - q.p.y - a.y) / 0.09); if (under <= 0) continue; deep += share; const lift = 9.8 * Math.min(K.float, 3.2) * K.mass * share * under * h; q.v.y += lift / K.mass; e.copy(a).cross(d.set(0, lift, 0)); q.w.add(this.inv(q, e)); }
      if (deep) { const hold = Math.exp(-(1.6 + 3 * deep) * h), turn = Math.exp(-3.4 * deep * h); q.v.x = (q.v.x - 0.05) * hold + 0.05; q.v.y *= Math.exp(-6 * deep * h); q.v.z = (q.v.z - 0.02 * Math.sin(q.seed)) * hold + 0.02 * Math.sin(q.seed); q.w.multiplyScalar(turn); if (!q.wet) { q.wet = true; if (q.v.y < -0.8 || q.v.lengthSq() > 4) this.onSplash(q.p, Math.min(1, K.mass * 0.2 + 0.25)); } else if (Math.random() < h * Math.min(3, q.v.lengthSq() * 2)) this.onRipple(q.p.x, q.p.z); }
    } else q.wet = false;
    q.p.addScaledVector(q.v, h); const spin = q.w.length(); if (spin > 1e-4) { dq.setFromAxisAngle(a.copy(q.w).divideScalar(spin), spin * h); q.q.premultiply(dq).normalize(); } q.w.multiplyScalar(Math.exp(-(K.round ? 0.35 : 0.8) * h));
    // floor
    let touch = 0, up = 0; for (const l of K.pts) {
      a.copy(l).applyQuaternion(q.q); const x = q.p.x + a.x, y = q.p.y + a.y, z = q.p.z + a.z, g = S.surface(x, z, q.p.y + 0.2), pen = g - y; if (pen < 0 || pen > 0.45) continue; touch++; up = Math.max(up, pen); b.copy(q.w).cross(a).add(q.v); e.copy(a).cross(d.set(0, 1, 0)); this.inv(q, e); const den = 1 / K.mass + e.cross(a).y; let jn = 0;
      if (b.y < 0) { const v = -b.y; jn = (v * (1 + (v > 0.5 ? K.bounce : 0))) / den; q.v.y += jn / K.mass; e.copy(a).cross(d.set(0, jn, 0)); q.w.add(this.inv(q, e)); if (v > 1.3 && time - q.said > 0.16) { q.said = time; this.onHit(q.p, K.sound, v); } }
      b.copy(q.w).cross(a).add(q.v); const s = Math.hypot(b.x, b.z); if (s > 1e-3) { n.set(b.x / s, 0, b.z / s); e.copy(a).cross(n); this.inv(q, e); const dt1 = 1 / K.mass + e.cross(a).dot(n), jt = Math.min(s / dt1, K.rub * Math.max(jn, (9.8 * h * K.mass) / 3)); q.v.addScaledVector(n, -jt / K.mass); e.copy(a).cross(d.copy(n).multiplyScalar(-jt)); q.w.add(this.inv(q, e)); }
    } if (up > 0.002) q.p.y += (up - 0.002) * 0.45;
    // walls
    c.set(q.p.x, q.p.y - 0.5, q.p.z); S.collide(c, Math.min(0.24, K.r * 0.8)); const wx = c.x - q.p.x, wz = c.z - q.p.z, wl = Math.hypot(wx, wz); if (wl > 1e-4) { const nx = wx / wl, nz = wz / wl, into = q.v.x * nx + q.v.z * nz; q.p.x = c.x; q.p.z = c.z; if (into < 0) { q.v.x -= nx * into * (1 + K.bounce); q.v.z -= nz * into * (1 + K.bounce); q.w.y += (q.v.x * nz - q.v.z * nx) * 0.8; if (into < -1.4 && time - q.said > 0.16) { q.said = time; this.onHit(q.p, K.sound, -into); } } }
    if (q.p.y < -4) { q.p.y = bed + 0.5; q.v.set(0, 0, 0); }
    if (touch > 2 && !deep && q.v.lengthSq() < 0.012 && q.w.lengthSq() < 0.05) { if ((q.calm += h) > 0.45) { q.asleep = true; q.v.set(0, 0, 0); q.w.set(0, 0, 0); } } else q.calm = 0;
  }
  private draw() { const at = this.K.map(() => 0); for (const q of this.list) { const i = at[q.k]++; if (i >= CAP) continue; this.mesh[q.k].setMatrixAt(i, M.compose(q.p, q.q, ONE)); this.mesh[q.k].setColorAt(i, q.tint); } this.mesh.forEach((m, k) => { m.count = Math.min(CAP, at[k]); m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; } }); }
}
