// Who says what, and when. The lines are recordings made once with Paxa Labs (tools/make-voices.mjs, public/talk); spoken Thai, with
// the words under the picture in the language of the interface. Nobody talks over themselves, and nobody repeats themselves at once.
import type { Vector3 } from 'three';
import type { HeroId } from './hero';
import type { Sound } from './audio';
import { keep } from './keep';
import { L, put } from './lang';
export type Who = HeroId | 'station' | 'lure_woman' | 'lure_girl' | 'lure_whisper' | 'lure_old';
interface Line { th: string; en: string; /** strong language */ x?: 1 }
/** How much a line matters, how often it may be tried, and how long before the same kind comes again. */
const RULE: Record<string, { rank: number; odds: number; gap: number }> = {
  start: { rank: 2, odds: 1, gap: 30 }, gun: { rank: 2, odds: 0.85, gap: 4 }, big: { rank: 3, odds: 1, gap: 6 }, ammo: { rank: 1, odds: 0.3, gap: 14 }, med: { rank: 1, odds: 0.6, gap: 10 }, reload: { rank: 1, odds: 0.3, gap: 11 }, dry: { rank: 3, odds: 0.9, gap: 8 },
  hurt: { rank: 3, odds: 0.6, gap: 5 }, low: { rank: 4, odds: 1, gap: 22 }, spree: { rank: 2, odds: 1, gap: 13 }, boss: { rank: 4, odds: 1, gap: 20 }, win: { rank: 4, odds: 1, gap: 8 }, throw: { rank: 2, odds: 0.6, gap: 8 }, find: { rank: 2, odds: 0.9, gap: 4 }, run: { rank: 5, odds: 1, gap: 12 }, down: { rank: 6, odds: 1, gap: 4 }, ally: { rank: 4, odds: 1, gap: 0 }, call: { rank: 1, odds: 1, gap: 0 }, open: { rank: 1, odds: 1, gap: 30 }, power: { rank: 3, odds: 1, gap: 30 }, train: { rank: 3, odds: 1, gap: 30 }, late: { rank: 3, odds: 1, gap: 60 } };

export class Talk {
  private lines: Record<string, Record<string, Line[]>> | null = null; private takes = new Map<string, Promise<AudioBuffer | null>>(); private busy = new Map<string, { until: number; rank: number; stop: () => void }>(); private next = new Map<string, number>(); private last = new Map<string, number>(); private lured = 0; private sub = document.querySelector<HTMLElement>('#sub')!; private hide = 0;
  /** Swearing may be turned off. */ strong = keep.getItem('kd.strong') !== '0';
  constructor(private sound: Sound, private name: (who: Who) => string) { void fetch('talk/lines.json').then((r) => r.json()).then((l) => { this.lines = l; }).catch(() => {}); }
  private take(who: string, cue: string, i: number) { const k = `${who}/${cue}${i}`; let p = this.takes.get(k); if (!p) this.takes.set(k, (p = this.sound.fetch(`talk/${k}.mp3`))); return p; }
  /** Fetch somebody's lines before they are needed. */
  async ready(who: Who) { for (let i = 0; i < 60 && !this.lines; i++) await new Promise((r) => setTimeout(r, 250)); for (const [cue, l] of Object.entries(this.lines?.[who] ?? {})) for (let i = 0; i < l.length; i++) await this.take(who, cue, i); }
  has(who: string, cue: string, i: number) { return !!this.lines && Object.hasOwn(this.lines, who) && Object.hasOwn(this.lines[who], cue) && Number.isInteger(i) && i >= 0 && i < this.lines[who][cue].length; }
  /** Say something of a kind. Returns which line it was, or -1 if this was not the moment. `key` tells two speakers with the same voice apart. */
  cue(who: Who, cue: string, o: { at?: Vector3 | null; key?: string; force?: boolean; only?: number } = {}): number {
    const l = this.lines?.[who]?.[cue], r = RULE[cue], now = performance.now() / 1000, key = o.key ?? who, id = `${key}.${cue}`; if (!l || !r) return -1; const b = this.busy.get(key), talking = !!b && b.until > now; if (o.only === undefined) { if (talking && b!.rank >= r.rank) return -1; if (!o.force && (now < (this.next.get(id) ?? 0) || Math.random() > r.odds)) return -1; }
    let i = o.only ?? -1; if (i < 0) { const fit = l.map((q, k) => [q, k] as const).filter(([q, k]) => (this.strong || !q.x) && (l.length < 2 || k !== this.last.get(id))), any = fit.length ? fit : l.map((q, k) => [q, k] as const).filter(([q]) => this.strong || !q.x); if (!any.length) return -1; i = any[Math.floor(Math.random() * any.length)][1]; } else if (!this.strong && l[i].x) return -1;
    this.last.set(id, i); this.next.set(id, now + r.gap); const mine = { until: now + 2, rank: r.rank, stop: () => {} }; if (talking) b!.stop(); this.busy.set(key, mine); const lure = who.startsWith('lure');
    void this.take(who, cue, i).then((a) => { if (!a || this.busy.get(key) !== mine) { if (!a) this.busy.delete(key); return; } const s = this.sound.speak(a, o.at ?? null, lure ? 'lure' : who === 'station' ? 'station' : 'near'); if (!s) return; mine.stop = s; mine.until = performance.now() / 1000 + a.duration + 0.15; if (cue !== 'ally' && l[i].en) this.show(lure || who === 'station' ? '' : this.name(who), l[i], a.duration, lure); }); return i;
  }
  /** The dead calling: one at a time, never in a chorus. */
  lure(who: Who, id: number, at: Vector3) { const now = performance.now() / 1000; if (now < this.lured) return false; const ok = this.cue(who, 'call', { at: at.clone(), key: 'z' + id, force: true }) >= 0; if (ok) this.lured = now + 5 + Math.random() * 5; return ok; }
  private show(name: string, q: Line, secs: number, odd: boolean) { put(this.sub, () => (name ? `${name}: ` : '') + L(q.en, q.th)); this.sub.classList.toggle('odd', odd); this.sub.style.opacity = '1'; clearTimeout(this.hide); this.hide = window.setTimeout(() => (this.sub.style.opacity = '0'), Math.max(1.4, secs + 0.4) * 1000); }
  /** Words for somebody whose line is written elsewhere. */
  caption(line: string, secs: number) { put(this.sub, () => line); this.sub.classList.remove('odd'); this.sub.style.opacity = '1'; clearTimeout(this.hide); this.hide = window.setTimeout(() => (this.sub.style.opacity = '0'), secs * 1000); }
  hush() { for (const b of this.busy.values()) b.stop(); this.busy.clear(); this.sub.style.opacity = '0'; }
}
