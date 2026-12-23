// Walls that give way: brick partitions, sealed brick store rooms with something worth having inside, hoardings of planks, and shop windows.
// A wall is a grid of pieces. Rounds chip pieces out, a blast opens a hole, and what has nothing left under it comes down. A gap wide enough
// lets people and the dead through. Where they stand is the same on every machine; what has been knocked out is told to the others.
import * as THREE from 'three';
import { CURB, WATER, type Space, type Wall } from './space';
import type { Shards } from './shards';

export type Stuff = 'brick' | 'wood' | 'glass';
interface Panel { kind: Stuff; x: number; z: number; ux: number; uz: number; y: number; cols: number; rows: number; w: number; h: number; hp: Float32Array; gone: Uint8Array; walls: Wall[]; first: number; room: number }
const THICK: Record<Stuff, number> = { brick: 0.17, wood: 0.05, glass: 0.018 }, HP: Record<Stuff, number> = { brick: 150, wood: 75, glass: 1 };
const v = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3();
const roll = (() => { let s = 7919; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

export class Breach {
  panels: Panel[] = []; rooms: { x: number; y: number; z: number; r: number }[] = []; private mesh = new Map<Stuff, THREE.InstancedMesh>();
  /** Told whenever pieces go: where, of what, how many. */ onBreak: (p: THREE.Vector3, kind: Stuff, many: number) => void = () => {};
  constructor(private S: Space, private shards: Shards) {}
  private panel(kind: Stuff, x: number, z: number, along: 'x' | 'z', y: number, len: number, high: number, room = -1) {
    const pw = kind === 'glass' ? len : kind === 'wood' ? 0.2 : 0.4, ph = kind === 'glass' ? high : kind === 'wood' ? high / 3 : 0.325, cols = Math.max(1, Math.round(len / pw)), rows = Math.max(1, Math.round(high / ph)), w = len / cols, h = high / rows, ux = along === 'x' ? 1 : 0, uz = 1 - ux;
    const p: Panel = { kind, x, z, ux, uz, y, cols, rows, w, h, hp: new Float32Array(cols * rows).fill(HP[kind]), gone: new Uint8Array(cols * rows), walls: [], first: 0, room };
    for (let c = 0; c < cols; c++) { const a = (c - cols / 2) * w; const q = this.S.wall(x + ux * a, z + uz * a, x + ux * (a + w), z + uz * (a + w), y - 0.05, y + high, kind === 'wood' ? 'wood' : kind); q.opens = []; q.rows = rows; q.gone = 0; p.walls.push(q); } this.panels.push(p); return p;
  }
  /** Find the open ground for all of them. Called once, when everything else already stands. */
  place(keep: { x: number; y: number; z: number }[]) {
    const S = this.S, flat = (x: number, z: number, y: number, hx: number, hz: number, gap: number) => {
      for (let i = -1; i <= 1; i += 0.25) for (let j = -1; j <= 1; j += 0.25) { const X = x + i * (hx + gap), Z = z + j * (hz + gap); if (Math.abs(S.surface(X, Z, y + 0.3) - y) > 0.04) return false; v.set(X, y, Z); S.collide(v, 0.35); if (Math.abs(v.x - X) + Math.abs(v.z - Z) > 0.01) return false; } if (S.over(x, z, y) < y + 2.9) return false;
      return !keep.some((k) => Math.abs(k.y - y) < 2 && Math.abs(k.x - x) < hx + 3.5 && Math.abs(k.z - z) < hz + 3.5) && !this.panels.some((q) => Math.abs(q.y - y) < 2 && Math.hypot(q.x - x, q.z - z) < Math.max(hx, hz) + 5) && S.reachable(x, z, y); };
    const levels: [number, number, number, number, number, number][] = [[CURB, -190, 190, -120, 170, 9], [6.6, -100, 100, -118, 11, 7], [12.6, -76, 84, -118, 6, 5], [18.5, -76, 78, -5, 5, 2]];
    const seek = (y: number, a: number, b: number, c: number, d: number, hx: number, hz: number, gap: number, tries: number) => { for (let i = 0; i < tries; i++) { const x = Math.round((a + roll() * (b - a)) * 2) / 2, z = Math.round((c + roll() * (d - c)) * 2) / 2, h = S.surface(x, z, y + 0.2); if (Math.abs(h - y) < 0.06 && h > WATER && flat(x, z, h, hx, hz, gap)) return { x, z, y: h }; } return null; };
    for (const [y, a, b, c, d, many] of levels) {
      for (let i = 0; i < Math.ceil(many * 0.55); i++) { const s = 1.6, p = seek(y, a, b, c, d, s, s, 1.7, 260); if (!p) continue; const r = this.rooms.length, H = 2.6; this.panel('brick', p.x, p.z - s, 'x', p.y, s * 2, H, r); this.panel('brick', p.x, p.z + s, 'x', p.y, s * 2, H, r); this.panel('brick', p.x - s, p.z, 'z', p.y, s * 2 - 0.17, H, r); this.panel('brick', p.x + s, p.z, 'z', p.y, s * 2 - 0.17, H, r); this.rooms.push({ x: p.x, y: p.y, z: p.z, r: s }); }
      for (let i = 0; i < many; i++) { const along = roll() < 0.5, l = 3.2 + Math.floor(roll() * 4) * 0.8, hx = along ? l / 2 : 0.2, hz = along ? 0.2 : l / 2, p = seek(y, a, b, c, d, hx, hz, 1.7, 160); if (p) this.panel('brick', p.x, p.z, along ? 'x' : 'z', p.y, l, 2.275 + Math.floor(roll() * 2) * 0.325); }
      for (let i = 0; i < many; i++) { const along = roll() < 0.5, l = 2 + Math.floor(roll() * 4) * 0.6, p = seek(y, a, b, c, d, along ? l / 2 : 0.2, along ? 0.2 : l / 2, 1.6, 140); if (p) this.panel('wood', p.x, p.z, along ? 'x' : 'z', p.y, l, 1.95); }
      for (let i = 0; i < Math.ceil(many * 0.8); i++) { const along = roll() < 0.5, m = 2 + Math.floor(roll() * 2), l = m * 1.3, p = seek(y, a, b, c, d, along ? l / 2 : 0.2, along ? 0.2 : l / 2, 1.6, 140); if (p) for (let k = 0; k < m; k++) { const o = (k - (m - 1) / 2) * 1.3; this.panel('glass', p.x + (along ? o : 0), p.z + (along ? 0 : o), along ? 'x' : 'z', p.y + 0.12, 1.24, 2.1); } }
    }
  }
  inside(x: number, z: number, y: number) { return this.rooms.some((r) => Math.abs(r.y - y) < 2 && Math.abs(r.x - x) < r.r + 0.4 && Math.abs(r.z - z) < r.r + 0.4); }
  /** Is there still no way into this room? */
  shut(r: number) { return !this.panels.some((p) => p.room === r && p.walls.some((w) => !w.on)); }

  draw(scene: THREE.Scene, high: boolean) {
    const common = `float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1,0)), f.x), mix(bh(i + vec2(0,1)), bh(i + vec2(1,1)), f.x), f.y); }`;
    for (const kind of ['brick', 'wood', 'glass'] as Stuff[]) {
      const list = this.panels.filter((p) => p.kind === kind), many = list.reduce((s, p) => s + p.cols * p.rows, 0); if (!many) continue;
      const m = kind === 'glass' ? new THREE.MeshStandardMaterial({ color: 0xa9c4c2, roughness: 0.04, transparent: true, opacity: 0.2, envMapIntensity: 3, side: THREE.DoubleSide, depthWrite: false }) : new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.8 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2; varying float vId; attribute vec4 torn; varying vec4 vTorn; varying vec4 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ mat4 im = instanceMatrix; vTorn = torn; vec2 sz = vec2(length(im[0].xyz), length(im[1].xyz)); vLoc = vec4((position.xy + .5) * sz, sz); vW = (im * vec4(position, 1.)).xyz; vN2 = normalize((im * vec4(normal, 0.)).xyz); vId = fract(im[3].x * 7.31 + im[3].z * 3.17 + im[3].y * 1.7); }');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vN2; varying float vId; varying vec4 vTorn; varying vec4 vLoc; ${common} float bRough;`)
          .replace('#include <clipping_planes_fragment>', kind === 'glass' ? '' : `#include <clipping_planes_fragment>\n{ // a broken edge follows the courses of brick, or the grain of the plank
              float row = floor(vW.y / ${kind === 'brick' ? '.068' : '10.'}), col = floor((vW.x + vW.z) / ${kind === 'brick' ? '.1' : '.017'}), a = bh(vec2(row, vId * 91.)), b = bh(vec2(row, vId * 37. + 5.)), c = bh(vec2(col, vId * 53.)), d = bh(vec2(col, vId * 71. + 3.)); float far = ${kind === 'brick' ? '.17' : '.12'}; if (vLoc.x < vTorn.x * far * a || vLoc.z - vLoc.x < vTorn.y * far * b || vLoc.y < vTorn.z * far * c || vLoc.w - vLoc.y < vTorn.w * far * d) discard; }`)
          .replace('#include <color_fragment>', kind === 'brick' ? `#include <color_fragment>\n{ vec3 an = abs(vN2); vec2 uv = an.y > .6 ? vW.xz : an.x > .6 ? vW.zy : vW.xy; vec2 g = uv / vec2(.2, .068); g.x += .5 * mod(floor(g.y), 2.); vec2 c = fract(g), id = floor(g); float mortar = 1. - smoothstep(.0, .06, min(min(c.x, 1. - c.x), min(c.y, 1. - c.y) * .42)); float r = bh(id);
              vec3 brick = mix(vec3(.23, .072, .04), vec3(.36, .15, .085), r) * (.7 + .5 * bn(uv * 60.)); vec3 col = mix(brick, vec3(.27, .255, .23) * (.7 + .4 * bn(uv * 90.)), mortar); float up = vW.y - floor((vW.y + .2) / 6.) * 6.; float pl = smoothstep(.44, .5, bn(uv * 1.35 + 7.) * .62 + bn(uv * 5.1) * .25 + bn(uv * 19.) * .13 + .06); vec3 plaster = mix(vec3(.4, .43, .39), vec3(.47, .42, .32), bn(uv * .4 + 31.)) * (.72 + .36 * bn(uv * 3.)) * (.9 + .16 * bn(uv * 70.)); float crack = smoothstep(.03, .0, abs(bn(uv * 2.3 + 4.) - .5)) * .5; col = mix(col, plaster * (1. - crack), pl); float drip = bn(vec2(uv.x * 7., uv.y * .5)); col *= mix(1., .52, smoothstep(.5, .85, drip)); col = mix(col, vec3(.05, .048, .03), smoothstep(.75, .0, up) * .6 * bn(uv * 4.)); diffuseColor.rgb = col * .62; bRough = mix(.93, .8, pl); }`
            : kind === 'wood' ? `#include <color_fragment>\n{ vec3 an = abs(vN2); vec2 uv = an.x > .6 ? vW.zy : vW.xy; float grain = bn(vec2(uv.x * 95., uv.y * 2.2) + vId * 40.) * .6 + bn(vec2(uv.x * 240., uv.y * 5.)) * .4; vec3 col = mix(vec3(.13, .085, .05), vec3(.33, .23, .14), grain) * (.62 + .7 * vId); col = mix(col, vec3(.23, .22, .2) * (.6 + .5 * grain), .55 * bn(uv * 1.7 + vId * 9.)); col *= .6 + .5 * smoothstep(0., .9, fract((vW.y + .4) / 6.1) * 6.1); diffuseColor.rgb = col; bRough = .85; }` : `#include <color_fragment>\n{ vec3 an = abs(vN2); vec2 uv = an.x > .6 ? vW.zy : vW.xy; float dirt = smoothstep(.45, .85, bn(uv * 2.2) * .6 + bn(uv * 9.) * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .19, .15), dirt * .7); diffuseColor.a = mix(diffuseColor.a, .6, dirt * .7); bRough = mix(.04, .7, dirt); }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bRough;');
      }; m.customProgramCacheKey = () => 'breach' + kind;
      const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, many); o.castShadow = high && kind !== 'glass'; o.receiveShadow = high; o.frustumCulled = false; o.name = 'breach-' + kind; o.geometry.setAttribute('torn', new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4)); if (kind !== 'glass') m.side = THREE.DoubleSide; if (kind === 'glass') o.renderOrder = 3; scene.add(o); o.count = 0; this.mesh.set(kind, o); for (const p of list) p.first = -1;
      if (kind === 'glass') this.frames(scene, list);
    }
  }
  private seen = new THREE.Vector3(1e9, 0, 0);
  /** Only what stands near is drawn: the lists are packed again every few steps. */
  update(eye: THREE.Vector3, far: number) { if (this.seen.distanceToSquared(eye) < 16) return; this.seen.copy(eye); const n: Record<Stuff, number> = { brick: 0, wood: 0, glass: 0 }; for (const p of this.panels) { const near = Math.hypot(p.x - eye.x, p.z - eye.z) < far && Math.abs(p.y - eye.y) < 9; p.first = near ? n[p.kind] : -1; if (!near) continue; n[p.kind] += p.cols * p.rows; for (let i = 0; i < p.gone.length; i++) this.set(p, i); } for (const [k, o] of this.mesh) { o.count = n[k]; o.visible = n[k] > 0; } }
  private frames(scene: THREE.Scene, list: Panel[]) { const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x3c4244, roughness: 0.45, metalness: 0.7 }), list.length * 4); let i = 0; for (const p of list) { const L = p.cols * p.w, H = p.rows * p.h; Q.setFromAxisAngle(UP, p.ux ? 0 : -Math.PI / 2); for (const [a, h, w, t] of [[0, -0.06, L + 0.1, 0.12], [0, H + 0.03, L + 0.1, 0.06], [-L / 2 - 0.03, H / 2, 0.05, H], [L / 2 + 0.03, H / 2, 0.05, H]]) o.setMatrixAt(i++, M.compose(v.set(p.x + p.ux * a, p.y + h, p.z + p.uz * a), Q, S1.set(w, t, 0.07))); } o.frustumCulled = false; scene.add(o); }
  private set(p: Panel, i: number) { if (p.first < 0) return;
    const o = this.mesh.get(p.kind)!, c = i % p.cols, r = Math.floor(i / p.cols), a = (c + 0.5 - p.cols / 2) * p.w, g = p.gone[i], wob = p.kind === 'wood' ? Math.sin(i * 12.9 + p.x) * 0.012 : 0, cut = p.kind === 'wood' ? 0.94 : 1; Q.setFromAxisAngle(UP, p.ux ? 0 : -Math.PI / 2);
    o.setMatrixAt(p.first + i, M.compose(v.set(p.x + p.ux * a - p.uz * wob, p.y + (r + 0.5) * p.h, p.z + p.uz * a + p.ux * wob), Q, g ? S1.set(0, 0, 0) : S1.set(p.w * cut * (p.kind === 'brick' ? 1.004 : 1), p.h * (p.kind === 'brick' ? 1.004 : 1) * (p.kind === 'wood' && r === p.rows - 1 ? 0.94 + 0.06 * Math.sin(i * 7.7) : 1), THICK[p.kind]))); o.instanceMatrix.needsUpdate = true; const T = o.geometry.attributes.torn as THREE.InstancedBufferAttribute, off = (cc: number, rr: number) => (cc < 0 || cc >= p.cols || rr < 0 || rr >= p.rows ? 0 : p.gone[rr * p.cols + cc]), side = p.kind === 'brick' ? 1 : 0; T.setXYZW(p.first + i, off(c - 1, r) * side, off(c + 1, r) * side, off(c, r - 1), off(c, r + 1)); T.needsUpdate = true;
  }
  private round(p: Panel, i: number) { const c = i % p.cols, r = Math.floor(i / p.cols); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (c + a >= 0 && c + a < p.cols && r + b >= 0 && r + b < p.rows) this.set(p, (r + b) * p.cols + c + a); }
  /** Everything stands again. */
  reset() { for (const p of this.panels) { if (!p.gone.some(Boolean)) { p.hp.fill(HP[p.kind]); continue; } p.gone.fill(0); p.hp.fill(HP[p.kind]); for (const w of p.walls) { w.gone = 0; if (!w.on) this.S.rewall(w); } for (let i = 0; i < p.gone.length; i++) this.set(p, i); } }
  centre(p: Panel, i: number, out = new THREE.Vector3()) { const c = i % p.cols, r = Math.floor(i / p.cols), a = (c + 0.5 - p.cols / 2) * p.w; return out.set(p.x + p.ux * a, p.y + (r + 0.5) * p.h, p.z + p.uz * a); }
  /** Take pieces out. `v0` is how hard and which way they go. Returns what else came down. */
  take(k: number, list: number[], v0: THREE.Vector3) {
    const p = this.panels[k]; if (!p) return []; const fell: number[] = []; const out = (i: number, soft: boolean) => { if (i < 0 || i >= p.gone.length || p.gone[i]) return; p.gone[i] = 1; fell.push(i); this.set(p, i); const at = this.centre(p, i), c = i % p.cols, r = Math.floor(i / p.cols); p.walls[c].gone! |= 1 << r; const half = p.ux ? [p.w / 2, p.h / 2, 0.08] : [0.08, p.h / 2, p.w / 2], vel = soft ? n.set(0, -0.5, 0) : n.copy(v0);
        if (p.kind === 'brick') { this.shards.burst('brick', at, vel, soft ? 3 : 4, 0.17, i % 3 ? 0x5c2c1d : 0x77756a, half, null, soft ? 0.8 : 1.8); this.shards.burst('chip', at, vel, 2, 0.09, 0x86857a, half, null, 1.6); } else if (p.kind === 'wood') { this.shards.burst('splinter', at, vel, 5, 0.34, 0x5a4229, half, null, 1.6); } else { this.shards.burst('glass', at, vel, 46, 0.15, 0xcfe0de, half, null, 1.1); } };
    for (const i of list) out(i, false);
    // what stands on nothing falls: a piece stays only while it, or a neighbour beside it, has something below
    if (p.kind === 'brick') for (let r = 1; r < p.rows; r++) { let c = 0; while (c < p.cols) { if (p.gone[r * p.cols + c]) { c++; continue; } let e = c, held = false; while (e < p.cols && !p.gone[r * p.cols + e]) { if (!p.gone[(r - 1) * p.cols + e]) held = true; e++; } if (!held) for (let i = c; i < e; i++) out(r * p.cols + i, true); c = e; } } else if (p.kind === 'wood') for (let c = 0; c < p.cols; c++) if (p.gone[c]) for (let r = 1; r < p.rows; r++) out(r * p.cols + c, true);
    if (fell.length) { for (const i of fell) this.round(p, i); for (let c = 0; c < p.cols; c++) { const w = p.walls[c]; if (!w.on) continue; let clear = true; for (let r = 0; r < p.rows; r++) { const y0 = r * p.h, y1 = y0 + p.h; if (y1 > 0.42 && y0 < 1.65 && !p.gone[r * p.cols + c]) clear = false; } if (clear) this.S.unwall(w); } let mx = 0; const mid = new THREE.Vector3(); for (const i of fell) { mid.add(this.centre(p, i, v)); mx++; } this.onBreak(mid.divideScalar(mx), p.kind, fell.length); }
    return fell;
  }
  /** Which piece a round struck at this point. */
  at(q: THREE.Vector3): [number, number] | null { for (let k = 0; k < this.panels.length; k++) { const p = this.panels[k], dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || Math.abs(dx * p.uz - dz * p.ux) > 0.14) continue; const a = dx * p.ux + dz * p.uz + (p.cols * p.w) / 2, c = Math.floor(a / p.w), r = Math.floor((q.y - p.y) / p.h); if (c < 0 || c >= p.cols || r < 0 || r >= p.rows || p.gone[r * p.cols + c]) continue; return [k, r * p.cols + c]; } return null; }
  /** A round or a blow lands. Returns the pieces to tell the others about. */
  hit(q: THREE.Vector3, dir: THREE.Vector3, dmg: number): [number, number[]] | null { const f = this.at(q); if (!f) return null; const [k, i] = f, p = this.panels[k]; this.shards.burst(p.kind === 'wood' ? 'splinter' : p.kind === 'glass' ? 'glass' : 'chip', q, v.copy(dir).multiplyScalar(-1.6), 3, p.kind === 'wood' ? 0.12 : 0.05, p.kind === 'wood' ? 0x7a5a38 : 0x9b9888, [0.03, 0.03, 0.03], null, 1.6); if ((p.hp[i] -= dmg) > 0) return null; const l = this.take(k, [i], new THREE.Vector3().copy(dir).multiplyScalar(3)); return l.length ? [k, l] : null; }
  blast(at: THREE.Vector3, r: number, power: number): [number, number[]][] {
    const out: [number, number[]][] = []; this.panels.forEach((p, k) => { if (Math.abs(p.x - at.x) > r + 4 || Math.abs(p.z - at.z) > r + 4 || Math.abs(p.y + 1.2 - at.y) > r + 2) return; const l: number[] = [], reach = r * (p.kind === 'brick' ? 0.25 : p.kind === 'wood' ? 0.5 : 1.7); let near = 1e9; for (let i = 0; i < p.gone.length; i++) { if (p.gone[i]) continue; const d = this.centre(p, i, v).distanceTo(at); near = Math.min(near, d); if (d < reach * (0.8 + 0.35 * Math.abs(Math.sin(i * 12.9898 + k * 4.1)))) l.push(i); } if (!l.length) return;
      const dir = new THREE.Vector3(p.x - at.x, 0, p.z - at.z), s = p.ux ? Math.sign(p.z - at.z || 1) : Math.sign(p.x - at.x || 1); dir.set(p.ux ? 0 : s, 0.28, p.ux ? s : 0).multiplyScalar(power); const got = this.take(k, l, dir); if (got.length) out.push([k, got]); }); return out;
  }
  /** Somebody else's news. */
  told(k: number, l: number[]) { const p = this.panels[k]; if (p && Array.isArray(l)) this.take(k, l.filter((i) => Number.isInteger(i)).slice(0, 200), v.set(0, 0.5, 0).clone()); }
}
