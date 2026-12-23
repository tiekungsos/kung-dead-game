// The sky changes its mind: dry spells, drizzle, rain and storms follow one another, the same in every seat of a room.
import { both, type Both } from './lang';
export type Sky = 'dry' | 'drizzle' | 'rain' | 'storm' | 'mist';
/** how much water falls, how thick the air is, seconds it lasts (least, most) */
const SKY: Record<Sky, { rain: number; haze: number; last: [number, number]; next: [Sky, number][]; say: Both }> = {
  dry: { rain: 0, haze: 0.8, last: [55, 120], next: [['drizzle', 4], ['mist', 3], ['rain', 2]], say: both('The rain has stopped', 'ฝนหยุดแล้ว') },
  mist: { rain: 0, haze: 1.75, last: [40, 80], next: [['dry', 4], ['drizzle', 3]], say: both('Thick fog rolls in', 'หมอกลงจัด') },
  drizzle: { rain: 0.22, haze: 1, last: [40, 80], next: [['dry', 5], ['rain', 3], ['mist', 1]], say: both('A light drizzle', 'ฝนปรอย') },
  rain: { rain: 0.6, haze: 1.05, last: [45, 90], next: [['drizzle', 4], ['storm', 2], ['dry', 3]], say: both('It is raining', 'ฝนตก') },
  storm: { rain: 1, haze: 1.2, last: [30, 55], next: [['drizzle', 4], ['rain', 2], ['dry', 2]], say: both('A storm breaks', 'พายุเข้า') },
};
export class Weather {
  now: Sky = 'drizzle'; /** 0 to 1, eased */ rain = 0.2; haze = 1; /** puddles fill quickly and dry slowly */ wet = 0.8; private left = 30; private seed = 1; fixed: Sky | null = null; onChange: (say: Both) => void = () => {};
  constructor() { this.start(1 + Math.floor(Math.random() * 1e9)); }
  private dice() { return (this.seed = (this.seed * 48271) % 2147483647) / 2147483647; }
  start(seed: number) { this.seed = 1 + (Math.abs(seed) % 2147483600); for (let i = 0; i < 3; i++) this.dice(); this.set((['dry', 'drizzle', 'rain', 'mist', 'dry'] as Sky[])[Math.floor(this.dice() * 5)]); this.rain = SKY[this.now].rain; this.haze = SKY[this.now].haze; this.wet = 0.5 + this.rain * 0.5; }
  private set(s: Sky) { this.now = this.fixed ?? s; const [a, b] = SKY[this.now].last; this.left = a + this.dice() * (b - a); }
  /** Hold one kind of weather, or let it change again. */
  hold(s: Sky | null) { this.fixed = s; this.set(s ?? this.now); }
  step(dt: number) {
    if ((this.left -= dt) < 0) { const l = SKY[this.now].next, sum = l.reduce((n, q) => n + q[1], 0); let d = this.dice() * sum; const was = this.now; this.set((l.find((q) => (d -= q[1]) < 0) ?? l[0])[0]); if (this.now !== was) this.onChange(SKY[this.now].say); }
    const to = SKY[this.now]; this.rain += Math.max(-dt * 0.09, Math.min(dt * 0.09, to.rain - this.rain)); this.haze += (to.haze - this.haze) * Math.min(1, dt * 0.12); const w = 0.45 + 0.55 * Math.min(1, this.rain * 1.6); this.wet += (w - this.wet) * Math.min(1, dt * (w > this.wet ? 0.12 : 0.02));
  }
  get storm() { return this.now === 'storm' || this.now === 'rain' && this.rain > 0.5; }
}
