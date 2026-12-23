// Music and the noises of an empty city. The three pieces were made with Google Gemini for this game (public/music).
export type Mood = 'off' | 'calm' | 'fight' | 'boss';
const LEVEL: Record<Exclude<Mood, 'off'>, number> = { calm: 0.62, fight: 0.4, boss: 0.46 };
export class Score {
  private tracks = new Map<string, { el: HTMLAudioElement; g: GainNode; dip: number }>(); mood: Mood = 'off'; private bus: GainNode; private asleep = false;
  constructor(private c: AudioContext, to: AudioNode, vol: number) { this.bus = c.createGain(); this.bus.gain.value = vol; this.bus.connect(to); this.load('calm'); setTimeout(() => { this.load('fight'); this.load('boss'); }, 6000); }
  set volume(v: number) { this.bus.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  private load(k: string) { const was = this.tracks.get(k); if (was) return was; const el = new Audio(`music/${k}.mp3`); el.loop = true; el.preload = 'auto'; const g = this.c.createGain(); g.gain.value = 0; this.c.createMediaElementSource(el).connect(g).connect(this.bus); const t = { el, g, dip: 0 }; this.tracks.set(k, t); return t; }
  /** Fade to another piece: quickly into a fight, slowly out of one. */
  set(m: Mood) { if (m === this.mood) return; const calmer = m === 'calm' || m === 'off'; this.mood = m; if (m !== 'off') this.load(m); const now = this.c.currentTime; for (const [k, t] of this.tracks) { const on = k === m; t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(on ? LEVEL[k as 'calm'] : 0, now, on ? (calmer ? 2.2 : 0.5) : calmer ? 2 : 0.9); if (on) { if (t.el.paused && !calmer) t.el.currentTime = 0; if (!this.asleep) void t.el.play().catch(() => {}); } } }
  sleep(v: boolean) { this.asleep = v; for (const [k, t] of this.tracks) if (v) t.el.pause(); else if (k === this.mood) void t.el.play().catch(() => {}); }
  /** Pieces end on a fade: jump back to the start a little before it, under a short dip. */
  step() { for (const [k, t] of this.tracks) { const d = t.el.duration; if (k !== this.mood) { if (!t.el.paused && t.g.gain.value < 0.004) t.el.pause(); continue; } if (t.dip) { if (this.c.currentTime > t.dip) { t.dip = 0; t.el.currentTime = 1; t.g.gain.setTargetAtTime(LEVEL[k as 'calm'], this.c.currentTime, 0.5); } } else if (d > 40 && t.el.currentTime > d - 8) { t.dip = this.c.currentTime + 1.6; t.g.gain.setTargetAtTime(0, this.c.currentTime, 0.45); } } }
  get playing() { return [...this.tracks].filter(([, t]) => !t.el.paused).map(([k, t]) => [k, +t.g.gain.value.toFixed(2), +t.el.currentTime.toFixed(1)]); }
}
