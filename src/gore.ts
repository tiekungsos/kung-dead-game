// Blood that lies on things: a painted atlas (art/tools/make_blood.py) lit like any other wet or dried surface.
// Thousands of old stains wait in a list and only those near the camera are drawn; fresh ones go round a small ring.
import * as THREE from 'three';

/** Tiles of the atlas. */
export const POOL = [0, 1, 2, 3], SPRAY = [4, 6, 7], JET = 5, WALL = [8, 8, 9, 5, 6], DRAG = [10, 11], HAND = [12, 13, 14], BOOTS = 15;
interface Stain { m: THREE.Matrix4; x: number; y: number; z: number; tile: number; dry: number }
const NEAR = 420, FRESH = 170, Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

export class Gore {
  private old: Stain[] = []; private far: THREE.InstancedMesh; private ring: THREE.InstancedMesh; private kinds: THREE.InstancedBufferAttribute[] = []; private next = 0; private at = new THREE.Vector3(1e9, 0, 0); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private s = new THREE.Vector3(); private p = new THREE.Vector3(); private b = [new THREE.Vector3(), new THREE.Vector3()]; private mt = new THREE.Matrix4(); private grow: { i: number; m: THREE.Matrix4; t: number }[] = [];
  constructor(scene: THREE.Scene, private high: boolean) {
    const tex = new THREE.TextureLoader().load('tex/blood.webp'); tex.anisotropy = 8; const mat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 1.1 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.blood = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 kind; varying vec2 vU; varying float vDry;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = (vec2(mod(kind.x, 4.), 3. - floor(kind.x / 4.)) + .004 + uv * .992) * .25; vDry = kind.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU; varying float vDry; uniform sampler2D blood; float bT;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 bl = texture2D(blood, vU).rg; bT = bl.r; if (bl.g < .03) discard; diffuseColor.rgb = mix(mix(vec3(.15, .008, .007), vec3(.042, .003, .003), smoothstep(.2, .85, bT)), mix(vec3(.15, .028, .016), vec3(.047, .009, .006), smoothstep(.15, .8, bT)), vDry); diffuseColor.a = bl.g * mix(.97, .86, vDry * (1. - bT));')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.2, .07, bT), mix(.75, .34, bT), vDry);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float hx = dFdx(bT), hy = dFdy(bT); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .012 * (1. - .5 * vDry)); }');
    };
    const make = (n: number) => { const g = new THREE.PlaneGeometry(1, 1), k = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('kind', k); this.kinds.push(k); const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = high; m.layers.set(1); m.renderOrder = 1; scene.add(m); return m; };
    this.far = make(high ? NEAR : 130); this.ring = make(FRESH);
  }
  /** Lie flat on a surface: `turn` spins it; on walls 0 keeps the runs pointing down. */
  private place(p: THREE.Vector3, n: THREE.Vector3, w: number, h: number, turn: number, out: THREE.Matrix4) {
    if (Math.abs(n.y) > 0.6) this.q.setFromUnitVectors(Z, n); else { const [r] = this.b; r.crossVectors(Y, n).normalize(); this.mt.makeBasis(r, this.b[1].crossVectors(n, r), n); this.q.setFromRotationMatrix(this.mt); } this.q.multiply(this.q2.setFromAxisAngle(Z, turn)); return out.compose(this.p.copy(p).addScaledVector(n, 0.012), this.q, this.s.set(w, h, 1));
  }
  /** A stain that has been here for days. */
  add(tile: number, p: THREE.Vector3, n: THREE.Vector3, w: number, turn = 0, dry = 0.8, h = w) { this.old.push({ m: this.place(p, n, w, h, turn, new THREE.Matrix4()), x: p.x, y: p.y, z: p.z, tile, dry }); }
  /** One made just now; pools spread for a few seconds. */
  fresh(tile: number, p: THREE.Vector3, n: THREE.Vector3, w: number, turn = 0, spread = false) { const i = this.next, m = this.place(p, n, w, w, turn, new THREE.Matrix4()); this.next = (i + 1) % FRESH; this.grow = this.grow.filter((g) => g.i !== i); if (spread) this.grow.push({ i, m: m.clone(), t: 0 }); this.ring.setMatrixAt(i, m); this.kinds[1].setXY(i, tile, 0); this.kinds[1].needsUpdate = true; this.ring.count = Math.max(this.ring.count, i + 1); this.ring.instanceMatrix.needsUpdate = true; }
  update(dt: number, eye: THREE.Vector3) {
    for (const g of this.grow) { g.t = Math.min(1, g.t + dt / 6); const k = 0.2 + 0.8 * Math.sqrt(g.t); this.ring.setMatrixAt(g.i, this.mt.copy(g.m).scale(this.s.set(k, k, 1))); this.ring.instanceMatrix.needsUpdate = true; } this.grow = this.grow.filter((g) => g.t < 1);
    if (this.at.distanceTo(eye) < 3) return; this.at.copy(eye); const R = this.high ? 44 : 24, l = this.old.filter((s) => Math.abs(s.x - eye.x) < R && Math.abs(s.z - eye.z) < R && Math.abs(s.y - eye.y) < 9).map((s) => ({ s, d: (s.x - eye.x) ** 2 + (s.z - eye.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, this.far.instanceMatrix.count);
    l.forEach(({ s }, i) => { this.far.setMatrixAt(i, s.m); this.kinds[0].setXY(i, s.tile, s.dry); }); this.far.count = l.length; this.far.instanceMatrix.needsUpdate = this.kinds[0].needsUpdate = true;
  }
  get count() { return this.old.length; }
}
