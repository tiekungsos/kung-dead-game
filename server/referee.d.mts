import type { ModeId } from './modes.mjs';
export interface Row { id: number; rank: number; points: number; kills: number; hunts: number; left: boolean; playtimeSec: number }
export class Referee {
  constructor(o: { now?: () => number; seats: number[]; mode?: ModeId }); why: string; refused: Record<string, number>; readonly over: boolean; stage: number;
  hear(id: number, leads: boolean, m: { t: string } & Record<string, unknown>): { t: string; by: number; n: number }[];
  place(id: number, x: number, y: number, z: number, down?: boolean): void; step(stage: number): void; tick(): boolean; finish(why: string): void; seconds(): number; table(): Row[];
  score(): { t: string; mode: ModeId; left: number; bosses: number; l: [number, number, number, number, number][] };
}
