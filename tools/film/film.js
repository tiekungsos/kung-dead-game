// The trailer camera: plays the real game one frame at a time, with a free camera, and notes every sound with its moment.
// Page: ?q=high&sky=rain&n=60&auto=1&god=1&lang=en ; then `const F = await import('/tools/film/film.js')`.
const SH = await import(/* @vite-ignore */ location.origin + '/shots.js');
import { SHOTS } from './takes.js';
const k = window.kd, FPS = 60; export const V = k.P.pos.constructor;
export const wait = (ms) => new Promise((r) => realTimeout(r, ms));
const realTimeout = window.setTimeout.bind(window), raf = window.requestAnimationFrame;
let timers = [], clock = 0, notes = null, depth = 0, eye = null, seen = null;
/** The page's own loop stops; from here time only moves when a frame is taken. */
export function own() { window.requestAnimationFrame = () => 0; }
const later = (f, ms = 0, ...a) => { timers.push({ at: clock + ms / 1000, f: () => f(...a) }); return -1; };
const plain = (a) => (a && typeof a === 'object' && 'x' in a && 'z' in a ? { x: +a.x.toFixed(2), y: +(a.y ?? 0).toFixed(2), z: +a.z.toFixed(2) } : Array.isArray(a) ? a.map(plain) : a);
for (const n of ['shot', 'shotAt', 'boom', 'pop', 'hit', 'cry', 'thwack', 'groan', 'roar', 'shock', 'splash', 'step', 'whoosh', 'clang', 'glass', 'casing', 'foley', 'impact', 'bodyfall', 'chorus', 'scream', 'hurt', 'thunder', 'crackle', 'thud', 'breath', 'listen', 'rain', 'motor', 'walls', 'knock']) {
  const s = k.sound, was = s[n]; if (!was) continue; s[n] = function (...a) { if (notes && !depth) notes.push([+clock.toFixed(4), n, a.map(plain)]); depth++; try { return was.apply(this, a); } finally { depth--; } };
}
{ const L = k.lens, was = L.update.bind(L); L.update = (...a) => { if (eye) { const c = k.camera, e = eye; c.position.set(...e.at); c.up.set(0, 1, 0); c.lookAt(...e.to); if (e.roll) c.rotateZ(e.roll); c.fov = e.fov ?? 50; c.updateProjectionMatrix(); c.updateMatrixWorld(true); if (e.torch !== false) { const t = e.torch ?? e.at; k.torch.position.set(...t); k.torch.target.position.set(...(e.lit ?? e.to)); k.torch.target.updateMatrixWorld(); } if (e.light) k.torch.intensity = e.light; } if (seen) seen(); return was(...a); }; }
const X = () => k.renderer.toneMappingExposure; export const base = X();
export function step(dt) { const st = window.setTimeout; window.setTimeout = later; try { clock += dt; for (const q of timers.filter((q) => q.at <= clock)) { timers.splice(timers.indexOf(q), 1); q.f(); } k.darkT = 99; k.tick(dt); } finally { window.setTimeout = st; } }
export const hide = (body, gun = body) => { seen = () => { k.hero.root.visible = !body; k.guns.forEach((q) => { if (gun) q.model.visible = false; }); }; };
/** The big sign on the menu page: hidden (0), or as bright as told. */
let big = null; export function name(v) { big ??= (() => { const l = []; k.scene.traverse((o) => { if (o.isMesh && Array.isArray(o.material) && o.material[0]?.emissive?.getHex() === 0xdcebe2) l.push(o); }); return l; })(); if (!big.length) return; big[0].parent.visible = Array.isArray(v) || v > 0; big.forEach((o, i) => (o.material[0].emissiveIntensity = Array.isArray(v) ? v[i] : v)); }
export const also = (f) => { seen = f; };
export const see = () => { seen = null; };
/** Put `n` of the dead at chosen places: [x, z, yaw, state]. */
export function place(list, y) { const S = k.world.space; let i = 0; for (const [x, z, yaw, state = 'chase', kind = 'drowned'] of list) { const q = k.zs[i++] ?? k.spawn(true, kind); if (!q) break; Object.assign(q, { x, z, y: S.surface(x, z, y + 0.3), yaw, state, clip: state === 'chase' ? 'w_zombie' : q.clip, wake: 0, rag: 0 }); } while (k.zs.length > i) k.zs.pop(); }
export async function hero(id) { if (k.hero && id) { k.pick(id); await wait(350); await k.handsOf(id); } }
export function stand(at, yaw, third = true) { const P = k.P; k.world.spots.start.set(...at); P.pos.set(...at); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = 0; P.third = third; P.view = third ? 1 : 0; P.hp = 100; }
export function crowd(n, lo, hi, wide) { return SH.crowd(n, lo, hi, wide); }
/** Nobody stands between the camera and `to`, or in the lens. */
export function clear(at, to, wide = 0.75) { const dx = to[0] - at[0], dz = to[2] - at[2], l = Math.hypot(dx, dz) || 1; for (let i = k.zs.length - 1; i >= 0; i--) { const z = k.zs[i]; if (z === k.boss) continue; const px = z.x - at[0], pz = z.z - at[2], t = (px * dx + pz * dz) / l, off = Math.abs(px * dz - pz * dx) / l; if (Math.hypot(px, pz) < 1.3 || (t > -0.3 && t < l + 0.1 && off < wide)) k.zs.splice(i, 1); } }
/** Small things set out in rows, standing. */
export function toys(ks, [x, z], y, gap, per) { const L = k.loose, Q = k.camera.quaternion.constructor, C3 = L.mesh[0].material.color.constructor; L.list.length = 0; L.at.copy(k.P.pos); ks.forEach((t, i) => { const K = L.K[t]; L.list.push({ k: t, p: new V(x + Math.floor(i / per) * gap, y + 0.01 + K.half[1], z + (i % per) * gap), q: new Q().setFromAxisAngle(new V(0, 1, 0), i * 1.3), v: new V(), w: new V(), calm: 0, asleep: y > 1, wet: false, key: i, tint: new C3(K.tint ? K.tint[i % K.tint.length] : 0xffffff), seed: i, said: 0 }); }); }
export const load = (n = 30) => k.guns.forEach((g) => (g.ammo = Math.max(g.ammo, Math.min(n, 99))));
export const mode = (m) => SH.start(m);
export function quiet() { k.trigger(false); k.aim(false); k.zs.length = 0; eye = null; seen = null; k.arsenal.items.length = 0; unsign(); }
export const aimAt = (x, y, z) => { const P = k.P, dx = x - P.pos.x, dz = z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(y - P.pos.y - 1.55, Math.hypot(dx, dz)); };
export const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), ease = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3;
export function setEye(e) { eye = e; }
const C = document.createElement('canvas'); C.width = 1920; C.height = 1080; const G = C.getContext('2d', { alpha: false });
/** The finished picture of this moment, in a 16:9 frame. */
function picture(s, t) { k.renderer.toneMappingExposure = base * (typeof s.light === 'function' ? s.light(t) : s.light ?? 1.25); k.render(); const D = k.renderer.domElement, f = Math.min(D.width / 16, D.height / 9), w = f * 16, h = f * 9; G.drawImage(D, (D.width - w) / 2, (D.height - h) / 2, w, h, 0, 0, 1920, 1080); }
export const state = { on: false, shot: '', i: 0, n: 0, err: '' };
async function ready(s) { quiet(); for (let i = 0; i < 200; i++) { k.zs.length = 0; step(0.05); } k.shells.length = 0; k.renderer.setPixelRatio(1); timers = []; { const w = k.world.weather, sky = s.sky ?? 'rain'; w.hold(sky); w.rain = sky === 'rain' ? .6 : 0; w.haze = 1; w.wet = .95; } await s.set(F); if (s.eye) eye = s.eye(0); for (let i = 0; i < (s.warm ?? 6); i++) { if (s.eye) eye = s.eye(0); step(1 / 60); if (i > (s.warm ?? 6) - 5) k.render(); } }
function move(s, i, sub = 1) { const t = i / FPS, slow = typeof s.slow === 'function' ? s.slow(t) : s.slow ?? 1; if (s.act) s.act(F, t, i); if (s.eye) eye = s.eye(t, t / s.secs); const real = clock; step(slow / FPS); clock = real + 1 / FPS; }
/** Look before filming: a sheet of moments from one shot. */
export async function sheet(name, cols = 3, rows = 3) { const s = SHOTS[name], n = Math.round(s.secs * FPS), S = document.createElement('canvas'), w = 1920 / cols, h = w * 9 / 16; S.width = 1920; S.height = h * rows; const g = S.getContext('2d'); await ready(s); let j = 0; const m = cols * rows; for (let i = 0; i < n && j < m; i++) { move(s, i); if (i >= Math.floor((j + 0.5) / m * n)) { picture(s, i / FPS); k.render(); g.drawImage(C, (j % cols) * w, Math.floor(j / cols) * h, w, h); j++; } } document.querySelector('#sheet')?.remove(); S.id = 'sheet'; S.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999'; document.body.append(S); return [name, n]; }
/** Several shots at once, a row each. */
export async function rows(names, cols = 5) { const S = document.createElement('canvas'), w = 1920 / cols, h = w * 9 / 16; S.width = 1920; S.height = 1080; const g = S.getContext('2d'); const told = []; for (const [r, name] of names.entries()) { const s = SHOTS[name], n = Math.round(s.secs * FPS); try { await ready(s); let j = 0; for (let i = 0; i < n && j < cols; i++) { move(s, i); if (i >= Math.floor((j + 0.3) / cols * n)) { picture(s, i / FPS); k.render(); g.drawImage(C, j * w, r * h, w, h); j++; } } told.push([name, k.zs.length]); } catch (e) { told.push([name, String(e.stack).slice(0, 300)]); } if (s.end) s.end(F); } document.querySelector('#sheet')?.remove(); S.id = 'sheet'; S.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999'; document.body.append(S); return told; }
const T = await import(/* @vite-ignore */ performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n)));
await document.fonts.load('600 40px Athiti', 'ก'); let signs = [];
/** Letters that stand in the city like a lit sign: seen by the camera, the fog and the mirror in the water. */
export function sign(lines, at, yaw, width, glow = 1.6) { const c = document.createElement('canvas'); c.width = 2048; c.height = 200 + lines.reduce((a, l) => a + l[1] * 1.45, 0); const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; let y = 60; for (const [t, size, font = '600'] of lines) { y += size * 1.2; g.font = `${font} ${size}px Athiti`; g.fillText(t, 1024, y); y += size * .25; } const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(width, width * c.height / 2048).translate(0, width * c.height / 4096, 0), new T.MeshBasicMaterial({ map: x, transparent: true, depthWrite: false, fog: false, color: new T.Color(glow, glow, glow * .96) })); m.position.set(...at); m.rotation.y = yaw; k.scene.add(m); signs.push(m); return m; }
export function unsign() { for (const m of signs) m.removeFromParent(); signs = []; }
const post = (u, b) => fetch('http://127.0.0.1:5199/' + u, { method: 'POST', body: b, headers: { 'Content-Type': 'text/plain' } }).then((r) => { if (!r.ok) throw Error(u + ' ' + r.status); });
export async function take(names) { state.on = true; state.err = ''; try { for (const name of names) { const s = SHOTS[name], n = Math.round(s.secs * FPS) + 6; Object.assign(state, { shot: name, i: 0, n }); await post(name + '/clear', ''); await ready(s); notes = []; clock = 0; timers = timers.map((q) => ({ ...q, at: 0.05 })); let busy = []; for (let i = 0; i < n; i++) { move(s, i); picture(s, i / FPS); const u = atob(C.toDataURL('image/jpeg', 0.95).slice(23)), b = new Uint8Array(u.length); for (let q = 0; q < u.length; q++) b[q] = u.charCodeAt(q); /* toBlob waits a second in a hidden page */ busy.push(post(`${name}/${String(i).padStart(5, '0')}`, b)); if (busy.length > 5) { await Promise.all(busy); busy = []; } state.i = i; } await Promise.all(busy); await post(name + '/sound', JSON.stringify(notes)); notes = null; s.end?.(F); } } catch (e) { state.err = String(e.stack ?? e); } notes = null; state.on = false; }
const F = { k, T, toys, name, also, clear, load, sign, unsign, V, SH, stand, crowd, place, quiet, mode, hero, aimAt, hide, see, lerp, mix, ease, out, setEye, wait, step };
export { F };
