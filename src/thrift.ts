// Light is worked out for every dot from every lamp, even for lamps that do not reach it and for the side that is turned away. The sum is
// nothing in those cases, so asking first saves the whole of the work and changes not one dot. Called before anything is compiled.
import * as THREE from 'three';
// (A material with the define PLAIN3 is worked out the old way: that is how public/bench.js compares the two on one and the same picture.)
const ASK = `
#ifdef PLAIN3
#define ASKED( l ) true
#elif defined( USE_CLEARCOAT )
#define ASKED( l ) ( l.visible && ( dot( geometryNormal, l.direction ) > 0.0 || dot( geometryClearcoatNormal, l.direction ) > 0.0 ) )
#else
#define ASKED( l ) ( l.visible && dot( geometryNormal, l.direction ) > 0.0 )
#endif
`;
export function thrift() {
  const C = THREE.ShaderChunk, call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', from = C.lights_fragment_begin; if (from.includes('ASKED')) return;
  const cut = from.indexOf('#if ( NUM_SUN_LIGHTS > 0 ) && defined'), end = cut > 0 ? cut : from.length; let a = from.slice(0, end); // lamps and torches only: sun and moon reach everywhere
  a = a.split(call).join('if ( ASKED( directLight ) ) { ' + call + ' }').replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/, 'if ( directLight.visible && receiveShadow && ASKED( directLight ) ) directLight.color *= $1;');
  if (!a.includes('ASKED') || !a.includes('&& ASKED')) console.warn('three.js changed: lamps are not asked');
  C.lights_fragment_begin = ASK + a + from.slice(end);
}

type Kept = THREE.Object3D & { /** place, turn and size (or the ready matrix) as they were last time */ was3?: Float64Array; /** the state of the parent this was worked out from, and its own */ from3?: number; at3?: number };
let count = 0;
/** Where a thing stands in the world is worked out again only when it or what it hangs on has moved: nearly all of a city stands still. What is hidden is
    left alone altogether and finds out in the frame it is shown again. Also: the browser's own hypot makes rubbish on every call, and is called thousands of times a second. */
export function rest() {
  Math.hypot = function (a = 0, b = 0, c = 0, ...more: number[]) { let s = a * a + b * b + c * c; for (const m of more) s += m * m; return Math.sqrt(s); };
  THREE.Object3D.prototype.updateMatrixWorld = function (this: Kept, force?: boolean) {
    const w = (this.was3 ??= new Float64Array(16).fill(NaN));
    if (this.matrixAutoUpdate) { const p = this.position, q = this.quaternion, s = this.scale; if (w[0] !== p.x || w[1] !== p.y || w[2] !== p.z || w[3] !== q.x || w[4] !== q.y || w[5] !== q.z || w[6] !== q.w || w[7] !== s.x || w[8] !== s.y || w[9] !== s.z) { w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q.x; w[4] = q.y; w[5] = q.z; w[6] = q.w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[10] = NaN; this.updateMatrix(); } }
    else { const e = this.matrix.elements; for (let i = 15; i >= 0; i--) if (w[i] !== e[i]) { w.set(e); this.matrixWorldNeedsUpdate = true; break; } }
    const up = this.parent ? (this.parent as Kept).at3 ?? 0 : -1;
    if (this.matrixWorldNeedsUpdate || force || this.from3 !== up) { if (this.matrixWorldAutoUpdate) { if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); } this.matrixWorldNeedsUpdate = false; this.from3 = up; this.at3 = ++count; }
    const l = this.children; for (let i = 0; i < l.length; i++) { const c = l[i]; if (c.visible || !c.matrixAutoUpdate) c.updateMatrixWorld(false); }
  };
  const at = THREE.Object3D.prototype.updateWorldMatrix; THREE.Object3D.prototype.updateWorldMatrix = function (this: Kept, ...a) { this.from3 = -2; return at.apply(this, a); }; // asked for in between, perhaps for a moment only: worked out anew the next time
}

/** Building a shader takes a third of a second and there are a hundred: one after another that is most of a minute on a first visit. The card can build many at once,
    but only when all are asked for before the first is needed. So: everything in the scene and every finishing step first, then wait for the lot. */
export async function build(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null, steps: [THREE.Material, boolean][]) {
  r.debug.checkShaderErrors = false; const was = r.getRenderTarget(), box = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sets = [true, false].map((off) => { const s = new THREE.Scene(); for (const [m, o] of steps) if (o === off) s.add(new THREE.Mesh(box, m)); return s; }), all: Promise<unknown>[] = [];
  const ask = (s: THREE.Scene, c: THREE.Camera, t: THREE.WebGLRenderTarget | null) => { if (!s.children.length) return; r.setRenderTarget(t); all.push(r.compileAsync(s, c)); };
  ask(scene, camera, target); ask(sets[0], flat, target); ask(sets[1], flat, null); r.setRenderTarget(was);
  await Promise.race([Promise.all(all).catch(() => {}), new Promise((ok) => setTimeout(ok, 60000))]); box.dispose();
}
