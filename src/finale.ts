// How a match ends: the picture goes dark on a temple bell, and when it comes back everybody stands in the flooded road.
// Lived through it: the sun is coming up behind them. Did not: it is still night, and something stands behind them.
import { t, L, put, type Both } from './lang';
import * as THREE from 'three';
export interface Who { id: number; name: string; points: number; kills: number; rank: number; left: boolean; me: boolean }
export interface Sum { word: Both; how: Both; won: boolean; who: Who[]; secs: number; best?: { was: number; fresh: boolean }; team: boolean }
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export class Finale {
  /** seconds since the end, and whether the road is on screen yet */ t = 0; on = false; private tags = new Map<number, HTMLElement>(); private v = new THREE.Vector3(); private nums: { e: HTMLElement; to: number; show: (n: number) => string }[] = [];
  constructor(readonly sum: Sum) {
    const s = sum, me = s.who.find((w) => w.me), box = $('#end'), list = $('#end-sum'); document.body.classList.add('done', s.won ? 'lived' : 'lost'); box.hidden = false; $('#veil').classList.add('shut'); put($('#end-word'), () => t(s.word)); put($('#end-how'), () => t(s.how)); list.textContent = '';
    const row = (name: Both, to: number, show: (n: number) => string, note?: Both) => { const i = document.createElement('li'), b = document.createElement('b'), n = document.createElement('span'); b.textContent = show(0); put(n, () => t(name)); i.append(b, n); if (note) { const q = document.createElement('em'); put(q, () => t(note)); i.append(q); } list.append(i); this.nums.push({ e: b, to, show }); }, whole = (n: number) => Math.round(n).toLocaleString();
    if (s.team && me) row({ en: `of ${s.who.length}`, th: `จาก ${s.who.length} คน` }, me.rank, (n) => L('No. ', 'ที่ ') + Math.max(1, Math.round(n)));
    if (me) { row({ en: 'points', th: 'แต้ม' }, me.points, whole, s.best ? (s.best.fresh ? { en: 'New best', th: 'สถิติใหม่' } : { en: `Best ${s.best.was.toLocaleString()}`, th: `สถิติ ${s.best.was.toLocaleString()}` }) : undefined); if (s.best?.fresh) list.lastElementChild!.classList.add('fresh'); row({ en: 'killed', th: 'ฆ่าได้' }, me.kills, whole); }
    row({ en: 'time', th: 'เวลา' }, s.secs, clock); const gone = s.who.filter((w) => w.left); if (gone.length) { const i = document.createElement('li'); i.className = 'gone'; put(i, () => L('Left early: ', 'ออกก่อนจบ: ') + gone.map((w) => w.name).join(', ')); list.append(i); }
  }
  /** True once, when the road should take the place of the match. */
  step(dt: number) { this.t += dt; if (!this.on && this.t > 1.15) { this.on = true; $('#veil').classList.remove('shut'); document.body.classList.add('shown'); return true; } const k = Math.min(1, Math.max(0, (this.t - 2.5) / 1.3)), e = 1 - (1 - k) ** 3; for (const n of this.nums) { const x = n.show(n.to * e); if (n.e.textContent !== x) n.e.textContent = x; } return false; }
  /** Name and points over every head. */
  names(cam: THREE.Camera, heads: Map<number, { head: THREE.Vector3 }>) {
    const box = $('#end-names'), many = this.sum.who.length > (innerWidth < innerHeight ? 3 : innerHeight < 500 ? 5 : 8); if (this.sum.who.length < 2) return; box.classList.toggle('many', many);
    for (const w of this.sum.who) { const h = heads.get(w.id); if (!h || w.left) continue; let e = this.tags.get(w.id); if (!e) { e = document.createElement('div'); const r = document.createElement('i'), b = document.createElement('b'), n = document.createElement('span'); r.textContent = this.sum.team && w.points >= 0 ? String(w.rank) : ''; b.textContent = w.name; put(n, () => (w.points >= 0 ? L(`${w.points.toLocaleString()} points`, `${w.points.toLocaleString()} แต้ม`) : L(`${w.kills} killed`, `ฆ่าได้ ${w.kills}`))); e.append(r, b, n); e.className = (w.me ? 'me ' : '') + (w.rank === 1 && this.sum.team ? 'first' : ''); box.append(e); this.tags.set(w.id, e); } this.v.copy(h.head).project(cam); e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px,${((1 - this.v.y) / 2) * innerHeight}px)`; }
  }
}
