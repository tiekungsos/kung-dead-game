import { paintSign } from './signage';
// Builds static scenery out of plain parts that all share the city material, merged per ground tile so a whole
// district costs a few dozen draws. Also a sign atlas: every sign in the district is one texture and one mesh.
import * as THREE from 'three';
import { FINISH, LAYERS } from './city';

export type Fin = keyof typeof FINISH;
type V = [number, number, number];
interface Buf { p: number[]; n: number[]; c: number[]; f: number[]; k: number[]; g: number[]; i: number[] }
const col = new THREE.Color(), base = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3();

export class Kit {
  private tiles = new Map<string, Buf>(); meshes: { mesh: THREE.Mesh; x: number; z: number }[] = [];
  constructor(private size: number, private mat: THREE.Material) {}
  private at(x: number, z: number) { const k = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`; let b = this.tiles.get(k); if (!b) this.tiles.set(k, (b = { p: [], n: [], c: [], f: [], k: [], g: [], i: [] })); return b; }

  quad(a: V, b: V, c: V, d: V, fin: Fin, color = 0xffffff, glow = 0) {
    const t = this.at((a[0] + c[0]) / 2, (a[2] + c[2]) / 2), [tex, rep, metal, rough, own, light] = FINISH[fin], o = t.p.length / 3; A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); const w = A.length() / rep, h = B.length() / rep; N.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).cross(D.set(d[0] - b[0], d[1] - b[1], d[2] - b[2])).normalize(); /* from the diagonals, so three-cornered faces work too */ base.set(own); col.set(color).multiply(base);
    const u0 = (Math.abs(N.y) > 0.7 ? a[0] : Math.abs(N.x) > 0.7 ? a[2] : a[0]) / rep, v0 = (Math.abs(N.y) > 0.7 ? a[2] : a[1]) / rep; t.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { t.n.push(N.x, N.y, N.z); t.c.push(col.r, col.g, col.b); t.f.push(LAYERS.indexOf(tex as never), metal, rough, light); t.g.push(glow); }
    t.k.push(u0, v0, u0 + w, v0, u0 + w, v0 + h, u0, v0 + h); t.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** Any box given by its floor corners (counter-clockwise seen from above) and bottom / top heights per corner. */
  hull(f: [number, number][], lo: number[], hi: number[], fin: Fin, color = 0xffffff, glow = 0, bottom = true, topFin: Fin = fin, topColor = color) {
    const P = (i: number, y: number[]): V => [f[i][0], y[i], f[i][1]], n = f.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(P(i, lo), P(j, lo), P(j, hi), P(i, hi), fin, color, glow); }
    this.quad(P(0, hi), P(1, hi), P(2, hi), P(3, hi), topFin, topColor, glow); if (bottom) this.quad(P(3, lo), P(2, lo), P(1, lo), P(0, lo), fin, color, glow);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, fin: Fin, color = 0xffffff, glow = 0, bottom = true) { this.hull([[x0, z1], [x1, z1], [x1, z0], [x0, z0]], [y0, y0, y0, y0], [y1, y1, y1, y1], fin, color, glow, bottom); }
  /** Bar from a to b: `w` across, from ya+lo to ya+hi (sloping to yb). */
  bar(ax: number, az: number, bx: number, bz: number, w: number, ya: number, yb: number, lo: number, hi: number, fin: Fin, color = 0xffffff, side = 0, glow = 0, topFin: Fin = fin, topColor = color) {
    const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, h = w / 2, p = (x: number, z: number, k: number): [number, number] => [x + nx * (side + k), z + nz * (side + k)]; this.hull([p(ax, az, h), p(bx, bz, h), p(bx, bz, -h), p(ax, az, -h)], [ya + lo, yb + lo, yb + lo, ya + lo], [ya + hi, yb + hi, yb + hi, ya + hi], fin, color, glow, true, topFin, topColor);
  }
  post(x: number, z: number, r: number, y0: number, y1: number, fin: Fin, color = 0xffffff, sides = 12, r2 = r, glow = 0) { for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.2832, b = ((i + 1) / sides) * 6.2832; this.quad([x + Math.cos(b) * r, y0, z + Math.sin(b) * r], [x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(a) * r2, y1, z + Math.sin(a) * r2], [x + Math.cos(b) * r2, y1, z + Math.sin(b) * r2], fin, color, glow); } }

  build(scene: THREE.Object3D, layer: number, shadows: boolean) {
    this.shadows = shadows;
    for (const [k, t] of this.tiles) {
      const g = new THREE.BufferGeometry(), n = t.p.length / 3, F = (a: number[], s: number) => new THREE.BufferAttribute(new Float32Array(a), s); g.setAttribute('position', F(t.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(t.n.map((v) => Math.round(v * 127))), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(t.c.map((v) => Math.min(255, v * 255))), 3, true));
      g.setAttribute('finish', F(t.f, 4)); g.setAttribute('kuv', F(t.k, 2)); g.setAttribute('glow', F(t.g, 1)); g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setIndex(t.i); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.mat); m.layers.set(layer); m.castShadow = m.receiveShadow = shadows; m.matrixAutoUpdate = false; scene.add(m); const [x, z] = k.split(',').map(Number); this.meshes.push({ mesh: m, x: (x + 0.5) * this.size, z: (z + 0.5) * this.size });
    } this.tiles.clear();
  }
  cull(x: number, z: number, far: number) { for (const m of this.meshes) m.mesh.visible = Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) - this.size / 2 < far; if (this.shadows) for (const m of this.meshes) m.mesh.castShadow = m.mesh.visible && Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) - this.size / 2 < 16; }
  private shadows = false;
  get tris() { return this.meshes.reduce((s, m) => s + m.mesh.geometry.index!.count / 3, 0); }
}

export class Signs {
  /** Shared dimmer (1 = mains on) and clock for failing tubes. */ power = { value: 1 }; time = { value: 0 };
  private c = document.createElement('canvas'); private g: CanvasRenderingContext2D; private y = 4; private shelf = new Map<number, { x: number; y: number }>(); private seen = new Map<string, [number, number, number, number]>(); private p: number[] = []; private uv: number[] = []; private lit: number[] = []; private nn: number[] = []; private i: number[] = [];
  constructor(private S = 2048) { this.c.width = this.c.height = S; this.g = this.c.getContext('2d')!; this.g.fillStyle = '#888'; this.g.fillRect(0, 0, S, S); }
  private ads = new Image();
  async loadAds() {
    this.ads.src = 'tex/siam-ads.webp';
    await this.ads.decode().catch(() => {});
  }
  private ink(text: string, w: number, h: number, bg: string, fg: string, border: boolean) {
    const art = text.startsWith('art:'), ratio = w / h, k = this.S / 4096;
    const shape = art ? Math.round(Math.log(ratio) * 2.2) : Math.round(ratio * 4);
    const key = art ? text + ':' + shape : [text, shape, bg, fg, border].join('|');
    const old = this.seen.get(key); if (old) return old;
    const H = k * (art ? (ratio < 1 ? 320 : ratio < 2 ? 240 : 160) : ratio < 1 ? 128 : ratio > 7 ? 48 : 80);
    const W = Math.round(Math.min(art ? 544 * k : 560 * k, H * ratio));
    let sh = this.shelf.get(H);
    if (!sh || sh.x + W + 6 > this.S) {
      sh = { x: 4, y: this.y }; this.y += H + 4; this.shelf.set(H, sh);
    }
    const { x, y } = sh; sh.x += W + 6;
    if (y + H > this.S) return [0, 0, 0.001, 0.001] as [number, number, number, number];
    const g = this.g;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    paintSign(g, W, H, text, bg, fg, border, this.ads);
    g.restore();
    const r: [number, number, number, number] = [x / this.S, 1 - (y + H) / this.S, (x + W) / this.S, 1 - y / this.S];
    this.seen.set(key, r); return r;
  }
  /** Sign facing `yaw` (0 = +Z). */
  add(text: string, w: number, h: number, x: number, y: number, z: number, yaw: number, bg: string, fg: string, lit = 0.5, border = true, both = false, lean = 0) {
    { const v = Math.sin(x * 12.9898 + z * 78.233 + y * 3.1) * 43758.5453, r = v - Math.floor(v); lit = r < 0.6 ? Math.min(lit, 0.02 + r * 0.03) : lit * 1.05 + r * 0.01; } // most of the power is gone
    if (/^([1-4]\||ชานชาลา|ทางออก|รถไฟฟ้า|สยาม\n|← สยาม)/.test(text)) lit = Math.max(0.38, lit);
    const [u0, v0, u1, v1] = this.ink(text, w, h, bg, fg, border); for (const f of both ? [0, Math.PI] : [0]) { const a = yaw + f, rx = Math.cos(a), rz = -Math.sin(a), nx = Math.sin(a), nz = Math.cos(a), o = this.p.length / 3, off = both ? 0.09 : 0.02; for (const [s, t] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const up = t * h * Math.cos(lean), fwd = t * h * Math.sin(lean); this.p.push(x + rx * s * w + nx * (off + fwd), y + up, z + rz * s * w + nz * (off + fwd)); this.nn.push(nx * Math.cos(lean), -Math.sin(lean), nz * Math.cos(lean)); this.lit.push(lit); } this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  build(scene: THREE.Object3D) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('lit', new THREE.Float32BufferAttribute(this.lit, 1)); g.setIndex(this.i); const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1, color: 0xaaaaaa, roughness: 0.86 }); m.onBeforeCompile = (s) => { s.uniforms.power = this.power; s.uniforms.time = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit; uniform float power, time;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float bad = step(.62, fract(vLit * 17.31)), k = sin(time * .8 + vLit * 80.) * sin(time * .5 + vLit * 50.); totalEmissiveRadiance *= vLit * power * mix(1., .72 + .14 * k, bad); }'); };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); return mesh;
  }
}
