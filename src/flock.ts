// Many copies of one shape: full detail close by, a cut-down outline further off, and shadows only from what the torch can reach.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** The same points, about `keep` of the triangles. Good enough past thirty metres of wet night air. */
export function coarse(g: THREE.BufferGeometry, keep: number) {
  const n = g.index!.count, p = g.attributes.position, xyz = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) xyz.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  const want = Math.max(36, Math.floor((n * keep) / 3) * 3), [idx] = n < 900 ? [new Uint32Array(g.index!.array)] : MeshoptSimplifier.simplifySloppy(new Uint32Array(g.index!.array), xyz, 3, null, want, 0.06); o.setIndex(new THREE.BufferAttribute(idx, 1)); o.boundingSphere = g.boundingSphere; return o;
}
export const ready = MeshoptSimplifier.ready;
/** Only the first `userData.close` copies are drawn into the torch's shadow. */
export function shade(m: THREE.InstancedMesh) { m.onBeforeShadow = () => { m.userData.all = m.count; m.count = Math.min(m.count, m.userData.close ?? 0); }; m.onAfterShadow = () => { m.count = m.userData.all; }; }
