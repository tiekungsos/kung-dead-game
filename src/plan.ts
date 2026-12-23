// Where this round takes place: a different start, key, fuses, generator, fuse box and train door every time.
import { keep } from './keep';
// Every place in the lists was checked in the running game: on the floor, room to stand, and a way to walk there.
import * as THREE from 'three';
/** A shared match rolls the same places for everyone: the room's number feeds the dice. */
let dice = Math.random, shared = false;
export function reseed(n: number) { let s = n % 2147483647 || 7; dice = () => (s = (s * 16807) % 2147483647) / 2147483647; shared = true; }
const M = 6.6, P1 = 12.6, P2 = 18.5, C = 0.5;
type P = readonly [number, number, number];
export const START: P[] = [[-14, P1, 3.6], [42, P1, 4], [-62, P1, 4], [-30, P2, 0], [50, P2, 4], [-86, M, 8], [76, M, -4], [-50, M, -4], [-9, M, -77], [69, M, -64], [30, P1, -64], [56, P1, -116], [17, C, -64], [43, C, -103], [-107, C, 50], [-124, C, 16], [29, C, 67], [29, C, 118]];
const KEY: P[] = [[-37, M, 8], [-68, M, 8], [-14, M, 4], [22, M, 0], [40, M, -8], [94, M, 8], [67, M, -4], [-14, P2, 4], [58, P2, 4], [4, M, -116], [-22, M, -90]];
const FUSE: P[] = [[72, M, -112], [-15, P1, -112], [74, P1, -60], [82, M, -77], [30, M, -103], [-9, M, -51], [17, M, -116], [-22, P1, -77], [43, P1, -64], [69, P1, -116], [4, P1, -51], [4, C, -90], [69, C, -64], [-22, C, -116], [56, C, -51], [-107, C, 16], [29, C, 101], [42, P2, 0]];
const GEN: P[] = [[-58, C, -36], [-34, C, -53], [30, C, -64], [43, C, -90], [-107, C, 50], [29, C, 67], [-9, C, -90]];
const PANEL: P[] = [[30, M, 8], [-86, M, 8], [-41, M, 0], [4, M, 0], [67, M, -4], [94, M, 8]];
const DOOR = [26, 26, 8, -14];
export interface Spots { start: THREE.Vector3; office: THREE.Vector3; fuse: THREE.Vector3[]; generator: THREE.Vector3; panel: THREE.Vector3; train: THREE.Vector3; safe: THREE.Vector3 }
export function roll(): Spots {
  const last = shared ? [] : (() => { try { return JSON.parse(keep.getItem('kd.last') ?? '[]') as number[]; } catch { return []; } })(), used: number[] = [], v = (p: P) => new THREE.Vector3(...p), gap = (a: P, b: THREE.Vector3) => Math.hypot(a[0] - b.x, (a[1] - b.y) * 4, a[2] - b.z);
  /** Never the same as last round, and not on top of what is already placed. */
  const draw = (l: P[], n: number, far: [THREE.Vector3, number][]) => { let ok = l.filter((p, i) => i !== last[n] && far.every(([q, d]) => gap(p, q) > d)); if (!ok.length) ok = l; const p = ok[Math.floor(dice() * ok.length)]; used[n] = l.indexOf(p); return v(p); };
  const start = draw(START, 0, []), office = draw(KEY, 1, [[start, 24]]), fuse: THREE.Vector3[] = []; for (let i = 0; i < 3; i++) fuse.push(draw(FUSE, 2 + i, [[start, 20], [office, 16], ...fuse.map((f) => [f, 34] as [THREE.Vector3, number])]));
  const generator = draw(GEN, 5, [[start, 12], ...fuse.map((f) => [f, 9] as [THREE.Vector3, number])]), panel = draw(PANEL, 6, [[office, 10], [start, 8]]), train = new THREE.Vector3(DOOR[Math.floor(dice() * DOOR.length)], P1, -4.1);
  if (!shared) try { keep.setItem('kd.last', JSON.stringify(used)); } catch { /* private window */ } return { start, office, fuse, generator, panel, train, safe: start.clone() };
}
