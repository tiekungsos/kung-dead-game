// The line to the room server. One player leads: their game runs the dead, the events and the mission, and everyone else
// sees the same through snapshots. If the leader drops out the server names another, who carries on from the last snapshot.
import { brief } from './keep';
import { both, Sorry, why, type Both } from './lang';
export interface Seat { id: number; name: string; hero: string; ready: boolean; away: boolean; loaded: boolean; came: boolean; vote: string; /** has voted, even if for a surprise */ picked: boolean; gun: string }
export interface Room { code: string; open: boolean; seed: number; mode: string; leader: number; started: boolean; over: boolean; platform: boolean; startsIn: number; seats: Seat[] }
/** The server's own book-keeping: places by points, and at the end the whole table. */
export interface Line { id: number; name: string; rank: number; points: number; kills: number; hunts: number; left: boolean }
export interface Score { left: number; bosses?: number; l: [id: number, rank: number, points: number, kills: number, lives: number][] }
export interface End { why: 'escaped' | 'cleared' | 'time' | 'empty' | 'wiped'; mode: string; secs: number; l: Line[] }
export type Msg = { t: string; from?: number; to?: number } & Record<string, unknown>;
const KEY = (code: string) => 'kd.seat.' + code;

/** The line sits next to the page's own folder, so the game works from a domain's root and under /games/<id>/ alike. */
export function wsUrlFor(page: string) { const u = new URL('ws', page); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; return u.href; }

const endpoint = () => (import.meta.env.VITE_WS_URL as string | undefined) || wsUrlFor(location.href);
interface Listing { code: string; host: string; players: number; capacity: number }
export function publicRooms(): Promise<Listing[]> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(endpoint());
    const fail = () => { reject(new Error('Lobby unavailable')); ws.close(); };
    const timer = setTimeout(fail, 6000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'list' }));
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 'list' && Array.isArray(m.list)) resolve(m.list);
      ws.close();
    };
    ws.onclose = () => { clearTimeout(timer); reject(new Error('Lobby closed')); };
  });
}

export class Net {
  me = 0; room: Room | null = null; ping = 0; lost: Both | null = null; private ws: WebSocket | null = null; private tries = 0; private closed = false; sent = 0; heard = 0; score: Score | null = null; end: End | null = null; private pass: { token?: string; session: string } | null = null;
  on: (m: Msg) => void = () => {}; bytes: (from: number, kind: number, d: DataView) => void = () => {}; changed: () => void = () => {};
  /** Playing with others, seated. */
  get live() { return this.room !== null && this.room.started; }
  get leads() { return this.room !== null && this.room.leader === this.me; }
  /** In a match somebody else is running. */
  get guest() { return this.live && !this.leads; }
  get size() { return this.room ? Math.max(1, this.room.seats.length) : 1; }
  seat(id: number) { return this.room?.seats.find((s) => s.id === id); }

  /** Sit down in a room: a code, a new one, or any that is waiting. Resolves once the room's seed is known. */
  join(how: 'code' | 'public' | 'new' | 'quick' | 'naka', code: string, name: string, hero: string, pass = this.pass): Promise<Room> {
    this.pass = pass; const seatOf = pass ? pass.session : code;
    return new Promise((ok, no) => {
      const ws = (this.ws = new WebSocket(endpoint())); ws.binaryType = 'arraybuffer'; let sat = false;
      const kept = seatOf && !/[?&]fresh/.test(location.search) && brief.getItem(KEY(seatOf)); const slow = setTimeout(() => { if (!sat) { this.closed = true; ws.close(); no(new Sorry(both('The room server is not answering', 'เซิร์ฟเวอร์ห้องไม่ตอบ'))); } }, pass ? 20000 : 9000);
      ws.onopen = () => { this.tries = 0; this.send({ t: 'join', how: pass ? 'naka' : kept ? 'back' : how, code, name, hero, key: kept || undefined, ...pass }); };
      ws.onmessage = (e) => {
        if (e.data instanceof ArrayBuffer) { this.heard += e.data.byteLength; const d = new DataView(e.data); this.bytes(d.getUint8(1), d.getUint8(0), d); return; }
        this.heard += (e.data as string).length; const m = JSON.parse(e.data as string) as Msg;
        if (m.t === 'you') { this.me = m.id as number; brief.setItem(KEY(pass ? pass.session : (m.code as string)), m.key as string); if (pass) pass.token = undefined; return; }
        if (m.t === 'no') { this.lost = m.why as Both; this.closed = true; brief.removeItem(KEY(seatOf)); if (sat) this.changed(); else no(new Sorry(this.lost)); return; }
        if (m.t === 'score') { this.score = m as unknown as Score; this.on(m); return; } if (m.t === 'end') { this.end = m as unknown as End; this.closed = true; this.on(m); return; }
        if (m.t === 'pong') { this.ping = performance.now() - (m.at as number); return; }
        if (m.t === 'room') { this.room = m as unknown as Room; if (!sat) { sat = true; clearTimeout(slow); ok(this.room); } this.changed(); return; }
        this.on(m);
      };
      ws.onclose = () => { clearTimeout(slow); if (this.closed) return; if (!sat && !this.room) { no(new Sorry(both('Could not reach the room server', 'ต่อเซิร์ฟเวอร์ห้องไม่ได้'))); return; } // a dropped line: try to get the seat back
        if (this.tries++ > 14) { this.lost = both('You lost the connection to the room.', 'หลุดจากห้อง'); this.changed(); return; } const c = this.room!.code; setTimeout(() => void this.join(this.pass ? 'naka' : 'code', c, '', hero).catch((e: Error) => { this.lost = why(e); this.changed(); }), 400 + this.tries * 350); };
    });
  }
  send(m: Msg) { if (this.ws?.readyState !== 1) return; const s = JSON.stringify(m); this.sent += s.length; this.ws.send(s); }
  raw(b: ArrayBuffer | Uint8Array) { if (this.ws?.readyState !== 1 || this.ws.bufferedAmount > 200000) return; this.sent += b.byteLength; this.ws.send(b as ArrayBuffer); }
  beat() { this.send({ t: 'ping', at: performance.now() }); }
  leave() { this.closed = true; if (this.room) brief.removeItem(KEY(this.pass ? this.pass.session : this.room.code)); this.send({ t: 'bye' }); this.ws?.close(); this.room = null; }
}

// ---------- snapshots ----------
export const STATES = ['rise', 'chase', 'attack', 'swim', 'dying', 'shocked', 'corpse', 'wake', 'wire', 'lure', 'stun', 'trance', 'down', 'leap', 'turn', 'spit', 'windup', 'charge', 'posed', 'act'] as const;
/** What changes about one of the dead from moment to moment. 15 bytes on the wire. */
export interface Ghost { id: number; x: number; y: number; z: number; yaw: number; state: number; speed: number; mask: number; hp: number; glow: number; flags: number }
const ONE = 15, HEAD = 22, TAU = Math.PI * 2;
export interface World2 { time: number; stage: number; got: number; hold: number; boss: number; bossHp: number; frenzy: number; count: number }
export function pack(w: World2, l: Ghost[]) {
  const d = new DataView(new ArrayBuffer(HEAD + l.length * ONE)); d.setUint8(0, 1); d.setFloat32(2, w.time); d.setUint8(6, w.stage); d.setUint8(7, w.got); d.setFloat32(8, w.hold); d.setUint16(12, w.boss); d.setFloat32(14, w.bossHp); d.setUint8(18, Math.min(255, w.frenzy * 8)); d.setUint16(20, l.length); let o = HEAD;
  for (const g of l) { d.setUint16(o, g.id); d.setInt16(o + 2, Math.round(g.x * 60)); d.setInt16(o + 4, Math.round(g.z * 60)); d.setInt16(o + 6, Math.round(g.y * 200)); d.setUint8(o + 8, Math.round((((g.yaw % TAU) + TAU) % TAU) / TAU * 255)); d.setUint8(o + 9, g.state); d.setUint8(o + 10, Math.min(255, Math.round(g.speed * 28))); d.setUint8(o + 11, g.mask & 255); d.setUint8(o + 12, Math.max(0, Math.min(255, Math.round(g.hp * 255)))); d.setUint8(o + 13, Math.min(255, Math.round(g.glow * 60))); d.setUint8(o + 14, g.flags); o += ONE; } return d.buffer;
}
export function unpack(d: DataView): [World2, Ghost[]] {
  const n = d.getUint16(20), l: Ghost[] = []; let o = HEAD; for (let i = 0; i < n && o + ONE <= d.byteLength; i++, o += ONE) l.push({ id: d.getUint16(o), x: d.getInt16(o + 2) / 60, z: d.getInt16(o + 4) / 60, y: d.getInt16(o + 6) / 200, yaw: (d.getUint8(o + 8) / 255) * TAU, state: d.getUint8(o + 9), speed: d.getUint8(o + 10) / 28, mask: d.getUint8(o + 11), hp: d.getUint8(o + 12) / 255, glow: d.getUint8(o + 13) / 60, flags: d.getUint8(o + 14) });
  return [{ time: d.getFloat32(2), stage: d.getUint8(6), got: d.getUint8(7), hold: d.getFloat32(8), boss: d.getUint16(12), bossHp: d.getFloat32(14), frenzy: d.getUint8(18) / 8, count: n }, l];
}
/** One survivor, fifteen times a second. 34 bytes. */
export interface Me { x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; low: number; air: number; gun: number; hp: number; dead: boolean; wield: boolean; firing: boolean; /** weapon at the eye */ aim: boolean; loading: boolean; slide: boolean; kills: number; money: number }
export function packMe(m: Me) { const d = new DataView(new ArrayBuffer(34)); d.setUint8(0, 2); d.setFloat32(2, m.x); d.setFloat32(6, m.y); d.setFloat32(10, m.z); d.setInt16(14, Math.round(m.yaw % TAU * 5000)); d.setInt8(16, Math.round(m.pitch * 80)); d.setInt8(17, Math.round(Math.max(-12, Math.min(12, m.vx)) * 10)); d.setInt8(18, Math.round(Math.max(-12, Math.min(12, m.vz)) * 10)); d.setUint8(19, Math.round(m.low * 100)); d.setUint8(20, Math.round(m.air * 100)); d.setUint8(21, m.gun); d.setUint8(22, Math.max(0, Math.round(m.hp))); d.setUint8(23, (m.dead ? 1 : 0) | (m.wield ? 2 : 0) | (m.firing ? 4 : 0) | (m.aim ? 8 : 0) | (m.loading ? 16 : 0) | (m.slide ? 32 : 0)); d.setUint32(24, m.kills); d.setUint32(28, m.money); return d.buffer; }
export function unpackMe(d: DataView): Me { const f = d.getUint8(23); return { x: d.getFloat32(2), y: d.getFloat32(6), z: d.getFloat32(10), yaw: d.getInt16(14) / 5000, pitch: d.getInt8(16) / 80, vx: d.getInt8(17) / 10, vz: d.getInt8(18) / 10, low: d.getUint8(19) / 100, air: d.getUint8(20) / 100, gun: d.getUint8(21), hp: d.getUint8(22), dead: !!(f & 1), wield: !!(f & 2), firing: !!(f & 4), aim: !!(f & 8), loading: !!(f & 16), slide: !!(f & 32), kills: d.getUint32(24), money: d.getUint32(28) }; }
