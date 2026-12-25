// Street kit from art/tools/make_city.py. All pieces share one material (textures in an array, finish per vertex),
// so every copy of a piece is a single draw call however many materials it has.
import * as THREE from 'three';
import { loadGlb } from './load';
import { coarse, ready, shade } from './flock';
import { sack } from './sack';
import { Things, type Look, type Thing, rocking, tilted, type Rock } from './things';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const LAYERS = ['plaster', 'roof', 'steel', 'wood', 'concrete', 'tile', 'door', 'gable', 'paint', 'cloth', 'canvas', 'plastic', 'card', 'bark', 'soil', 'rubber', 'metal'] as const;
/** From here on the pictures are pale and only carry wear: they are laid over a thing's own colour. Dirt is dull, and the relief is finer. */
const WORN = 7.5;
// name: [texture layer (-1 none), metres per repeat, metalness, roughness, base colour, own light]
export const FINISH: Record<string, [string, number, number, number, number, number]> = {
  brick: ['plaster', 1.3, 0, 0.8, 0xffffff, 0], plaster: ['plaster', 2.6, 0, 0.62, 0xffffff, 0], concrete: ['concrete', 1.7, 0, 0.5, 0xc8c8c4, 0], steel: ['steel', 0.9, 0.35, 0.5, 0xd8dcda, 0], wood: ['wood', 1.1, 0, 0.5, 0xffffff, 0], tile: ['tile', 1, 0, 0.22, 0xf0f0ea, 0],
  roof: ['roof', 1, 0, 0.3, 0xffffff, 0], door: ['door', 1, 0.15, 0.42, 0xffffff, 0], gable: ['gable', 1, 0.45, 0.4, 0xffffff, 0.12], glass: ['', 1, 0.35, 0.08, 0x0c1114, 0], paint: ['paint', 1.6, 0.35, 0.24, 0xffffff, 0], chrome: ['metal', 1.2, 0.95, 0.2, 0xc2c6c8, 0],
  gold: ['metal', 0.8, 0.85, 0.3, 0xd29a30, 0.1], slab: ['tile', 3.1, 0, 0.34, 0x5d6062, 0], rubber: ['rubber', 0.7, 0, 0.85, 0x0f0f10, 0], cloth: ['cloth', 0.85, 0, 0.85, 0xffffff, 0], leaf: ['', 1, 0, 0.6, 0x2b5a1e, 0], lamp: ['', 1, 0, 0.5, 0xfff0d2, 2.6], awning: ['canvas', 1.7, 0, 0.7, 0x5f9478, 0], sack: ['cloth', 0.9, 0, 0.3, 0xffffff, 0], bark: ['bark', 0.8, 0, 0.8, 0xffffff, 0], soil: ['soil', 0.6, 0, 0.85, 0x8a7458, 0],
};
export type Piece = 'wr_bus' | 'wr_pickup' | 'wr_van' | 'wr_burnt' | 'wr_sand' | 'wr_barrier' | 'wr_fence' | 'wr_tent' | 'wr_tower' | 'wr_crates' | 'wr_body' | 'wr_bodies' | 'wr_bags' | 'wr_rubble' | 'wr_float' | 'wr_drum' | 'st_vault' | 'st_wing' | 'st_column' | 'st_lift' | 'st_escalator' | 'st_guard' | 'st_doors' | 'st_clock' | 'st_bench' | 'st_lean' | 'st_roof' | 'st_cabinet' | 'st_gate' | 'st_booth' | 'st_machine' | 'st_hall' | 'st_hallmid' | 'st_kiosk' | 'bts_cab' | 'bts_mid' | 'bike_red' | 'bike_black' | 'bike_blue' | 'bike_white' | 'sg_shut' | 'sg_roll' | 'sg_fashion' | 'sg_cafe' | 'sg_silver' | 'sg_gold' | 'sg_food' | 'sg_cute' | 'su_block' | 'su_balc' | 'su_bill' | 'su_batten' | 'su_glass' | 'su_plain' | 'su_box' | 'su_yellow' | 'su_mural' | 'sa_shed' | 'sa_win' | 'sa_terrace' | 'bacc' | 'mbk' | 'temple' | 'taxi' | 'taxi_pink' | 'tuktuk' | 'tuktuk_red' | 'boat' | 'stall0' | 'stall1' | 'stall2' | 'cart';
export const PIECES: Piece[] = ['wr_sand', 'wr_barrier', 'wr_fence', 'wr_tent', 'wr_tower', 'wr_crates', 'wr_body', 'wr_bodies', 'wr_bags', 'wr_rubble', 'wr_float', 'wr_drum', 'st_vault', 'st_wing', 'st_column', 'st_lift', 'st_escalator', 'st_guard', 'st_doors', 'st_clock', 'st_bench', 'st_lean', 'st_roof', 'st_cabinet', 'st_gate', 'st_booth', 'st_machine', 'st_hall', 'st_hallmid', 'st_kiosk', 'bts_cab', 'bts_mid', 'sg_shut', 'sg_roll', 'sg_fashion', 'sg_cafe', 'sg_silver', 'sg_gold', 'sg_food', 'sg_cute', 'su_block', 'su_balc', 'su_bill', 'su_batten', 'su_glass', 'su_plain', 'su_box', 'su_yellow', 'su_mural', 'sa_shed', 'sa_win', 'sa_terrace', 'bacc', 'mbk', 'temple', 'boat'];

interface Copy { /** broken and swept from the picture */ gone?: boolean; m: THREE.Matrix4; x: number; z: number; r: number; lit: number; rock?: Rock; now?: THREE.Matrix4; i?: number }
/** What gives when it is struck: stiffness, damping, and how far a blow tips it. */
const GIVES: Partial<Record<Piece, [number, number, number]>> = { wr_fence: [170, 6, 0.55], wr_drum: [150, 6.5, 0.2], wr_crates: [210, 11, 0.14], wr_tent: [40, 3, 0.05], wr_bags: [120, 12, 0.12], wr_barrier: [300, 14, 0.06], wr_float: [16, 1.6, 0.4] };

/** Vehicles, bikes and food carts have models of their own; a name asks for a kind and a coat of paint. */
const PAINTS: Record<string, [Thing, Look[]]> = {
  taxi: ['taxi', [{}, {}, { a: 0xd2541a, b: 0xd2541a }, { a: 0x1c4fa0, b: 0xc22a2a }]], taxi_pink: ['taxi', [{ a: 0xcf3a86, b: 0xcf3a86 }]], tuktuk: ['tuktuk', [{}, { a: 0x1d6a3c, b: 0xf2b91c }]], tuktuk_red: ['tuktuk', [{ a: 0x9a1c1e, b: 0xf2b91c }]],
  bike_red: ['bike', [{}]], bike_black: ['bike', [{ a: 0x1c1d20 }]], bike_blue: ['bike', [{ a: 0x1b4488 }]], bike_white: ['bike', [{ a: 0xc9cccd }]], wr_bus: ['bus', [{}]], wr_pickup: ['pickup', [{}]], wr_van: ['songthaew', [{}, { a: 0x1f4f94 }, { a: 0x22683f }, { a: 0xd39a1c }]],
  cart: ['cart', [{}]], stall0: ['cart', [{ a: 0x2a7a4a, b: 0xe6e2d4 }]], stall1: ['cart', [{ a: 0xe0a01e, b: 0x2456a0 }]], stall2: ['cart', [{ a: 0xd8622a, b: 0xe6e2d4 }]],
};
export class City {
  things = new Things();
  /** where a piece had something growing: planted anew by green.ts */ greens = new Map<Piece, { x: number; y: number; z: number; s: number }[]>(); private geo = new Map<Piece, THREE.BufferGeometry>(); private copies = new Map<Piece, Copy[]>(); private mesh = new Map<Piece, THREE.InstancedMesh>();
  mat!: THREE.MeshStandardMaterial; private time = { value: 0 }; power = { value: 1 }; private at = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3();

  private small = new Map<Piece, THREE.InstancedMesh>();
  async load() {
    await ready; const others = this.things.load();
    const size = 512, px = new Uint8Array(size * size * 4 * LAYERS.length);
    await Promise.all([
      ...LAYERS.map(async (n, i) => {
        const im = await createImageBitmap(await (await fetch(`tex/${n}.webp`)).blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
        const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true })!; g.translate(0, size); g.scale(1, -1); g.drawImage(im, 0, 0, size, size); px.set(g.getImageData(0, 0, size, size).data, size * size * 4 * i);
      }),
      ...PIECES.map(async (n) => { const g = await loadGlb(`city/${n}.glb`); this.geo.set(n, this.fuse(g.scene, n)); }),
    ]);
    const tex = new THREE.DataArrayTexture(px, size, size, LAYERS.length); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    await others;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.2 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.kit = { value: tex }; s.uniforms.time = this.time; s.uniforms.power = this.power;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 finish; attribute float glow; attribute float lit; attribute vec2 kuv; varying vec4 vF; varying float vG; varying vec2 vK; varying float vL; varying vec3 vWp, vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvWp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vWn = mat3(instanceMatrix) * normal;\n#else\nvWp = position; vWn = normal;\n#endif\nvF = finish; vG = glow; vK = kuv; vL = lit;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray kit; uniform float time, power; varying vec4 vF; varying float vG; varying vec2 vK; varying float vL; varying vec3 vWp, vWn; \n#define WORN ' + WORN.toFixed(1) + '\nfloat kLum, kWet, kGrit, kWorn; float ch(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float cn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x),f.y); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 kt = vF.x > -0.5 ? texture(kit, vec3(vK, floor(vF.x + 0.5))).rgb : vec3(1.0); kLum = dot(kt, vec3(0.333)); kWorn = step(WORN, vF.x) * step(vF.x, 19.5); diffuseColor.rgb *= kt * (1. + .12 * kWorn); { float up = step(.7, abs(vWn.y)); vec2 g = up > .5 ? vWp.xz : vec2(vWp.x + vWp.z, vWp.y); float a = cn(g * .23 + 3.), b = cn(g * 1.1), c = cn(g * 6.3); kGrit = c * .5 + cn(g * 27.) * .5; float dirt = up > .5 ? smoothstep(.35, .85, a * .6 + b * .4) : smoothstep(.45, .9, cn(vec2(g.x * 2.6, g.y * .22)) * .6 + a * .4); float m = step(vF.w, .5); diffuseColor.rgb *= mix(1., (1. - (up > .5 ? .62 : .4) * dirt) * (.86 + .24 * c), m); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .036, .026), m * up * smoothstep(.66, .78, b * .55 + c * .2 + a * .3) * .6); kWet = m * step(.7, vWn.y) * smoothstep(.56, .7, cn(g * .31 + 21.) * .75 + b * .25); diffuseColor.rgb *= 1. - .35 * kWet; }')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(vF.z + mix((0.45 - kLum) * 0.4 * step(-0.5, vF.x), (0.86 - kLum) * 0.55 * step(vF.x, 12.5), kWorn) + (kGrit - .5) * .16, 0.12, 1.0), .16, kWet);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vF.y;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ /* what is painted dark lies deeper: joints, cracks and grain stand out in raking light. Costs no more pictures. */ float nearBy = 1. - smoothstep(9., 24., vViewPosition.z), m = step(vF.w, .5) * nearBy * (1. - kWet * .85) * (1. - .75 * smoothstep(.2, .7, vF.y)); float deep = step(12.5, vF.x) * step(vF.x, 14.5); float hh = (step(-.5, vF.x) * mix(smoothstep(.05, .75, kLum) * .011, kLum * mix(.0032, .016, deep), kWorn) + kGrit * .0011) * m; { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt)*normal-gr); } }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fl = vL > 0.0 ? vL * (fract(vL * 7.31) > 0.55 ? 0.86 + 0.14 * sin(time * 0.7 + vL * 90.0) * sin(time * 0.43 + vL * 50.0) : 1.0) : 0.0; fl *= power; totalEmissiveRadiance += diffuseColor.rgb * (vF.w > 1.0 ? vF.w * max(fl, 0.05) : vF.w) + diffuseColor.rgb * vG * fl * vec3(1.0, 0.86, 0.62) * 1.5;');
    };
    this.mat = mat;
  }

  /** One indexed geometry per piece, with finish written per vertex. */
  private fuse(root: THREE.Object3D, piece: Piece) {
    root.updateMatrixWorld(true); const out: THREE.BufferGeometry[] = []; const base = new THREE.Color();
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; if ((m.material as THREE.Material).name.startsWith('leaf')) { this.sprout(m, piece); return; } const src = m.geometry, own = (m.material as THREE.Material).name.split('.')[0], name = piece === 'wr_bags' && own === 'paint' ? 'sack' : own, [tex, rep, metal, rough, colour, light] = FINISH[name], n = src.attributes.position.count, g = new THREE.BufferGeometry();
      if (name === 'sack') { out.push(...this.bags(m, colour)); return; }
      const layer = LAYERS.indexOf(tex as never), get = (a: string) => src.attributes[a] as THREE.BufferAttribute | undefined, c = get('color'), uv = get('uv')!, gl = get('_glow'); base.set(colour);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), fin = new Float32Array(n * 4), kuv = new Float32Array(n * 2), glow = new Float32Array(n), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(src.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld).toArray(pos, i * 3); v.fromBufferAttribute(src.attributes.normal as THREE.BufferAttribute, i).transformDirection(m.matrixWorld).toArray(nor, i * 3);
        col.set([(c?.getX(i) ?? 1) * base.r, (c?.getY(i) ?? 1) * base.g, (c?.getZ(i) ?? 1) * base.b], i * 3); fin.set([layer, metal, rough, light], i * 4); kuv.set([uv.getX(i) / rep, (1 - uv.getY(i)) / rep], i * 2); glow[i] = gl?.getX(i) ?? 0;
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('finish', new THREE.BufferAttribute(fin, 4)); g.setAttribute('kuv', new THREE.BufferAttribute(kuv, 2)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1)); g.setIndex(src.index!); out.push(g);
    });
    const g = mergeGeometries(out)!; g.computeBoundingSphere(); return g;
  }

  /** The lumps of a rubbish heap, each made anew as a tied bag of the same size and colour. */
  private bags(m: THREE.Mesh, colour: number) {
    const p = m.geometry.attributes.position as THREE.BufferAttribute, c = m.geometry.attributes.color as THREE.BufferAttribute | undefined, ix = m.geometry.index!, up = Int32Array.from({ length: p.count }, (_, i) => i), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, join = (a: number, b: number) => { up[top(a)] = top(b); }, at = new Map<string, number>(), v = new THREE.Vector3(), base = new THREE.Color(colour);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`, q = at.get(k); if (q === undefined) at.set(k, i); else join(i, q); } for (let i = 0; i < ix.count; i += 3) { join(ix.getX(i), ix.getX(i + 1)); join(ix.getX(i), ix.getX(i + 2)); }
    const lumps = new Map<number, { b: THREE.Box3; r: number; g: number; l: number; n: number }>(); for (let i = 0; i < p.count; i++) { const t = top(i); let q = lumps.get(t); if (!q) lumps.set(t, (q = { b: new THREE.Box3(), r: 0, g: 0, l: 0, n: 0 })); q.b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); q.r += c?.getX(i) ?? 1; q.g += c?.getY(i) ?? 1; q.l += c?.getZ(i) ?? 1; q.n++; }
    const one = sack(4), n = one.attributes.position.count, [tex, rep, metal, rough, , light] = FINISH.sack, layer = LAYERS.indexOf(tex as never), out: THREE.BufferGeometry[] = []; let turn = 0;
    for (const q of lumps.values()) {
      const s = q.b.getSize(new THREE.Vector3()), o = q.b.getCenter(new THREE.Vector3()), w = (s.x + s.z) / 2 / 0.54; if (w < 0.25) continue; const g = one.clone().rotateY((turn += 2.4)).scale(w * 1.08, w * 1.02, w * 1.08).translate(o.x, Math.max(q.b.min.y + 0.17 * w, o.y - 0.04), o.z), P = g.attributes.position, k = 0.75 / q.n; const col = new Float32Array(n * 3), fin = new Float32Array(n * 4), kuv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { col.set([q.r * k * base.r, q.g * k * base.g, q.l * k * base.b], i * 3); fin.set([layer, metal, rough, light], i * 4); kuv.set([(P.getX(i) + P.getZ(i) * 0.6) / rep, (P.getY(i) + P.getZ(i) * 0.5) / rep], i * 2); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('finish', new THREE.BufferAttribute(fin, 4)); g.setAttribute('kuv', new THREE.BufferAttribute(kuv, 2)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1)); out.push(g);
    } return out;
  }
  /** The flat green shapes of a piece, as places where a plant can stand. */
  private sprout(m: THREE.Mesh, piece: Piece) { const p = m.geometry.attributes.position, v = new THREE.Vector3(), step = piece === 'mbk' ? 1.5 : piece === 'wr_float' ? 0.42 : 0.6, by = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); const k = `${Math.floor(v.x / step)},${Math.floor(v.y / 1.4)},${Math.floor(v.z / step)}`, q = by.get(k); if (q) { q[0] += v.x; q[1] = Math.min(q[1], v.y); q[2] += v.z; q[3]++; q[4] = Math.max(q[4], v.y); } else by.set(k, [v.x, v.y, v.z, 1, v.y]); } const l = this.greens.get(piece) ?? []; for (const q of by.values()) if (q[3] > 5) l.push({ x: q[0] / q[3], y: q[1], z: q[2] / q[3], s: q[4] - q[1] }); this.greens.set(piece, l); }
  /** Every place on every copy where something grows. */
  gardens(f: (piece: Piece, m: THREE.Matrix4, own: { gone?: boolean }) => void) { const t = new THREE.Matrix4(); for (const [n, l] of this.greens) { if (n === 'wr_float') continue; for (const c of this.copies.get(n) ?? []) for (const q of l) f(n, t.makeTranslation(q.x, q.y, q.z).premultiply(c.m).clone(), c); } }
  of(n: Piece) { return this.mesh.get(n); }

  add(name: Piece, x: number, y: number, z: number, ry = 0, tilt = 0, lit = 0, wide = 1) {
    const own = PAINTS[name], h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; if (own) { this.things.add(own[0], x, y, z, ry, tilt, own[1][Math.floor(h * own[1].length)]); return; } if (name === 'wr_burnt') { this.things.add(h < 0.62 ? 'taxi' : h < 0.86 ? 'pickup' : 'tuktuk', x, y - 0.05, z, ry, tilt, { ash: true }); return; }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, tilt * 0.6, 'YXZ')), new THREE.Vector3(wide, 1, 1)); const c = this.copies.get(name) ?? [];
    c.push({ m, x, z, r: this.geo.get(name)!.boundingSphere!.radius + 1, lit }); this.copies.set(name, c);
  }

  /** A single movable copy, for things like the train. */
  solo(name: Piece) { const g = this.geo.get(name)!.clone(), n = g.attributes.position.count; g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(n).fill(0.9), 1)); return new THREE.Mesh(g, this.mat); }

  build(scene: THREE.Scene, shadows: boolean) {
    this.things.build(scene, shadows);
    for (const [n, c] of this.copies) {
      const g = this.geo.get(n)!.clone(); g.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(c.length), 1)); const mesh = new THREE.InstancedMesh(g, this.mat, c.length); mesh.name = n; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = shadows; shade(mesh); this.mesh.set(n, mesh); scene.add(mesh); const f = coarse(this.geo.get(n)!, 0.22); f.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(c.length), 1)); const low = new THREE.InstancedMesh(f, this.mat, c.length); low.name = n + '_far'; low.frustumCulled = false; low.receiveShadow = shadows; this.small.set(n, low); scene.add(low);
    }
  }

  private moving: [Piece, Copy][] = []; private afloat: Copy[] = [];
  nudge(x: number, z: number, dx: number, dz: number, power: number, reach = 0.4) {
    this.things.nudge(x, z, dx, dz, power, reach); for (const n in GIVES) { const [k, g, soft] = GIVES[n as Piece]!; for (const q of this.copies.get(n as Piece) ?? []) { const ex = q.x - x, ez = q.z - z; if (ex * ex + ez * ez > ((q.r - 1) * 0.75 + reach) ** 2) continue; const R = (q.rock ??= { x: 0, z: 0, vx: 0, vz: 0, k, c: g }), v = power * soft; R.vx = Math.max(-2, Math.min(2, R.vx + dz * v)); R.vz = Math.max(-2, Math.min(2, R.vz - dx * v)); if (n !== 'wr_float' && !this.moving.some((m) => m[1] === q)) this.moving.push([n as Piece, q]); } }
  }
  /** Take away the piece that stands here. Says what it was. */
  knock(x: number, y: number, z: number, r: number): string | null { let best: Copy | null = null, name = '', d0 = Math.max(0.55, r * 0.6); for (const [n, l] of this.copies) { if (/^st_(vault|wing|roof|hall|hallmid|column|lift|escalator|doors)|^sg_|^bts_/.test(n)) continue; for (const q of l) { const d = Math.hypot(q.x - x, q.z - z); if (q.gone || d >= d0 || Math.abs(q.m.elements[13] - y) > 2.4) continue; d0 = d; best = q; name = n; } } if (best) { best.gone = true; this.broke++; this.lost.push(best); this.at.set(1e9, 0, 0); return name; } const t = this.things.knock(x, y, z, r); return t; }
  private lost: Copy[] = [];
  /** counts what has been swept away or put back */ broke = 0;
  mend() { this.broke++; for (const q of this.lost) q.gone = false; this.lost.length = 0; this.things.mend(); this.at.set(1e9, 0, 0); }
  private lap = new THREE.Matrix4();
  /** What was struck swings back; what floats rides the water. */
  sway(dt: number, t: number) {
    this.things.sway(dt); for (let i = this.moving.length - 1; i >= 0; i--) { const [n, q] = this.moving[i], on = rocking(q.rock!, dt), m = this.mesh.get(n)!; if (!on) { q.rock = undefined; this.moving.splice(i, 1); } if (q.i === undefined || q.i < 0 || q.i >= m.count) continue; m.setMatrixAt(q.i, on ? tilted(q.m, q.rock!, (q.now ??= new THREE.Matrix4())) : q.m); m.instanceMatrix.needsUpdate = true; }
    const f = this.mesh.get('wr_float'); if (!f || !this.afloat.length) return; for (const q of this.afloat) { if (q.i === undefined || q.i < 0 || q.i >= f.count) continue; const R = (q.rock ??= { x: 0, z: 0, vx: 0, vz: 0, k: 16, c: 1.6 }); rocking(R, dt); const s = q.x * 1.7 + q.z * 0.9, x = R.x, z = R.z; R.x = x + Math.sin(t * 1.1 + s) * 0.028; R.z = z + Math.sin(t * 0.83 + s * 1.3) * 0.032; tilted(q.m, R, this.lap); R.x = x; R.z = z; const E = this.lap.elements; E[12] += Math.sin(t * 0.21 + s) * 0.16; E[13] += Math.sin(t * 1.25 + s) * 0.016; E[14] += Math.cos(t * 0.17 + s) * 0.16; f.setMatrixAt(q.i, this.lap); } f.instanceMatrix.needsUpdate = true;
  }
  /** Keep only copies near and in front of the camera. */
  update(t: number, cam: THREE.Camera, far: number, fine = 26, wet = 0.8) {
    this.things.update(cam, far, fine, wet);
    this.time.value = t; const d = cam.getWorldDirection(new THREE.Vector3()); if (d.dot(this.dir) > 0.996 && cam.position.distanceToSquared(this.at) < 1) return; this.dir.copy(d); this.at.copy(cam.position);
    for (const [n, c] of this.copies) {
      const reach = n.startsWith('wr_') && !/bus|van|pickup|burnt|tent|tower/.test(n) ? far * 0.44 : far, mesh = this.mesh.get(n)!, low = this.small.get(n)!, lit = mesh.geometry.attributes.lit as THREE.InstancedBufferAttribute, dim = low.geometry.attributes.lit as THREE.InstancedBufferAttribute, near: [number, Copy][] = []; let k = 0, j = 0;
      for (const i of c) { const dx = i.x - this.at.x, dz = i.z - this.at.z, dist = Math.hypot(dx, dz); i.i = -1; if (i.gone || dist - i.r > reach || (dist > i.r + 1 && dx * d.x + dz * d.z < -i.r)) continue; if (dist - i.r > fine) { low.setMatrixAt(j, i.m); dim.setX(j++, i.lit); } else near.push([dist - i.r, i]); }
      near.sort((a, b) => a[0] - b[0]); let c0 = 0; if (n === 'wr_float') this.afloat = near.map((v) => v[1]); for (const [q, i] of near) { i.i = k; mesh.setMatrixAt(k, i.rock && i.now ? i.now : i.m); lit.setX(k++, i.lit); if (q < 13) c0 = k; } mesh.userData.close = c0; low.count = j; low.visible = j > 0; low.instanceMatrix.needsUpdate = dim.needsUpdate = j > 0;
      mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = true; lit.needsUpdate = true;
    }
  }
}
