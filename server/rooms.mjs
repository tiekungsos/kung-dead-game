// Rooms for up to eight survivors, in two kinds.
//   casual    four letters, a leader who presses start, play again as often as you like
//   platform  one match of NAKALITE: only the people on its list may sit, it starts by itself, one round, one result
// No packages: the WebSocket handshake and frames are done here (RFC 6455). The server seats people, names a leader, passes
// messages on and keeps the score (referee.mjs); it never trusts a sender's id. The leader's game runs the dead for everyone;
// if the leader leaves, the next in line takes over.
import crypto from 'node:crypto';
import { Referee } from './referee.mjs'; import { isMode, tally } from './modes.mjs';

export const SEATS = 8;
/** Seconds. `load` is for people whose page is still fetching the city; `ready` for people who do not press the button. */
export const WAIT = { arrive: 90, ready: 60, load: 150, back: 45, empty: 30, lobby: 12, after: 90 };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', BIGGEST = 64 * 1024, HEROES = ['rescue', 'police', 'rider', 'auntie'], GUNS = ['revolver', 'smg', 'rifle', 'shotgun', 'ak', 'sniper', 'crossbow'];
/** @type {Map<string, Room>} casual rooms by code, platform matches by '#' + session id: the two can never be mixed up. */
const rooms = new Map();
/** Set by attach() when this server belongs to the platform. */
let platform = null, deliver = async () => {}, log = console.log;
const clean = (s, n = 14) => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
const code = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
const token = () => crypto.randomBytes(16).toString('hex');
/** A sentence for a player goes out in both languages; their page shows the one they read. */
const both = (en, th) => ({ en, th });
/** What a player reads when the platform says no. */
const WHY = { invalid_token: both('This link has expired. Go back and start again from the lobby', 'ลิงก์เข้าเกมหมดอายุแล้ว กลับไปเริ่มจากห้องใหม่'), bad_key: both('The game server is not fully set up yet. Please tell the team', 'เซิร์ฟเวอร์เกมยังตั้งค่าไม่ครบ แจ้งทีมงานได้เลย'), not_in_match: both('You are not in this match', 'คุณไม่ได้อยู่ในแมตช์นี้'), match_over: both('This match is already over', 'แมตช์นี้จบไปแล้ว'), not_found: both('This match was not found', 'ไม่พบแมตช์นี้'), not_configured: both('The platform is not ready to open the game yet', 'แพลตฟอร์มยังไม่พร้อมเปิดเกม'), unreachable: both('Could not reach NAKALITE. Please try again', 'ต่อกับ NAKALITE ไม่ได้ ลองใหม่อีกครั้ง'), server: both('NAKALITE is having trouble. Please try again', 'NAKALITE มีปัญหาชั่วคราว ลองใหม่อีกครั้ง') };

class Room {
  constructor(id, open, session = null) {
    this.id = id; this.open = open; this.session = session; this.seed = crypto.randomInt(1, 2 ** 31 - 2); this.seats = new Map(); this.leader = 0; this.started = false; this.ref = null; this.mode = ''; this.at = Date.now(); this.full = 0; this.closed = false; this.quiet = 0;
    if (session) session.roster.slice(0, SEATS).forEach((p, i) => this.seats.set(i + 1, { id: i + 1, user: p.userId, key: token(), name: clean(p.username, 18) || `Player ${i + 1}`, hero: HEROES[i % 4], ready: false, loaded: false, came: false, left: false, sock: null }));
    this.clock = setInterval(() => this.tick(), 500); this.clock.unref?.();
  }
  get over() { return !!this.ref?.over; }
  /** Those who count: in a platform match everybody on the list, until they walk out. */
  get here() { return [...this.seats.values()].filter((s) => !s.left && (s.came || !this.started)); }
  startsIn() { if (!this.session || this.started || !this.full) return -1; return Math.max(0, Math.ceil(WAIT.ready - (Date.now() - this.full) / 1000)); }
  info() { return { t: 'room', code: this.session ? '' : this.id, platform: !!this.session, open: this.open, seed: this.seed, mode: this.mode, leader: this.leader, started: this.started, over: this.over, startsIn: this.startsIn(), seats: this.here.map((s) => ({ id: s.id, name: s.name, hero: s.hero, ready: s.ready, vote: s.vote ?? '', picked: !!s.picked, gun: s.gun ?? 'rifle', loaded: !!s.loaded, came: s.came !== false, away: !s.sock })) }; }
  say(m, but = 0) { const s = JSON.stringify(m); for (const p of this.seats.values()) if (p.id !== but && p.sock) send(p.sock, s); }
  tell() { this.say(this.info()); }
  lead() { if (!this.seats.get(this.leader)?.sock) { const l = [...this.seats.values()].filter((s) => s.sock), next = l.find((s) => s.loaded) ?? l[0]; this.leader = next ? next.id : 0; } }
  start() { if (this.started || this.closed) return; this.mode = tally(this.here.map((s) => s.vote), (n) => crypto.randomInt(n)); this.started = true; this.ref = new Referee({ seats: this.here.map((s) => s.id), mode: this.mode }); for (const s of this.seats.values()) if (!s.sock) this.ref.leave(s.id); this.lead(); this.tell(); this.say({ t: 'go', mode: this.mode }); this.standing(); if (this.session) log(`[match] ${this.session.sessionId} started with ${this.seats.size}, ${this.mode}`); }
  standing(to = null) { const r = this.ref; if (!r) return; const m = r.score(); if (to) send(to, JSON.stringify(m)); else this.say(m); }
  results() { const r = this.ref; return { t: 'end', why: r.why, mode: this.mode, secs: Math.round(r.seconds()), l: r.table().map((p) => ({ ...p, name: this.seats.get(p.id)?.name ?? p.name ?? '' })) }; }
  /** Twice a second: is everybody in, is time up, has everyone gone? */
  tick() {
    const t = Date.now(), on = [...this.seats.values()].filter((s) => s.sock);
    if (this.session && !this.started) {
      const all = [...this.seats.values()]; if (all.every((s) => s.came)) { if (all.every((s) => s.loaded || t - s.cameAt > WAIT.load * 1000)) { if (!this.full) { this.full = t; this.tell(); } if (all.every((s) => s.ready || !s.sock) && on.length || t - this.full > WAIT.ready * 1000) return void this.start(); } }
      else if (t - this.at > WAIT.arrive * 1000) return this.close(both('Not everyone arrived, so this match was cancelled. Nobody loses anything. Start again from the lobby', 'มีคนเข้ามาไม่ครบ แมตช์นี้ถูกยกเลิก ไม่มีใครเสียอะไร กลับไปเริ่มจากห้องได้เลย'));
      return;
    }
    if (!this.ref || this.closed) return; if (this.over) { if (t - this.ref.endedAt > WAIT.after * 1000) this.close(''); return; }
    if (on.length) this.quiet = 0; else { this.quiet ||= t; if (t - this.quiet > WAIT.empty * 1000) this.ref.finish('empty'); }
    this.ref.tick(); if (this.over) return this.end(); this.beat = (this.beat ?? 0) + 1; if (this.beat % 2 === 0) this.standing();
  }
  /** Once per match: tell the players, then the platform. */
  end() {
    if (this.told) return; this.told = true; const m = this.results(); this.say(m); this.tell(); const bad = Object.entries(this.ref.refused).map(([k, n]) => `${k} ${n}`).join(', '); if (bad) log(`[referee] ${this.session?.sessionId ?? this.id} refused: ${bad}`);
    if (this.session) void deliver({ sessionId: this.session.sessionId, startedAt: this.ref.startedAt, endedAt: this.ref.endedAt, mode: this.mode, map: 'siam', players: m.l.map((p) => ({ userId: this.seats.get(p.id).user, rank: p.rank, score: p.points, ko: p.kills, hunts: p.hunts, playtimeSec: p.playtimeSec })) });
  }
  close(why) { if (this.closed) return; this.closed = true; clearInterval(this.clock); rooms.delete(this.session ? '#' + this.session.sessionId : this.id); for (const s of this.seats.values()) { clearTimeout(s.gone); if (s.sock) { if (why) refuse(s.sock, why); else s.sock.destroy(); s.sock = null; } } }
}

/** One frame out; text for JSON, binary for snapshots. */
function send(sock, data) {
  if (sock.destroyed || sock.writableLength > 1 << 20) return; const text = typeof data === 'string', b = text ? Buffer.from(data) : data, n = b.length; let h;
  if (n < 126) h = Buffer.from([0, n]); else if (n < 65536) h = Buffer.from([0, 126, n >> 8, n & 255]); else { h = Buffer.alloc(10); h[1] = 127; h.writeUInt32BE(n, 6); } h[0] = 0x80 | (text ? 1 : 2); sock.write(Buffer.concat([h, b]));
}
const refuse = (sock, why) => { send(sock, JSON.stringify({ t: 'no', why })); setTimeout(() => sock.destroy(), 200); };

/** Put a line on a seat. The same person coming back (a reload, a dropped line, the link opened twice) gets the same seat; the old tab is closed. */
function sit(sock, room, seat, m) {
  if (seat.sock && seat.sock !== sock) { const old = seat.sock; seat.sock = null; refuse(old, both('The game is open in another tab', 'เปิดเกมนี้ในแท็บอื่นแล้ว')); } clearTimeout(seat.gone); const again = room.started;
  if (HEROES.includes(m.hero) && !(again && seat.came)) seat.hero = m.hero; seat.sock = sock; seat.loaded = false; seat.left = false; if (!seat.came) { seat.came = true; seat.cameAt = Date.now(); } room.ref?.back(seat.id); sock.seat = seat; sock.room = room; room.lead();
  send(sock, JSON.stringify({ t: 'you', id: seat.id, key: seat.key, code: room.id })); room.tell(); if (room.over) send(sock, JSON.stringify(room.results())); else if (again) { room.standing(sock); room.say({ t: 'back', id: seat.id }, seat.id); }
}
/** From the platform: the launch token says who this is, and the platform says who else belongs here. */
async function enter(sock, m) {
  const known = typeof m.session === 'string' ? rooms.get('#' + m.session) : null;
  if (typeof m.key === 'string' && known) { const seat = [...known.seats.values()].find((s) => s.key === m.key); if (seat) return sit(sock, known, seat, m); }
  if (typeof m.token !== 'string' || !m.token || m.token.length > 4096) return refuse(sock, WHY.invalid_token);
  let who; try { who = await platform.identify(m.token); } catch (e) { return refuse(sock, WHY[e.kind] ?? WHY.server); } if (sock.destroyed) return;
  const { player, session } = who; if (session.status === 'finished') return refuse(sock, WHY.match_over); if (session.roster.length > SEATS) return refuse(sock, both(`This game takes up to ${SEATS} players`, `เกมนี้เล่นได้ไม่เกิน ${SEATS} คน`));
  let room = rooms.get('#' + session.sessionId); if (!room) { room = new Room('#' + session.sessionId, false, session); rooms.set(room.id, room); }
  const seat = [...room.seats.values()].find((s) => s.user === player.userId); if (!seat) return refuse(sock, WHY.not_in_match); sit(sock, room, seat, m);
}
function publicRooms() {
  return [...rooms.values()].filter(r => r.open && !r.session && !r.started && r.seats.size < SEATS && r.seats.get(r.leader)?.sock)
    .sort((a, b) => b.seats.size - a.seats.size);
}
function join(sock, m) {
  if (sock.busy) return; if (platform) { sock.busy = true; return void enter(sock, m).catch((e) => { log('[join] ' + e.message); refuse(sock, WHY.server); }); }
  if (m.how === 'naka') return refuse(sock, both('This server is not connected to NAKALITE yet', 'เซิร์ฟเวอร์นี้ยังไม่ได้ต่อกับ NAKALITE'));
  const name = clean(m.name) || 'Survivor ' + crypto.randomInt(100, 1000); let room = null;
  if (m.how === 'back' || m.how === 'code') { room = rooms.get(String(m.code ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)); if (!room) return refuse(sock, both('Room not found.', 'ไม่พบห้องนี้')); }
  else if (m.how === 'quick') room = publicRooms()[0];
  if (!room) { if (rooms.size > 400) return refuse(sock, both('The server is full. Please try again.', 'เซิร์ฟเวอร์เต็ม ลองใหม่อีกครั้ง')); room = new Room(code(), m.how === 'quick' || m.how === 'public'); rooms.set(room.id, room); }
  let seat = typeof m.key === 'string' ? [...room.seats.values()].find((s) => s.key === m.key) : null;
  if (!seat) { if (room.started) return refuse(sock, both('This room has already started.', 'ห้องนี้เริ่มเล่นไปแล้ว')); if (room.seats.size >= SEATS) return refuse(sock, both(`This room is full (${SEATS} players).`, `ห้องเต็ม ${SEATS} คนแล้ว`)); let id = 1; while (room.seats.has(id)) id++; seat = { id, key: token(), ready: false, hero: 'rescue', name: '', came: false, sock: null }; room.seats.set(id, seat); }
  if (!(seat.name && !m.name)) seat.name = name; sit(sock, room, seat, m);
}
function leave(sock, forGood = false) {
  const { room, seat } = sock; if (!room || seat.sock !== sock) return; seat.sock = null; seat.loaded = false; if (room.closed) return; room.lead();
  const drop = () => { if (seat.sock || room.closed) return; room.ref?.leave(seat.id); if (room.session) { if (!room.started) { seat.came = false; seat.ready = false; room.full = 0; room.at = Date.now(); } else seat.left = true; } else { seat.left = true; if (!room.started) room.seats.delete(seat.id); if (![...room.seats.values()].some((s) => s.sock) && (!room.started || room.over)) return room.close(''); } room.lead(); room.say({ t: 'gone', id: seat.id }); room.tell(); };
  if (forGood || (room.session && !room.started)) drop(); else { room.tell(); seat.gone = setTimeout(drop, (room.started ? WAIT.back : WAIT.lobby) * 1000); }
}
/** What the server itself needs to see in the leader's snapshot: who is where, and how far the mission is. Layout in src/net.ts. */
function watch(room, seat, b) {
  const r = room.ref; if (!r || r.over) return; if (b[0] === 2 && b.length >= 34) return r.place(seat.id, b.readFloatBE(2), b.readFloatBE(6), b.readFloatBE(10), (b[23] & 1) === 1);
  if (b[0] !== 1 || b.length < 22) return; const n = b.readUInt16BE(20); for (let i = 0, o = 22; i < n && o + 15 <= b.length; i++, o += 15) r.move(b.readUInt16BE(o), b.readInt16BE(o + 2) / 60, b.readInt16BE(o + 4) / 60); r.step(b[6]); if (r.over) room.end();
}
const GAME = new Set(['shot', 'slash', 'throw', 'shell', 'barrel', 'hits', 'burn', 'shock', 'do', 'rouse', 'clear', 'talk', 'breach', 'smash', 'gas', 'skill']), CLAIMS = new Set(['wkill', 'wtake', 'wtask']);
function hear(sock, data, binary) {
  const { room, seat } = sock;
  if (binary) { if (!room || seat.sock !== sock || data.length < 2) return; const b = Buffer.from(data); b[1] = seat.id; if (b[0] === 1 && room.leader !== seat.id) return; watch(room, seat, b); for (const p of room.seats.values()) if (p !== seat && p.sock) send(p.sock, b); return; }
  let m; try { m = JSON.parse(data.toString()); } catch { return; } if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  if (!room && m.t === 'list' && !platform && !sock.listed) {
    sock.listed = true;
    const list = publicRooms().map(r => ({ code: r.id, host: r.seats.get(r.leader).name, players: r.seats.size, capacity: SEATS }));
    return send(sock, JSON.stringify({ t: 'list', list }));
  }
  if (!room) { if (m.t === 'join') join(sock, m); return; } if (seat.sock !== sock) return;
  if (m.t === 'ping') return send(sock, JSON.stringify({ t: 'pong', at: m.at }));
  if (m.t === 'me') { if (HEROES.includes(m.hero)) seat.hero = m.hero; if (GUNS.includes(m.gun)) seat.gun = m.gun; seat.picked = !!m.picked; if (m.name && !room.session) seat.name = clean(m.name) || seat.name; seat.ready = !!m.ready; if (isMode(m.vote) || m.vote === '') seat.vote = m.vote; seat.loaded = !!m.loaded || seat.loaded; return room.tell(); }
  if (m.t === 'start') { if (!room.session && room.leader === seat.id) room.start(); return; }
  if (m.t === 'bye') { leave(sock, true); return sock.destroy(); } if (!room.started) return;
  // everything else belongs to the game: `to` one seat, or everybody else; world news only from the leader
  const leads = room.leader === seat.id; if (m.t[0] === 'w' ? !leads : !GAME.has(m.t)) return; for (const p of room.ref.hear(seat.id, leads, m)) room.say(p); if (room.ref.over) return room.end(); if (CLAIMS.has(m.t) && m.t !== 'wtake') return;
  const to = m.to | 0; m.from = seat.id; if (to) { const p = room.seats.get(to); if (p?.sock) send(p.sock, JSON.stringify(m)); } else room.say(m, seat.id);
}

/** Listen on an existing web server, at /ws. `opts.platform` (createNakaPlatform) turns this into a platform server: casual rooms are then off. */
export function attach(http, opts = {}) {
  platform = opts.platform ?? null; deliver = opts.deliver ?? deliver; log = opts.log ?? log; Object.assign(WAIT, opts.wait ?? {}); const tries = new Map();
  http.on('upgrade', (req, sock, head) => {
    if (!/^\/ws(\?|$)/.test(req.url ?? '')) return; const key = req.headers['sec-websocket-key'], from = req.headers.origin; if (!key) return sock.destroy(); if (from) { try { if (new URL(from).host !== req.headers.host && !(process.env.CLIENT_ORIGIN ?? '').split(',').includes(new URL(from).origin)) return sock.destroy(); } catch { return sock.destroy(); } } // pages from other sites may not open a line in someone's name
    const ip = (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()) || req.socket.remoteAddress || '', t = Date.now(), q = tries.get(ip); if (!q || t - q.t > 60000) tries.set(ip, { t, n: 1 }); else if (++q.n > (opts.tries ?? 90)) return sock.destroy(); if (tries.size > 5000) tries.clear();
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`); sock.setNoDelay(true); sock.alive = true;
    let buf = Buffer.from(head ?? []), whole = [], kind = 0, count = 0, since = Date.now(); const late = setTimeout(() => !sock.room && sock.destroy(), 25000);
    sock.on('data', (d) => {
      buf = buf.length ? Buffer.concat([buf, d]) : d; if (buf.length > BIGGEST * 4) return sock.destroy();
      while (buf.length >= 2) {
        const op = buf[0] & 15, fin = buf[0] & 128, mask = buf[1] & 128; let n = buf[1] & 127, o = 2; if (!mask) return sock.destroy(); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; } if (n > BIGGEST) return sock.destroy(); if (buf.length < o + 4 + n) return;
        const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; buf = buf.subarray(o + 4 + n);
        if (op === 8) { sock.end(Buffer.from([0x88, 0])); return; } if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, Math.min(125, p.length)]), p.subarray(0, 125)])); continue; } if (op === 10) { sock.alive = true; continue; }
        if (op) { kind = op; whole = [p]; } else whole.push(p); if (!fin) { if (whole.reduce((s, q) => s + q.length, 0) > BIGGEST) return sock.destroy(); continue; }
        const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > 400) return sock.destroy(); try { hear(sock, Buffer.concat(whole), kind === 2); } catch (e) { console.error('[ws]', e.message); }
      }
    });
    const beat = setInterval(() => { if (!sock.alive) return sock.destroy(); sock.alive = false; if (!sock.destroyed) sock.write(Buffer.from([0x89, 0])); }, 12000); let left = false; const end = () => { if (left) return; left = true; clearInterval(beat); clearTimeout(late); leave(sock); }; sock.on('close', end); sock.on('error', () => sock.destroy());
  });
}
export const count = () => ({ rooms: rooms.size, people: [...rooms.values()].reduce((n, r) => n + [...r.seats.values()].filter((s) => s.sock).length, 0) });
