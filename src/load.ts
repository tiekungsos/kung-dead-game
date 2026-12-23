// One loader for every model: decodes the packed geometry, picks the light files for phones, and counts progress.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let lite = false, asked = 0, done = 0;
export const progress = { on: (_: number) => {} };
export function useLite(v: boolean) { lite = v; }
export async function loadGlb(path: string) {
  asked++; const own = lite && /^(cast|guns)\//.test(path); const g = await loader.loadAsync((own ? 'lite/' : '') + path); progress.on(++done / asked); return g;
}
