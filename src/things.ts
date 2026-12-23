// Thai street things with their own pictures (art/tools/make_things.py): tuk-tuks, taxis, motorbikes, songthaews, buses, vendors'
// pickups, food carts and spirit houses. Every kind is two instanced shapes, close and distant; paint can differ from copy to copy.
import * as THREE from 'three';
import { loadGlb } from './load';
import { shade } from './flock';

export type Thing = 'tuktuk' | 'taxi' | 'bike' | 'songthaew' | 'bus' | 'pickup' | 'cart' | 'shrine';
export const ALL: Thing[] = ['tuktuk', 'taxi', 'bike', 'songthaew', 'bus', 'pickup', 'cart', 'shrine'];
/** The paint that may be exchanged: main colour, second colour (as in the pictures), linear RGB directions. */
const PAINT: Partial<Record<Thing, [number, number]>> = { taxi: [0x0c5a34, 0xf2b91c], tuktuk: [0x1c4f9c, 0xf2b91c], bike: [0xa01c26, 0xa01c26], songthaew: [0x8a1c24, 0x8a1c24], cart: [0x9a3038, 0x243a70] };
export interface Look { a?: number; b?: number; /** burnt out */ ash?: boolean }
interface Copy { m: THREE.Matrix4; x: number; z: number; look: Look }

export class Things {
  private copies = new Map<Thing, Copy[]>(); private near = new Map<Thing, THREE.InstancedMesh>(); private low = new Map<Thing, THREE.InstancedMesh>(); private shape = new Map<Thing, { near: THREE.BufferGeometry; low: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; r: number }>(); private at = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3(); private d = new THREE.Vector3(); private wetness = { value: 0.8 };
  async load() {
    await Promise.all(ALL.map(async (n) => {
      const g = (await loadGlb(`things/${n}.glb`)).scene; g.updateMatrixWorld(true); const got: THREE.Mesh[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) got.push(o as THREE.Mesh); }); const plain = (m: THREE.Mesh) => { const s = m.geometry, o = new THREE.BufferGeometry(), p = s.attributes.position, q = s.attributes.normal, v = new THREE.Vector3(), P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(q, i).transformDirection(m.matrixWorld).toArray(N, i * 3); } o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', s.attributes.uv); o.setIndex(s.index); o.computeBoundingSphere(); return o; };
      got.sort((a, b) => b.geometry.index!.count - a.geometry.index!.count); const mat = got[0].material as THREE.MeshStandardMaterial, near = plain(got[0]); mat.envMapIntensity = 1.3; mat.side = ['taxi', 'bus', 'pickup', 'shrine'].includes(n) ? THREE.FrontSide : THREE.DoubleSide; const pair = PAINT[n], K = pair ? pair.map((c) => new THREE.Color(c)) : [new THREE.Color(0), new THREE.Color(0)];
      mat.onBeforeCompile = (s) => { s.uniforms.wetness = this.wetness; s.uniforms.ka = { value: K[0] }; s.uniforms.kb = { value: K[1] };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pa, pb; varying vec4 vPa, vPb; varying vec3 vTw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPa = pa; vPb = pb; vTw = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wetness; uniform vec3 ka, kb; varying vec4 vPa, vPb; varying vec3 vTw; float tAsh; vec3 swap(vec3 c, vec3 k, vec4 to){ float l = dot(c, vec3(.3333)), kl = dot(k, vec3(.3333)); vec3 a = c / max(l, .004), b = k / kl; float m = to.a * smoothstep(1.15, .45, length(a - b)) * smoothstep(.006, .03, l); return mix(c, to.rgb * l / kl, m); }')
          .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 o = diffuseColor.rgb; vec3 c = vPa.a > 0. ? swap(o, ka, vPa) : o; if (vPb.a > 0. && vPb.a < 1.5) { vec3 e = swap(o, kb, vPb); if (distance(e, o) > distance(c, o)) c = e; } tAsh = step(1.5, vPb.a); float n = fract(sin(dot(floor(vTw.xz * 9.) + floor(vTw.y * 9.), vec2(12.9, 78.2))) * 43758.5); c = mix(c, mix(vec3(.008, .0075, .007), vec3(.05, .02, .008), n * n * .6) * (.35 + min(.6, dot(o, vec3(.5)))), tAsh * .94); c *= mix(1., .62, smoothstep(.75, .1, vTw.y) * step(vTw.y, .8) * (1. - tAsh)); /* flood line */ diffuseColor.rgb = c; }')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor * mix(1., .55, wetness), .95, tAsh);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - tAsh * .7;');
      }; mat.customProgramCacheKey = () => 'thing' + (pair ? 1 : 0); this.shape.set(n, { near, low: plain(got[1] ?? got[0]), mat, r: near.boundingSphere!.radius });
    }));
  }
  add(n: Thing, x: number, y: number, z: number, ry = 0, tilt = 0, look: Look = {}, size = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, tilt * 0.6, 'YXZ')), new THREE.Vector3(size, size, size)), l = this.copies.get(n) ?? []; l.push({ m, x, z, look }); this.copies.set(n, l); }
  build(scene: THREE.Scene, shadows: boolean) {
    for (const [n, c] of this.copies) { const s = this.shape.get(n)!, make = (g: THREE.BufferGeometry) => { const o = new THREE.InstancedMesh(g, s.mat, c.length); for (const k of ['pa', 'pb']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(c.length * 4), 4)); o.frustumCulled = false; o.receiveShadow = shadows; o.name = n; scene.add(o); return o; }; const a = make(s.near); a.castShadow = shadows; shade(a); this.near.set(n, a); this.low.set(n, make(s.low)); }
  }
  private c = new THREE.Color();
  private put(o: THREE.InstancedMesh, i: number, q: Copy) { o.setMatrixAt(i, q.m); const a = o.geometry.attributes.pa as THREE.InstancedBufferAttribute, b = o.geometry.attributes.pb as THREE.InstancedBufferAttribute, L = q.look; if (L.a !== undefined) { this.c.set(L.a); a.setXYZW(i, this.c.r, this.c.g, this.c.b, 1); } else a.setXYZW(i, 0, 0, 0, 0); if (L.ash) b.setXYZW(i, 0, 0, 0, 2); else if (L.b !== undefined) { this.c.set(L.b); b.setXYZW(i, this.c.r, this.c.g, this.c.b, 1); } else b.setXYZW(i, 0, 0, 0, 0); }
  /** Only what is near and ahead; the closest first, because those throw shadows. */
  update(cam: THREE.Camera, far: number, fine: number, wet: number) {
    this.wetness.value = wet; const d = cam.getWorldDirection(this.d); if (d.dot(this.dir) > 0.996 && cam.position.distanceToSquared(this.at) < 1) return; this.dir.copy(d); this.at.copy(cam.position);
    for (const [n, c] of this.copies) {
      const a = this.near.get(n)!, b = this.low.get(n)!, r = this.shape.get(n)!.r, close: [number, Copy][] = [], reach = n === 'bike' || n === 'cart' || n === 'shrine' ? far * 0.7 : far; let j = 0; for (const q of c) { const dx = q.x - this.at.x, dz = q.z - this.at.z, e = Math.hypot(dx, dz); if (e - r > reach || (e > r + 1 && dx * d.x + dz * d.z < -r)) continue; if (e - r > fine) this.put(b, j++, q); else close.push([e - r, q]); }
      close.sort((x, y) => x[0] - y[0]); let s = 0; close.forEach(([e, q], i) => { this.put(a, i, q); if (e < 13) s = i + 1; }); a.userData.close = s; for (const [o, k] of [[a, close.length], [b, j]] as const) { o.count = k; o.visible = k > 0; if (k) for (const v of [o.instanceMatrix, o.geometry.attributes.pa, o.geometry.attributes.pb]) (v as THREE.BufferAttribute).needsUpdate = true; }
    }
  }
}
