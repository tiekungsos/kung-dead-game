// Debug: the five ways of playing, alone, in quick time. Load with ?auto=1&god=1&n=60&q=low.
//   await modes.far(30)          how far everything is on foot, over many fresh set-ups
//   await modes.play('zone')     a whole match played by a simple robot; returns the length, the points and what happened
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), stat = (l) => { l.sort((a, b) => a - b); return [l[0], l[l.length >> 1], l[l.length - 1]].map(Math.round); };
const walk = (a, b) => { const S = kd.world.space; S.aim(b.x, b.y, b.z); return S.route(a.x, a.y, a.z, 2).left; };
export function far(n = 30) { const out = [], legs = [], bad = [], ms = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); kd.setUp('escape'); ms.push(performance.now() - t0); const s = kd.world.spots; let at = s.start.clone(), sum = 0; const left = [...s.fuse]; const go = (p) => { const d = walk(at, p); if (d < 0) bad.push([at.toArray(), p.toArray()]); legs.push(d); sum += d; at = p.clone(); }; while (left.length) { left.sort((a, b) => walk(at, a) - walk(at, b)); go(left.shift()); } go(s.panel); go(s.train); out.push(sum); } return { whole: stat(out), leg: stat(legs), unreachable: bad, ms: stat(ms) }; }
export async function play(mode, { every = 1 / 20, shoot = true } = {}) {
  const k = kd, P = k.P, m = k.mission; k.zs.length = 0; k.setUp(mode); k.god(true); k.arsenal.endless = true; k.swap(2); P.third = false; const log = [], secs = { t: 0 }, V = P.pos.clone().constructor; let last = '', stuck = 0, i = 0, crowd = 0, peak = 0; const say = () => { const h = m.head(P.pos), s = h.title; if (s !== last) { last = s; log.push(`${Math.round(m.past)}s ${s}`); } };
  for (; !k.won && i < 320 / every; i++) {
    const g = m.goal; if (g && !(m.mode === 'zone' && m.inside) && m.mode !== 'hunt') { const a = m.path[1] ?? m.path[0] ?? g, d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z) || 1, v = 4.4 * every; if (Math.hypot(g.x - P.pos.x, g.z - P.pos.z) > 1) { P.pos.x += ((a.x - P.pos.x) / d) * Math.min(d, v); P.pos.z += ((a.z - P.pos.z) / d) * Math.min(d, v); P.pos.y += (a.y - P.pos.y) * Math.min(1, v / d); } }
    if (m.mode === 'escape' && i % 6 === 0) { const it = k.interact(); if (it && /fuse|train|ฟิวส์|รถไฟ/.test(it.text)) it.run(); }
    if (shoot && i % 8 === 0) { const l = k.zs.filter((z) => ['chase', 'attack', 'rise', 'stun'].includes(z.state)).sort((a, b) => (b === k.boss) - (a === k.boss) || Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z))[0]; if (l && Math.hypot(l.x - P.pos.x, l.z - P.pos.z) < 40) k.damage(l, 'body', l === k.boss ? 140 : 60, new V(1, 0, 0), new V(l.x, l.y + 1, l.z)); }
    k.darkT = 99; k.tick(every); say(); const a = k.zs.filter((z) => ['chase', 'attack', 'rise'].includes(z.state)).length; crowd += a; peak = Math.max(peak, a); if (i % 200 === 0) await wait(0);
  }
  const e = k.net.end; return { mode, ended: e?.why, secs: Math.round(e?.secs ?? -1), points: e?.l[0].points, kills: e?.l[0].kills, crowd: Math.round(crowd / i), peak, refused: k.solo.refused, log: log.length > 14 ? [...log.slice(0, 8), '…', ...log.slice(-4)] : log, page: document.querySelector('#lead').innerText };
}
