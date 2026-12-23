// One loader for every model: decodes the packed geometry, picks the light files for phones, and counts progress.
// It also minds the memory. Pictures go to the graphics card unpacked, four bytes a dot, and a copy stays behind in the browser;
// on a machine where both share one memory (every Mac, every laptop chip) that is what makes a game stop and start.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let lite = false, asked = 0, done = 0;
export const progress = { on: (_: number) => {} };
export function useLite(v: boolean) { lite = v; }
/** The longest side a picture may have, by what it says: colour is looked at, bumps less so, and nobody can see how fine a map of shininess is. */
let most = { colour: 4096, bump: 4096, shine: 4096 };
export function useSizes(s: typeof most) { most = s; }
const SLOTS: [string, keyof typeof most][] = [['map', 'colour'], ['normalMap', 'bump'], ['roughnessMap', 'shine'], ['metalnessMap', 'shine'], ['aoMap', 'shine'], ['emissiveMap', 'shine']];
const known = new Set<THREE.Texture>(), can = typeof createImageBitmap === 'function';
async function fit(root: THREE.Object3D) {
  const jobs = new Map<THREE.Texture, number>(); root.traverse((o) => { for (const m of ([] as THREE.Material[]).concat((o as THREE.Mesh).material ?? [])) for (const [k, s] of SLOTS) { const t = (m as unknown as Record<string, THREE.Texture | null>)[k]; if (t?.isTexture) jobs.set(t, Math.max(jobs.get(t) ?? 0, most[s])); } });
  for (const [t, top] of jobs) { known.add(t); const im = t.image as ImageBitmap | HTMLImageElement | undefined, w = im?.width ?? 0, h = im?.height ?? 0; if (!im || !can || Math.max(w, h) <= top) continue; const k = top / Math.max(w, h); try { const b = await createImageBitmap(im, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); t.source.data = b; t.source.needsUpdate = true; t.needsUpdate = true; (im as ImageBitmap).close?.(); } catch { /* this browser cannot: it keeps the big one */ } }
}
/** Once the card has a picture, the browser need not keep its own. */
export function letGo(r: THREE.WebGLRenderer) {
  const by = new Map<unknown, THREE.Texture[]>(); for (const t of known) { const l = by.get(t.source); if (l) l.push(t); else by.set(t.source, [t]); } let freed = 0;
  for (const l of by.values()) { const im = l[0].source.data as ImageBitmap | null; if (typeof ImageBitmap === 'undefined' || !(im instanceof ImageBitmap) || !l.every((t) => { const p = r.properties.get(t) as { __webglTexture?: unknown; __version?: number }; return p.__webglTexture && p.__version === t.version; })) continue; freed += im.width * im.height * 4; const { width, height } = im; im.close(); l[0].source.data = { width, height }; for (const t of l) known.delete(t); } return freed / 1048576;
}
export async function loadGlb(path: string) {
  asked++; const own = lite && /^(cast|guns)\//.test(path); const g = await loader.loadAsync((own ? 'lite/' : '') + path); await fit(g.scene); progress.on(++done / asked); return g;
}
