export type ModeId = 'escape' | 'stand' | 'zone' | 'hunt' | 'loot';
export const MODES: Record<ModeId, { name: { en: string; th: string }; secs: number; kill?: number; about: { en: string; th: string } }>;
export const MODE_IDS: ModeId[];
export const RULES: { lives: number; hold: number; wave: number; zoneEvery: number; zoneR: number; zoneRate: number; bosses: number; crates: number; crate: number; fuse: number; panel: number; train: number };
export function isMode(m: unknown): m is ModeId;
export function tally(votes: unknown[], dice: (n: number) => number): ModeId;
