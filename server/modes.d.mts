export type ModeId = 'escape' | 'stand' | 'zone' | 'hunt' | 'loot';
export const MODES: Record<ModeId, { name: string; secs: number; kill?: number; about: string }>;
export const MODE_IDS: ModeId[];
export const RULES: { hold: number; wave: number; zoneEvery: number; zoneR: number; zoneRate: number; bosses: number; crates: number; crate: number; fuse: number; panel: number; train: number };
export function isMode(m: unknown): m is ModeId;
export function tally(votes: unknown[], dice: (n: number) => number): ModeId;
