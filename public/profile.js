// Debug: which functions take the time of the processor? `await (await import('/profile.js')).run(15, 'stand')`. Needs the header Document-Policy: js-profiling (the dev server sends it).
export async function run(secs = 15, mode = 'stand', part = 'tick', set) {
  const H = await import('/hitch.js'); let p; const start = () => { p = new Profiler({ sampleInterval: 1, maxBufferSize: 60000 }); }; start(); const r = await H.run(secs, mode, 2, set), t = await p.stop(), self = new Map(), all = new Map(); let n = 0;
  const name = (f) => { const F = t.frames[f]; return (F.name || '?') + '@' + (t.resources[F.resourceId] ?? '').split('/').pop().split('?')[0] + ':' + (F.line ?? ''); };
  for (const s of t.samples) { if (s.stackId === undefined) continue; n++; let k = t.stacks[s.stackId]; const top = name(k.frameId), seen = new Set(); self.set(top, (self.get(top) ?? 0) + 1); while (k) { const q = name(k.frameId); if (!seen.has(q)) { seen.add(q); all.set(q, (all.get(q) ?? 0) + 1); } k = k.parentId === undefined ? null : t.stacks[k.parentId]; } }
  const f = secs * 60, best = (m, c) => [...m].sort((a, b) => b[1] - a[1]).slice(0, c).map(([a, b]) => a + ' ' + ((b * (t.samples.at(-1).timestamp - t.samples[0].timestamp)) / t.samples.length / f).toFixed(3)); return { tick: r.tick, draw: r.draw, gpu: r.gpu, heap: r.heap, zs: window.kd.zs.length, self: best(self, 40), all: best(all, 60) };
}
