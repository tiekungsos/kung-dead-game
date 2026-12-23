// A match that comes from the platform: who we are, who we wait for, and the way back. The lobby itself is the platform's,
// so there is no code, no start button and no "again" here. Used before the city has loaded, so it only touches the page.
import { embedded, sessionIdFromUrl, takeLaunchToken, toPlatform } from './naka-platform.client';
import type { Net, Room, Seat } from './net';
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const token = takeLaunchToken(), session = sessionIdFromUrl();
/** Set when the platform opened this page. */
export const launch = session !== null || token !== null ? { token: token ?? undefined, session: session ?? '' } : null;
export { toPlatform };
if (launch) document.documentElement.classList.add('naka');

/** Back to the platform's lobby. On its own (a tab without the platform round it) there is nowhere to go, so say so. */
export function goBack() { toPlatform({ type: 'leave' }); if (!embedded) { $('#lead').textContent = 'ปิดแท็บนี้แล้วกลับไปที่ NAKALITE ได้เลย'; $('#go').hidden = true; } }
/** Nothing to play here: a dead link, a cancelled match. One sentence and one way out. */
export function stop(why: string) { document.body.className = 'pick stopped'; const m = $('#menu'); m.style.display = ''; $('#party').hidden = true; $('#lead').textContent = why; const b = $<HTMLButtonElement>('#go'); b.disabled = false; b.hidden = false; b.textContent = 'กลับห้อง'; b.onclick = goBack; toPlatform({ type: 'ready' }); }

const doing = (s: Seat, me: number) => (s.away && !s.came ? 'กำลังเข้ามา' : s.away ? 'หลุด รอกลับมา' : !s.loaded ? 'กำลังโหลดเมือง' : s.ready ? 'พร้อมแล้ว' : s.id === me ? 'กดพร้อมเมื่อเลือกเสร็จ' : 'กำลังเลือกตัวละคร');
let left = -1, tick = 0;
/** The list of who is in and what each is doing. */
export function drawWait(room: Room, me: number) {
  const box = $('#party'), l = $('#party-list'); box.hidden = false; $('#party-rule').textContent = 'ช่วยกันหนีขึ้นรถไฟใน 15 นาที ใครแต้มมากสุดได้ที่ 1'; l.textContent = ''; for (const s of room.seats) { const e = document.createElement('li'), b = document.createElement('b'), i = document.createElement('span'); e.className = (s.away ? 'away ' : '') + (s.ready ? 'set' : ''); b.textContent = s.name + (s.id === me ? ' (คุณ)' : ''); i.textContent = doing(s, me); e.append(b, i); l.append(e); }
  left = room.startsIn; const n = room.seats.length, say = () => { $('#party-hard').textContent = left >= 0 ? `เริ่มเองใน ${left} วินาที หรือทันทีที่ทุกคนพร้อม` : room.seats.some((s) => !s.came) ? `มาแล้ว ${room.seats.filter((s) => s.came).length} จาก ${n} คน` : 'รอทุกคนโหลดเสร็จ'; }; say(); clearInterval(tick); if (left > 0) tick = window.setInterval(() => { left = Math.max(0, left - 1); say(); if (!left) clearInterval(tick); }, 1000);
}
export const early = (net: Net) => { net.changed = () => { if (net.lost) { stop(net.lost); return; } if (net.room && !net.room.started) drawWait(net.room, net.me); }; net.changed(); toPlatform({ type: 'ready' }); };
