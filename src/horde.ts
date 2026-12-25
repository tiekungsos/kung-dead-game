// The horde: every zombie is one instance. Clips are baked to a bone-matrix texture, so the GPU animates them
// and one draw call covers a whole detail level. Severed limbs are a per-instance bit mask handled in the shader.
import * as THREE from 'three';
import { loadGlb } from './load';
import { LAYERS } from './bosses';
import { FLESH_COMMON, FLESH_LIGHT, FLESH_NORMAL, FLESH_ROUGH } from './skin';

export const MAX = 220;
const FPS = 24, SPARE = 140;
/** w_ walks, r_ runs, i_ standing: motion capture from 100STYLE (see art/tools/make_moves.py). p_ belongs to the player. */
export type Move = 'w_zombie' | 'w_old' | 'w_dragL' | 'w_dragR' | 'w_drunk' | 'w_limp' | 'w_limpR' | 'r_zombie' | 'r_drunk' | 'r_drag' | 'i_zombie' | 'i_drunk' | 'p_walk' | 'p_run';
/** What the big ones do: recordings of their own (b_, and w_ r_ i_ for walking, running and standing), and poses laid over them. */
export type BigMove = 'w_heavy' | 'r_heavy' | 'i_heavy' | 'w_bull' | 'r_bull' | 'w_long' | 'r_long' | 'i_long' | 'w_float' | 'b_wild' | 'b_jump' | 'b_smash' | 'b_throw' | 'b_slam' | 'b_pound' | 'b_roar' | 'b_gore' | 'b_paw' | 'b_rush' | 'b_hurl' | 'b_sweep' | 'b_lash';
/** A clip made here: a recording, played in one's own time, with bones turned further. */
export interface Layer { name: string; from: string; secs: number; loop?: boolean; at: (t: number) => number; turn: (t: number) => Record<string, [number, number, number]> }
export type Clip = Move | BigMove | 'walk' | 'attack' | 'shot' | 'shock' | 'run' | 'claw' | 'crawl' | 'pidle' | 'prun';
export type Kind = 'drowned' | 'runner' | 'swimmer' | 'climber' | 'bloater' | 'mimic' | 'hunter' | 'leaper' | 'siren' | 'spitter' | 'imp' | 'riot' | 'charger' | 'giant' | 'bull' | 'pret' | 'naga';
export const KINDS: Kind[] = ['drowned', 'runner', 'swimmer', 'climber', 'bloater', 'mimic', 'hunter', 'leaper', 'siren', 'spitter', 'imp', 'riot', 'charger', 'giant', 'bull', 'pret', 'naga'];
/** The common crowd is five different people; every other type has its own body. */
export type Skin = Kind | 'office' | 'aunt' | 'grandpa' | 'student' | 'tourist' | 'athlete' | 'worker' | 'guard' | 'shopper';
export const CROWD: Skin[] = ['drowned', 'office', 'aunt', 'grandpa', 'student', 'tourist', 'athlete', 'worker', 'guard', 'shopper'];
export const SKINS: Skin[] = [...CROWD, ...KINDS.slice(1)];
const ROOM: Record<Skin, number> = { drowned: MAX, office: 90, aunt: 90, grandpa: 90, student: 90, tourist: 70, athlete: 70, worker: 70, guard: 70, shopper: 70, runner: 90, swimmer: 40, climber: 40, bloater: 30, mimic: 20, hunter: 2, leaper: 30, siren: 16, spitter: 24, imp: 60, riot: 30, charger: 14, giant: 3, bull: 3, pret: 3, naga: 3 };
const GIRTH: Record<Skin, number> = { drowned: 1, office: 1.12, aunt: 1.05, grandpa: 0.95, student: 0.95, tourist: 1.2, athlete: 1, worker: 1, guard: 1.05, shopper: 0.95, runner: 1, swimmer: 0.95, climber: 0.9, bloater: 1.6, mimic: 1, hunter: 1.55, leaper: 0.95, siren: 1, spitter: 1.25, imp: 0.85, riot: 1.35, charger: 1.5, giant: 1.7, bull: 1.45, pret: 0.85, naga: 1.6 };
/** Mask bit that hides the core lumps of the special types (the common type keeps its core on the left arm). */
export const CORE = 32;
export const coreBit = (k: Skin) => (k === 'drowned' ? 1 : CORE);
interface Set_ { lods: THREE.InstancedMesh[]; frame: THREE.InstancedBufferAttribute[]; look: THREE.InstancedBufferAttribute[]; dye: THREE.InstancedBufferAttribute[]; counts: number[]; core: { bone: number; at: THREE.Vector3; r: number } | null }
/** Clothes keep their own colour, skin its own tone. */
const PLAIN = [0, 0, 0, -0.7] as const;
export const LIMB = { armL: 1, armR: 2, legL: 4, legR: 8, head: 16 } as const;
export type Part = keyof typeof LIMB | 'body' | 'core';

const LIMB_ROOT: Record<keyof typeof LIMB, string> = {
  armL: 'LeftForeArm', armR: 'RightForeArm', legL: 'LeftLeg', legR: 'RightLeg', head: 'Head',
};
const LIMB_KEYS = Object.keys(LIMB) as (keyof typeof LIMB)[];
// Hit volumes: [part, from bone, to bone, radius, limb bit that removes it]
const CAPSULES: [Part, string, string, number, number][] = [
  ['core', 'LeftForeArm', 'LeftHand', 0.16, 1],
  ['armL', 'LeftArm', 'LeftForeArm', 0.09, 0],
  ['armL', 'LeftForeArm', 'LeftHand', 0.08, 1],
  ['armR', 'RightArm', 'RightForeArm', 0.08, 0],
  ['armR', 'RightForeArm', 'RightHand', 0.08, 2],
  ['legL', 'LeftUpLeg', 'LeftLeg', 0.1, 0],
  ['legL', 'LeftLeg', 'LeftFoot', 0.09, 4],
  ['legR', 'RightUpLeg', 'RightLeg', 0.1, 0],
  ['legR', 'RightLeg', 'RightFoot', 0.09, 8],
  ['head', 'neck', 'head_end', 0.13, 16],
  ['body', 'Hips', 'Spine', 0.2, 0],
];

interface Baked { start: number; frames: number; duration: number }

export interface Hit { part: Part; dist: number; point: THREE.Vector3 }

export class HordeModel {
  clips = {} as Record<Clip, Baked>;
  /** Real ground speed and length of each captured clip. */
  moves: Partial<Record<Clip, { speed: number; seconds: number }>> = {};
  loops(c: Clip) { return c === 'b_rush' || (c[0] !== 'b' && this.goes(c)); }
  private goes(c: Clip) { return c === 'walk' || c === 'run' || c === 'crawl' || c[1] === '_'; }
  sets = new Map<Skin, Set_>();
  /** For taking bodies apart: each limb's first bone and the one it hangs from, which way it points and how long it is, as modelled. */
  limbBone: number[] = []; cutBone: number[] = []; limbDir: THREE.Vector3[] = []; limbLong: number[] = [];
  boneAt(bone: number, row: number, out: THREE.Matrix4) { return out.fromArray(this.bones, (Math.floor(row) * this.jointCount + bone) * 16); }
  source!: THREE.Object3D; // un-instanced copy, reused for the placeholder player body
  gltfClips: THREE.AnimationClip[] = [];
  bones!: Float32Array; /** first spare row, posed at run time by Bodies */ extra = 0; parent: number[] = []; private boneTex!: THREE.DataTexture; names: string[] = []; private limbOf: number[] = []; cuts: THREE.Vector3[] = []; private shadows = false; private dir = '';
  joints!: Float32Array; // world-of-model joint positions, per frame
  jointCount = 0;
  private capsules: [Part, number, number, number, number][] = [];

  async load(dir: string, shadows: boolean) {
    this.dir = dir; this.shadows = shadows; const gltf = await loadGlb(`${dir}/drowned.glb`);
    const [more, info] = await Promise.all([loadGlb(`${dir}/moves.glb`), fetch(`${dir}/moves.json`).then((r) => r.json())]); this.moves = info; gltf.animations.push(...more.animations); { const [big, note] = await Promise.all([loadGlb(`${dir}/boss_moves.glb`), fetch(`${dir}/boss_moves.json`).then((r) => r.json())]); Object.assign(this.moves, note); gltf.animations.push(...big.animations); }
    this.source = gltf.scene;
    this.gltfClips = gltf.animations;
    const skins: THREE.SkinnedMesh[] = [];
    gltf.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
    skins.sort((a, b) => a.name.localeCompare(b.name));
    const skel = skins[0].skeleton;
    const names = (this.names = skel.bones.map((b) => b.name));
    this.jointCount = names.length;
    const at = (n: string) => { const i = names.indexOf(n); if (i < 0) throw new Error(`bone ${n} missing`); return i; };
    this.capsules = CAPSULES.map(([p, a, b, r, cut]) => [p, at(a), at(b), r, cut]);

    // Bake every clip.
    this.extra = gltf.animations.reduce((s, c) => s + Math.ceil(c.duration * FPS) + 1, 0) + LAYERS.reduce((s, c) => s + Math.ceil(c.secs * FPS) + 1, 0); const total = this.extra + SPARE; this.parent = skel.bones.map((b) => skel.bones.indexOf(b.parent as THREE.Bone));
    const n = names.length;
    const data = (this.bones = new Float32Array(n * 4 * total * 4));
    this.joints = new Float32Array(n * 3 * total);
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const m = new THREE.Matrix4(), bind = skins[0].bindMatrix;
    let row = 0;
    const eul = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion(), qw = new THREE.Quaternion(), all = [...gltf.animations.map((clip) => ({ clip, layer: null as Layer | null })), ...LAYERS.map((layer) => ({ clip: gltf.animations.find((c) => c.name === layer.from)!, layer: layer as Layer | null }))];
    for (const { clip, layer } of all) {
      const secs = layer?.secs ?? clip.duration, frames = Math.ceil(secs * FPS) + 1;
      this.clips[(layer?.name ?? clip.name) as Clip] = { start: row, frames, duration: secs };
      mixer.stopAllAction();
      const action = mixer.clipAction(clip).play();
      for (let f = 0; f < frames; f++, row++) {
        action.time = Math.min(layer ? Math.max(0, layer.at(f / FPS)) : f / FPS, clip.duration - 1e-4);
        mixer.update(0);
        gltf.scene.updateMatrixWorld(true);
        if (layer) { const turn = layer.turn(f / FPS); for (const b of skel.bones) { const r = turn[b.name]; if (!r) continue; b.getWorldQuaternion(qw); qw.premultiply(qt.setFromEuler(eul.set(r[0], r[1], r[2]))); b.quaternion.copy(b.parent!.getWorldQuaternion(qt).invert().multiply(qw)); b.updateMatrixWorld(true); } }
        for (let j = 0; j < n; j++) {
          m.multiplyMatrices(skel.bones[j].matrixWorld, skel.boneInverses[j]).multiply(bind);
          m.toArray(data, (row * n + j) * 16);
          const e = skel.bones[j].matrixWorld.elements;
          this.joints.set([e[12], e[13], e[14]], (row * n + j) * 3);
        }
      }
    }
    mixer.stopAllAction();
    const tex = new THREE.DataTexture(data, n * 4, total, THREE.RGBAFormat, THREE.FloatType);
    tex.needsUpdate = true; this.boneTex = tex;

    // Which limb each bone belongs to, and where that limb is cut (bind space).
    this.limbOf = skel.bones.map((bone) => {
      for (let b: THREE.Object3D | null = bone; b; b = b.parent) {
        const i = LIMB_KEYS.findIndex((k) => LIMB_ROOT[k] === b!.name);
        if (i >= 0) return i + 1;
      }
      return 0;
    });
    this.cuts = LIMB_KEYS.map((k) => new THREE.Vector3().setFromMatrixPosition(m.copy(skel.boneInverses[at(LIMB_ROOT[k])]).invert()));

    this.limbBone = LIMB_KEYS.map((k) => at(LIMB_ROOT[k])); this.cutBone = this.limbBone.map((i) => this.parent[i]); const rest = (i: number) => new THREE.Vector3().setFromMatrixPosition(m.copy(skel.boneInverses[i]).invert());
    LIMB_KEYS.forEach((k, i) => { const d = rest(at({ armL: 'LeftHand', armR: 'RightHand', legL: 'LeftFoot', legR: 'RightFoot', head: 'head_end' }[k])).sub(this.cuts[i]); this.limbLong.push(d.length() + (k === 'head' ? -0.09 : k[0] === 'a' ? 0.09 : 0.03)); this.limbDir.push(d.normalize()); });
    this.addKind('drowned', skins);
  }

  /** Another zombie on the same skeleton, sharing the baked clips. Returns its meshes. */
  async loadKind(kind: Skin) {
    const g = await loadGlb(`${this.dir}/${kind}.glb`), skins: THREE.SkinnedMesh[] = [];
    g.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); }); skins.sort((a, b) => a.name.localeCompare(b.name)); return this.addKind(kind, skins);
  }

  private addKind(kind: Skin, skins: THREE.SkinnedMesh[]) {
    const tex = this.boneTex, room = ROOM[kind], set: Set_ = { lods: [], frame: [], look: [], dye: [], counts: [0, 0, 0], core: null }, remap = skins[0].skeleton.bones.map((b) => this.names.indexOf(b.name)); let cuts = this.cuts;
    const src = skins[0].material as THREE.MeshStandardMaterial;
    (src.emissiveMap?.image as ImageBitmap | undefined)?.close?.(); src.emissiveMap = null; /* what glows is worked out in the shader; the map was a hundred megabytes of black */
    let faceY = 0; { /* the mouth lies about seven centimetres under the eyes */ const g = skins[0].geometry, z = g.attributes._zone, p = g.attributes.position; let n = 0, y = 0; if (z && CROWD.includes(kind)) for (let v = 0; v < z.count; v++) if (Math.abs(z.getX(v) - 4) < 0.3) { y += p.getY(v); n++; } if (n) faceY = y / n - 0.067; }
    skins.forEach((skin, level) => {
      const geo = skin.geometry.clone();
      const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
      const limb = new Float32Array(si.count), own = geo.attributes._core as THREE.BufferAttribute | undefined, sum = new THREE.Vector3(), pt = new THREE.Vector3(), votes = new Map<number, number>(); let hits = 0;
      if (remap.some((m, i) => m !== i)) for (let v = 0; v < si.count; v++) for (let k = 0; k < 4; k++) si.setComponent(v, k, remap[si.getComponent(v, k)]);
      for (let v = 0; v < si.count; v++) {
        let best = 0;
        for (let k = 1; k < 4; k++) if (sw.getComponent(v, k) > sw.getComponent(v, best)) best = k;
        const bone = si.getComponent(v, best); limb[v] = this.limbOf[bone]; if (own && own.getX(v) > 0.5) { limb[v] = 6; sum.add(pt.fromBufferAttribute(geo.attributes.position as THREE.BufferAttribute, v)); hits++; votes.set(bone, (votes.get(bone) ?? 0) + 1); }
      }
      if (own && hits && !set.core) {
        const at = sum.divideScalar(hits).clone(), bone = [...votes].sort((a, b) => b[1] - a[1])[0][0]; let r = 0; for (let v = 0; v < si.count; v++) if (limb[v] === 6) r = Math.max(r, pt.fromBufferAttribute(geo.attributes.position as THREE.BufferAttribute, v).distanceTo(at));
        set.core = { bone, at, r: Math.max(0.12, r * 0.9) }; cuts = [...this.cuts, at];
      }
      if (cuts.length < 6) cuts = [...cuts, new THREE.Vector3()]; geo.deleteAttribute('_core');
      geo.setAttribute('limb', new THREE.BufferAttribute(limb, 1));
      const frame = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage);
      const dye = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iFrame', frame); geo.setAttribute('iLook', look); geo.setAttribute('iDye', dye); if (geo.attributes._zone) { geo.setAttribute('zone', geo.attributes._zone); geo.deleteAttribute('_zone'); } else geo.setAttribute('zone', new THREE.BufferAttribute(new Float32Array(si.count), 1));
      const mat = src.clone(); if (kind !== 'drowned') { mat.transparent = false; mat.alphaTest = 0.42; mat.depthWrite = true; mat.side = THREE.FrontSide; }
      if (level === 2) mat.normalMap = null;
      const patch = (s: THREE.WebGLProgramParametersWithUniforms) => {
        s.uniforms.faceY = { value: faceY }; s.uniforms.boneMap = { value: tex };
        s.uniforms.cuts = { value: cuts }; s.uniforms.cutBone = { value: [...this.limbBone, 0] };
        s.vertexShader = s.vertexShader
          .replace('#include <common>', `#include <common>
            uniform float faceY; uniform highp sampler2D boneMap; uniform vec3 cuts[6]; uniform float cutBone[6];
            attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float limb;
            attribute vec3 iFrame; attribute vec4 iLook; attribute vec4 iDye; attribute float zone; varying vec4 vLook, vDye; varying float vCore, vZone; varying vec3 vRest;
            mat4 boneAt(float j, float row) { ivec2 p = ivec2(int(j) * 4, int(row));
              return mat4(texelFetch(boneMap, p, 0), texelFetch(boneMap, p + ivec2(1,0), 0), texelFetch(boneMap, p + ivec2(2,0), 0), texelFetch(boneMap, p + ivec2(3,0), 0)); }
            mat4 poseAt(float row) { return boneAt(skinIndex.x,row)*skinWeight.x + boneAt(skinIndex.y,row)*skinWeight.y + boneAt(skinIndex.z,row)*skinWeight.z + boneAt(skinIndex.w,row)*skinWeight.w; }`)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            mat4 pose = poseAt(iFrame.x) * (1.0 - iFrame.z) + poseAt(iFrame.y) * iFrame.z;
            objectNormal = mat3(pose) * objectNormal;
            #ifdef USE_TANGENT
              objectTangent = mat3(pose) * objectTangent;
            #endif`)
          .replace('#include <begin_vertex>', `vec3 transformed = position; if (int(limb) == 5 && faceY > 0.) { /* no two heads alike: long or broad, the jaw hanging or knocked aside */
              vec3 q = fract(sin(vec3(iDye.x * 91.7 + iDye.w * 37.3, iDye.y * 53.1 + iDye.w * 71.9, iDye.z * 77.7 + iDye.x * 29.3)) * 437.58); float hd = smoothstep(faceY - .1, faceY - .04, position.y), jw = smoothstep(faceY - .002, faceY - .03, position.y) * smoothstep(faceY - .12, faceY - .075, position.y) * smoothstep(.0, .05, position.z);
              transformed.x *= 1. + (q.x - .5) * .15 * hd; transformed.y += (position.y - faceY) * (q.y - .5) * .13 * hd - jw * q.z * .016; transformed.x += jw * (q.y - .5) * .018; }
            vRest = position; vLook = iLook; vDye = iDye; vZone = zone; vCore = limb == 1.0 || limb == 6.0 ? 1.0 : 0.0;
            int mk = int(iLook.x + .5), l = int(limb);
            if (mk >= 256) { int k = 0; for (int i = 0; i < 6; i++) if (((mk >> i) & 1) == 1) { k = i; break; } if (l != k + 1) { transformed = cuts[k]; pose = boneAt(cutBone[k], iFrame.x); } }
            else if (mk >= 64) pose = mat4(0.);
            else if (l > 0 && ((mk >> (l - 1)) & 1) == 1) { transformed = cuts[l - 1]; if (l < 6) pose = boneAt(cutBone[l - 1], iFrame.x); }
            transformed = (pose * vec4(transformed, 1.0)).xyz;`);
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec4 vLook, vDye; varying float vCore; varying vec3 vRest; float gGore, gFold, gMud, gGrow, gCrack;\n' + FLESH_COMMON)
          .replace('#include <color_fragment>', `#include <color_fragment>
            { float lum = dot(diffuseColor.rgb, vec3(.3,.6,.1)), cl = isZone(2.), sk = isZone(1.); float redness = diffuseColor.r - max(diffuseColor.g, diffuseColor.b); float keep = smoothstep(.02, .06, lum) * (1. - smoothstep(.04, .12, redness) * step(lum, .09)); /* dyed, not painted over: flowers, checks and stripes stay what they are */ float dl = max(.03, dot(vDye.rgb, vec3(.3,.6,.1))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(1.), vDye.rgb / dl, .62) * clamp(.55 + dl * 1.9, .55, 1.5), cl * keep * step(0., vDye.w)); float tone = abs(vDye.w); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.5,.44,.42), vec3(1.22,1.1,1.02), tone), sk); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.6), vec3(2.6,1.7,1.), step(.8, tone)), isZone(3.) * .8); }
            diffuseColor.rgb *= vLook.y;
            { // the dead go grey and blotched; blood soaks in patches, runs down and dries dark
              float dead = step(vLook.z, -.5), sk = isZone(1.), s0 = vDye.x * 37. + vDye.w * 91.; vec2 a = vec2(vRest.x + vRest.z * .7, vRest.y); float lum = dot(diffuseColor.rgb, vec3(.3, .6, .1));
              float blotch = fnoise(a * 9. + s0) * .6 + fnoise(a * 23. + s0) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(lum) * vec3(.86, .95, .84), vec3(lum * .55, lum * .38, lum * .5), smoothstep(.5, .75, blotch)), dead * sk * .85); diffuseColor.rgb *= 1. - dead * .3 * (1. - sk) * smoothstep(.35, .7, blotch);
              { // the ones still walking: drained skin, dark veins, bruised round the eyes, drenched
                float up = 1. - dead, raw = smoothstep(.05, .13, diffuseColor.r - diffuseColor.g * 1.5) /* open meat keeps its colour */, vn = abs(fnoise(a * vec2(19., 15.) + fnoise(a * 7. + s0) * 2.6 + s0) - .5); float vein = smoothstep(.055, .0, vn) * smoothstep(.42, .7, fnoise(a * 4.5 - s0)); vec3 pale = mix(vec3(lum), diffuseColor.rgb, .42) * vec3(.93, 1., 1.02);
                diffuseColor.rgb = mix(diffuseColor.rgb, mix(pale, pale * vec3(.42, .36, .46), max(vein * .8, smoothstep(.56, .82, blotch) * .6)), up * sk * (1. - raw)); diffuseColor.rgb *= 1. - .3 * up * (1. - sk) * (1. - isZone(4.));
                { float ev = fract(s0 * 3.17); vec3 ec = ev < .5 ? vec3(.62, .64, .6) : ev < .78 ? vec3(.6, .5, .28) : vec3(.5, .2, .16); diffuseColor.rgb = mix(diffuseColor.rgb, ec, up * isZone(4.) * .9); } /* clouded, jaundiced or full of blood */
                // skin that has been under water: sallow, not white, darker where the blood has settled, dirt in every crease
                float sal = fnoise(a * 2.3 + s0 * 1.7), pit = fnoise(a * 61. + s0) * .6 + fnoise(a * 137.) * .4; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.84, .78, .62), vec3(1.02, .84, .72), sal) * (.76 + .48 * pit), up * sk); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .32, .36), up * sk * smoothstep(.55, .8, fnoise(a * 3.7 + 11. + s0)) * .8); }
              { // cloth worn for weeks: folds, threads, sweat and stains, and mud as high as the water came
                float cl = isZone(2.); vec2 b = a * vec2(13., 3.4) + fnoise(a * 4.2 + s0) * 2.2; gFold = (fnoise(b) * .65 + fnoise(b * vec2(2.3, 1.7) + 5.) * .35) * cl; float thr = max(fwidth(a.x), fwidth(a.y)) * 420., th = (1. - smoothstep(.4, 1.6, thr)) * cl; diffuseColor.rgb *= mix(1., .55 + .75 * gFold, cl) * (1. + th * .22 * sin(a.x * 1700.) * sin(a.y * 1700.)); float stain = smoothstep(.52, .74, fnoise(a * 3.1 + s0 * 2.3) * .7 + fnoise(a * 17.) * .3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .46, .34), cl * stain * .75);
                float mud = smoothstep(1.02, .3, vRest.y + (fnoise(a * 7. + s0) - .5) * .55 + (fnoise(a * 31.) - .5) * .16); gMud = mud * (1. - isZone(4.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.062, .05, .034) * (.7 + .6 * fnoise(a * 23.)), gMud * .72); }
              { float grow = step(abs(vZone), .45) * smoothstep(.12, .3, diffuseColor.r - diffuseColor.b) * smoothstep(.02, .12, diffuseColor.g - diffuseColor.b); vec2 g2 = vec2(vRest.x * 1.3 + vRest.z, vRest.y + vRest.z * .6); float vn = fnoise(g2 * 62. + s0), cr = abs(fnoise(g2 * 38. + vn * 1.6 + s0) - .5); gGrow = grow; gCrack = smoothstep(.085, .0, cr) * (.45 + .55 * smoothstep(.3, .7, fnoise(g2 * 13. - s0))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085, .014, .012), vec3(.022, .006, .007), smoothstep(.35, .7, vn)), grow); } // a crust of black meat, and something alight under it
              float w = clamp(vLook.w, 0., 1.) * .74, f = fnoise(a * 5. + s0) * .5 + fnoise(a * 13. - s0) * .3 + fnoise(a * vec2(46., 15.)) * .2, run = fnoise(vec2(a.x * 34. + s0, a.y * 2.2)) * .5 + f * .5; float g = max(smoothstep(.0, .13, f - (1.02 - w * .72)), smoothstep(.0, .1, run - (1.0 - w * .55))); gGore = g;
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.135, .007, .006), vec3(.032, .005, .004), smoothstep(.4, .66, f + (fnoise(a * 57.) - .5) * .3)), g * .92); }`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance = vec3(2.3, .42, .05) * gGrow * (gCrack + .035) * max(0., vLook.z) * smoothstep(0.35, 0.75, vCore); { /* wet through: the sky and the signs behind them catch on their edges, so the dark has shapes in it */ float edge = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.2); totalEmissiveRadiance += vec3(.05, .085, .11) * edge * (.35 + .65 * clamp(normal.y * .5 + .6, 0., 1.)); } totalEmissiveRadiance += vec3(0.35, 0.6, 1.0) * max(0.0, vLook.z - 1.5) * 0.09; totalEmissiveRadiance += vec3(.62, .7, .72) * isZone(4.) * step(-.5, vLook.z) * .32; /* blind white eyes that find what light there is */`);
        s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .26 + .3 * fnoise(vRest.xy * 40.), max(gGore * .8, gGrow)); roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * .8 + .2 * fnoise(vRest.xy * 26.), .5, .86), step(-.5, vLook.z) * (1. - isZone(2.))); metalnessFactor *= .12; roughnessFactor = mix(roughnessFactor, .34, isZone(4.)); roughnessFactor = mix(roughnessFactor, .8 - .22 * smoothstep(.5, .7, fnoise(vRest.xy * vec2(9., 4.))), isZone(2.)); roughnessFactor = mix(roughnessFactor, .5 + .4 * gFold, gMud * .7); /* soaked */'); if (level < 2) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ float hh = gFold * .02 * isZone(2.) + gMud * .004 * fnoise(vRest.xy * 60.) + isZone(1.) * .0035 * fnoise((vRest.xy + vRest.z) * 34.); { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt)*normal-gr); } }`); if (level === 0) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', FLESH_NORMAL).replace('#include <roughnessmap_fragment>', FLESH_ROUGH).replace('#include <lights_fragment_end>', FLESH_LIGHT);
      };
      mat.onBeforeCompile = patch;
      mat.customProgramCacheKey = () => `horde${level}`;
      const mesh = new THREE.InstancedMesh(geo, mat, room);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = this.shadows && level < 2;
      if (mesh.castShadow) {
        const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        depth.onBeforeCompile = (s) => {
          s.uniforms.boneMap = { value: tex }; s.uniforms.cuts = { value: cuts }; s.uniforms.cutBone = { value: [...this.limbBone, 0] };
          s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>
              uniform highp sampler2D boneMap; uniform vec3 cuts[6]; uniform float cutBone[6];
              attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float limb; attribute vec3 iFrame; attribute vec4 iLook;
              mat4 boneAt(float j, float row) { ivec2 p = ivec2(int(j) * 4, int(row));
                return mat4(texelFetch(boneMap, p, 0), texelFetch(boneMap, p + ivec2(1,0), 0), texelFetch(boneMap, p + ivec2(2,0), 0), texelFetch(boneMap, p + ivec2(3,0), 0)); }`)
            .replace('#include <begin_vertex>', `vec3 transformed = position;
              mat4 pose = boneAt(skinIndex.x,iFrame.x)*skinWeight.x + boneAt(skinIndex.y,iFrame.x)*skinWeight.y + boneAt(skinIndex.z,iFrame.x)*skinWeight.z + boneAt(skinIndex.w,iFrame.x)*skinWeight.w;
              int mk = int(iLook.x + .5), l = int(limb);
            if (mk >= 256) { int k = 0; for (int i = 0; i < 6; i++) if (((mk >> i) & 1) == 1) { k = i; break; } if (l != k + 1) { transformed = cuts[k]; pose = boneAt(cutBone[k], iFrame.x); } }
            else if (mk >= 64) pose = mat4(0.);
            else if (l > 0 && ((mk >> (l - 1)) & 1) == 1) { transformed = cuts[l - 1]; if (l < 6) pose = boneAt(cutBone[l - 1], iFrame.x); }
              transformed = (pose * vec4(transformed, 1.0)).xyz;`);
        };
        mesh.customDepthMaterial = depth;
      }
      set.lods.push(mesh); set.frame.push(frame); set.look.push(look); set.dye.push(dye);
    });
    this.sets.set(kind, set); return set.lods;
  }

  /** Row in the bone texture for a clip time (seconds). */
  frame(clip: Clip, time: number, loop: boolean) {
    const c = this.clips[clip];
    let f = time * FPS;
    f = loop ? ((f % (c.frames - 1)) + (c.frames - 1)) % (c.frames - 1) : Math.min(Math.max(f, 0), c.frames - 1.001);
    return c.start + f;
  }

  upload(lo: number, hi: number) { const w = this.jointCount * 16; this.boneTex.clearUpdateRanges(); for (let r = lo; r <= hi; r++) this.boneTex.addUpdateRange(r * w, w); this.boneTex.needsUpdate = true; }

  begin() { for (const s of this.sets.values()) s.counts = [0, 0, 0]; }

  add(kind: Skin, level: number, matrix: THREE.Matrix4, row: number, mask: number, tint: number, glow: number, blood: number, dye: readonly number[] = PLAIN) {
    const s = this.sets.get(kind); if (!s || s.counts[level] >= ROOM[kind]) return; const i = s.counts[level]++, f = Math.floor(row);
    s.lods[level].setMatrixAt(i, matrix); s.frame[level].setXYZ(i, f, f + 1, row - f); s.look[level].setXYZW(i, mask, tint, glow, blood); s.dye[level].setXYZW(i, dye[0], dye[1], dye[2], dye[3]);
  }

  end() {
    for (const s of this.sets.values()) s.lods.forEach((mesh, l) => {
      const n = s.counts[l]; mesh.count = n; mesh.visible = n > 0; if (!n) return;
      for (const a of [mesh.instanceMatrix, s.frame[l], s.look[l], s.dye[l]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    });
  }

  get levels() { const t = [0, 0, 0]; for (const s of this.sets.values()) s.counts.forEach((c, i) => (t[i] += c)); return t; }
  has(kind: Skin) { return this.sets.has(kind); }

  private bm = new THREE.Matrix4();
  /** World position of a special type's core lumps. */
  private coreAt(kind: Skin, row: number, matrix: THREE.Matrix4, out: THREE.Vector3) { const c = this.sets.get(kind)!.core!; this.bm.fromArray(this.bones, (Math.floor(row) * this.jointCount + c.bone) * 16); return out.copy(c.at).applyMatrix4(this.bm).applyMatrix4(matrix); }

  joint(name: 'core' | 'head' | 'body', row: number, matrix: THREE.Matrix4, out: THREE.Vector3, kind: Skin = 'drowned') {
    if (name === 'core' && kind !== 'drowned') return this.coreAt(kind, row, matrix, out);
    const c = this.capsules.find((k) => k[0] === name)!;
    const o = (Math.floor(row) * this.jointCount) * 3, a = o + c[1] * 3, b = o + c[2] * 3, J = this.joints;
    return out.set((J[a] + J[b]) / 2, (J[a + 1] + J[b + 1]) / 2, (J[a + 2] + J[b + 2]) / 2).applyMatrix4(matrix);
  }

  private p = new THREE.Vector3(); private q = new THREE.Vector3(); private r = new THREE.Vector3(); private s = new THREE.Vector3();
  private seg = new THREE.Vector3();
  /** Ray against the posed body. Severed limbs cannot be hit. */
  raycast(ray: THREE.Ray, far: number, matrix: THREE.Matrix4, row: number, mask: number, kind: Skin): Hit | null {
    const base = Math.floor(row) * this.jointCount * 3, J = this.joints, e = matrix.elements, size = Math.hypot(e[0], e[1], e[2]);
    let best: Hit | null = null;
    for (const [part, a, b, rad, cut] of this.capsules) {
      if (mask & cut || (part === 'core' && kind !== 'drowned') || (kind === 'drowned' && part === 'armL' && cut)) continue; const radius = rad * size * (part === 'head' ? 1 : GIRTH[kind]);
      this.p.fromArray(J, base + a * 3).applyMatrix4(matrix);
      this.q.fromArray(J, base + b * 3).applyMatrix4(matrix);
      const d2 = ray.distanceSqToSegment(this.p, this.q, this.r, this.seg);
      if (d2 > radius * radius) continue;
      const dist = this.r.distanceTo(ray.origin) - Math.sqrt(radius * radius - d2);
      if (dist < 0 || dist > far) continue;
      // Core and head win ties against what they overlap.
      const pri = part === 'core' || part === 'head' ? 1 : 0, was = best && (best.part === 'core' || best.part === 'head') ? 1 : 0;
      if (!best || dist < best.dist + (pri - was) * 0.12) best = { part, dist, point: ray.at(dist, this.s.clone()) };
    }
    const core = kind === 'drowned' || mask & CORE ? null : this.sets.get(kind)?.core;
    if (core) {
      const c = this.coreAt(kind, row, matrix, this.p), r = core.r * size, t = c.clone().sub(ray.origin).dot(ray.direction), d2 = t > 0 ? ray.at(t, this.q).distanceToSquared(c) : 1e9;
      if (d2 < r * r) { const dist = Math.max(0.01, t - Math.sqrt(r * r - d2)); if (dist < far && (!best || dist < best.dist + 0.14)) best = { part: 'core', dist, point: ray.at(dist, this.s.clone()) }; }
    }
    return best;
  }
}
