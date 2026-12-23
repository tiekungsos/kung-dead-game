// The referee of one match, on the server for matches with others and in the page for a match alone: the same rules either way.
// The leader's browser moves the dead, but it does not decide who wins: it only claims "seat 3 killed number 512". The referee
// keeps its own list of the dead, the zones and the crates, checks every claim against it and against what that player was
// seen doing, and only then writes points. Ranking, time and the end of the match are decided here.
import { MODES, RULES } from './modes.mjs';

export const LIMIT = { evidence: 14, range: 135, burst: 80, rate: 10, births: 26 };
/** Points for each kind. Same table as TYPE.pay in src/main.ts. */
export const POINTS = { drowned: 50, runner: 70, swimmer: 110, climber: 110, bloater: 160, mimic: 180, hunter: 2000, leaper: 120, siren: 600, spitter: 140, imp: 60, riot: 160, charger: 260, giant: 1500, bull: 1500, pret: 1500, naga: 1500 };
const HEAD = 1.5, ELITE = 1500, KNEEL = 300, num = (v) => (Number.isFinite(v) ? v : 0), spot = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite), HARM = new Set(['shot', 'slash', 'throw', 'shell', 'barrel', 'hits', 'burn', 'shock', 'wshock']);

export class Referee {
  constructor({ now = () => Date.now(), seats, mode = 'escape' }) { this.now = now; this.mode = mode; this.secs = MODES[mode].secs; this.startedAt = this.ticked = now(); this.endedAt = 0; this.why = ''; this.dead = new Map(); this.stage = 0; this.stageAt = this.startedAt; this.refused = {}; this.born = 0; this.fuses = null; this.zone = null; this.zones = 0; this.crates = new Map(); this.made = 0; this.bosses = 0; this.players = new Map(); for (const id of seats) this.add(id); }
  add(id) { if (!this.players.has(id)) this.players.set(id, { id, points: 0, kills: 0, hunts: 0, x: 0, y: 0, z: 0, down: false, seen: 0, did: -1e12, bucket: LIMIT.burst, at: this.now(), left: 0, falls: 0, outAt: 0 }); }
  no(why) { this.refused[why] = (this.refused[why] ?? 0) + 1; return false; }
  get over() { return this.endedAt > 0; }
  seconds() { return ((this.endedAt || this.now()) - this.startedAt) / 1000; }

  /** One message of the game. `leads`: it comes from the leader. Returns what everybody should hear about points. */
  hear(id, leads, m) {
    if (this.over) return []; if (HARM.has(m.t)) this.act(id); if (!leads) return [];
    if (m.t === 'wborn') this.arrive(m.l); else if (m.t === 'wspots') this.fuses ??= Array.isArray(m.l) && m.l.every(spot) ? m.l.slice(0, 5).map((p) => ({ p, done: false })) : null; else if (m.t === 'wzone') this.circle(m); else if (m.t === 'wcrate') this.lay(m);
    else if (m.t === 'wkill') return this.claim(m.by | 0, m) || []; else if (m.t === 'wtake') return this.take(m.by | 0, m.id | 0) || []; else if (m.t === 'wtask') return this.task(m.by | 0, m.i | 0) || []; return [];
  }
  give(p, n) { n = Math.round(n); p.points += n; return { t: 'point', by: p.id, n }; }
  /** Anything that can hurt: a shot, a blow, a throw, a barrel, a switch. */
  act(id) { const p = this.players.get(id); if (p) p.did = this.now(); }
  /** Where a player says they are (their own snapshot). */
  place(id, x, y, z, down = false) { const p = this.players.get(id); if (p && [x, y, z].every(Number.isFinite)) { p.x = x; p.y = y; p.z = z; if (down && !p.down && !p.outAt && ++p.falls >= RULES.lives) p.outAt = this.now(); p.down = down || p.outAt > 0; p.seen = this.now(); } }
  /** How often this one may still get up again. */
  lives(p) { return Math.max(0, RULES.lives - p.falls); }
  near(p, [x, y, z], r) { return p.seen > 0 && Math.hypot(p.x - x, p.z - z) < r && Math.abs(p.y - y) < 3.2; }
  /** New dead, announced by the leader before anyone can kill them. */
  arrive(l) { if (!Array.isArray(l)) return; for (const q of l.slice(0, 60)) { const id = q?.id | 0; if (id < 1 || id > 65535 || !Object.hasOwn(POINTS, q.kind)) continue; if (this.dead.has(id) && !this.dead.get(id).down) continue; if (this.born > 220 + this.seconds() * LIMIT.births) { this.no('births'); return; } this.born++; this.dead.set(id, { kind: q.kind, elite: !!q.name, x: num(q.x), z: num(q.z), down: 0, falls: 0 }); } if (this.dead.size > 4000) for (const [k, v] of this.dead) { if (v.down && this.now() - v.down > 30000) this.dead.delete(k); if (this.dead.size < 3000) break; } }
  /** Where the leader has them now. */
  move(id, x, z) { const q = this.dead.get(id); if (q) { q.x = x; q.z = z; } }

  /** The leader says somebody killed something. A boss pays everyone who hurt it, by how much. */
  claim(by, m) {
    if (this.over) return false; const p = this.players.get(by), q = this.dead.get(m?.id | 0), t = this.now(); if (!p) return this.no('who'); if (!q) return this.no('unknown');
    if (q.down && (t - q.down < 4000 || q.falls > 3)) return this.no('twice'); if (t - p.did > LIMIT.evidence * 1000) return this.no('idle'); if (p.seen && Math.hypot(p.x - q.x, p.z - q.z) > LIMIT.range) return this.no('far');
    p.bucket = Math.min(LIMIT.burst, p.bucket + ((t - p.at) / 1000) * LIMIT.rate); p.at = t; if (p.bucket < 1) return this.no('fast'); p.bucket--;
    const kneel = q.kind === 'hunter' && !!m.kneel; if (kneel && q.falls > 4) return this.no('twice'); q.falls++; if (!kneel) q.down = t;
    const big = !kneel && (q.elite || q.kind === 'hunter'), pts = kneel ? KNEEL : q.elite ? ELITE : POINTS[q.kind] * (m.head ? HEAD : 1) * (MODES[this.mode].kill ?? 1); q.elite = false; if (!kneel) p.kills++; if (!big) return [this.give(p, pts)];
    p.hunts++; const l = (Array.isArray(m.share) ? m.share : []).slice(0, 8).map(([id, n]) => [this.players.get(id | 0), Math.max(0, num(n))]).filter(([a, n]) => a && n > 0 && t - a.did < 120000), sum = l.reduce((s, [, n]) => s + n, 0), out = sum > 0 ? l.map(([a, n]) => this.give(a, Math.round((pts * n) / sum))) : [this.give(p, pts)];
    if (++this.bosses >= RULES.bosses && this.mode === 'hunt') this.finish('cleared'); return out;
  }
  /** A new circle to stand in: only when the last one has had its time, and not across town. */
  circle(m) { if (this.mode !== 'zone' || !spot(m.p)) return; const t = this.now(); if (this.zone && (t - this.zone.at < (RULES.zoneEvery - 5) * 1000 || Math.hypot(this.zone.p[0] - m.p[0], this.zone.p[2] - m.p[2]) > 130)) return void this.no('zone'); this.tick(); this.zone = { p: m.p, at: t }; this.zones++; }
  lay(m) { const id = m.id | 0; if (this.mode !== 'loot' || !spot(m.p) || id < 1 || this.crates.has(id)) return; if ([...this.crates.values()].filter((c) => !c.by).length >= RULES.crates || this.made > 6 + this.seconds() * 1.5) return void this.no('crates'); this.made++; this.crates.set(id, { p: m.p, by: 0 }); }
  take(by, id) { const p = this.players.get(by), c = this.crates.get(id); if (!p || !c || c.by) return this.no('crate'); if (!this.near(p, c.p, 5)) return this.no('far'); c.by = by; return [this.give(p, RULES.crate)]; }
  /** A piece of the escape: fuse 0-2, the fuse box 3, the train 4. */
  task(by, i) { const p = this.players.get(by), q = this.fuses?.[i]; if (this.mode !== 'escape' || !p || !q || q.done) return this.no('task'); if (!this.near(p, q.p, 7)) return this.no('far'); q.done = true; return [this.give(p, [RULES.fuse, RULES.fuse, RULES.fuse, RULES.panel, RULES.train][i])]; }
  /** The escape moves one step at a time: fuses, power (held for as long as it takes), train. */
  step(stage) { if (this.over || this.mode !== 'escape' || stage <= this.stage) return; if (stage !== this.stage + 1) return void this.no('skip'); const t = this.now(); if (stage === 2 && t - this.stageAt < (RULES.hold - 4) * 1000) return void this.no('hold'); this.stage = stage; this.stageAt = t; if (stage >= 3) this.finish('escaped'); }
  leave(id) { const p = this.players.get(id); if (p && !p.left) p.left = this.now(); }
  back(id) { const p = this.players.get(id); if (p) p.left = 0; }
  tick() {
    if (this.over) return true; const t = this.now(), dt = Math.min(2, (t - this.ticked) / 1000); this.ticked = t;
    if (this.zone) for (const p of this.players.values()) { p.in = !p.left && !p.down && t - p.seen < 3000 && this.near(p, this.zone.p, RULES.zoneR + 0.5); if (p.in) p.points += RULES.zoneRate * dt; }
    const on = [...this.players.values()].filter((p) => !p.left); if (on.length && on.every((p) => p.outAt && t - p.outAt > 2500)) this.finish('wiped'); // nobody is left to get up
    if (this.seconds() >= this.secs) this.finish('time'); return this.over;
  }
  finish(why) { if (this.over) return; this.endedAt = this.now(); this.why = why; }
  score() { return { t: 'score', mode: this.mode, left: Math.max(0, Math.round(this.secs - this.seconds())), bosses: this.bosses, l: this.table().map((p) => [p.id, p.rank, p.points, p.kills, this.lives(this.players.get(p.id))]) }; }

  /** Most points first; equal points share a place (1, 2, 2, 4). Whoever walked out comes after everyone who stayed. */
  table() { const l = [...this.players.values()].map((p) => ({ ...p, points: Math.round(p.points) })), better = (a, b) => (!a.left !== !b.left ? !a.left : a.points > b.points); return l.map((p) => ({ id: p.id, rank: 1 + l.filter((q) => better(q, p)).length, points: p.points, kills: p.kills, hunts: p.hunts, left: !!p.left, playtimeSec: Math.max(0, Math.round(((p.left || this.endedAt || this.now()) - this.startedAt) / 1000)) })).sort((a, b) => a.rank - b.rank || a.id - b.id); }
}
