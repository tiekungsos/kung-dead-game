// Plays the noted sounds of every shot again through the game's own sound engine, off line, on the trailer's clock. Sends the result to art/film/shots/mix.
import FULL from './cut.json'; import { Sound } from '../../src/audio.ts';
/** `CUT` may be another list of shots, for a short clip. */
export async function render(CUT = FULL) {
  const at = 'http://127.0.0.1:5199/', B = CUT.beat, total = CUT.cut.reduce((a, c) => a + c[1], 0) * B + 1, sr = 48000, c = new OfflineAudioContext(2, Math.ceil(total * sr), sr), was = window.AudioContext;
  c.createMediaElementSource = () => c.createGain(); /* the score is laid in afterwards */ window.AudioContext = function () { return c; }; const s = new Sound(); s.unlock(); window.AudioContext = was; await new Promise((r) => setTimeout(r, 6000));
  const events = []; let t = 0; for (const [name, beats, from = 0] of CUT.cut) { const l = await (await fetch(at + name + '/sound', { cache: 'no-store' })).json(); for (const [when, what, a] of l) if (when >= from && when < from + beats * B - 0.01) events.push([t + when - from, what, a]); t += beats * B; }
  events.sort((a, b) => a[0] - b[0]); const slots = new Map(); for (const e of events) { const q = Math.max(1, Math.round(e[0] * sr / 128)); (slots.get(q) ?? slots.set(q, []).get(q)).push(e); }
  const quiet = new Set(['walls']); let bad = 0; const count = {};
  for (const [q, l] of slots) void c.suspend(q * 128 / sr).then(() => { s.voices = 0; for (const [, w, a] of l) { if (quiet.has(w)) continue; count[w] = (count[w] ?? 0) + 1; try { s[w](...a); } catch { bad++; } } void c.resume(); });
  const out = await c.startRendering(), n = out.length, d = new Float32Array(n * 2), L = out.getChannelData(0), R = out.getChannelData(1); let top = 0; for (let i = 0; i < n; i++) { d[i * 2] = L[i]; d[i * 2 + 1] = R[i]; top = Math.max(top, Math.abs(L[i])); }
  await fetch(at + 'mix/clear', { method: 'POST', body: '' }); await fetch(at + 'mix/pcm', { method: 'POST', body: d.buffer }); return { secs: total, events: events.length, bad, top, count };
}
