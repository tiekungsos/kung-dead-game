// How often a picture is worth drawing. A screen of 144 or 240 a second makes the machine work two to four times as hard for a picture the eye can
// hardly tell apart. So every second or third beat of the screen is used: always the same step, so nothing judders, and half the heat.
export class Beat {
  /** beats of the screen in a second, as measured */ hz = 60; /** one picture in so many beats */ step = 1; private last = 0; private got: number[] = []; private n = 0; private due = 0; private touched = 0;
  constructor() { for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input']) addEventListener(e, () => { this.touched = performance.now(); }, { passive: true, capture: true }); }
  /** Is this beat to be drawn? `limit`: 0 every beat, more: at most so many a second, -1: what suits the screen. `calm`: nothing is being played. */
  draws(now: number, limit: number, calm: boolean): boolean {
    const d = now - this.last; this.last = now; if (d > 1.5 && d < 60) { this.got.push(d); if (this.got.length >= 72) { this.got.sort((a, b) => a - b); this.hz = 1000 / this.got[18]; this.got.length = 0; } }
    const most = calm ? (now - this.touched > 4000 ? 31 : 61) : limit < 0 ? 101 : 0;
    if (most && (limit <= 0 || limit > most)) { this.due = 0; this.step = Math.max(1, Math.ceil(this.hz / most - 0.02)); this.n = (this.n + 1) % this.step; return this.n === 0; }
    this.step = 1; if (limit <= 0) return true; const k = Math.round(this.hz / limit); if (k >= 1 && Math.abs(this.hz / limit - k) < 0.08 * k) { this.due = 0; this.step = k; this.n = (this.n + 1) % k; return this.n === 0; } /* it divides evenly: count, do not time */ if (now < this.due - 1) return false; this.due = Math.max(this.due + 1000 / limit, now); return true;
  }
}
