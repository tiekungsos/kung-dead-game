// The referee of one match. The leader's browser moves the dead, but it does not decide who wins: it only claims
// "seat 3 killed number 512". The server keeps its own list of the dead, checks every claim against it and against what
// that player was seen doing, and only then writes points. Ranking, time and the end of the match are decided here.

export const LIMIT = { match: 15 * 60, hold: 45, evidence: 14, range: 135, burst: 80, rate: 10, births: 22 };
/** Points for each kind. Same table as TYPE.pay in src/main.ts. */
export const POINTS = { drowned: 50, runner: 70, swimmer: 110, climber: 110, bloater: 160, mimic: 180, hunter: 2000 };
const HEAD = 1.5, ELITE = 1500, KNEEL = 300, num = (v) => (Number.isFinite(v) ? v : 0);

export class Referee {
  /** @param {{ now?: () => number, seats: number[] }} o */
  constructor({ now = () => Date.now(), seats }) { this.now = now; this.startedAt = now(); this.endedAt = 0; this.why = ''; this.dead = new Map(); this.stage = 0; this.stageAt = this.startedAt; this.refused = {}; this.born = 0; this.players = new Map(); for (const id of seats) this.add(id); }
  add(id) { if (!this.players.has(id)) this.players.set(id, { id, points: 0, kills: 0, hunts: 0, x: 0, z: 0, seen: 0, did: -1e12, bucket: LIMIT.burst, at: this.now(), left: 0 }); }
  no(why) { this.refused[why] = (this.refused[why] ?? 0) + 1; return false; }
  get over() { return this.endedAt > 0; }
  seconds() { return ((this.endedAt || this.now()) - this.startedAt) / 1000; }

  /** Anything that can hurt: a shot, a blow, a throw, a barrel, a switch. */
  act(id) { const p = this.players.get(id); if (p) p.did = this.now(); }
  /** Where a player says they are (their own snapshot). */
  place(id, x, z) { const p = this.players.get(id); if (p && Number.isFinite(x) && Number.isFinite(z)) { p.x = x; p.z = z; p.seen = this.now(); } }
  /** New dead, announced by the leader before anyone can kill them. */
  arrive(l) { if (!Array.isArray(l)) return; for (const q of l.slice(0, 60)) { const id = q?.id | 0; if (id < 1 || id > 65535 || !(q.kind in POINTS)) continue; if (this.dead.has(id) && !this.dead.get(id).down) continue; if (this.born > 220 + this.seconds() * LIMIT.births) { this.no('births'); return; } this.born++; this.dead.set(id, { kind: q.kind, elite: !!q.name, x: num(q.x), z: num(q.z), down: 0, falls: 0 }); } if (this.dead.size > 4000) for (const [k, v] of this.dead) { if (v.down && this.now() - v.down > 30000) this.dead.delete(k); if (this.dead.size < 3000) break; } }
  /** Where the leader has them now. */
  move(id, x, z) { const q = this.dead.get(id); if (q) { q.x = x; q.z = z; } }

  /** The leader's claim. Returns the points given, or false when it does not hold up. */
  claim(by, m) {
    if (this.over) return false; const p = this.players.get(by), q = this.dead.get(m?.id | 0), t = this.now(); if (!p) return this.no('who'); if (!q) return this.no('unknown');
    if (q.down && (t - q.down < 4000 || q.falls > 3)) return this.no('twice'); if (t - p.did > LIMIT.evidence * 1000) return this.no('idle'); if (p.seen && Math.hypot(p.x - q.x, p.z - q.z) > LIMIT.range) return this.no('far');
    p.bucket = Math.min(LIMIT.burst, p.bucket + ((t - p.at) / 1000) * LIMIT.rate); p.at = t; if (p.bucket < 1) return this.no('fast'); p.bucket--;
    const kneel = q.kind === 'hunter' && !!m.kneel; if (kneel && q.falls > 4) return this.no('twice'); q.falls++; if (!kneel) q.down = t;
    const pts = kneel ? KNEEL : q.elite ? ELITE : Math.round(POINTS[q.kind] * (m.head ? HEAD : 1)); q.elite = false; p.points += pts; if (!kneel) p.kills++; if (kneel || pts >= 1000) p.hunts++; return pts;
  }
  /** The mission moves one step at a time, and the generator has to be held for as long as it takes. */
  step(stage) { if (this.over || stage <= this.stage) return; if (stage !== this.stage + 1) return void this.no('skip'); const t = this.now(); if (stage === 3 && t - this.stageAt < LIMIT.hold * 1000) return void this.no('hold'); this.stage = stage; this.stageAt = t; if (stage >= 5) this.finish('escaped'); }
  leave(id) { const p = this.players.get(id); if (p && !p.left) p.left = this.now(); }
  back(id) { const p = this.players.get(id); if (p) p.left = 0; }
  tick() { if (!this.over && this.seconds() >= LIMIT.match) this.finish('time'); return this.over; }
  finish(why) { if (this.over) return; this.endedAt = this.now(); this.why = why; }

  /** Most points first; equal points share a place (1, 2, 2, 4). Whoever walked out comes after everyone who stayed. */
  table() { const l = [...this.players.values()], better = (a, b) => (!a.left !== !b.left ? !a.left : a.points > b.points); return l.map((p) => ({ id: p.id, rank: 1 + l.filter((q) => better(q, p)).length, points: p.points, kills: p.kills, hunts: p.hunts, left: !!p.left, playtimeSec: Math.max(0, Math.round(((p.left || this.endedAt || this.now()) - this.startedAt) / 1000)) })).sort((a, b) => a.rank - b.rank || a.id - b.id); }
}
