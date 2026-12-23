// First-person arms with a wrist, an elbow and a shoulder. The hand models carry a straight sleeve 52 cm long; the vertex
// shader bends it so that every arm runs from the thing it holds back to a shoulder beside the camera.
import * as THREE from 'three';

const FORE = 0.25, UPPER = 0.27, SLEEVE = 0.52;
/** Which way the sleeve leaves the wrist in each hand model (art/tools/make_hands.py, SPEC arm). */
const AXIS: Record<string, [number, number, number]> = { grip: [0.14, -0.3, 0.94], stock: [0.14, -0.3, 0.94], fist: [0.12, -0.22, 0.96], support: [-0.36, -0.22, 0.87], fore: [-0.6, -0.32, 0.72] };
interface Joint { wrist: THREE.Vector3; axis: THREE.Vector3 }
interface Arm { mesh: THREE.Object3D; left: boolean; /** showing this frame */ seen?: boolean; j: Joint; u: Record<string, THREE.IUniform> }

/** Plain floats in the hand's own space, and where its wrist is. Called once for every loaded hand. */
export function prepare(root: THREE.Object3D, kind: string) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), axis = new THREE.Vector3(...AXIS[kind]).normalize(), v = new THREE.Vector3(), m = new THREE.Matrix4(), n3 = new THREE.Matrix3(); let far = -1e9; const parts: THREE.Mesh[] = []; root.traverse((o) => { if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh); });
  for (const o of parts) {
    m.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m); const g = o.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, i * 3); far = Math.max(far, v.dot(axis)); v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize().toArray(N, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.geometry = g; o.userData.flat = true;
  }
  const c = new THREE.Vector3(); let k = 0; for (const o of parts) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.dot(axis) > far - 0.02) { c.add(v); k++; } } }
  c.divideScalar(k); c.addScaledVector(axis, far - SLEEVE - c.dot(axis)); const flat = new THREE.Group(); for (const o of parts) { const q = new THREE.Mesh(o.geometry, o.material); q.frustumCulled = false; flat.add(q); } flat.userData.joint = { wrist: c, axis } satisfies Joint; return flat;
}

const HEAD = '#include <common>\nuniform vec3 aW, aA, aE; uniform mat3 aF, aU; uniform float aK;';
const NORMAL = `#include <beginnormal_vertex>
float aS = dot(position - aW, aA), aB = smoothstep(-.014, .034, aS), aC = smoothstep(${(FORE - 0.045).toFixed(3)}, ${(FORE + 0.045).toFixed(3)}, aS);
objectNormal = normalize(mix(mix(objectNormal, aF * objectNormal, aB), aU * objectNormal, aC));`;
const PLACE = `#include <begin_vertex>
vec3 aQ = position - aW; vec3 aP = aQ + aA * (max(aS, 0.) * (aK - 1.));
transformed = mix(mix(position, aW + aF * aP, aB), aE + aU * (aP - aA * ${FORE.toFixed(3)} * aK), aC);`;

export class Arms {
  private list: Arm[] = []; private S = new THREE.Vector3(); private d = new THREE.Vector3(); private e = new THREE.Vector3(); private p = new THREE.Vector3(); private q = new THREE.Quaternion(); private m = new THREE.Matrix4();
  /** Forget the hands that hung under this object. */
  drop(root: THREE.Object3D) { this.list = this.list.filter((a) => { let o: THREE.Object3D | null = a.mesh; while (o && o !== root) o = o.parent; return !o; }); }
  add(c: THREE.Object3D, left: boolean) {
    const j = c.userData.joint as Joint, u = { aW: { value: j.wrist }, aA: { value: j.axis }, aE: { value: j.wrist.clone().addScaledVector(j.axis, FORE) }, aF: { value: new THREE.Matrix3() }, aU: { value: new THREE.Matrix3() }, aK: { value: 1 } };
    c.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; const k = (x.material as THREE.MeshStandardMaterial).clone(); k.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', PLACE); }; k.customProgramCacheKey = () => 'arm'; x.material = k; }); this.list.push({ mesh: c, left, j, u });
  }
  /** Bend every arm that shows. Shoulders sit a little below and behind the eyes and swing with the blow. */
  bend(cam: THREE.Object3D, twist = 0) {
    for (const a of this.list) {
      let o: THREE.Object3D | null = a.mesh, on = true; while (o && o !== cam) { on &&= o.visible; o = o.parent; } a.seen = on && !!o; if (!on || !o) continue; a.mesh.updateWorldMatrix(true, false); this.m.copy(a.mesh.matrixWorld).invert(); const s = a.left ? -1 : 1;
      this.S.set(s * (a.left ? 0.17 : 0.21), -0.28, (a.left ? -0.07 : 0.05) - s * twist * 0.2).applyMatrix4(cam.matrixWorld).applyMatrix4(this.m); this.p.set(s * 0.55, -1, 0.15).transformDirection(cam.matrixWorld).transformDirection(this.m);
      const d = this.d.copy(this.S).sub(a.j.wrist), k = 1, l1 = FORE, l2 = UPPER, len = Math.min(d.length(), (FORE + UPPER) * 0.95); d.normalize(); /* an arm is as long as it is: the shoulder comes forward instead */ const x = Math.min(l1, Math.max(-l1, (l1 * l1 - l2 * l2 + len * len) / (2 * len))), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); this.p.addScaledVector(d, -this.p.dot(d)).normalize();
      const f = this.e.copy(d).multiplyScalar(x).addScaledVector(this.p, h); (a.u.aE.value as THREE.Vector3).copy(a.j.wrist).add(f); a.u.aK.value = k; const up = d.multiplyScalar(len).sub(f).normalize(); f.normalize();
      (a.u.aF.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.q.setFromUnitVectors(a.j.axis, f))); (a.u.aU.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.q.setFromUnitVectors(a.j.axis, up)));
    }
  }
}
