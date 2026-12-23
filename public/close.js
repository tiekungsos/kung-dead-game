// Debug: the dead at arm's length in the game's own light. close(kind, count, cols): 'sit' | 'float' | 'flat' | 'wall'
export default function (kind = 'flat', count = 6, cols = 3) {
  const R = kd.world.ruin, sit = new Set(R.o.rests.filter((r) => r.sit).map((r) => r.row)), G = R.o.gore.old, l = kind === 'wall' ? G.filter((s) => s.tile > 7 && s.tile < 15 && ![10, 11].includes(s.tile) && s.y > 6) : R.dead.filter((d) => (kind === 'float' ? d.y < 0.3 : kind === 'sit' ? sit.has(d.row) && d.y > 0.4 : !sit.has(d.row) && d.y > 0.4)), pick = Array.from({ length: count }, (_, i) => l[Math.floor(((i + 0.5) * l.length) / count)]);
  return pick.map((d) => { const y = kind === 'float' ? 0 : kind === 'wall' ? kd.world.ground(d.x, d.z, d.y) : d.y; let a = d.yaw ?? 0; if (kind === 'wall') { const e = d.m.elements; a = Math.atan2(e[8], e[10]); } const r = kind === 'wall' ? 2 : 1.9; return [d.x + Math.sin(a) * r, y, d.z + Math.cos(a) * r, d.x, kind === 'wall' ? d.y : y + 0.25, d.z]; });
}
