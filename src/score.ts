// The score: dread in four strengths, with no beat to dance to: the night should press, not cheer. All stand on the same bass note, so moving between them sounds like the same
// music tightening, not like changing the station. Made with Google Gemini for this game, trimmed and matched (tools in art/tools/make_score.py).
export type Mood = 'off' | 'calm' | 'tense' | 'fight' | 'boss';
type Part = Exclude<Mood, 'off'>;
const LEVEL: Record<Part, number> = { calm: 0.5, tense: 0.5, fight: 0.5, boss: 0.55 }, STEP: Record<Mood, number> = { off: 0, calm: 1, tense: 2, fight: 3, boss: 4 };
/** Seconds a strength is held at least, so that one more or one less of the dead never makes the music flicker. */
const HOLD: Record<Mood, number> = { off: 0, calm: 3, tense: 9, fight: 14, boss: 10 };
/** The two copies of a piece overlap by this much when it comes round again. */
const LAP: Record<Part, number> = { calm: 6, tense: 6, fight: 5, boss: 5 };
/** File names change with the music, or browsers go on playing the piece they already have. */
const FILE: Record<Part, string> = { calm: 'quiet', tense: 'near', fight: 'swarm', boss: 'giant' };
interface Track { els: [HTMLAudioElement, HTMLAudioElement]; ends: [GainNode, GainNode]; on: 0 | 1; g: GainNode }
export class Score {
  private tracks = new Map<Part, Track>(); mood: Mood = 'off'; private bus: GainNode; private under: GainNode; private asleep = false; private since = -99; private wish: Mood = 'off'; private wishAt = 0;
  constructor(private c: AudioContext, to: AudioNode, vol: number) { this.bus = c.createGain(); this.bus.gain.value = vol; this.under = c.createGain(); this.under.connect(this.bus).connect(to); this.load('calm'); setTimeout(() => { for (const k of ['tense', 'fight', 'boss'] as const) this.load(k); }, 5000); }
  set volume(v: number) { this.bus.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  private load(k: Part) { const was = this.tracks.get(k); if (was) return was; const g = this.c.createGain(); g.gain.value = 0; g.connect(this.under); const pair = [0, 1].map((i) => { const el = new Audio(`music/${FILE[k]}.mp3`); el.preload = 'auto'; const e = this.c.createGain(); e.gain.value = i ? 0 : 1; this.c.createMediaElementSource(el).connect(e).connect(g); return [el, e] as const; }); const t: Track = { els: [pair[0][0], pair[1][0]], ends: [pair[0][1], pair[1][1]], on: 0, g }; this.tracks.set(k, t); return t; }
  /** What the moment asks for. Rising is quick, falling waits until things have really calmed down. */
  set(m: Mood) {
    const now = this.c.currentTime; if (m !== this.wish) { this.wish = m; this.wishAt = now; } if (m === this.mood) return; const up = STEP[m] > STEP[this.mood];
    if (m !== 'off' && this.mood !== 'off' && (up ? now - this.wishAt < 0.6 || now - this.since < 2 : now - this.since < HOLD[this.mood] || now - this.wishAt < 4)) return;
    const was = this.mood; this.mood = m; this.since = now; if (m !== 'off') this.load(m);
    for (const [k, t] of this.tracks) { const on = k === m; t.g.gain.cancelScheduledValues(now); t.g.gain.setTargetAtTime(on ? LEVEL[k] : 0, now + (on || was === 'off' ? 0 : up ? 0.15 : 0.8), on ? (up ? 1.6 : 2.6) : up ? 0.9 : 2.2); if (on && !this.asleep) this.roll(t); }
  }
  private roll(t: Track) { const el = t.els[t.on]; if (el.paused) void el.play().catch(() => {}); }
  /** Make room for somebody speaking. */
  duck(secs: number, to: number) { const t = this.c.currentTime, g = this.under.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.08); g.setTargetAtTime(1, t + secs, 0.45); }
  sleep(v: boolean) { this.asleep = v; for (const [k, t] of this.tracks) if (v) t.els.forEach((e) => e.pause()); else if (k === this.mood) this.roll(t); }
  /** Going round: the second copy starts while the first is still sounding. */
  step() { const now = this.c.currentTime; for (const [k, t] of this.tracks) { if (k !== this.mood) { if (now - this.since > 14) t.els.forEach((e) => { if (!e.paused) e.pause(); }); continue; } const a = t.els[t.on], b = t.els[t.on ? 0 : 1], ga = t.ends[t.on].gain, gb = t.ends[t.on ? 0 : 1].gain; if (a.duration > 20 && a.currentTime > a.duration - LAP[k]) { b.currentTime = 0; void b.play().catch(() => {}); gb.cancelScheduledValues(now); gb.setValueAtTime(0.0001, now); gb.linearRampToValueAtTime(1, now + LAP[k] * 0.8); ga.cancelScheduledValues(now); ga.setValueAtTime(1, now); ga.linearRampToValueAtTime(0, now + LAP[k]); t.on = t.on ? 0 : 1; } } }
  get playing() { return [...this.tracks].filter(([, t]) => t.els.some((e) => !e.paused)).map(([k, t]) => [k, +t.g.gain.value.toFixed(2), +t.els[t.on].currentTime.toFixed(1)]); }
}
