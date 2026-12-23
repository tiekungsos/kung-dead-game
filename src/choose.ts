// Before the match: three things to choose, one after the other, and a button. What is asked now is large and says so; what has been
// chosen stays in view below and can be changed. In a room every choice also shows on the people in the picture, for all to see.
import * as THREE from 'three';
import type { Room, Seat } from './net';
import { HEROES, type HeroId } from './hero';
import { SKILLS } from './skill';
import { MODES, MODE_IDS, type ModeId } from '../server/modes.mjs';
import { L, put, t } from './lang';
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T, HERO_IDS = Object.keys(HEROES) as HeroId[];
export const PIC: Record<ModeId | '', string> = { escape: 'train', stand: 'horde', zone: 'ring', hunt: 'boss', loot: 'crate', '': 'dice' };
const TICK = '<svg class="tick" viewBox="0 0 20 20"><path d="M3.500 10.500 8 15 16.500 5.500"/></svg>';
export interface Rack { id: string; label: string; note: string; url: string; w: number }
export interface Now { room: Room | null; me: number; mode: ModeId | ''; picked: boolean; hero: HeroId; gun: string; ready: boolean; bots: number }
export class Choose {
  /** Which question is open: 0 mode, 1 survivor, 2 gun, 4 how many bots (only alone), 3 all answered. */ step = 0; private left = -1; private clock = 0; private now!: Now; private tags = new Map<number, HTMLElement>(); private box = $('#names'); private v = new THREE.Vector3(); private seen = '';
  onMode: (m: ModeId | '') => void = () => {}; onHero: (h: HeroId) => void = () => {}; onGun: (g: string) => void = () => {}; onBots: (n: number) => void = () => {};
  constructor(private guns: () => Rack[]) {}
  private ask(i: number) { return [L('Choose how you want to play', 'เลือกโหมดที่อยากเล่น'), L('Choose who you are', 'เลือกตัวละครของคุณ'), L('Choose the gun you start with', 'เลือกปืนที่จะพกเข้าไป'), L('Keys you will need', 'ปุ่มที่ต้องใช้ในเกม'), L('How many bots come with you', 'พาบอทไปช่วยกี่คน')][i]; }
  go(i: number) { this.step = i; this.draw(this.now); }
  /** Picking an answer opens the next question by itself. */
  private next(i: number) { if (this.step === i) this.step = i === 4 ? 3 : i === 2 && !this.now.room ? 4 : i + 1; }
  private option(img: string, name: string, on: boolean, by: Seat[], act: () => void, w = 0) {
    const b = document.createElement('button'), im = document.createElement('img'), n = document.createElement('b'); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); im.alt = ''; im.src = img; if (w) im.style.width = w + 'px'; n.textContent = name; b.append(im, n);
    if (by.length) { const s = document.createElement('span'); s.className = 'by'; s.title = by.map((q) => q.name).join(', '); for (const q of by) { const f = document.createElement('img'); f.alt = q.name; f.src = `ui/face_${q.hero}.webp`; s.append(f); } b.append(s); } b.onclick = act; return b;
  }
  draw(now: Now) {
    this.now = now; const { room } = now, step = this.step, racks = this.guns(), rack = racks.find((g) => g.id === now.gun) ?? racks[0], others = (f: (s: Seat) => boolean) => room?.seats.filter((s) => s.came && !s.away && f(s)) ?? [], box = $('#choose'); box.dataset.step = String(step);
    put($('#ask'), () => this.ask(step)); const key = JSON.stringify([step, now.mode, now.picked, now.hero, now.gun, now.bots, t(MODES.escape.name), room?.seats.map((s) => [s.vote, s.hero, s.picked, s.away, s.name])]); if (key === this.seen) { this.status(); return; } this.seen = key;
    const m = $('#modes'), h = $('#heroes'), g = $('#load'); m.textContent = h.textContent = g.textContent = '';
    for (const id of [...MODE_IDS, ''] as (ModeId | '')[]) m.append(this.option(`ui/${PIC[id]}.webp`, id ? t(MODES[id].name) : L('Surprise me', 'สุ่มให้'), now.mode === id && (now.picked || !room), others((s) => s.picked && s.vote === id), () => { this.next(0); this.onMode(id); }));
    for (const id of HERO_IDS) h.append(this.option(`ui/face_${id}.webp`, HEROES[id].name, now.hero === id, [], () => { this.next(1); this.onHero(id); })); for (const r of racks) g.append(this.option(r.url, r.label, now.gun === r.id, [], () => { this.next(2); this.onGun(r.id); }, Math.round(56 + r.w * 0.16)));
    { const q = $('#crew'); q.textContent = ''; const rest = HERO_IDS.filter((x) => x !== now.hero); for (let n = 0; n <= 3; n++) { const b = document.createElement('button'), s = document.createElement('span'), c = document.createElement('b'); b.type = 'button'; b.setAttribute('aria-pressed', String(now.bots === n)); s.className = 'faces'; for (const id of n ? rest.slice(0, n) : [now.hero]) { const im = document.createElement('img'); im.alt = HEROES[id].name; im.src = `ui/face_${id}.webp`; s.append(im); } c.textContent = n ? L(`${n} bot${n > 1 ? 's' : ''}`, `บอท ${n} คน`) : L('On my own', 'ไปคนเดียว'); b.append(s, c); b.onclick = () => { this.next(4); this.onBots(n); }; q.append(b); } }
    put($('#about'), () => step === 4 ? L('They fight beside you, and more of the dead come for each one', 'ช่วยยิงอยู่ข้างๆ ยิ่งพาไปมาก ซอมบี้ก็มามากขึ้น') : step === 0 ? (now.mode ? t(MODES[now.mode].about) : room ? L('Everyone votes. The mode with the most votes is played', 'ทุกคนโหวตได้ โหมดที่ได้เสียงมากสุดจะได้เล่น') : L('A different one each time, never over 5 minutes', 'สุ่มให้ทุกครั้ง ไม่เกิน 5 นาที')) : step === 1 ? `${HEROES[now.hero].perk}. ${SKILLS[now.hero].note}` : step === 2 ? rack.note : L('A short guide also comes up while you play', 'ในเกมจะมีคำแนะนำขึ้นให้ทีละอย่างด้วย'));
    const w = $('#walk'); w.textContent = ''; const done = [now.picked || !room, step > 1 || !room, step > 2 || !room, true], rows: [string, string, string][] = [[L(room ? 'Mode vote' : 'Mode', room ? 'โหวตโหมด' : 'โหมด'), `ui/${PIC[now.mode]}.webp`, !done[0] ? L('not chosen', 'ยังไม่เลือก') : now.mode ? t(MODES[now.mode].name) : L('Surprise', 'สุ่ม')], [L('Survivor', 'ตัวละคร'), `ui/face_${now.hero}.webp`, HEROES[now.hero].name], [L('Gun', 'ปืน'), rack.url, rack.label]]; if (!room) rows.push([L('Bots', 'บอท'), `ui/face_${HERO_IDS.find((x) => x !== now.hero)}.webp`, now.bots ? String(now.bots) : L('none', 'ไม่พา')]);
    rows.forEach(([what, img, is], r) => { const i = r === 3 ? 4 : r; const l = document.createElement('li'), b = document.createElement('button'), n = document.createElement('i'), im = document.createElement('img'), s = document.createElement('span'), v = document.createElement('b'); b.type = 'button'; if (i === step) b.setAttribute('aria-current', 'step'); if (done[r] && i !== step) { n.innerHTML = TICK; n.className = 'ok'; } else n.textContent = String(r + 1); im.alt = ''; im.src = img; im.className = 'p' + (r === 3 ? 1 : r); v.textContent = is; s.append(what, v); b.append(n, im, s); b.onclick = () => this.go(i); l.append(b); w.append(l); });
    this.status();
  }
  /** One line by the button: what is being waited for, and how long. */
  private status() {
    const { room, ready, me } = this.now, c = $('#count'); if (!room || room.started) { put(c, () => ''); clearInterval(this.clock); return; } if (!room.platform) { put(c, () => ''); return; } this.left = room.startsIn; clearInterval(this.clock);
    const say = () => put(c, () => { const slow = room.seats.filter((s) => !s.came || s.away), load = room.seats.filter((s) => s.came && !s.away && !s.loaded), wait = room.seats.filter((s) => s.loaded && !s.ready && s.id !== me), at = this.left >= 0 ? L(` Starts by itself in ${this.left} s`, ` เริ่มเองใน ${this.left} วินาที`) : ''; return !ready ? (this.left >= 0 ? L(`Press when you are done.${at}`, `เลือกเสร็จแล้วกดปุ่มนี้${at}`) : L('Press when you are done', 'เลือกเสร็จแล้วกดปุ่มนี้')) : (slow.length ? L(`Waiting for ${slow.map((s) => s.name).join(', ')} to arrive`, `รอ ${slow.map((s) => s.name).join(', ')} เข้ามา`) : load.length ? L(`Waiting for ${load.map((s) => s.name).join(', ')} to load`, `รอ ${load.map((s) => s.name).join(', ')} โหลดเมือง`) : wait.length ? L(`Waiting for ${wait.map((s) => s.name).join(', ')}.${at}`, `รอ ${wait.map((s) => s.name).join(', ')} กดพร้อม${at}`) : L('Everyone is ready', 'ทุกคนพร้อมแล้ว')); });
    say(); if (this.left > 0) this.clock = window.setInterval(() => { this.left = Math.max(0, this.left - 1); say(); if (!this.left) clearInterval(this.clock); }, 1000);
  }
  /** Names over the heads, with what each of them wants and whether they are ready. */
  names(room: Room | null, me: number, cam: THREE.Camera, heads: Map<number, { head: THREE.Vector3 }>) {
    const l = room && !room.started ? room.seats : []; for (const [id, e] of this.tags) if (!l.some((s) => s.id === id)) { e.remove(); this.tags.delete(id); }
    this.box.className = (innerWidth < innerHeight && l.length > 2) || (innerHeight < 500 && l.length > 4) ? 'many' : '';
    for (const s of l) {
      const at = heads.get(s.id); if (!at) continue; let e = this.tags.get(s.id); if (!e) { e = document.createElement('div'); e.innerHTML = '<b></b><span><img alt=""><q></q><em></em></span>'; this.box.append(e); this.tags.set(s.id, e); }
      const here = s.came && !s.away, key = [s.name, s.vote, s.picked, s.ready, s.loaded, here, me, t(MODES.escape.name)].join('|'); if (e.dataset.k !== key) { e.dataset.k = key; e.className = (s.ready ? 'set ' : '') + (s.id === me ? 'me ' : '') + (here ? '' : 'far'); e.querySelector('b')!.textContent = s.name + (s.id === me ? L(' (you)', ' (คุณ)') : ''); const im = e.querySelector('img')!; im.hidden = !here || !s.picked; e.querySelector('q')!.textContent = im.hidden ? '' : s.vote ? t(MODES[s.vote as ModeId].name) : L('Surprise', 'สุ่ม'); im.src = `ui/${PIC[(s.vote as ModeId) || '']}.webp`; e.querySelector('em')!.innerHTML = s.ready ? TICK + L('Ready', 'พร้อม') : !here ? L('on the way', 'กำลังเข้ามา') : !s.loaded ? L('loading', 'กำลังโหลด') : L('choosing', 'กำลังเลือก'); }
      this.v.copy(at.head).project(cam); e.style.transform = `translate(${((this.v.x + 1) / 2) * innerWidth}px,${((1 - this.v.y) / 2) * innerHeight}px)`;
    }
  }
  close() { clearInterval(this.clock); for (const e of this.tags.values()) e.remove(); this.tags.clear(); }
}
