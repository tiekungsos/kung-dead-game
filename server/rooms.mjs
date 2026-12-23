// Rooms for up to eight survivors. No packages: the WebSocket handshake and frames are done here (RFC 6455).
// The server seats people, names a leader, and passes messages on; it never trusts a sender's id. The leader's game runs
// the dead for everyone; if the leader leaves, the next in line takes over.
import crypto from 'node:crypto';

export const SEATS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', BIGGEST = 64 * 1024, HEROES = ['rescue', 'police', 'rider', 'auntie'];
/** @type {Map<string, Room>} */
const rooms = new Map();
const clean = (s) => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 14);
const code = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };

class Room {
  constructor(id, open) { this.id = id; this.open = open; this.seed = crypto.randomInt(1, 2 ** 31 - 2); this.seats = new Map(); this.leader = 0; this.started = false; this.over = false; this.at = Date.now(); }
  info() { return { t: 'room', code: this.id, open: this.open, seed: this.seed, leader: this.leader, started: this.started, seats: [...this.seats.values()].map((s) => ({ id: s.id, name: s.name, hero: s.hero, ready: s.ready, away: !s.sock })) }; }
  say(m, but = 0) { const s = JSON.stringify(m); for (const p of this.seats.values()) if (p.id !== but && p.sock) send(p.sock, s); }
  tell() { this.say(this.info()); }
  lead() { if (!this.seats.get(this.leader)?.sock) { const next = [...this.seats.values()].find((s) => s.sock); this.leader = next ? next.id : 0; } }
}

/** One frame out; text for JSON, binary for snapshots. */
function send(sock, data) {
  if (sock.destroyed || sock.writableLength > 1 << 20) return; const text = typeof data === 'string', b = text ? Buffer.from(data) : data, n = b.length, h = n < 126 ? Buffer.from([0, n]) : n < 65536 ? Buffer.from([0, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0, 127, 0, 0, 0, 0]), (() => { const q = Buffer.alloc(4); q.writeUInt32BE(n); return q; })()]); h[0] = 0x80 | (text ? 1 : 2); sock.write(Buffer.concat([h, b]));
}
const refuse = (sock, why) => { send(sock, JSON.stringify({ t: 'no', why })); setTimeout(() => sock.destroy(), 200); };

function join(sock, m) {
  const name = clean(m.name) || 'ผู้รอดชีวิต ' + crypto.randomInt(100, 1000), hero = HEROES.includes(m.hero) ? m.hero : 'rescue'; let room = null;
  if (m.how === 'back' || m.how === 'code') { room = rooms.get(String(m.code ?? '').toUpperCase().slice(0, 4)); if (!room) return refuse(sock, 'ไม่พบห้องนี้'); }
  else if (m.how === 'quick') { room = [...rooms.values()].filter((r) => r.open && !r.started && r.seats.size < SEATS).sort((a, b) => b.seats.size - a.seats.size)[0]; }
  if (!room) { room = new Room(code(), m.how === 'quick'); rooms.set(room.id, room); }
  // the same person coming back (a reload, a dropped line) gets the same seat; the old tab is closed
  let seat = typeof m.key === 'string' ? [...room.seats.values()].find((s) => s.key === m.key) : null;
  if (seat) { if (seat.sock && seat.sock !== sock) refuse(seat.sock, 'เปิดเกมนี้ในแท็บอื่นแล้ว'); clearTimeout(seat.gone); }
  else { if (room.started) return refuse(sock, 'ห้องนี้เริ่มเล่นไปแล้ว'); if (room.seats.size >= SEATS) return refuse(sock, `ห้องเต็ม ${SEATS} คนแล้ว`); let id = 1; while (room.seats.has(id)) id++; seat = { id, key: crypto.randomBytes(12).toString('hex'), ready: false }; room.seats.set(id, seat); }
  Object.assign(seat, { sock, name: seat.name && m.how === 'back' && !m.name ? seat.name : name, hero }); sock.seat = seat; sock.room = room; room.lead(); send(sock, JSON.stringify({ t: 'you', id: seat.id, key: seat.key, code: room.id })); room.tell(); if (room.started) room.say({ t: 'back', id: seat.id }, seat.id);
}
function leave(sock, forGood = false) {
  const { room, seat } = sock; if (!room || seat.sock !== sock) return; seat.sock = null; const drop = () => { if (seat.sock) return; room.seats.delete(seat.id); room.lead(); room.say({ t: 'gone', id: seat.id }); room.tell(); if (!room.seats.size) rooms.delete(room.id); };
  room.lead(); if (forGood || !room.started && false) drop(); else { room.tell(); seat.gone = setTimeout(drop, room.started ? 45000 : 12000); }
}
function hear(sock, data, binary) {
  const { room, seat } = sock; if (binary) { if (!room || data.length < 2) return; const b = Buffer.from(data); b[1] = seat.id; if (b[0] === 1 && room.leader !== seat.id) return; for (const p of room.seats.values()) if (p !== seat && p.sock) send(p.sock, b); return; }
  let m; try { m = JSON.parse(data.toString()); } catch { return; } if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  if (!room) { if (m.t === 'join') join(sock, m); return; }
  if (m.t === 'ping') return send(sock, JSON.stringify({ t: 'pong', at: m.at }));
  if (m.t === 'me') { if (HEROES.includes(m.hero)) seat.hero = m.hero; if (m.name) seat.name = clean(m.name) || seat.name; seat.ready = !!m.ready; return room.tell(); }
  if (m.t === 'start') { if (room.leader === seat.id && !room.started) { room.started = true; room.tell(); room.say({ t: 'go' }); } return; }
  if (m.t === 'bye') { leave(sock, true); return sock.destroy(); }
  // everything else belongs to the game: `to` one seat, or everybody else; world news only from the leader
  if (m.t[0] === 'w' && room.leader !== seat.id) return; const to = m.to | 0; m.from = seat.id; if (to) { const p = room.seats.get(to); if (p?.sock) send(p.sock, JSON.stringify(m)); } else room.say(m, seat.id);
}

/** Listen on an existing web server, at /ws. */
export function attach(http) {
  http.on('upgrade', (req, sock, head) => {
    if (!/^\/ws(\?|$)/.test(req.url ?? '')) return; const key = req.headers['sec-websocket-key'], from = req.headers.origin; if (!key) return sock.destroy(); if (from) { try { if (new URL(from).host !== req.headers.host) return sock.destroy(); } catch { return sock.destroy(); } } // pages from other sites may not open a line in someone's name
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`); sock.setNoDelay(true); sock.alive = true;
    let buf = Buffer.from(head ?? []), whole = [], kind = 0, count = 0, since = Date.now(); const late = setTimeout(() => !sock.room && sock.destroy(), 15000);
    sock.on('data', (d) => {
      buf = buf.length ? Buffer.concat([buf, d]) : d; if (buf.length > BIGGEST * 4) return sock.destroy();
      while (buf.length >= 2) {
        const op = buf[0] & 15, fin = buf[0] & 128, mask = buf[1] & 128; let n = buf[1] & 127, o = 2; if (!mask) return sock.destroy(); if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; } if (n > BIGGEST) return sock.destroy(); if (buf.length < o + 4 + n) return;
        const k = buf.subarray(o, o + 4), p = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; buf = buf.subarray(o + 4 + n);
        if (op === 8) { sock.end(Buffer.from([0x88, 0])); return; } if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, p.length & 125]), p.subarray(0, 125)])); continue; } if (op === 10) { sock.alive = true; continue; }
        if (op) { kind = op; whole = [p]; } else whole.push(p); if (!fin) { if (whole.reduce((s, q) => s + q.length, 0) > BIGGEST) return sock.destroy(); continue; }
        const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > 400) return sock.destroy(); try { hear(sock, Buffer.concat(whole), kind === 2); } catch (e) { console.error('[ws]', e.message); }
      }
    });
    const beat = setInterval(() => { if (!sock.alive) return sock.destroy(); sock.alive = false; if (!sock.destroyed) sock.write(Buffer.from([0x89, 0])); }, 12000); let left = false; const end = () => { if (left) return; left = true; clearInterval(beat); clearTimeout(late); leave(sock); }; sock.on('close', end); sock.on('error', () => sock.destroy());
  });
}
export const count = () => ({ rooms: rooms.size, people: [...rooms.values()].reduce((n, r) => n + r.seats.size, 0) });
