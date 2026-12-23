// Friends for somebody who plays alone. A bot has the same body, name and health as a player from the net (it is a Mate), but what moves it is
// written here: it keeps near you, watches its own side, shoots like a decent player and not a machine, reloads, hits what comes too close,
// uses what it did for a living, goes down, and gets up again sooner if you stand by it.
import * as THREE from 'three';
import type { Gun, GunId } from './guns';
import { HEROES, type Hero, type HeroId } from './hero';
import { Mate } from './mates';
import type { World } from './siam';

export interface Prey { x: number; y: number; z: number; far: number }
/** What a bot can ask the game to do. */
export interface Hands2 { clear(from: THREE.Vector3, z: Prey): boolean; shoot(b: Bot, z: Prey, hit: boolean, head: boolean): void; hack(b: Bot, z: Prey): void; skill(b: Bot): void; say(b: Bot, cue: string): void; }
const ARMS: Record<HeroId, GunId> = { rescue: 'rifle', police: 'shotgun', rider: 'smg', auntie: 'ak' };
/** How they fight: how far they like to stand off, how good the eye is, and which side of you they keep to. */
const WAY: Record<HeroId, { reach: number; eye: number; side: number }> = { rescue: { reach: 24, eye: 0.66, side: 0.9 }, police: { reach: 12, eye: 0.74, side: -0.9 }, rider: { reach: 16, eye: 0.58, side: 2.5 }, auntie: { reach: 20, eye: 0.56, side: -2.5 } };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), v = new THREE.Vector3();
export const FALLEN = 15;

export class Bot {
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0; pitch = 0; hp = 100; down = 0; kills = 0; ammo = 0; mate: Mate; gun: Gun; private gi: number; private cool = 0; private load = 0; private burst = 0; private prey: Prey | null = null; private look = 0; private react = 0; private off = 0; private stuck = 0; private hurtAt = -9; private slash = 0; private raised = 0; knack = 12; private way = new THREE.Vector3(); private drift = Math.random() * 6; private wander = 0;
  constructor(public id: number, public who: HeroId, hero: Hero, scene: THREE.Scene, private world: World, guns: Gun[], at: THREE.Vector3) { this.gi = guns.findIndex((g) => g.id === ARMS[who]); this.gun = guns[this.gi]; this.ammo = this.gun.mag; this.pos.copy(at); this.mate = new Mate(id, HEROES[who].name, hero, who, scene, guns); }
  get dead() { return this.down > 0; }
  hurt(n: number, ux: number, uz: number, throws: boolean, time: number) { if (this.down > 0) return false; this.hp -= n * 0.8 / (HEROES[this.who].tough ?? 1); this.hurtAt = time; this.vel.x += ux * (throws ? 9 : 1.6); this.vel.z += uz * (throws ? 9 : 1.6); this.mate.hero.flinch(this.yaw, Math.atan2(-ux, -uz), throws ? 1.8 : 1); if (this.hp > 0) return false; this.hp = 0; this.down = FALLEN; this.load = 0; return true; }

  step(dt: number, time: number, me: { pos: THREE.Vector3; yaw: number; dead: boolean; crouch: boolean }, zs: Prey[], friends: Bot[], H: Hands2, calm: boolean) {
    const p = this.pos, W = WAY[this.who], g = this.gun, dx = me.pos.x - p.x, dz = me.pos.z - p.z, d = Math.hypot(dx, dz); let firing = false;
    if (this.down > 0) { // somebody standing by them gets them up four times as fast
      this.down -= dt * (d < 2.4 && Math.abs(me.pos.y - p.y) < 1.5 && !me.dead ? 4 : 1); this.vel.multiplyScalar(Math.exp(-dt * 6)); if (this.down <= 0) { this.down = 0; this.hp = 65; this.ammo = g.mag; H.say(this, 'med'); } this.tell(time, false); return; }
    if (time - this.hurtAt > 6) this.hp = Math.min(this.hp < 60 ? 60 : 100, this.hp + dt * 5 * (HEROES[this.who].heal ?? 1));
    // --- who to shoot: what is close to either of us, on my own side first, and that nobody else has
    if ((this.look -= dt) < 0) { this.look = 0.22 + Math.random() * 0.12; let best = 1e9, pick: Prey | null = null; for (const z of zs) { const q = Math.hypot(z.x - p.x, z.z - p.z); if (q > W.reach || Math.abs(z.y - p.y) > 3.2) continue; const mine = Math.hypot(z.x - me.pos.x, z.z - me.pos.z), cost = q + Math.min(mine, 9) * 0.5 + (friends.some((f) => f !== this && f.prey === z) ? 5 : 0) - (z === this.prey ? 2.5 : 0); if (cost < best && H.clear(p, z)) { best = cost; pick = z; } } if (pick !== this.prey) { this.prey = pick; this.react = 0.22 + Math.random() * 0.3; this.off = (Math.random() - 0.5) * 0.3; } }
    const z = this.prey && zs.includes(this.prey) ? this.prey : (this.prey = null), zd = z ? Math.hypot(z.x - p.x, z.z - p.z) : 99;
    // --- where to stand: a place of my own round you, wandering a little, and never in front of your barrel
    this.drift += dt * 0.23; const a = me.yaw + Math.PI + W.side * 0.75 + Math.sin(this.drift) * 0.35, R = 2.5 + Math.sin(this.drift * 1.7) * 0.5, tx = me.pos.x - Math.sin(a) * R - p.x, tz = me.pos.z - Math.cos(a) * R - p.z, td = Math.hypot(tx, tz), near = d < 6 && Math.abs(me.pos.y - p.y) < 1.2; let mx = 0, mz = 0, sp = 0;
    if (!near || this.stuck > 0.5) { this.world.space.use(0); this.world.space.toward(p.x, p.y, p.z, this.way); if (this.way.y >= 0) { mx = this.way.x - p.x; mz = this.way.z - p.z; } else { mx = dx; mz = dz; } sp = d > 11 ? 6 : d > 7 ? 4.8 : 3.4; } else if (td > (this.wander > 0 ? 0.35 : 1.5)) { this.wander = 0.6; mx = tx; mz = tz; sp = Math.min(3, 1 + td); } this.wander -= dt;
    if (z && zd < 3 && d < 9) { mx = p.x - z.x + (mx || 0) * 0.3; mz = p.z - z.z + (mz || 0) * 0.3; sp = 2.7; } // step back from what is on top of me
    for (const o of friends) if (o !== this && !o.dead) { const ox = p.x - o.pos.x, oz = p.z - o.pos.z, q = Math.hypot(ox, oz); if (q < 1.2 && q > 0.01) { mx += (ox / q) * 1.2; mz += (oz / q) * 1.2; sp = Math.max(sp, 1.4); } } if (d < 1 && d > 0.01) { mx -= (dx / d) * 1.5; mz -= (dz / d) * 1.5; sp = Math.max(sp, 1.8); }
    const l = Math.hypot(mx, mz); if (l < 0.05) sp = 0; const k = Math.min(1, dt * 7), wx = l ? (mx / l) * sp : 0, wz = l ? (mz / l) * sp : 0; this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k; const x0 = p.x, z0 = p.z; p.x += this.vel.x * dt; p.z += this.vel.z * dt; this.world.collide(p, 0.32); const made = Math.hypot(p.x - x0, p.z - z0), pace = Math.hypot(this.vel.x, this.vel.z); this.stuck = sp > 1 && made < sp * dt * 0.25 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    const floor = this.world.ground(p.x, p.z, p.y); p.y += (floor - p.y) * Math.min(1, dt * 12); if ((d > 30 || this.stuck > 4 || Math.abs(me.pos.y - p.y) > 7) && !me.dead) this.catchUp(me.pos, me.yaw);
    // --- turn, aim, fire in bursts, reload when there is a moment
    const run = pace > 4.2 && !(z && zd < 9), wantYaw = z && !run ? Math.atan2(-(z.x - p.x), -(z.z - p.z)) + this.off * Math.min(1, zd / 9) : pace > 0.8 ? Math.atan2(-this.vel.x, -this.vel.z) : me.yaw + W.side + Math.sin(this.drift * 1.3) * 0.5, da = wrap(wantYaw - this.yaw); this.yaw += Math.max(-5.5 * dt, Math.min(5.5 * dt, da * Math.min(1, dt * 9))); this.pitch += ((z && !run ? Math.atan2(z.y + 1.15 - p.y - 1.45, zd) : 0) - this.pitch) * Math.min(1, dt * 8); this.off *= Math.exp(-dt * 1.6);
    this.cool -= dt; this.react -= dt; this.slash -= dt; this.raised = z && !run ? 0.8 : this.raised - dt; if (this.load > 0 && (this.load -= dt) <= 0) { this.load = 0; this.ammo = g.mag; }
    if (z && zd < 1.7 && this.slash < 0) { this.slash = 1.1; this.mate.slash(); H.hack(this, z); }
    else if (this.load <= 0) { if (this.ammo <= 0 || (!z && this.ammo < g.mag * 0.45)) this.load = g.pump ? 2.6 : g.reload + 0.4; else if (z && !run && this.react < 0 && this.cool < 0 && Math.abs(da) < 0.16) { if (this.burst <= 0) { this.burst = g.auto ? 3 + Math.floor(Math.random() * 5) : 1; } this.ammo--; this.burst--; this.cool = this.burst > 0 ? Math.max(0.075, g.rate) : g.pump ? 1.05 : 0.38 + Math.random() * 0.45; this.mate.kick(); firing = true; const far = zd / W.reach, good = W.eye * (1 - far * 0.42) * (pace > 2 ? 0.7 : 1); H.shoot(this, z, Math.random() < good, Math.random() < 0.16); } }
    this.knack -= dt; if (this.knack < 0 && !calm) H.skill(this); this.tell(time, firing || this.cool > 0.05 && !!z && this.load <= 0);
  }
  catchUp(at: THREE.Vector3, yaw: number) { for (let i = 0; i < 12; i++) { const a = yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, r = 3.4; v.set(at.x - Math.sin(a) * r, at.y, at.z - Math.cos(a) * r); const y = this.world.ground(v.x, v.z, at.y); if (Math.abs(y - at.y) > 0.6) continue; const x = v.x, z = v.z; this.world.collide(v, 0.35); if (Math.hypot(v.x - x, v.z - z) > 0.4) continue; this.pos.set(v.x, y, v.z); this.vel.set(0, 0, 0); this.stuck = 0; return; } this.pos.copy(at); this.stuck = 0; }
  /** The body hears about itself the way it would hear about a player far away. */
  private told = -1; private tell(time: number, firing: boolean) { if (time - this.told < 1 / 30) return; this.told = time; this.mate.hear({ x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.yaw, pitch: this.pitch, vx: this.vel.x, vz: this.vel.z, low: 0, air: 0, gun: this.gi, hp: this.hp, dead: this.down > 0, wield: false, firing, aim: this.raised > 0, loading: this.load > 0, slide: false, kills: this.kills, money: 0 }, time); }
  go(scene: THREE.Scene) { const r = this.mate.hero.root; this.mate.gone(); scene.add(r); r.visible = false; }
}
