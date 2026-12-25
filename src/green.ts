// What grows: street trees, royal palms, hedges, pots and vines, from art/tools/make_green.py. Leaves are cards cut out of one sheet
// (art/tools/make_green_atlas.py); wood is drawn with the town's own material. Every kind is one draw for what is near and one for what is far.
import * as THREE from 'three';
import { loadGlb } from './load';
import { shade } from './flock';
import { FINISH, LAYERS, type City } from './city';

export type Plant = 'pikul' | 'pradu' | 'rain' | 'bare' | 'palm' | 'hedge' | 'hedgeb' | 'boug' | 'ixora' | 'dead' | 'lily' | 'snake' | 'croton' | 'ti' | 'areca' | 'fern' | 'alocasia' | 'vine' | 'vineb' | 'vinedry' | 'hyacinth';
/** Up to where the full shape is drawn, how far anything is, and whether the torch throws its shadow. */
const SEEN: Record<Plant, [number, number, boolean]> = { pikul: [26, 115, true], pradu: [26, 115, true], rain: [28, 115, true], bare: [24, 100, true], palm: [30, 115, true], hedge: [13, 62, true], hedgeb: [13, 62, true], boug: [14, 62, true], ixora: [13, 50, true], dead: [40, 40, true], lily: [12, 42, true], snake: [30, 30, true], croton: [30, 30, true], ti: [30, 30, true], areca: [16, 48, true], fern: [26, 26, false], alocasia: [34, 34, true], vine: [38, 38, false], vineb: [38, 38, false], vinedry: [38, 38, false], hyacinth: [20, 20, false] };
export interface Grow { yaw?: number; s?: number; tall?: number; tint?: number; /** hangs on this: when it is broken the plant goes too */ own?: { gone?: boolean } }
interface Sprig { m: THREE.Matrix4; x: number; y: number; z: number; c: THREE.Color; own?: { gone?: boolean }; d: number }
interface Stock { near: THREE.InstancedMesh[]; far: THREE.InstancedMesh[]; list: Sprig[]; bins: Map<number, Sprig[]>; r0: number; r1: number }
const UP = new THREE.Vector3(0, 1, 0), key = (x: number, z: number) => (Math.floor(x / 24) + 500) * 1000 + Math.floor(z / 24) + 500;

export class Green {
  private shapes = new Map<string, { leaf: THREE.BufferGeometry | null; bark: THREE.BufferGeometry | null }>(); private stock = new Map<Plant, Stock>(); leaf!: THREE.MeshStandardMaterial; private time = { value: 0 }; private at = new THREE.Vector3(1e9, 0, 0); private riders: { on: THREE.InstancedMesh; m: THREE.InstancedMesh }[] = [];
  constructor(private high: boolean) {}
  async load() {
    const T = new THREE.TextureLoader(), get = async (f: string, srgb: boolean) => { const t = await T.loadAsync(`green/${f}`); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.high ? 4 : 1; return t; };
    const [g, map, bump] = await Promise.all([loadGlb('green/plants.glb'), get(this.high ? 'leaves.webp' : 'leaves_s.webp', true), this.high ? get('leaves_n.webp', false) : null]), size = map.image.width as number;
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const q = o as THREE.Mesh; if (!q.isMesh) return; let p: THREE.Object3D | null = o; const name = (n: string) => n.replace(/_\d+$/, ''); while (p && !(name(p.name).replace('_far', '') in SEEN)) p = p.parent; if (!p) return; const id = name(p.name), wood = (q.material as THREE.Material).name.startsWith('bark'), s = this.shapes.get(id) ?? { leaf: null, bark: null }, src = q.geometry, n = src.attributes.position.count, geo = new THREE.BufferGeometry(); geo.setIndex(src.index); geo.setAttribute('position', src.attributes.position); geo.setAttribute('normal', src.attributes.normal);
      const c = src.attributes.color, uv = src.attributes.uv, rgb = new Float32Array(n * 3); for (let i = 0; i < n; i++) rgb.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      if (wood) { /* a royal palm is smooth and grey like cement, the others are furrowed */ const [tex, rep, metal, rough] = FINISH[id.startsWith('palm') ? 'concrete' : 'bark'], layer = LAYERS.indexOf(tex as never), k = id.startsWith('palm') ? 0.55 : 0.36; for (let i = 0; i < n; i++) { rgb[i * 3] *= k; rgb[i * 3 + 1] *= k * 0.93; rgb[i * 3 + 2] *= k * 0.84; } const kuv = new Float32Array(n * 2), fin = new Float32Array(n * 4); for (let i = 0; i < n; i++) { kuv.set([uv.getX(i) / rep, (1 - uv.getY(i)) / rep], i * 2); fin.set([layer, metal, rough, 0], i * 4); } geo.setAttribute('kuv', new THREE.BufferAttribute(kuv, 2)); geo.setAttribute('finish', new THREE.BufferAttribute(fin, 4)); for (const k of ['glow', 'lit']) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 1)); } else { geo.setAttribute('uv', uv); geo.setAttribute('sway', src.attributes._wind); }
      if (wood) s.bark = geo; else s.leaf = geo; this.shapes.set(id, s);
    });
    // A leaf is thin: light from behind comes through it, greener. The usual shine for solid things is left out, which also makes it cheap.
    const m = new THREE.MeshStandardMaterial({ map, normalMap: bump, vertexColors: true, color: 0xd2d6cc, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 0.55 }); if (bump) m.normalScale.set(0.75, 0.75); m.defines = { ...m.defines, PLAIN3: '' }; m.name = 'green';
    m.onBeforeCompile = (s) => {
      s.uniforms.time = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ float w = abs(sway); 
#ifdef USE_INSTANCING
float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .23;
#else
float ph = 0.;
#endif
float a = sin(time * .8 + ph) * .6 + sin(time * 1.9 + ph * 1.7 + position.y * 1.1) * .4; transformed += w * vec3(a, .35 * sin(time * 2.6 + position.x * 5. + position.z * 4. + ph), a * .5); }`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <alphatest_fragment>', `{ vec2 q = vMapUv * ${size.toFixed(1)}, dx = dFdx(q), dy = dFdy(q); diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))) * .3; /* small pictures of leaves are half air: without this a tree goes bald in the distance */ }\n#include <alphatest_fragment>\ndiffuseColor.a = 1.;`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal);\n#ifdef USE_NORMALMAP_TANGENTSPACE\nmat3 tbn = getTangentFrame(-vViewPosition, normal, vNormalMapUv);\n#endif\nvec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Leaf(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  float d = dot(n, l.direction), through = pow(clamp(.5 - .5 * dot(v, l.direction), 0., 1.), 2.), w = clamp(dot(n, normalize(l.direction + v)), 0., 1.); w *= w; w *= w; w *= w; w *= w;
  r.directDiffuse += l.color * RECIPROCAL_PI * m.diffuseColor * (clamp(d * .75 + .25, 0., 1.) + vec3(1.1, 1.25, .45) * through * .7);
  r.directSpecular += l.color * w * w * .035 * step(0., d);
}
#undef RE_Direct
#define RE_Direct RE_Leaf`);
    };
    this.leaf = m;
  }
  add(k: Plant, x: number, y: number, z: number, o: Grow = {}) { const s = o.s ?? 1; this.put(k, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, o.yaw ?? 0), new THREE.Vector3(s, s * (o.tall ?? 1), s)), o); }
  put(k: Plant, m: THREE.Matrix4, o: Grow = {}) { let q = this.stock.get(k); if (!q) this.stock.set(k, (q = { near: [], far: [], list: [], bins: new Map(), r0: SEEN[k][0], r1: SEEN[k][1] })); const e = m.elements, h = Math.abs(Math.sin(e[12] * 12.99 + e[14] * 78.23 + e[13]) * 43758.5) % 1, c = new THREE.Color(o.tint ?? 0xffffff); c.r *= 0.82 + h * 0.34; c.g *= 0.8 + h * 0.2; c.b *= 0.8 + (1 - h) * 0.2; q.list.push({ m, x: e[12], y: e[13], z: e[14], c, own: o.own, d: 0 }); }
  /** Leaves that go wherever the copies of another thing go. */
  ride(on: THREE.InstancedMesh, k: Plant, spots: { x: number; y: number; z: number; s: number }[]) {
    const g = this.shapes.get(k)!.leaf!, n = g.attributes.position.count, out = new THREE.BufferGeometry(), I = g.index!, idx: number[] = [], m = new THREE.Matrix4(), v = new THREE.Vector3(); const A: Record<string, Float32Array> = { position: new Float32Array(n * 3 * spots.length), normal: new Float32Array(n * 3 * spots.length), color: new Float32Array(n * 3 * spots.length), uv: new Float32Array(n * 2 * spots.length), sway: new Float32Array(n * spots.length) };
    spots.forEach((q, j) => { m.makeRotationY(j * 2.1).scale(v.setScalar(q.s)).setPosition(q.x, q.y, q.z); for (let i = 0; i < n; i++) { const o = j * n + i; v.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m).toArray(A.position, o * 3); v.fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, i).transformDirection(m).toArray(A.normal, o * 3); v.fromBufferAttribute(g.attributes.color as THREE.BufferAttribute, i).multiplyScalar(1.35).toArray(A.color, o * 3); A.uv[o * 2] = g.attributes.uv.getX(i); A.uv[o * 2 + 1] = g.attributes.uv.getY(i); A.sway[o] = g.attributes.sway.getX(i); } for (let i = 0; i < I.count; i++) idx.push(I.getX(i) + j * n); });
    for (const a in A) out.setAttribute(a, new THREE.BufferAttribute(A[a], a === 'uv' ? 2 : a === 'sway' ? 1 : 3)); out.setIndex(idx); const f = new THREE.InstancedMesh(out, this.leaf, 1); f.instanceMatrix = on.instanceMatrix; f.count = 0; f.frustumCulled = false; f.receiveShadow = this.high; f.layers.mask = on.layers.mask; f.instanceColor = null; f.name = 'green_ride'; this.riders.push({ on, m: f }); on.parent!.add(f);
  }
  build(scene: THREE.Object3D, city: City) {
    for (const [k, q] of this.stock) {
      const [, , cast] = SEEN[k], big = q.r1 > 90, most = (r: number) => { let n = 0; if (q.list.length < 60) return q.list.length; for (let i = 0; i < q.list.length; i += 1 + (q.list.length >> 7)) { const a = q.list[i]; let c = 0; for (const b of q.list) if ((b.x - a.x) ** 2 + (b.z - a.z) ** 2 < r * r) c++; n = Math.max(n, c); } return Math.min(q.list.length, Math.ceil(n * 1.25) + 8); };
      const make = (id: string, cap: number, near: boolean) => { const s = this.shapes.get(id); if (!s) return []; const l: THREE.InstancedMesh[] = []; for (const [g, m] of [[s.leaf, this.leaf], [s.bark, city.mat]] as const) { if (!g) continue; const i = new THREE.InstancedMesh(g, m, cap); i.name = `green_${id}`; i.frustumCulled = false; i.count = 0; i.receiveShadow = this.high; if (!big) i.layers.set(2); if (m === this.leaf) i.setColorAt(0, q.list[0].c); if (near && cast && this.high) { i.castShadow = true; shade(i); } l.push(i); scene.add(i); } return l; };
      const two = this.shapes.has(k + '_far'), k0 = this.high ? 1 : 0.55; q.r0 = two ? q.r0 * k0 : q.r1; q.r1 *= this.high ? 1 : 0.75; if (!two) q.r0 = q.r1; q.near = make(k, most(q.r0 + 4), true); q.far = two ? make(k + '_far', most(q.r1), false) : []; for (const s of q.list) { const b = key(s.x, s.z), l = q.bins.get(b); if (l) l.push(s); else q.bins.set(b, [s]); }
    }
  }
  /** Choose anew when the eye has moved. */
  update(eye: THREE.Vector3, t: number, reach = 1) {
    this.time.value = t; for (const r of this.riders) { r.m.count = r.on.count; r.m.visible = r.on.visible && r.on.count > 0; } if (this.at.distanceToSquared(eye) < 6) return; this.at.copy(eye);
    for (const q of this.stock.values()) {
      const r1 = q.r1 * Math.min(1, reach), near: Sprig[] = [], far: Sprig[] = [], tall = q.r1 > 60 ? 60 : 9, n = Math.ceil(r1 / 24); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const s of q.bins.get(key(eye.x + i * 24, eye.z + j * 24)) ?? []) { if (s.own?.gone || Math.abs(s.y - eye.y) > tall) continue; s.d = Math.hypot(s.x - eye.x, s.z - eye.z); if (s.d < q.r0) near.push(s); else if (s.d < r1) far.push(s); }
      for (const [l, set] of [[near, q.near], [far, q.far]] as const) { if (!set.length) continue; l.sort((a, b) => a.d - b.d); const c = Math.min(l.length, set[0].instanceMatrix.count); let close = 0; while (close < c && l[close].d < (q.r1 > 90 ? 16 : 9)) close++; for (const m of set) { for (let i = 0; i < c; i++) { m.setMatrixAt(i, l[i].m); if (m.instanceColor) m.setColorAt(i, l[i].c); } m.count = c; m.visible = c > 0; m.userData.close = close; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    }
  }
  /** Something was broken or put back. */
  again() { this.at.set(1e9, 0, 0); }
  get stats() { return Object.fromEntries([...this.stock].map(([k, q]) => [k, [q.list.length, q.near[0]?.count, q.far[0]?.count, q.near[0]?.instanceMatrix.count, q.far[0]?.instanceMatrix.count]])); }
}
