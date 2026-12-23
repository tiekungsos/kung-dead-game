// Things that say "Bangkok" at a glance. All built in code; names on signs are invented.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type G = THREE.BufferGeometry;
const shared = new Map<string, THREE.MeshStandardMaterial>();
/** Plain materials are shared by value, so identical parts can be drawn together. */
const M = (o: THREE.MeshStandardMaterialParameters) => {
  if (o.map) return new THREE.MeshStandardMaterial(o); const k = JSON.stringify(o); let m = shared.get(k); if (!m) shared.set(k, (m = new THREE.MeshStandardMaterial(o))); return m;
};
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r: number, h: number, x = 0, y = 0, z = 0, r2 = r, n = 14) => new THREE.CylinderGeometry(r2, r, h, n).translate(x, y, z);
/** Side outline (z, y) pushed out to a width along x, with soft edges. */
const prof = (pts: [number, number][], w: number, bevel = 0.05, x = 0) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  return g.translate(0, 0, -w / 2 + bevel).rotateY(-Math.PI / 2).translate(x, 0, 0);
};
const merged = (gs: G[], m: THREE.Material, cast = true) => { const o = new THREE.Mesh(mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)))!, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

export function label(text: string, w: number, h: number, bg: string, fg: string, border = fg, vertical = false) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = Math.min(w, h) * 0.04; g.strokeRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2); }
  if (vertical) { g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.translate(-h / 2, -w / 2); [w, h] = [h, w]; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = text.split('\n'); let px = (h * 0.74) / lines.length;
  const font = () => (g.font = `700 ${px}px "Leelawadee UI", "Noto Sans Thai", Tahoma, sans-serif`); font(); while (lines.some((l) => g.measureText(l).width > w * 0.88)) { px *= 0.95; font(); }
  lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.53 + (i - (lines.length - 1) / 2) * px * 1.12));
  // Water stains and grime
  for (let i = 0; i < 26; i++) { const x = Math.random() * w, l = Math.random() * h * 0.7; g.fillStyle = `rgba(40,30,18,${Math.random() * 0.13})`; g.fillRect(x, vertical ? 0 : Math.random() * h * 0.3, 1 + Math.random() * 6, l); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Light-box shop sign. */
export function signBox(text: string, w: number, h: number, bg: string, fg: string, lit: number, vertical = false) {
  const t = label(text, w * 170, h * 170, bg, fg, fg, vertical), face = M({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: lit, roughness: 0.5 }), side = M({ color: 0x4a4d4c, roughness: 0.6, metalness: 0.4 });
  const front = new THREE.PlaneGeometry(w, h).translate(0, 0, 0.081), back = new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, 0, -0.081);
  return group(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), side), new THREE.Mesh(mergeGeometries([front, back])!, face));
}

export function stripes(a: string, b: string, n: number) {
  const c = document.createElement('canvas'); c.width = n * 16; c.height = 32; const g = c.getContext('2d')!;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 32); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,18,14,${Math.random() * 0.22})`; g.fillRect(Math.random() * c.width, Math.random() * 32, 1 + Math.random() * 8, 1 + Math.random() * 5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const chrome = M({ color: 0xb9bdc0, roughness: 0.2, metalness: 0.95 }), glass = M({ color: 0x0a1013, roughness: 0.06, metalness: 0.5, envMapIntensity: 2.2 }), rubber = M({ color: 0x0b0c0c, roughness: 0.9 });
const gold = M({ color: 0xd59a2e, roughness: 0.3, metalness: 0.85, emissive: 0x3a2204, emissiveIntensity: 0.6 });
const wheel = (r: number, x: number, z: number, w = 0.2) => new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2).translate(x, r, z);

/** Metered taxi, two-tone. Nose towards -Z. */
export function taxi(lower: number, upper: number) {
  const lo = M({ color: lower, roughness: 0.24, metalness: 0.35 }), up = M({ color: upper, roughness: 0.24, metalness: 0.35 });
  const body = prof([[-2.2, 0.32], [-2.27, 0.62], [-2.1, 0.8], [-1.1, 0.95], [1.65, 0.98], [2.2, 0.92], [2.28, 0.6], [2.2, 0.32]], 1.72, 0.09);
  const cabin = prof([[-1.02, 0.93], [-0.32, 1.42], [0.95, 1.45], [1.68, 0.97]], 1.48, 0.07), roof = prof([[-0.3, 1.41], [-0.22, 1.47], [0.88, 1.5], [1.0, 1.43]], 1.4, 0.03);
  const pillars = [-0.72, 0.72].flatMap((x) => [box(0.05, 0.5, 0.08, x, 1.18, 0.28), prof([[-1.05, 0.93], [-0.95, 0.93], [-0.24, 1.44], [-0.36, 1.44]], 0.06, 0, x), prof([[1.6, 0.96], [1.72, 0.96], [1.02, 1.44], [0.9, 1.44]], 0.06, 0, x)]);
  const t = label('TAXI-METER', 256, 72, '#e9d24a', '#151515', ''), lamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.16), M({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9 })); lamp.position.set(0, 1.59, 0.1);
  const lights = merged([box(0.36, 0.13, 0.06, -0.6, 0.72, -2.22), box(0.36, 0.13, 0.06, 0.6, 0.72, -2.22)], M({ color: 0xdfe6e8, roughness: 0.1, metalness: 0.4 })), tail = merged([box(0.34, 0.15, 0.06, -0.64, 0.78, 2.25), box(0.34, 0.15, 0.06, 0.64, 0.78, 2.25)], M({ color: 0x5a0806, roughness: 0.25 }));
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.18), M({ map: label('๑ทม ๔๒๗', 200, 86, '#d9c23c', '#111', '#111') })); pl.position.set(0, 0.56, 2.32);
  return group(merged([body], lo), merged([cabin], glass), merged([roof, ...pillars], up), lamp, lights, tail, pl, merged([wheel(0.31, -0.78, -1.4), wheel(0.31, 0.78, -1.4), wheel(0.31, -0.78, 1.4), wheel(0.31, 0.78, 1.4)], rubber), merged([box(0.12, 0.13, 0.1, -0.95, 1.02, -0.75), box(0.12, 0.13, 0.1, 0.95, 1.02, -0.75)], lo), merged([box(1.74, 0.03, 3.6, 0, 0.7, 0)], up));
}

/** Tuk-tuk. Nose towards -Z. */
export function tuktuk(color: number, trim: number) {
  const p = M({ color, roughness: 0.25, metalness: 0.4 }), y = M({ color: trim, roughness: 0.35, metalness: 0.3 }), seat = M({ color: 0x8e1b1b, roughness: 0.45 });
  const nose = prof([[-1.42, 0.35], [-1.5, 0.75], [-1.36, 1.02], [-1.12, 1.08], [-0.98, 0.35]], 0.62, 0.08), tub = prof([[-1.05, 0.3], [-1.0, 0.42], [0.05, 0.42], [0.2, 0.72], [1.3, 0.78], [1.42, 0.3]], 1.28, 0.05);
  const sides = [-0.63, 0.63].map((x) => prof([[0.12, 0.72], [0.3, 0.98], [1.32, 1.02], [1.36, 0.72]], 0.05, 0.015, x));
  const seats = [box(1.1, 0.16, 0.5, 0, 0.88, 0.72), prof([[1.0, 0.9], [1.14, 1.48], [1.26, 1.48], [1.16, 0.9]], 1.1, 0.04), box(0.6, 0.14, 0.36, 0, 0.72, -0.35)];
  const roof = prof([[-1.25, 1.78], [-1.15, 1.88], [-0.2, 1.97], [1.1, 1.93], [1.4, 1.8], [1.38, 1.74], [-0.2, 1.88], [-1.22, 1.73]], 1.36, 0.02), fringe = [-0.67, 0.67].map((x) => box(0.02, 0.13, 2.45, x, 1.76, 0.1));
  const bars: G[] = [[-0.6, -0.95], [0.6, -0.95], [-0.62, 0.15], [0.62, 0.15], [-0.62, 1.34], [0.62, 1.34]].map(([x, z]) => cyl(0.02, 1.35, x, 1.15, z)); bars.push(box(0.03, 0.03, 1.1, -0.64, 1.18, 0.75), box(0.03, 0.03, 1.1, 0.64, 1.18, 0.75), cyl(0.1, 0.08, 0, 0.92, -1.52).rotateX(0), box(1.2, 0.05, 0.05, 0, 0.42, 1.48));
  const shield = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.6), M({ color: 0x8fa6ad, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, side: THREE.DoubleSide })); shield.position.set(0, 1.42, -1.04); shield.rotation.x = -0.2;
  const s = signBox('TAXI', 0.62, 0.17, '#f0e6c0', '#b01818', 0.8); s.position.set(0, 1.99, -1.0);
  return group(merged([nose, tub, ...sides], p), merged([...fringe, box(1.3, 0.05, 1.5, 0, 0.6, 0.6)], y), merged([roof], p), merged(seats, seat), merged(bars, chrome), merged([wheel(0.24, 0, -1.25, 0.12), wheel(0.24, -0.58, 0.95, 0.14), wheel(0.24, 0.58, 0.95, 0.14)], rubber), shield, s);
}

/** Long-tail boat, about 6 m, bow towards -Z. */
export function longtail() {
  const n = 28, m = 9, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, z = -3.4 + t * 6.2, w = 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.78)), 0.75), keel = -0.22 + Math.pow(1 - t, 5) * 1.0, rail = 0.3 + Math.pow(1 - t, 4) * 1.25 + t * t * 0.08; for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI; pos.push(-Math.cos(a) * w, rail + (keel - rail) * Math.pow(Math.sin(a), 0.7), z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const hull = new THREE.Mesh(g, M({ color: 0x5a3118, roughness: 0.42, side: THREE.DoubleSide })); hull.castShadow = true;
  const planks = merged([-1.4, -0.5, 0.4, 1.3].map((z) => box(1.02, 0.05, 0.34, 0, 0.16, z)), M({ color: 0x7a4a28, roughness: 0.55 }));
  const cloth = [0xe03a6a, 0xf2b632, 0x35a06a, 0x3b6fd0].map((c, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(0.13 + i * 0.012, 0.05, 8, 16), M({ color: c, roughness: 0.6 })); o.position.set(0, 1.12 - i * 0.075, -3.2 + i * 0.1); o.rotation.x = 0.9; return o; });
  const tails = [0xe03a6a, 0xf2b632, 0x35a06a].map((c, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.75), M({ color: c, roughness: 0.6, side: THREE.DoubleSide })); o.position.set((i - 1) * 0.1, 0.72, -3.24 + i * 0.03); o.rotation.set(0.15, 0, (i - 1) * 0.2); return o; });
  const engine = merged([box(0.42, 0.4, 0.7, 0, 0.72, 2.55), cyl(0.12, 0.3, 0, 1.02, 2.5)], M({ color: 0x3f5f56, roughness: 0.45, metalness: 0.5 })), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 8).rotateX(Math.PI / 2 - 0.3).translate(0, 0.25, 4.3), chrome);
  return group(hull, planks, ...cloth, ...tails, engine, shaft);
}

/** Spirit house on its pillar, with garlands and red soda. */
export function spiritHouse() {
  const white = M({ color: 0xd8d2c2, roughness: 0.6 }), red = M({ color: 0x9a1f18, roughness: 0.4 }), marigold = M({ color: 0xf0a010, roughness: 0.8, emissive: 0x3a2000 });
  const tier = (w: number, y: number, h: number) => prof([[-w / 2, y], [0, y + h], [w / 2, y]], w * 1.15, 0).rotateY(Math.PI / 2);
  const base = merged([cyl(0.2, 0.12, 0, 0.06, 0, 0.17, 8), cyl(0.09, 0.95, 0, 0.55, 0, 0.09, 8), cyl(0.12, 0.12, 0, 1.06, 0, 0.3, 8), box(0.95, 0.07, 0.95, 0, 1.15, 0), box(0.42, 0.4, 0.42, 0, 1.4, 0), ...[-0.42, 0.42].flatMap((x) => [-0.42, 0.42].map((z) => cyl(0.022, 0.22, x, 1.28, z)))], white);
  const roofs = merged([tier(0.74, 1.58, 0.34), tier(0.56, 1.74, 0.36), tier(0.38, 1.92, 0.36)], red);
  const trim = merged([...[[0.74, 1.58, 0.34], [0.56, 1.74, 0.36], [0.38, 1.92, 0.36]].flatMap(([w, y, h]) => [-1, 1].map((s) => new THREE.CylinderGeometry(0.014, 0.014, Math.hypot(w / 2, h) + 0.06, 6).rotateZ(s * Math.atan2(w / 2, h)).translate((s * w) / 4, y + h / 2, w * 0.575))), cyl(0.012, 0.42, 0, 2.42, 0, 0.002, 6), box(0.2, 0.27, 0.02, 0, 1.36, 0.215), ...[-0.42, 0.42].map((x) => box(0.02, 0.03, 0.84, x, 1.39, 0))], gold);
  const garland = [0.13, 0.19].map((r, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 8, 20), marigold); o.position.set(0, 1.5 - i * 0.05, 0.25 + i * 0.03); o.scale.y = 1.35; return o; });
  const bottles = merged([-0.3, -0.2, 0.24, 0.34].map((x) => cyl(0.028, 0.16, x, 1.265, 0.4, 0.018, 8)), M({ color: 0xa01010, roughness: 0.1, emissive: 0x400404 })), incense = merged([-0.03, 0, 0.03].map((x) => box(0.012, 0.012, 0.012, x, 1.36, 0.42)), M({ color: 0, emissive: 0xff5a20, emissiveIntensity: 6 }));
  return group(base, roofs, trim, ...garland, bottles, incense);
}

/** Big market umbrella with coloured panels, stools and a folding table. */
export function umbrella(a: number, b: number) {
  const g = new THREE.ConeGeometry(1.45, 0.55, 12, 1, true).toNonIndexed(), col = new Float32Array(g.attributes.position.count * 3), ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (let i = 0; i < col.length / 3; i++) (Math.floor(i / 6) % 2 ? ca : cb).toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const top = new THREE.Mesh(g.translate(0, 2.45, 0), M({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })); top.castShadow = true;
  return group(top, merged([cyl(0.025, 2.7, 0, 1.35, 0)], chrome));
}
export function stools(spots: [number, number, number][], color: number) {
  return merged(spots.flatMap(([x, y, z]) => [new THREE.CylinderGeometry(0.15, 0.2, 0.4, 4, 1, true).rotateY(Math.PI / 4 + x).translate(x, y + 0.2, z), new THREE.CylinderGeometry(0.16, 0.16, 0.03, 4).rotateY(Math.PI / 4 + x).translate(x, y + 0.41, z)]), M({ color, roughness: 0.4, side: THREE.DoubleSide }));
}

/** Gilded chedi seen over the rooftops; ignores fog so it always reads as a landmark. */
export function chedi(h: number) {
  const p = [[0.36, 0], [0.36, 0.04], [0.33, 0.05], [0.33, 0.09], [0.29, 0.1], [0.29, 0.14], [0.25, 0.15], [0.25, 0.18], [0.21, 0.2], [0.2, 0.27], [0.17, 0.35], [0.12, 0.4], [0.08, 0.42], [0.09, 0.43], [0.09, 0.46], [0.06, 0.47], [0.065, 0.5], [0.05, 0.53], [0.055, 0.55], [0.04, 0.6], [0.043, 0.62], [0.03, 0.68], [0.02, 0.8], [0.01, 0.92], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r * h, y * h));
  const m = M({ color: 0xb8862c, roughness: 0.42, metalness: 0.7, emissive: 0x6a430c, emissiveIntensity: 0.55 }).clone(); m.fog = false;
  return new THREE.Mesh(new THREE.LatheGeometry(p, 40), m);
}

/** Stopped elevated train, windows still lit. */
export function train(len: number) {
  const win: G[] = [], shell = prof([[-1.35, 0], [-1.45, 0.4], [-1.4, 2.7], [-1.15, 3.1], [1.15, 3.1], [1.4, 2.7], [1.45, 0.4], [1.35, 0]], len, 0.05); for (let x = -len / 2 + 1; x < len / 2 - 1; x += 1.7) win.push(box(1.25, 0.95, 0.04, x, 1.85, 1.46));
  const wm = M({ color: 0x10181c, emissive: 0xbfd6df, emissiveIntensity: 0.55 });
  return group(merged([shell], M({ color: 0xc9cdd0, roughness: 0.35, metalness: 0.4 }), false), merged(win, wm, false), merged([box(len, 0.16, 0.03, 0, 1.12, 1.47)], M({ color: 0xa31621, roughness: 0.4 }), false), merged([box(len, 0.1, 0.03, 0, 0.95, 1.47)], M({ color: 0x1c2d6b, roughness: 0.4 }), false));
}

/** Little coloured flags strung over the street. */
export function bunting(z: number, x0: number, x1: number, y: number, sag: number) {
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(), pal = [0xd83a3a, 0xf0c53a, 0x3a9a5a, 0x3a6fd0, 0xe87aa8, 0xe8e2d0]; let k = 0;
  for (let x = x0; x < x1 - 0.3; x += 0.42) { const f = (u: number) => y - sag * 4 * ((u - x0) / (x1 - x0)) * (1 - (u - x0) / (x1 - x0)); const dz = (Math.random() - 0.5) * 0.14; pos.push(x, f(x), z, x + 0.3, f(x + 0.3), z, x + 0.15, f(x + 0.15) - 0.36, z + dz); c.set(pal[k++ % 6]); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, M({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
}
