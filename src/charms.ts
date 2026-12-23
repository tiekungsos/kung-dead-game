// What makes one night unlike another: killing earns merit, and every time the cup is full three charms are held out and one may be taken.
// Each can be taken three times, some belong together, and nothing is kept for the next match.
import { L } from './lang';

export type CharmId = 'fire' | 'spark' | 'burst' | 'blood' | 'round' | 'quick' | 'iron' | 'eye' | 'wind' | 'skin' | 'life' | 'fist' | 'luck' | 'craft' | 'slayer' | 'quake';
interface Charm { name: string; /** what the next one does, `n` from 1 to 3 */ say(n: number): string; max: number; /** from which rank it is among those held out */ rank: number; hue: string; svg: string }
const S = (d: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`, pc = (n: number, k: number) => `${n * k}%`;
export const CHARMS: Record<CharmId, Charm> = {
  fire: { get name() { return L('Ember thread', 'ด้ายไฟ'); }, say: (n) => L(`Your rounds set the dead alight, ${pc(n, 9)} of the time`, `กระสุนทำซอมบี้ติดไฟ โอกาส ${pc(n, 9)}`), max: 3, rank: 1, hue: '#ff8a3c', svg: S('<path d="M24 5c2 8-9 12-9 22a9 9 0 0 0 18 1c0-4-2-6-3-9-1 3-2 4-4 5 1-7-1-13-2-19z"/>') },
  spark: { get name() { return L('Storm takrut', 'ตะกรุดสายฟ้า'); }, say: (n) => L(`Every ${10 - n * 2}th hit leaps to ${1 + n} others`, `ทุก ${10 - n * 2} นัดที่โดน สายฟ้ากระโดดใส่อีก ${1 + n} ตัว`), max: 3, rank: 1, hue: '#7fd0ff', svg: S('<path d="M27 4 12 27h10l-3 17 17-25H25z"/>') },
  burst: { get name() { return L('Restless grave', 'ผีแตก'); }, say: (n) => L(`What you kill bursts and hurts the rest, ${pc(n, 14)} of the time`, `ตัวที่คุณฆ่าระเบิดใส่ตัวอื่น โอกาส ${pc(n, 14)}`), max: 3, rank: 1, hue: '#ff5a43', svg: S('<circle cx="24" cy="24" r="8"/><path d="M24 4v9M24 35v9M4 24h9M35 24h9M10 10l6 6M32 32l6 6M38 10l-6 6M16 32l-6 6"/>') },
  blood: { get name() { return L('Borrowed breath', 'สูบวิญญาณ'); }, say: (n) => L(`Each kill gives back ${n * 1.5} health`, `ฆ่าแต่ละตัวได้เลือดคืน ${n * 1.5}`), max: 3, rank: 1, hue: '#e4492f', svg: S('<path d="M24 5c7 10 12 16 12 24a12 12 0 0 1-24 0c0-8 5-14 12-24zM18 30a6 6 0 0 0 6 6"/>') },
  round: { get name() { return L('Bottomless pouch', 'ย่ามไม่รู้หมด'); }, say: (n) => L(`Magazines hold ${pc(n, 25)} more`, `แม็กจุเพิ่ม ${pc(n, 25)}`), max: 3, rank: 1, hue: '#ffcf5a', svg: S('<path d="M12 42V18l4-9 4 9v24zM28 42V18l4-9 4 9v24zM12 36h8M28 36h8"/>') },
  quick: { get name() { return L('Nimble hands', 'มือไว'); }, say: (n) => L(`Reload ${pc(n, 18)} faster`, `รีโหลดเร็วขึ้น ${pc(n, 18)}`), max: 3, rank: 1, hue: '#c9e265', svg: S('<path d="M39 24a15 15 0 1 1-5-11M35 5v9h-9M24 15v10l7 4"/>') },
  iron: { get name() { return L('Heavy lead', 'กระสุนลงอาคม'); }, say: (n) => L(`${pc(n, 13)} more damage`, `ยิงแรงขึ้น ${pc(n, 13)}`), max: 3, rank: 1, hue: '#d9dde0', svg: S('<path d="M16 42V20c0-8 4-12 8-15 4 3 8 7 8 15v22zM16 35h16M20 19h8"/>') },
  eye: { get name() { return L('Third eye', 'เนตรนิล'); }, say: (n) => L(`Heads and glowing growths take ${pc(n, 22)} more`, `ยิงหัวและก้อนเรืองแสงแรงขึ้น ${pc(n, 22)}`), max: 3, rank: 1, hue: '#b89bff', svg: S('<path d="M4 24c6-9 13-13 20-13s14 4 20 13c-6 9-13 13-20 13S10 33 4 24z"/><circle cx="24" cy="24" r="6"/>') },
  wind: { get name() { return L('Wind anklet', 'กำไลลม'); }, say: (n) => L(`Move ${pc(n, 8)} faster and tire less`, `เคลื่อนที่เร็วขึ้น ${pc(n, 8)} และเหนื่อยช้าลง`), max: 3, rank: 1, hue: '#8fe3d0', svg: S('<path d="M5 17h24a6 6 0 1 0-6-6M5 25h33a6 6 0 1 1-6 6M5 33h16a5 5 0 1 1-5 5"/>') },
  skin: { get name() { return L('Iron skin', 'หนังเหนียว'); }, say: (n) => L(`Take ${pc(n, 13)} less harm`, `เจ็บน้อยลง ${pc(n, 13)}`), max: 3, rank: 1, hue: '#8fb0c8', svg: S('<path d="M24 4l16 6v12c0 11-7 18-16 22C15 40 8 33 8 22V10z"/>') },
  life: { get name() { return L('Last amulet', 'พระคุ้มครอง'); }, say: () => L('Once, when you would fall, you do not', 'ช่วยไม่ให้ล้มได้ 1 ครั้ง'), max: 1, rank: 2, hue: '#ffe08a', svg: S('<path d="M24 5c9 5 12 13 12 24v13H12V29C12 18 15 10 24 5z"/><circle cx="24" cy="21" r="4"/><path d="M16 36c2-6 14-6 16 0"/>') },
  fist: { get name() { return L('Boxer\u2019s armband', 'ประเจียดนักมวย'); }, say: (n) => L(`Melee hits ${pc(n, 40)} harder and heals 2`, `ฟันแรงขึ้น ${pc(n, 40)} และได้เลือดคืน 2`), max: 3, rank: 2, hue: '#ff7b7b', svg: S('<path d="M11 21c0-5 4-7 7-6 1-4 7-4 8 0 3-3 8-1 8 3v11c0 8-4 13-12 13-7 0-11-5-11-12zM18 15v9M26 15v9M34 20c4 0 5 4 3 7l-4 6"/>') },
  luck: { get name() { return L('Beckoning lady', 'นางกวัก'); }, say: (n) => L(`The dead drop ${pc(n, 60)} more, and it comes to you`, `ของดรอปเพิ่ม ${pc(n, 60)} และวิ่งเข้าหาคุณ`), max: 2, rank: 3, hue: '#ffc46b', svg: S('<circle cx="22" cy="14" r="6"/><path d="M11 42c0-12 4-18 11-18 5 0 8 3 9 8V16c0-4 5-4 5 0v8c0 9-3 12-6 18z"/>') },
  craft: { get name() { return L('Teacher\u2019s blessing', 'ครูครอบ'); }, say: (n) => L(`Your own skill is ready ${pc(n, 20)} sooner`, `สกิลประจำตัวพร้อมเร็วขึ้น ${pc(n, 20)}`), max: 3, rank: 4, hue: '#a7f07a', svg: S('<path d="M24 5l5 12 13 1-10 9 3 13-11-7-11 7 3-13L6 18l13-1z"/>') },
  slayer: { get name() { return L('Demon nail', 'ตะปูสังฆวานร'); }, say: (n) => L(`${pc(n, 25)} more against bosses and the big ones`, `ยิงบอสและตัวใหญ่แรงขึ้น ${pc(n, 25)}`), max: 3, rank: 5, hue: '#ff9d6b', svg: S('<path d="M14 7h20l-3 7H17zM19 14h10l-5 30z"/>') },
  quake: { get name() { return L('Giant\u2019s heel', 'ส้นยักษ์'); }, say: (n) => L(`Land from a jump and the dead around you fall. Reach ${2 + n} m`, `กระโดดลงพื้นแล้วซอมบี้รอบตัวล้ม รัศมี ${2 + n} เมตร`), max: 3, rank: 6, hue: '#d3b48a', svg: S('<path d="M24 4v20M16 17l8 8 8-8M5 33h38M10 40h8M22 40h20"/>') },
};
export const CHARM_IDS = Object.keys(CHARMS) as CharmId[];
/** Two that belong together: once both are held at two, both are stronger. */
export const PAIRS: { a: CharmId; b: CharmId; name: string; say: string }[] = [
  { a: 'fire', b: 'burst', get name() { return L('Pyre', 'เผาผี'); }, get say() { return L('What bursts sets the rest on fire', 'ตัวที่ระเบิดทำตัวอื่นติดไฟด้วย'); } },
  { a: 'spark', b: 'eye', get name() { return L('Thunder\u2019s gaze', 'เนตรสายฟ้า'); }, get say() { return L('Every shot to the head calls lightning', 'ยิงหัวทุกนัดเรียกสายฟ้า'); } },
  { a: 'blood', b: 'fist', get name() { return L('Hungry fists', 'หมัดสูบเลือด'); }, get say() { return L('Melee kills give back 8 health', 'ฆ่าด้วยอาวุธประชิดได้เลือด 8'); } },
  { a: 'quick', b: 'round', get name() { return L('Endless rain', 'ห่ากระสุน'); }, get say() { return L('A kill puts 3 rounds back in the gun', 'ฆ่า 1 ตัวได้กระสุนกลับเข้าปืน 3 นัด'); } },
];
/** Merit needed for each choice, from the last one. */
const NEED = (n: number) => 420 + n * 210 + n * n * 22;

export class Charms {
  have = {} as Record<CharmId, number>; merit = 0; taken = 0; /** choices earned and not yet made */ due = 0; offer: CharmId[] = []; /** seconds the choice has been open */ open = 0; rank = 1; spent = false; onPair: (p: (typeof PAIRS)[number]) => void = () => {};
  constructor() { this.reset(); }
  reset() { for (const k of CHARM_IDS) this.have[k] = 0; this.merit = this.taken = this.due = this.open = 0; this.offer = []; this.spent = false; }
  n(k: CharmId) { return this.have[k]; }
  pair(a: CharmId) { return PAIRS.some((p) => p.a === a && this.have[p.a] > 1 && this.have[p.b] > 1); }
  get need() { return NEED(this.taken + this.due + (this.offer.length ? 1 : 0)); }
  get full() { return CHARM_IDS.every((k) => this.have[k] >= CHARMS[k].max || CHARMS[k].rank > this.rank); }
  /** True when that filled the cup. */
  earn(n: number): boolean { if (this.full) return false; this.merit += n; let up = false; while (this.merit >= this.need) { this.merit -= this.need; this.due++; up = true; } return up; }
  /** Hold out three, leaning a little towards what is already held so that a hand can be built. */
  step(dt: number, dice = Math.random): boolean {
    if (this.offer.length) { this.open += dt; return false; } if (!this.due) return false; this.due--; const bag = CHARM_IDS.filter((k) => this.have[k] < CHARMS[k].max && CHARMS[k].rank <= this.rank).map((k) => ({ k, w: 1 + (this.have[k] ? 0.7 : 0) + (PAIRS.some((p) => (p.a === k && this.have[p.b]) || (p.b === k && this.have[p.a])) ? 0.6 : 0) }));
    while (this.offer.length < 3 && bag.length) { let r = dice() * bag.reduce((s, q) => s + q.w, 0), i = 0; while (i < bag.length - 1 && (r -= bag[i].w) > 0) i++; this.offer.push(bag.splice(i, 1)[0].k); } this.open = 0; return this.offer.length > 0;
  }
  take(i: number): CharmId | null { const k = this.offer[i]; if (!k || this.open < 0.35) return null; const was = PAIRS.map((p) => this.pair(p.a)); this.have[k]++; this.taken++; this.offer = []; PAIRS.forEach((p, j) => { if (!was[j] && this.pair(p.a)) this.onPair(p); }); return k; }
}
