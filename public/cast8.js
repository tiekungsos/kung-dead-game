// Debug: the dead up close in torch light, one of each, on two sheets. `await (await import('/cast8.js')).go()`
import { strip } from '/strip.js';
export async function go({ blood = 0.35, want = 8 } = {}) {
  const k = window.kd, L = [], seen = new Set(), shot = async (eye, b) => { const st = (i) => { k.zs.splice(0, k.zs.length, ...L); L.forEach((z, j) => { Object.assign(z, { x: -84, y: 6.6, z: j === i ? 1 : 60 + j * 3, yaw: -1.35, state: 'down', rag: 0, age: 0, lie: 99, clip: 'i_zombie', glow: 1, vx: 0, vz: 0, hp: 100, blood: b }); }); k.P.pos.set(-94, 6.6, 1); k.P.vel.set(0, 0, 0); }; await strip({ n: 8, every: 6, cols: 8, crop: 0.62, body: false, light: 1.2, eye: () => eye, act: (i) => st(Math.min(L.length - 1, Math.floor((i + 5) / 6))) }); return document.querySelector('#sheet'); };
  k.setUp('stand'); k.P.pos.set(-88, 6.6, 1); k.god(true); for (let i = 0; i < 2500 && L.length < want; i++) { k.tick(1 / 60); for (const q of k.zs) if (!seen.has(q.skin) && k.zs.length) { seen.add(q.skin); L.push(q); } if (k.zs.length > 30) k.zs.length = 0; }
  const t = { torch: [-90, 8.6, 2.6], power: 26, fov: 42 }, a = await shot({ at: [-86.6, 8, 1.7], to: [-84, 7.55, 1], ...t }, blood); a.id = 'sheetA'; const b = await shot({ at: [-85.2, 8.15, 1.35], to: [-84, 7.95, 1], ...t }, 0.7); a.style.top = '330px'; document.body.append(a); return L.map((z) => z.skin).join();
}
