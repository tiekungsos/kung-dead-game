// Somebody at your shoulder for the first match: one thing at a time, when it is needed, with the key to press. It goes away as soon
// as the thing has been done once, and never says the same twice.
import { L, put, type Both } from './lang';
import { keep } from './keep';
import type { ModeId } from '../server/modes.mjs';
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const cap = (...k: string[]) => k.map((c) => `<kbd class="${c.length > 1 ? 'w' : ''}">${c}</kbd>`).join(''), pic = (n: string) => `<img alt="" src="ui/${n}.webp">`, mouse = (b: number) => `<svg class="mouse" viewBox="0 0 24 32">${b < 0 ? '' : `<path class="on" d="${b ? 'M12 2.5c6 0 9 3.500 9 8.500v2h-9z' : 'M12 2.500C6 2.500 3 6 3 11v2h9z'}"/>`}<path d="M12 2.500c6 0 9 3.500 9 9v9c0 6-3.500 9-9 9s-9-3-9-9v-9c0-5.500 3-9 9-9zM3 13h18M12 2.500V13"/></svg>`;
/** What the game knows about the player at this moment. */
export interface Eyes { mode: ModeId; stage: number; moved: number; turned: number; shots: number; thrown: number; healed: number; reloads: number; swings: number; views: number; ran: number; tabs: number; hp: number; ammo: number; mag: number; spare: number; medkits: number; frags: number; near: number; close: number; wield: boolean; quiet: boolean; crates: number; inside: boolean }
interface Lesson { id: string; need: (e: Eyes) => boolean; /** how far along, compared with the start of the lesson */ done: (e: Eyes, was: Eyes) => boolean; show: string; thumb?: string; /** the button on a phone that glows */ button?: string; say: [string, string]; thumbSay?: [string, string]; secs?: number }
const LESSONS: Lesson[] = [
  { id: 'heal', need: (e) => e.hp < 55 && e.medkits > 0, done: (e, w) => e.healed > w.healed, show: cap('H') + pic('medkit'), thumb: pic('medkit'), button: '#bh', say: ['You are hurt. Press H to use a medkit', 'เลือดน้อยแล้ว กด H ใช้กล่องยา'], thumbSay: ['You are hurt. Tap the medkit', 'เลือดน้อยแล้ว แตะปุ่มกล่องยา'] },
  { id: 'reload', need: (e) => !e.wield && e.ammo <= e.mag * 0.25 && e.spare > 0, done: (e, w) => e.reloads > w.reloads || e.ammo > w.ammo, show: cap('R'), button: '#br', say: ['Nearly empty. Press R to reload', 'กระสุนใกล้หมด กด R ใส่กระสุน'], thumbSay: ['Nearly empty. Tap reload', 'กระสุนใกล้หมด แตะปุ่มใส่กระสุน'] },
  { id: 'move', need: () => true, done: (e, w) => e.moved - w.moved > 2.5 && e.turned - w.turned > 0.5, show: cap('W', 'A', 'S', 'D') + mouse(-1), say: ['Walk with W A S D, look round with the mouse', 'กด W A S D เดิน เลื่อนเมาส์เพื่อหันมุมกล้อง'], thumbSay: ['Drag on the left to walk, on the right to look', 'ลากฝั่งซ้ายเดิน ลากฝั่งขวาหันมุมกล้อง'], secs: 14 },
  { id: 'shoot', need: (e) => e.near > 0 && !e.wield, done: (e, w) => e.shots - w.shots > 5, show: mouse(0) + mouse(1), button: '#bf', say: ['Left button fires, right button aims. The glowing growths burst', 'คลิกซ้ายยิง คลิกขวาเล็ง ยิงก้อนเรืองแสงจะระเบิดทั้งฝูง'], thumbSay: ['Point at one and the gun fires by itself. The glowing growths burst', 'เล็งโดนแล้วปืนยิงเอง ยิงก้อนเรืองแสงจะระเบิดทั้งฝูง'], secs: 13 },
  { id: 'grenade', need: (e) => e.frags > 0 && e.near > 3, done: (e, w) => e.thrown > w.thrown, show: cap('G') + pic('grenade'), thumb: pic('grenade'), button: '#bg', say: ['A crowd. Look at them and press G to throw a grenade', 'มากันเป็นฝูง หันไปหาแล้วกด G ขว้างระเบิด'], thumbSay: ['A crowd. Look at them and tap the grenade', 'มากันเป็นฝูง หันไปหาแล้วแตะปุ่มระเบิด'] },
  { id: 'blade', need: (e) => e.close > 0, done: (e, w) => e.swings > w.swings, show: cap('F') + pic('machete'), thumb: pic('machete'), button: '#bm', say: ['Too close. Press F to slash', 'เข้ามาใกล้แล้ว กด F ฟัน'], thumbSay: ['Too close. Tap the blade', 'เข้ามาใกล้แล้ว แตะปุ่มมีด'], secs: 7 },
  { id: 'ammo', need: (e) => e.spare === 0 && !e.wield, done: (e, w) => e.spare > w.spare, show: '<svg viewBox="0 0 60 40" style="width:60px;height:40px"><g fill="#ffb545"><path d="M8 38V16c0-6 3-10 6-14 3 4 6 8 6 14v22zM24 38V16c0-6 3-10 6-14 3 4 6 8 6 14v22zM40 38V16c0-6 3-10 6-14 3 4 6 8 6 14v22z"/></g></svg>', say: ['No bullets left in the bag. Walk over a yellow beam of light to pick some up', 'กระสุนสำรองหมด เดินไปที่ลำแสงสีเหลืองเพื่อเก็บ'], secs: 9 },
  { id: 'view', need: (e) => e.quiet, done: (e, w) => e.views > w.views, show: cap('V'), button: '#bv', say: ['Press V to change the camera: through your eyes, or over the shoulder', 'กด V สลับมุมกล้อง มองจากตาตัวเอง หรือมองจากข้างหลัง'], thumbSay: ['Tap the eye to change the camera', 'แตะรูปตาเพื่อสลับมุมกล้อง'], secs: 9 },
  { id: 'run', need: (e) => e.quiet, done: (e, w) => e.ran - w.ran > 0.8, show: cap('Shift') + cap('W'), say: ['Hold Shift while walking to run', 'กด Shift ค้างตอนเดินเพื่อวิ่ง'], thumbSay: ['Push the left thumb all the way up to run', 'ดันนิ้วซ้ายขึ้นสุดเพื่อวิ่ง'], secs: 8 },
  { id: 'tab', need: (e) => e.quiet, done: (e, w) => e.tabs > w.tabs, show: cap('Tab'), say: ['Hold Tab to see the mission again at any time', 'กด Tab ค้างเพื่อดูภารกิจได้ทุกเมื่อ'], thumbSay: ['Tap the mission at the top left to read it again', 'แตะภารกิจที่มุมซ้ายบนเพื่ออ่านอีกครั้ง'], secs: 8 },
];
/** What to do, for each way of playing and each part of it, and how to tell it has been understood. */
const GOALS: Record<ModeId, { pic: string; say: Both; done: (e: Eyes, w: Eyes) => boolean }[]> = {
  escape: [{ pic: 'fuse', say: { en: 'Follow the arrows on the floor to a fuse, then hold E to take it. You need 3', th: 'เดินตามลูกศรบนพื้นไปหาฟิวส์ แล้วกด E ค้างเพื่อเก็บ ต้องมี 3 ตัว' }, done: (e, w) => e.stage > w.stage }, { pic: 'box', say: { en: 'All 3 fuses. Follow the arrows to the fuse box and hold E, then stay beside it for 25 seconds', th: 'ครบ 3 ตัวแล้ว ตามลูกศรไปตู้ไฟ กด E ค้าง แล้วอยู่ใกล้ตู้ 25 วินาที' }, done: (e, w) => e.stage > w.stage }, { pic: 'train', say: { en: 'The power is on. Follow the arrows to the train and hold E to board', th: 'ไฟมาแล้ว ตามลูกศรไปที่รถไฟ แล้วกด E ค้างเพื่อขึ้น' }, done: () => false }],
  stand: [{ pic: 'horde', say: { en: 'Stay alive through 6 waves. Every kill is points', th: 'อยู่ให้รอดครบ 6 คลื่น ฆ่าได้มากยิ่งได้แต้มมาก' }, done: () => false }],
  zone: [{ pic: 'ring', say: { en: 'Follow the arrows to the ring of light and stay inside it: every second there is points', th: 'ตามลูกศรไปที่วงแสงแล้วยืนข้างใน ได้แต้มทุกวินาทีที่ยืน' }, done: (e, w) => e.inside && !w.inside }],
  hunt: [{ pic: 'boss', say: { en: 'A boss will come. Shoot the glowing growths on its body: that hurts it most', th: 'บอสจะโผล่มา ยิงก้อนเรืองแสงบนตัวมัน แรงที่สุด' }, done: () => false }],
  loot: [{ pic: 'crate', say: { en: 'Follow the arrows to a crate and walk over it. Collect more than anyone', th: 'ตามลูกศรไปหาลัง เดินทับเพื่อเก็บ เก็บให้ได้มากกว่าคนอื่น' }, done: (e, w) => e.crates > w.crates }],
};
export class Coach {
  /** Turned off in the settings. */ on = keep.getItem('kd.guide') !== '0'; private known = new Set<string>((keep.getItem('kd.known') ?? '').split(',').filter(Boolean)); private at: { id: string; t: number; secs: number; was: Eyes; done: (e: Eyes, w: Eyes) => boolean; button?: string; ended: number } | null = null; private rest = 0; private tries = new Map<string, number>(); private box = $('#coach'); private part = '';
  constructor(private touch: boolean) {}
  /** Everything from the beginning, for somebody new at this computer. */
  forget() { this.known.clear(); keep.removeItem('kd.known'); this.tries.clear(); }
  begin() { this.at = null; this.rest = 5.6; this.part = ''; this.tries.clear(); this.box.style.opacity = '0'; }
  private learn(id: string) { this.known.add(id); keep.setItem('kd.known', [...this.known].join()); }
  /** Not now, thank you: this one is not shown again. */
  skip() { if (!this.at) return; this.learn(this.at.id); this.end(); }
  private end() { if (this.at?.button) document.querySelector(this.at.button)?.classList.remove('show'); this.at = null; this.rest = 0.9; this.box.style.opacity = '0'; }
  private start(id: string, e: Eyes, secs: number, html: string, say: Both, done: (e: Eyes, w: Eyes) => boolean, button?: string) { this.at = { id, t: 0, secs, was: { ...e }, done, button: this.touch ? button : undefined, ended: 0 }; this.tries.set(id, (this.tries.get(id) ?? 0) + 1); this.box.classList.remove('ok'); this.box.firstElementChild!.innerHTML = html; put(this.box.children[1] as HTMLElement, () => L(say.en, say.th)); put(this.box.children[2] as HTMLElement, () => (this.touch ? '' : L('N skips this', 'กด N ข้าม'))); this.box.style.opacity = '1'; if (this.at.button) document.querySelector(this.at.button)?.classList.add('show'); }
  step(dt: number, e: Eyes) {
    const a = this.at; if (!this.on) { if (a) this.end(); return; }
    if (a) { a.t += dt; if (a.ended) { if ((a.ended -= dt) <= 0) this.end(); return; } if (a.done(e, a.was) && a.t > 0.8) { this.learn(a.id); a.ended = 0.8; this.box.classList.add('ok'); return; } if (a.t > a.secs) { if ((this.tries.get(a.id) ?? 0) > 1 || a.id.startsWith('goal')) this.learn(a.id); this.end(); this.rest = 2; } return; }
    if ((this.rest -= dt) > 0) return; const G = GOALS[e.mode][Math.min(e.stage, GOALS[e.mode].length - 1)], gid = `goal-${e.mode}-${e.stage}`, ask = (l: Lesson) => !this.known.has(l.id) && (this.tries.get(l.id) ?? 0) < 2 && l.need(e);
    const urgent = LESSONS.slice(0, 2).find(ask), first = this.known.has('move') || this.tries.has('move'), l = urgent ?? (first ? null : LESSONS[2]); if (l) return this.teach(l, e);
    if (this.part !== gid && !this.known.has(gid)) { this.part = gid; const s = this.touch ? { en: G.say.en.replace('hold E', 'hold the orange button'), th: G.say.th.replace('กด E ค้าง', 'กดปุ่มสีส้มค้าง') } : G.say; return this.start(gid, e, 11, pic(G.pic), s, G.done); }
    const next = LESSONS.slice(3).find(ask); if (next) this.teach(next, e);
  }
  private teach(l: Lesson, e: Eyes) { const s = this.touch && l.thumbSay ? l.thumbSay : l.say; this.start(l.id, e, l.secs ?? 10, this.touch ? l.thumb ?? (l.button ? document.querySelector(l.button)?.innerHTML ?? '' : '<u class="half l"></u>') : l.show, { en: s[0], th: s[1] }, l.done, l.button); }
}
/** The first seconds: which way of playing it is, and what counts. */
export function brief(pic: string, name: Both, about: Both, secs: number) { const b = $('#brief'); (b.firstElementChild as HTMLImageElement).src = `ui/${pic}.webp`; put(b.querySelector('b')!, () => L(name.en, name.th)); put(b.querySelector('p')!, () => L(about.en, about.th)); b.style.opacity = '1'; clearTimeout(+(b.dataset.t ?? 0)); b.dataset.t = String(window.setTimeout(() => (b.style.opacity = '0'), secs * 1000)); }
