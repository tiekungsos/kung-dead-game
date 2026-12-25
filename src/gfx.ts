// How much picture the machine is asked for. Five ready-made levels, and every part can be set by hand.
// 'low' is a different, plainer way of drawing and is chosen when the page opens; all the others share one and change while you watch.
import * as THREE from 'three';
export type Level = 'low' | 'mid' | 'high' | 'ultra' | 'own';
export interface Gfx { /** size of the picture in per cent of the normal one */ res: number; shadow: number; water: number; air: number; floor: number; edge: number; glow: number; crowd: number }
export const READY: Record<'low' | 'mid' | 'high' | 'ultra', Gfx> = {
  low: { res: 100, shadow: 0, water: 0, air: 1, floor: 0, edge: 0, glow: 0, crowd: 1 },
  mid: { res: 80, shadow: 1, water: 1, air: 1, floor: 0, edge: 2, glow: 1, crowd: 1 },
  high: { res: 100, shadow: 2, water: 2, air: 2, floor: 1, edge: 2, glow: 1, crowd: 2 },
  ultra: { res: 125, shadow: 3, water: 3, air: 3, floor: 1, edge: 2, glow: 1, crowd: 3 },
};
type Words = readonly [string, string]; const W = { off: ['Off', 'ปิด'], on: ['On', 'เปิด'], low: ['Low', 'ต่ำ'], high: ['High', 'สูง'], max: ['Highest', 'สูงสุด'] } satisfies Record<string, Words>;
const ROWS: { k: Exclude<keyof Gfx, 'res'>; name: Words; at: [number, Words][] }[] = [
  { k: 'shadow', name: ['Shadows', 'เงา'], at: [[0, W.off], [1, W.low], [2, W.high], [3, W.max]] },
  { k: 'water', name: ['Mirror in the water', 'เงาสะท้อนในน้ำ'], at: [[0, W.off], [1, W.low], [2, W.high], [3, W.max]] },
  { k: 'floor', name: ['Shine on wet floors', 'พื้นเปียกสะท้อน'], at: [[0, W.off], [1, W.on]] },
  { k: 'air', name: ['Fog and light beams', 'หมอกและลำแสง'], at: [[1, W.low], [2, W.high], [3, W.max]] },
  { k: 'crowd', name: ['Detail of zombies and things', 'รายละเอียดซอมบี้และสิ่งของ'], at: [[1, W.low], [2, W.high], [3, W.max]] },
  { k: 'edge', name: ['Smooth edges', 'ลบรอยหยัก'], at: [[0, W.off], [1, ['2x', '2x']], [2, ['4x', '4x']]] },
  { k: 'glow', name: ['Glow round lights', 'แสงฟุ้งรอบไฟ'], at: [[0, W.off], [1, W.on]] },
];
export const isLevel = (v: string): v is Level => v === 'own' || v in READY;
/** The browser draws without the graphics card: switched off in its settings, or no driver. Nothing the game does can make that smooth, so it is said. */ export const bare = { on: false };
/** Cards built into the processor start a step lower. The name is all a page can know; anybody can change it afterwards. */
export function guess(): Level {
  try { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'low'; const e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|basic render/i.test(n)) { bare.on = true; return 'low'; } if (/apple/i.test(n)) return /m\d+ (pro|max|ultra)/i.test(n) ? 'high' : 'mid'; /* a Mac: only the big chips have the breath for High, and Safari will not say which it is */ return /intel(?!.*arc\(tm\) [ab]\d)|uhd|iris|vega \d+ |radeon\(tm\) graphics|radeon graphics|mali|adreno|powervr/i.test(n) ? 'mid' : 'high'; } catch { return 'high'; }
}
export function readOwn(text: string | null): Gfx { const g = { ...READY.high }; try { const o = JSON.parse(text ?? '{}') as Partial<Gfx>; if (Number.isFinite(o.res)) g.res = Math.min(150, Math.max(50, o.res!)); for (const r of ROWS) { const v = o[r.k]; if (r.at.some(([n]) => n === v)) g[r.k] = v!; } } catch { /* nothing kept */ } return g; }
const say = (w: Words) => `<span lang="en">${w[0]}</span><span lang="th">${w[1]}</span>`;
/** Fill the details with rows; `on` hears every change. */
export function rows(box: HTMLElement, on: (k: keyof Gfx, v: number) => void) {
  box.innerHTML = ROWS.map((r) => `<div class="tune" role="radiogroup" aria-labelledby="gx-${r.k}"><span id="gx-${r.k}">${say(r.name)}</span><div class="seg">${r.at.map(([n, w]) => `<label><input type="radio" name="gx-${r.k}" value="${n}"><span>${say(w)}</span></label>`).join('')}</div></div>`).join('');
  for (const r of ROWS) for (const i of box.querySelectorAll<HTMLInputElement>(`input[name="gx-${r.k}"]`)) i.onchange = () => on(r.k, +i.value);
}
export function show(box: HTMLElement, g: Gfx) { for (const r of ROWS) for (const i of box.querySelectorAll<HTMLInputElement>(`input[name="gx-${r.k}"]`)) i.checked = +i.value === g[r.k]; }

/** Leave out what would be only a dot. `small` is half the size of a thing over its distance: 0.004 is about four dots of a picture 1080 high. */
export const cull = { eye: new THREE.Vector3(), small: 0 }; const ball = new THREE.Sphere();
THREE.Frustum.prototype.intersectsObject = function (o: THREE.Object3D) {
  const m = o as THREE.Mesh & { boundingSphere?: THREE.Sphere | null; computeBoundingSphere?: () => void };
  if (m.boundingSphere !== undefined) { if (m.boundingSphere === null) m.computeBoundingSphere!(); ball.copy(m.boundingSphere!).applyMatrix4(o.matrixWorld); }
  else { const g = m.geometry; if (g.boundingSphere === null) g.computeBoundingSphere(); ball.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld); }
  const s = cull.small; /* the sheet a picture is finished on hangs in no scene and lies at the middle of the town: it must never be left out, or the screen goes black far from there */ if (s > 0 && o.parent && ball.radius * ball.radius < s * s * ball.center.distanceToSquared(cull.eye)) return false;
  return this.intersectsSphere(ball);
};
