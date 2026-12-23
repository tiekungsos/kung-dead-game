// Where things can stand, what stops them, and how to get from A to B, for a square kilometre on several levels.
// The map is one-metre cells. Layer 0 is the ground; the others hold decks (walkways, platforms, floors) and stairs.
import * as THREE from 'three';

export const HALF = 500, N = 1000, CURB = 0.5, WATER = 0.36, LAYERS = 7;
export interface Deck { ax: number; az: number; bx: number; bz: number; w: number; ya: number; yb: number; layer: number; len: number; ux: number; uz: number; look: string; /** has its own side walls */ own?: boolean }
export interface Wall { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; kind: 'stone' | 'metal' | 'wood' | 'brick' | 'glass'; on: boolean; /** a wall in pieces: how many rows, which of them are out, and the cells it closed that nothing else had */ rows?: number; gone?: number; opens?: [number, number][]; /** stops people, but the dead still plan their way as if it were not there */ soft?: boolean }
export type Surface = 'stone' | 'metal' | 'wood' | 'brick' | 'glass' | 'water';
const CELL = 10, G = 104, NONE = 65535, DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1], STEPS = [0, 1, -1, N, -N];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Space {
  road = new Uint8Array(N * N); green = new Uint8Array(N * N); solid = new Uint8Array(N * N);
  decks: Deck[] = []; walls: Wall[] = [];
  private id = Array.from({ length: LAYERS }, () => new Uint16Array(N * N)); private hgt = Array.from({ length: LAYERS }, () => new Int16Array(N * N)); private stop = Array.from({ length: LAYERS }, () => new Uint8Array(N * N)); private has = new Uint8Array(N * N);
  private wallAt: number[][] = Array.from({ length: G * G }, () => []); private deckAt: number[][] = Array.from({ length: G * G }, () => []); private stampW!: Uint32Array; private stampD!: Uint32Array; private stamp = 0;

  ground(x: number, z: number) {
    const fx = clamp(x + HALF - 0.5, 0, N - 1.01), fz = clamp(z + HALF - 0.5, 0, N - 1.01), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, R = this.road, o = j * N + i, r = (R[o] * (1 - u) + R[o + 1] * u) * (1 - v) + (R[o + N] * (1 - u) + R[o + N + 1] * u) * v; return CURB * (1 - clamp((r / 255 - 0.36) / 0.28, 0, 1));
  }
  wet(x: number, z: number) { return this.ground(x, z) < WATER - 0.06; }
  height(d: Deck, x: number, z: number) { const t = clamp(((x - d.ax) * d.ux + (z - d.az) * d.uz) / d.len, 0, 1); return d.ya + (d.yb - d.ya) * t; }
  /** Highest thing to stand on that is not above `y` by more than one step. */
  surface(x: number, z: number, y: number, step = 0.6) { let best = this.ground(x, z); const c = this.cell(x, z), m = this.has[c]; if (m) for (let l = 1; l < LAYERS; l++) if (m & (1 << l)) { const h = this.height(this.decks[this.id[l][c] - 1], x, z); if (h <= y + step && h > best) best = h; } return best; }
  /** Lowest deck above a point: something to hang under. */
  over(x: number, z: number, y: number) { let best = 1e9; const c = this.cell(x, z), m = this.has[c]; if (m) for (let l = 1; l < LAYERS; l++) if (m & (1 << l)) { const h = this.height(this.decks[this.id[l][c] - 1], x, z); if (h > y + 1.8 && h < best) best = h; } return best; }
  cell(x: number, z: number) { return clamp(Math.floor(z + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1); }
  layer(x: number, z: number, y: number) { const c = this.cell(x, z), m = this.has[c]; let l = 0, b = this.ground(x, z); if (m) for (let k = 1; k < LAYERS; k++) if (m & (1 << k)) { const h = this.height(this.decks[this.id[k][c] - 1], x, z); if (h <= y + 0.7 && h > b) { b = h; l = k; } } return l; }

  deck(ax: number, az: number, bx: number, bz: number, w: number, ya: number, yb: number, layer: number, look = 'walk') { const len = Math.hypot(bx - ax, bz - az) || 1, d: Deck = { ax, az, bx, bz, w, ya, yb, layer, len, ux: (bx - ax) / len, uz: (bz - az) / len, look }; this.decks.push(d); return d; }
  /** Flat floor with rectangular holes, split into plain strips. */
  slab(x0: number, x1: number, z0: number, z1: number, y: number, layer: number, look: string, holes: [number, number, number, number][] = []) {
    const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b), out: Deck[] = [];
    for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, cut = holes.filter((h) => m > h[0] && m < h[1]).sort((p, q) => p[2] - q[2]); let z = z0; for (const h of [...cut, [0, 0, z1, z1]]) { if (h[2] - z > 0.05) out.push(this.deck(a, (z + h[2]) / 2, b, (z + h[2]) / 2, h[2] - z, y, y, layer, look)); z = h[3]; } } return out;
  }
  wall(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, kind: Wall['kind'] = 'stone', soft = false) { const w: Wall = { x0, z0, x1, z1, y0, y1, kind, on: true, soft }; this.walls.push(w); return w; }
  block(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, kind: Wall['kind'] = 'stone') { return [this.wall(x0, z0, x1, z0, y0, y1, kind), this.wall(x1, z0, x1, z1, y0, y1, kind), this.wall(x1, z1, x0, z1, y0, y1, kind), this.wall(x0, z1, x0, z0, y0, y1, kind)]; }
  /** Box turned by `yaw`. */
  prop(x: number, z: number, hx: number, hz: number, yaw: number, y0: number, y1: number, kind: Wall['kind'] = 'metal') { const c = Math.cos(yaw), s = Math.sin(yaw), p = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); return p.map((q, i) => { const r = p[(i + 1) % 4]; return this.wall(q[0], q[1], r[0], r[1], y0, y1, kind); }); }

  paint() {
    this.decks.forEach((d, n) => {
      const r = d.len / 2 + d.w / 2 + 1, cx = (d.ax + d.bx) / 2, cz = (d.az + d.bz) / 2; for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (Math.abs(x) >= HALF - 1 || Math.abs(z) >= HALF - 1) continue; const px = x + 0.5 - d.ax, pz = z + 0.5 - d.az, t = px * d.ux + pz * d.uz, s = Math.abs(px * -d.uz + pz * d.ux); if (t < -0.45 || t > d.len + 0.45 || s > d.w / 2 + 0.4) continue;
        const c = this.cell(x + 0.5, z + 0.5), h = Math.round(this.height(d, x + 0.5, z + 0.5) * 100), old = this.id[d.layer][c]; if (old && (t < 0 || t > d.len || s > d.w / 2) ) continue; this.id[d.layer][c] = n + 1; this.hgt[d.layer][c] = h; this.has[c] |= 1 << d.layer;
      }
    });
    for (let c = 0; c < N * N; c++) { this.has[c] |= 1; this.hgt[0][c] = Math.round(this.ground((c % N) - HALF + 0.5, Math.floor(c / N) - HALF + 0.5) * 100); if (this.solid[c] > 90) this.stop[0][c] = 1; }
    // no walking where a stair or floor leaves less than head height
    for (let c = 0; c < N * N; c++) if (this.has[c] !== 1) for (let l = 0; l < LAYERS; l++) if (this.has[c] & (1 << l)) for (let e = 1; e < LAYERS; e++) if (e !== l && this.has[c] & (1 << e)) { const gap = this.hgt[e][c] - this.hgt[l][c]; if (gap > 45 && gap < 190) this.stop[l][c] = 1; }
    this.decks.forEach((d, i) => { const r = Math.hypot(d.len, d.w) / 2, x = (d.ax + d.bx) / 2, z = (d.az + d.bz) / 2; for (let a = this.g(z - r); a <= this.g(z + r); a++) for (let b = this.g(x - r); b <= this.g(x + r); b++) this.deckAt[a * G + b].push(i); }); this.stampD = new Uint32Array(this.decks.length);
  }
  /** Mouths of stairs: centre, direction of travel, half width, height. Rails always leave these open. */
  gates: { x: number; z: number; ux: number; uz: number; h: number; y: number }[] = [];
  /** Decks get a guard rail wherever stepping off the edge would be a fall. */
  rails(draw: (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, d: Deck) => void) {
    const near = (x: number, z: number, y: number) => Math.abs(this.surface(x, z, y + 0.1) - y) < 0.75;
    for (const d of this.decks) {
      if (d.look === 'plaza' || d.own) continue;
      const nx = -d.uz, nz = d.ux, h = d.w / 2, side = (x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, flank = false) => {
        const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L * 2)), at = (k: number) => [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]; let from = -1;
        for (let k = 0; k <= n; k++) { let open = true; if (k < n) { const [mx, mz] = at(k + 0.5), y = this.height(d, mx - ox * 0.1, mz - oz * 0.1); open = (!(flank && d.ya !== d.yb) && near(mx + ox * 1.12, mz + oz * 1.12, y) && near(mx + ox * 0.55, mz + oz * 0.55, y)) || this.gates.some((g) => Math.abs(g.y - y) < 0.9 && Math.abs((mx - g.x) * g.ux + (mz - g.z) * g.uz) < 1.1 && Math.abs((mz - g.z) * g.ux - (mx - g.x) * g.uz) < g.h - 0.05); } if (!open && from < 0) from = k; if ((open || k - from >= (d.ya === d.yb ? 28 : 3)) && from >= 0) { const [a, b] = at(from), [e, f] = at(k), ya = this.height(d, a, b), yb = this.height(d, e, f); this.wall(a, b, e, f, Math.min(ya, yb) - 0.35, Math.max(ya, yb) + (d.look === 'platform' ? 1.5 : 1.12), 'metal', d.look === 'platform' /* nothing to walk on beyond it, and the aisles are narrow */ || (flank && d.ya !== d.yb && d.w < 3)); if (flank && d.ya !== d.yb && d.w < 3) this.wall(a + ox * 0.45, b + oz * 0.45, e + ox * 0.45, f + oz * 0.45, Math.min(ya, yb) - 0.35, Math.max(ya, yb) + 1.12, 'metal').on = false; /* for planning only: keeps paths from crossing the side of a stair too narrow to mark its own edges */ draw(a, b, e, f, ya, yb, d); from = open ? -1 : k; } }
      };
      side(d.ax + nx * h, d.az + nz * h, d.bx + nx * h, d.bz + nz * h, nx, nz, true); side(d.ax - nx * h, d.az - nz * h, d.bx - nx * h, d.bz - nz * h, -nx, -nz, true); side(d.ax + nx * h, d.az + nz * h, d.ax - nx * h, d.az - nz * h, -d.ux, -d.uz); side(d.bx + nx * h, d.bz + nz * h, d.bx - nx * h, d.bz - nz * h, d.ux, d.uz);
    }
  }
  private g(v: number) { return clamp(Math.floor((v + HALF + 20) / CELL), 0, G - 1); }
  /** Index walls for lookup and mark the cells they close. Call again after adding more. */
  private sealed = 0;
  seal() {
    for (let i = this.sealed; i < this.walls.length; i++) { const w = this.walls[i];
      const L = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), n = Math.max(1, Math.ceil(L / 3)); let last = -1; for (let k = 0; k <= n; k++) { const c = this.g(w.z0 + ((w.z1 - w.z0) * k) / n) * G + this.g(w.x0 + ((w.x1 - w.x0) * k) / n); if (c !== last && !this.wallAt[c].includes(i)) this.wallAt[c].push(i); last = c; }
      const m = Math.max(1, Math.ceil(L / 0.45)); if (!w.soft) for (let k = 0; k <= m; k++) { const x = w.x0 + ((w.x1 - w.x0) * k) / m, z = w.z0 + ((w.z1 - w.z0) * k) / m; for (const [ox, oz] of [[0, 0], [0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33], [0.24, 0.24], [-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24]]) { const c = this.cell(x + ox, z + oz), b = this.has[c]; for (let l = 0; l < LAYERS; l++) if (b & (1 << l)) { const y = this.hgt[l][c] / 100; if (w.y1 > y + 0.48 && w.y0 < y + 1.4) { if (w.opens && !this.stop[l][c]) w.opens.push([l, c]); this.stop[l][c] = 1; this.shutBy(w, l, c); } } } }
      if (w.soft) this.fence(w);
    } this.sealed = this.walls.length; if (!this.stampW || this.stampW.length < this.walls.length) this.stampW = new Uint32Array(this.walls.length + 6000);
  }

  /** A breakable wall shares cells with its neighbours: a cell opens when the last one that closed it is gone. */
  private closers = new Map<number, number>();
  private shutBy(w: Wall, l: number, c: number) { if (!w.opens) return; const k = c * LAYERS + l; if (!w.opens.some((q) => q[0] === l && q[1] === c)) { if (!this.closers.has(k)) return; w.opens.push([l, c]); } const own = (w as Wall & { own?: Set<number> }); (own.own ??= new Set()); if (own.own.has(k)) return; own.own.add(k); this.closers.set(k, (this.closers.get(k) ?? 0) + 1); }
  unwall(w: Wall) { if (!w.on) return; w.on = false; for (const [l, c] of w.opens ?? []) { const k = c * LAYERS + l, n = (this.closers.get(k) ?? 1) - 1; this.closers.set(k, n); if (n <= 0) this.stop[l][c] = 0; } }
  rewall(w: Wall) { if (w.on) return; w.on = true; for (const [l, c] of w.opens ?? []) { const k = c * LAYERS + l; this.closers.set(k, (this.closers.get(k) ?? 0) + 1); this.stop[l][c] = 1; } }

  /** Is this a place people get to? */ known(x: number, z: number, y: number) { return this.reachable(x, z, y); }
  /** Something has been taken away here: let the dead walk where nothing stands any more. Gives back a way to undo it. */
  reopen(x: number, z: number, r: number, y: number) {
    const was: [number, number][] = []; for (let Z = Math.floor(z - r); Z <= z + r; Z++) for (let X = Math.floor(x - r); X <= x + r; X++) { const c = this.cell(X + 0.5, Z + 0.5), b = this.has[c]; for (let l = 0; l < LAYERS; l++) { if (!(b & (1 << l)) || !this.stop[l][c] || (this.closers.get(c * LAYERS + l) ?? 0) > 0) continue; const h = this.hgt[l][c] / 100; if (Math.abs(h - y) > 0.9) continue; let shut = false; for (const w of this.around(X + 0.5, Z + 0.5, 1)) { if (!w.on || w.soft || w.y1 <= h + 0.48 || w.y0 >= h + 1.4) continue; const dx = w.x1 - w.x0, dz = w.z1 - w.z0, t = clamp(((X + 0.5 - w.x0) * dx + (Z + 0.5 - w.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(X + 0.5 - w.x0 - dx * t, Z + 0.5 - w.z0 - dz * t) < 0.42) { shut = true; break; } } if (!shut) { this.stop[l][c] = 0; was.push([l, c]); } } } return () => { for (const [l, c] of was) this.stop[l][c] = 1; };
  }

  /** Walls listed around a point; some may come twice. */
  *around(x: number, z: number, r: number) { for (let a = this.g(z - r); a <= this.g(z + r); a++) for (let b = this.g(x - r); b <= this.g(x + r); b++) for (const i of this.wallAt[a * G + b]) yield this.walls[i]; }

  /** Push a standing circle out of walls at its own height. */
  collide(p: THREE.Vector3, r: number) {
    const lo = p.y + 0.5, hi = p.y + 1.5;
    for (let pass = 0; pass < 2; pass++) { let moved = false; const a0 = this.g(p.z - r), a1 = this.g(p.z + r), b0 = this.g(p.x - r), b1 = this.g(p.x + r); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const i of this.wallAt[a * G + b]) {
      const w = this.walls[i]; if (!w.on || w.y1 < lo || w.y0 > hi) continue; const dx = w.x1 - w.x0, dz = w.z1 - w.z0, t = clamp(((p.x - w.x0) * dx + (p.z - w.z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), ox = p.x - w.x0 - dx * t, oz = p.z - w.z0 - dz * t, d2 = ox * ox + oz * oz; if (d2 >= r * r) continue; const d = Math.sqrt(d2); if (d > 1e-4) { p.x += (ox / d) * (r - d); p.z += (oz / d) * (r - d); } else { const l = Math.hypot(dx, dz) || 1; p.x -= (dz / l) * r; p.z += (dx / l) * r; } moved = true;
    } if (!moved) break; }
    p.x = clamp(p.x, 4 - HALF, HALF - 4); p.z = clamp(p.z, 4 - HALF, HALF - 4);
  }

  /** The wall the last ray ended on, if it was one. */ hitWall: Wall | null = null; hitNormal = new THREE.Vector3(0, 1, 0); hitKind: Surface = 'stone';
  /** Distance to the first solid thing along a ray. */
  trace(ray: THREE.Ray, far: number) {
    const o = ray.origin, d = ray.direction, st = ++this.stamp; let best = far; this.hitWall = null;
    if (d.y < -1e-5) { const a = (CURB - o.y) / d.y; if (a > 0 && a < best && this.ground(o.x + d.x * a, o.z + d.z * a) > CURB * 0.6) { best = a; this.hitNormal.set(0, 1, 0); this.hitKind = 'stone'; } else { const b = (WATER - o.y) / d.y; if (b > 0 && b < best) { best = b; this.hitNormal.set(0, 1, 0); this.hitKind = 'water'; } } }
    const step = 4; let last = -1; for (let s = 0; s <= best + step; s += step) {
      const a = this.g(o.z + d.z * s), b = this.g(o.x + d.x * s), c = a * G + b; if (c === last) continue; last = c;
      for (let q = Math.max(0, a - 1); q <= Math.min(G - 1, a + 1); q++) for (let e = Math.max(0, b - 1); e <= Math.min(G - 1, b + 1); e++) {
        const cc = q * G + e; if ((q !== a || e !== b) && !this.touch(o, d, s, q, e)) continue;
        for (const i of this.wallAt[cc]) { if (this.stampW[i] === st) continue; this.stampW[i] = st; const w = this.walls[i]; if (!w.on && !w.rows) continue; const dx = w.x1 - w.x0, dz = w.z1 - w.z0, den = d.x * dz - d.z * dx; if (Math.abs(den) < 1e-7) continue; const t = ((w.x0 - o.x) * dz - (w.z0 - o.z) * dx) / den, u = ((w.x0 - o.x) * d.z - (w.z0 - o.z) * d.x) / den; if (t <= 1e-3 || t >= best || u < 0 || u > 1) continue; const y = o.y + d.y * t; if (y < w.y0 || y > w.y1 || (w.gone && (w.gone >> Math.floor(((y - w.y0 - 0.05) / (w.y1 - w.y0 - 0.05)) * w.rows!)) & 1)) continue; best = t; const l = Math.hypot(dx, dz), f = den > 0 ? 1 : -1; this.hitNormal.set((-dz / l) * f, 0, (dx / l) * f); this.hitKind = w.kind; this.hitWall = w; }
        for (const i of this.deckAt[cc]) { if (this.stampD[i] === st) continue; this.stampD[i] = st; const k = this.decks[i], m = (k.yb - k.ya) / k.len, den = d.y - m * (d.x * k.ux + d.z * k.uz); if (Math.abs(den) < 1e-6) continue; const t = (k.ya + m * ((o.x - k.ax) * k.ux + (o.z - k.az) * k.uz) - o.y) / den; if (t <= 1e-3 || t >= best) continue; const px = o.x + d.x * t - k.ax, pz = o.z + d.z * t - k.az, al = px * k.ux + pz * k.uz; if (al < 0 || al > k.len || Math.abs(px * -k.uz + pz * k.ux) > k.w / 2) continue; best = t; this.hitNormal.set(0, den < 0 ? 1 : -1, 0); this.hitKind = 'stone'; this.hitWall = null; }
      }
    } return best;
  }
  private touch(o: THREE.Vector3, d: THREE.Vector3, s: number, q: number, e: number) { const x = o.x + d.x * s, z = o.z + d.z * s, x0 = e * CELL - HALF - 20, z0 = q * CELL - HALF - 20; return x > x0 - 4 && x < x0 + CELL + 4 && z > z0 - 4 && z < z0 + CELL + 4; }

  // ---------- finding the way ----------
  private R = 72; private W = 145; private near: Uint16Array = new Uint16Array(145 * 145 * LAYERS); private queue = new Int32Array(N * N * 2); private ox = 0; private oz = 0; private order: Int32Array = new Int32Array(145 * 145 * LAYERS); private reached = 0; // cells in the order the search met them, nearest first
  free(l: number, c: number) { return (this.has[c] & (1 << l)) !== 0 && !this.stop[l][c]; }
  /** One set of distances per survivor: the dead near each of them follow their own. `use` picks whose the next calls mean. */
  private fields: { near: Uint16Array; order: Int32Array; ox: number; oz: number; reached: number }[] = []; private field = 0;
  use(k: number) { if (k === this.field) return; this.fields[this.field] = { near: this.near, order: this.order, ox: this.ox, oz: this.oz, reached: this.reached }; const f = (this.fields[k] ??= { near: new Uint16Array(145 * 145 * LAYERS).fill(NONE), order: new Int32Array(145 * 145 * LAYERS), ox: 0, oz: 0, reached: 0 }); this.near = f.near; this.order = f.order; this.ox = f.ox; this.oz = f.oz; this.reached = f.reached; this.field = k; }
  /** Walking distance to the player from every reachable cell around, on every level, at once. */
  chase(x: number, y: number, z: number) {
    const Q = this.queue, ox = Math.floor(x + HALF) - this.R, oz = Math.floor(z + HALF) - this.R; this.ox = ox; this.oz = oz; this.flow.a = 0; this.flow.b = this.seed(this.near, Q, x, y, z); this.spread(this.near, Q, ox, oz, this.flow, 1e9); this.reached = this.flow.b; this.order.set(Q.subarray(0, this.flow.b));
  }
  private flow = { a: 0, b: 0 };
  /** The same a little every frame, into a spare copy that takes over when it is ready: nobody notices a tenth of a second, everybody notices a late frame. */
  private spare: Uint16Array = new Uint16Array(145 * 145 * LAYERS); private jobQ = new Int32Array(145 * 145 * LAYERS); private job: { field: number; ox: number; oz: number; f: { a: number; b: number } } | null = null;
  chaseSoon(field: number, x: number, y: number, z: number) {
    const was = this.field; this.use(field); const far = !this.reached || Math.abs(this.ox + this.R - (x + HALF)) > 9 || Math.abs(this.oz + this.R - (z + HALF)) > 9; if (far) { if (this.job?.field === field) this.job = null; this.chase(x, y, z); } this.use(was); if (far || this.job) return;
    this.job = { field, ox: Math.floor(x + HALF) - this.R, oz: Math.floor(z + HALF) - this.R, f: { a: 0, b: this.seed(this.spare, this.jobQ, x, y, z) } };
  }
  get busy() { return this.job !== null; }
  chaseStep(cells = 3500) {
    const J = this.job; if (!J || !this.spread(this.spare, this.jobQ, J.ox, J.oz, J.f, cells)) return; this.job = null; const was = this.field; this.use(J.field); const old = this.near; this.near = this.spare; this.spare = old; this.ox = J.ox; this.oz = J.oz; this.reached = J.f.b; this.order.set(this.jobQ.subarray(0, J.f.b)); this.use(was);
  }
  private seed(near: Uint16Array, Q: Int32Array, x: number, y: number, z: number) {
    const { W, R } = this, l0 = this.layer(x, z, y), c0 = this.cell(x, z), h0 = this.hgt[l0][c0]; let b = 0; near.fill(NONE);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = c0 + j * N + i; if (!i && !j || (this.free(l0, c) && Math.abs(this.hgt[l0][c] - h0) < 78 && !(this.cut[l0][c0] & ((i > 0 ? 1 : i < 0 ? 2 : 0) | (j > 0 ? 4 : j < 0 ? 8 : 0))))) { const k = (l0 * W + R + j) * W + R + i; if (near[k] === NONE) { near[k] = 0; Q[b++] = k; } } } return b;
  }
  /** Carry the search on by some cells; true when it is finished. */
  private spread(near: Uint16Array, Q: Int32Array, ox: number, oz: number, f: { a: number; b: number }, cells: number) {
    const W = this.W, WW = W * W, { hgt, has, stop } = this; let { a, b } = f; const end = a + cells; // asked in the order of what is cheapest: most neighbours have been reached already and need no look at the map
    while (a < b && a < end) { const k = Q[a++], d = near[k] + 1, l = (k / WW) | 0, r = k - l * WW, j = (r / W) | 0, i = r - j * W, c = (oz + j) * N + ox + i, h = hgt[l][c]; for (let q = -1; q < 4; q++) { const ni = q < 0 ? i : i + DX[q], nj = q < 0 ? j : j + DZ[q]; if (ni < 0 || nj < 0 || ni >= W || nj >= W) continue; const X = ox + ni, Z = oz + nj; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const n = Z * N + X; let m = has[n]; for (let e = 0, t = nj * W + ni; m; e++, m >>= 1, t += WW) if (m & 1 && near[t] === NONE && !stop[e][n]) { const g = hgt[e][n] - h; if (g < 78 && g > -78 && !this.shut(l, c, e, n)) { near[t] = q < 0 ? d - 1 : d; Q[b++] = t; } } } }
    f.a = a; f.b = b; return a >= b;
  }
  /** Sides of a cell that a rail closes without filling the cell: 1 east, 2 west, 4 south, 8 north. */
  private cut = Array.from({ length: LAYERS }, () => new Uint8Array(N * N));
  private shut(l: number, c: number, e: number, n: number) { const o = n - c, a = o === 1 ? 1 : o === -1 ? 2 : o === N ? 4 : o === -N ? 8 : 0; return a !== 0 && ((this.cut[l][c] & a) !== 0 || (this.cut[e][n] & (a === 1 ? 2 : a === 2 ? 1 : a === 4 ? 8 : 4)) !== 0); }
  private fence(w: { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }) {
    const dx = w.x1 - w.x0, dz = w.z1 - w.z0, a0 = Math.floor(Math.min(w.x0, w.x1)) - 1, a1 = Math.floor(Math.max(w.x0, w.x1)) + 1, b0 = Math.floor(Math.min(w.z0, w.z1)) - 1, b1 = Math.floor(Math.max(w.z0, w.z1)) + 1, hit = (px: number, pz: number, ex: number, ez: number) => { const den = ex * dz - ez * dx; if (Math.abs(den) < 1e-9) return false; const t = ((w.x0 - px) * dz - (w.z0 - pz) * dx) / den, u = ((w.x0 - px) * ez - (w.z0 - pz) * ex) / den; return t >= 0 && t <= 1 && u >= -0.04 && u <= 1.04; };
    for (let z = b0; z <= b1; z++) for (let x = a0; x <= a1; x++) { const c = this.cell(x + 0.5, z + 0.5), m = this.has[c]; let v = 0; if (hit(x + 0.5, z + 0.5, 1, 0)) v |= 1; if (hit(x + 0.5, z + 0.5, -1, 0)) v |= 2; if (hit(x + 0.5, z + 0.5, 0, 1)) v |= 4; if (hit(x + 0.5, z + 0.5, 0, -1)) v |= 8; if (v) for (let l = 0; l < LAYERS; l++) if (m & (1 << l)) { const y = this.hgt[l][c] / 100; if (w.y1 > y + 0.48 && w.y0 < y + 1.4) this.cut[l][c] |= v; } }
  }
  private look(l: number, i: number, j: number) { return i < 0 || j < 0 || i >= this.W || j >= this.W ? NONE : this.near[(l * this.W + j) * this.W + i]; }
  /** Next point to walk towards from (x, y, z); `out.y` is the steps left, or -1 when there is no way. */
  toward(x: number, y: number, z: number, out: THREE.Vector3) {
    let l = this.layer(x, z, y), i = Math.floor(x + HALF) - this.ox, j = Math.floor(z + HALF) - this.oz, best = this.look(l, i, j); if (best === NONE) { let f = NONE; for (let q = 0; q < 24 && (q % 8 || f === NONE); /* nearest ring first: what is further may lie behind the thing in the way */ q++) { const a = (q % 8) * 0.7854, r = 1 + Math.floor(q / 8), X = i + Math.round(Math.cos(a) * r), Z = j + Math.round(Math.sin(a) * r), v = this.look(l, X, Z); if (v < f) { f = v; out.set(X + this.ox - HALF + 0.5, v, Z + this.oz - HALF + 0.5); } } if (f === NONE) out.y = -1; return out; } const from = best;
    for (let s = 0; s < 3; s++) { let bi = i, bj = j, bl = l, b = best; for (let q = 0; q < 4; q++) for (let e = 0; e < LAYERS; e++) { const v = this.look(e, i + DX[q], j + DZ[q]); if (v < b && this.linked(l, i, j, e, i + DX[q], j + DZ[q])) { b = v; bi = i + DX[q]; bj = j + DZ[q]; bl = e; } } if (b === best) break; const turn = s > 0 && bl !== l; if (s > 0 && !this.open(l, x, z, bi + this.ox - HALF + 0.5, bj + this.oz - HALF + 0.5)) break; i = bi; j = bj; l = bl; best = b; if (turn) break; }
    return out.set(i + this.ox - HALF + 0.5, from, j + this.oz - HALF + 0.5);
  }
  /** Nothing in the way on this level along a straight line. */
  open(l: number, x: number, z: number, tx: number, tz: number) { const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.4); let was = this.cell(x, z); for (let k = 1; k <= n; k++) { const c = this.cell(x + ((tx - x) * k) / n, z + ((tz - z) * k) / n); if (k < n && !this.free(l, c)) return false; if (c !== was) { const o = c - was; if (Math.abs(o) === 1 || Math.abs(o) === N) { if (this.shut(l, was, l, c)) return false; } else if (this.cut[l][was] || this.cut[l][c]) return false; was = c; } } return true; }
  private linked(l: number, i: number, j: number, e: number, X: number, Z: number) { const a = (this.oz + j) * N + this.ox + i, b = (this.oz + Z) * N + this.ox + X; return Math.abs(this.hgt[l][a] - this.hgt[e][b]) < 78 && !this.shut(l, a, e, b); }
  /** A random place the horde can come from, `lo`-`hi` steps away. */
  spot(lo: number, hi: number, out: THREE.Vector3) {
    const { W, near } = this, at = (d: number) => { let a = 0, b = this.reached; while (a < b) { const m = (a + b) >> 1; if (near[this.order[m]] < d) a = m + 1; else b = m; } return a; }, a = at(lo), b = at(hi); if (b <= a) return null;
    const k = this.order[a + Math.floor(Math.random() * (b - a))], i = k % W, j = Math.floor(k / W) % W, l = Math.floor(k / (W * W)), c = (this.oz + j) * N + this.ox + i; return out.set(this.ox + i - HALF + 0.5, this.hgt[l][c] / 100, this.oz + j - HALF + 0.5);
  }

  /** Distances to one goal over the whole district, for the guide arrow. */
  private goal: Uint16Array[] | null = null; private goalAt = ''; private wide = { a: 0, b: 0 };
  aim(x: number, y: number, z: number) {
    const key = `${x},${y},${z}`; if (key === this.goalAt) return; this.goalAt = key; this.soon = null; const F = (this.goal ??= this.sheet()); this.back ??= this.sheet(); this.wideQ ??= new Int32Array(this.queue.length); for (const f of F) f.fill(NONE); this.wide.a = 0; this.wide.b = this.sow(F, this.queue, x, y, z); this.grow(F, this.queue, this.wide, 1e9);
  }
  /** The same, spread over the coming frames. True when the arrows can be trusted; call it every frame. */
  private soon: { key: string; F: Uint16Array[]; clean: number; f: { a: number; b: number }; x: number; y: number; z: number } | null = null; private back: Uint16Array[] | null = null; private wideQ: Int32Array | null = null;
  aimSoon(x: number, y: number, z: number, cells = 9000): boolean {
    const key = `${x},${y},${z}`; if (key === this.goalAt) return true; if (this.soon?.key !== key) this.soon = { key, F: (this.back ??= this.sheet()), clean: 0, f: { a: 0, b: 0 }, x, y, z };
    const J = this.soon!, Q = (this.wideQ ??= new Int32Array(this.queue.length)); if (J.clean < LAYERS) { J.F[J.clean++].fill(NONE); if (J.clean === LAYERS) J.f.b = this.sow(J.F, Q, x, y, z); return false; }
    if (!this.grow(J.F, Q, J.f, cells)) return false; this.back = this.goal; this.goal = J.F; this.goalAt = key; this.soon = null; return true;
  }
  private sheet() { return Array.from({ length: LAYERS }, () => new Uint16Array(N * N)); }
  private sow(F: Uint16Array[], Q: Int32Array, x: number, y: number, z: number) { let b = 0; const s = this.cell(x, z), l0 = this.layer(x, z, y); for (const o of [0, 1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N]) { if (o && (!this.free(l0, s + o) || Math.abs(this.hgt[l0][s + o] - this.hgt[l0][s]) > 78 || this.shut(l0, s, l0, s + o))) continue; F[l0][s + o] = 0; Q[b++] = l0 * N * N + s + o; } return b; }
  private grow(F: Uint16Array[], Q: Int32Array, f: { a: number; b: number }, cells: number) {
    let { a, b } = f; const end = a + cells; while (a < b && a < end) { const k = Q[a++], c = k % (N * N), l = Math.floor(k / (N * N)), d = F[l][c] + 1, h = this.hgt[l][c], X = c % N, Z = Math.floor(c / N); if (X < 1 || Z < 1 || X > N - 2 || Z > N - 2 || b > Q.length - 40) continue; for (let q = 0; q < 5; q++) { const o = STEPS[q], n = c + o, m = this.has[n]; if (m === 1) { if (F[0][n] === NONE && !this.stop[0][n] && Math.abs(this.hgt[0][n] - h) < 78) { F[0][n] = d; Q[b++] = n; } } else for (let e = 0; e < LAYERS; e++) if (m & (1 << e) && F[e][n] === NONE && !this.stop[e][n] && Math.abs(this.hgt[e][n] - h) < 78 && !this.shut(l, c, e, n)) { F[e][n] = o ? d : d - 1; Q[b++] = e * N * N + n; } } }
    f.a = a; f.b = b; return a >= b;
  }
  /** Can this spot be walked to from the last goal? */
  reachable(x: number, z: number, y: number) { const F = this.goal, l = this.layer(x, z, y), c = this.cell(x, z); return !!F && F[l][c] !== NONE; }
  private probe = new THREE.Ray();
  /** Path from a point to the goal, as points one metre apart. */
  route(x: number, y: number, z: number, n: number) {
    const F = this.goal, out: THREE.Vector3[] = []; if (!F) return { path: out, left: 0 }; let l = this.layer(x, z, y), c = this.cell(x, z), d = F[l][c]; if (d === NONE) { // squeezed against a rail or on the lip of a stair: the nearest open cell that no wall cuts off
      let best = 1e9, bc = c, bl = l; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const k = c + j * N + i, gap = Math.hypot(i, j); if (gap > 4.2) continue; for (let e = 0; e < LAYERS; e++) { const v = F[e][k]; if (v === undefined || v === NONE || Math.abs(this.hgt[e][k] / 100 - y) > 0.9 + gap * 0.5 || v + gap * 3 >= best) continue; const tx = (k % N) - HALF + 0.5, tz = Math.floor(k / N) - HALF + 0.5, len = Math.hypot(tx - x, tz - z) || 1; this.probe.origin.set(x, y + 0.7, z); this.probe.direction.set((tx - x) / len, (this.hgt[e][k] / 100 - y) / len, (tz - z) / len).normalize(); if (this.trace(this.probe, len) < len - 0.05) continue; best = v + gap * 3; bc = k; bl = e; d = v; } }
      if (d !== NONE) { c = bc; l = bl; out.push(new THREE.Vector3((c % N) - HALF + 0.5, this.hgt[l][c] / 100, Math.floor(c / N) - HALF + 0.5)); } } const left = d === NONE ? -1 : d;
    let dir = 0; for (let s = 0; s < n && d > 0 && d !== NONE; s++) { let bc = c, bl = l, b = d; for (let q = 0; q < 5; q++) { const o = q === 4 ? 0 : [1, N, -1, -N][(q + dir) % 4], k = c + o; for (let e = 0; e < LAYERS; e++) if (F[e][k] < b && Math.abs(this.hgt[e][k] - this.hgt[l][c]) < 78 && !this.shut(l, c, e, k)) { b = F[e][k]; bc = k; bl = e; if (q < 4) dir = (q + dir) % 4; } } if (b === d) break; c = bc; l = bl; d = b; out.push(new THREE.Vector3((c % N) - HALF + 0.5, this.hgt[l][c] / 100, Math.floor(c / N) - HALF + 0.5)); } return { path: out, left };
  }
}
