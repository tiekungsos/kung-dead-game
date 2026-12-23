// What stays when the night is over: a rank, three things to try for, and your own best. Nothing runs out, nothing is lost by staying away.
import { keep } from './keep';
import { L, type Both } from './lang';

export type Deeds = { kills: number; heads: number; melee: number; bosses: number; bursts: number; burns: number; multi: number; best: number; charms: number; pairs: number; points: number; won: number; crates: number; clean: number; smashed: number; stand: number; escape: number; zone: number; hunt: number; loot: number };
export const NONE = (): Deeds => ({ kills: 0, heads: 0, melee: 0, bosses: 0, bursts: 0, burns: 0, multi: 0, best: 0, charms: 0, pairs: 0, points: 0, won: 0, crates: 0, clean: 0, smashed: 0, stand: 0, escape: 0, zone: 0, hunt: 0, loot: 0 });
interface Aim { id: string; k: keyof Deeds; n: number; xp: number; text: Both; /** within one match */ once?: boolean }
const A = (id: string, k: keyof Deeds, n: number, xp: number, en: string, th: string, once = false): Aim => ({ id, k, n, xp, text: { en, th }, once });
const AIMS: Aim[] = [
  A('k150', 'kills', 150, 500, 'Kill 150', 'ฆ่าให้ครบ 150 ตัว'), A('h40', 'heads', 40, 500, 'Kill 40 with shots to the head', 'ยิงหัวตาย 40 ตัว'), A('m25', 'melee', 25, 500, 'Kill 25 hand to hand', 'ฆ่าด้วยอาวุธประชิด 25 ตัว'), A('b2', 'bosses', 2, 600, 'Bring down 2 bosses', 'ล้มบอส 2 ตัว'),
  A('x20', 'bursts', 20, 450, 'Burst 20 glowing growths', 'ยิงก้อนเรืองแสงแตก 20 ก้อน'), A('f20', 'burns', 20, 450, 'Set 20 on fire', 'เผาซอมบี้ 20 ตัว'), A('mk5', 'multi', 5, 600, 'Kill 4 at once, 5 times', 'ฆ่ารวด 4 ตัวในพริบตา 5 ครั้ง'), A('c30', 'best', 30, 700, 'Reach a streak of 30', 'ฆ่าต่อเนื่องให้ถึง 30 ตัว', true),
  A('ch6', 'charms', 6, 600, 'Take 6 charms in one match', 'เก็บของขลัง 6 ชิ้นในตาเดียว', true), A('p1', 'pairs', 1, 800, 'Join two charms that belong together', 'รวมของขลังที่เป็นคู่กัน'), A('w2', 'won', 2, 700, 'Win twice', 'ชนะ 2 ครั้ง'), A('cl', 'clean', 1, 900, 'Win without falling', 'ชนะโดยไม่ล้มเลย'),
  A('s12', 'smashed', 12, 400, 'Break 12 walls, pillars or cars', 'พังกำแพง เสา หรือรถ 12 อย่าง'), A('cr8', 'crates', 8, 500, 'Grab 8 supply crates', 'เก็บลังเสบียง 8 ลัง'), A('st', 'stand', 1, 700, 'Last all 6 waves in Hold Out', 'รอดครบ 6 คลื่นในยืนหยัด'), A('es', 'escape', 1, 700, 'Catch the train', 'ขึ้นรถไฟให้ทัน'), A('hu', 'hunt', 1, 800, 'Bring down all 4 bosses in one match', 'ล้มบอสครบ 4 ตัวในตาเดียว'), A('pt', 'points', 12000, 700, 'Score 12,000 in one match', 'ทำ 12,000 แต้มในตาเดียว', true),
];
/** From the first night to the last: what people would call you. */
const TITLES: [number, Both][] = [[1, { en: 'Survivor', th: 'คนรอดตาย' }], [3, { en: 'Night watch', th: 'ยามราตรี' }], [6, { en: 'Corpse handler', th: 'สัปเหร่อ' }], [10, { en: 'Ghost catcher', th: 'หมอผี' }], [15, { en: 'Demon breaker', th: 'มือปราบผี' }], [21, { en: 'Guardian of Siam', th: 'ผู้พิทักษ์สยาม' }], [30, { en: 'Legend of Krung Thep', th: 'ตำนานกรุงเทพฯ' }]];
export const costOf = (rank: number) => Math.round((900 + rank * 420 + rank * rank * 14) / 50) * 50;
interface Kept { rank: number; xp: number; aims: [string, number][]; done: string[]; games: number }
export interface Gain { from: { rank: number; xp: number }; to: { rank: number; xp: number }; xp: number; aims: { text: Both; was: number; now: number; n: number; xp: number; done: boolean }[] }
export class Rank {
  s: Kept; now = NONE();
  constructor() { let s: Partial<Kept> = {}; try { s = JSON.parse(keep.getItem('kd.rank') ?? '{}') as Partial<Kept>; } catch { /* unreadable: begin again */ } const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d); this.s = { rank: Math.max(1, Math.floor(n(s.rank, 1))), xp: n(s.xp, 0), aims: Array.isArray(s.aims) ? s.aims.filter((q) => Array.isArray(q) && AIMS.some((a) => a.id === q[0])).map(([a, b]) => [a, n(b, 0)] as [string, number]).slice(0, 3) : [], done: Array.isArray(s.done) ? s.done.filter((q) => typeof q === 'string').slice(-9) : [], games: n(s.games, 0) }; this.fill(); }
  private fill() { const easy = ['k150', 'x20', 'b2'], S = this.s; while (S.aims.length < 3) { const l = AIMS.filter((a) => !S.aims.some((q) => q[0] === a.id) && !S.done.includes(a.id)), a = (S.games === 0 && l.find((q) => easy.includes(q.id))) || l[Math.floor(Math.random() * l.length)]; if (!a) break; S.aims.push([a.id, 0]); } }
  private write() { keep.setItem('kd.rank', JSON.stringify(this.s)); }
  get cost() { return costOf(this.s.rank); }
  get title(): Both { return TITLES.filter(([n]) => n <= this.s.rank).pop()![1]; }
  /** The three aims as they stand, counting this match too. */
  aims() { return this.s.aims.map(([id, was]) => { const a = AIMS.find((q) => q.id === id)!, v = a.once ? this.now[a.k] : was + this.now[a.k]; return { id, text: a.text, was: Math.min(a.n, a.once ? 0 : was), now: Math.min(a.n, v), n: a.n, xp: a.xp, done: v >= a.n }; }); }
  /** The match is over: count it, and say what came of it. */
  close(points: number): Gain {
    const S = this.s, from = { rank: S.rank, xp: S.xp }, aims = this.aims(); let xp = Math.round(Math.max(0, points) / 4) + 60; for (const a of aims) if (a.done) { xp += a.xp; S.done.push(a.id); } S.done = S.done.slice(-9); S.aims = aims.filter((a) => !a.done).map((a) => { const q = AIMS.find((b) => b.id === a.id)!; return [a.id, q.once ? 0 : a.now] as [string, number]; }); S.games++; S.xp += xp; while (S.xp >= costOf(S.rank)) { S.xp -= costOf(S.rank); S.rank++; } this.fill(); this.write(); this.now = NONE(); return { from, to: { rank: S.rank, xp: S.xp }, xp, aims };
  }
}
/** Something worth a word while it happens. */
export const FEATS = { m3: () => L('Triple', 'สามศพ'), m4: () => L('Four at once', 'สี่ศพรวด'), m6: () => L('Massacre', 'ล้างบาง'), m10: () => L('Cremation', 'ฌาปนกิจหมู่'), head: () => L('Five heads in a row', 'ยิงหัวติดกัน 5'), brink: () => L('Back from the brink', 'เฉียดตาย'), s25: () => L('Streak of 25', 'ต่อเนื่อง 25'), s50: () => L('Streak of 50', 'ต่อเนื่อง 50'), s100: () => L('Streak of 100', 'ต่อเนื่อง 100') };
