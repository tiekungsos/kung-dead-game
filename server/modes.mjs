// The five ways to play. One table for the page and the server, so both always mean the same rules. No match is longer than five minutes.
/** `kill`: what a kill is worth there; less where standing or running is the point. */
export const MODES = {
  escape: { name: { en: 'Escape', th: 'หนีให้ทัน' }, secs: 300, about: { en: 'Find 3 fuses, restore the power and catch the train within 5 minutes', th: 'เก็บฟิวส์ 3 ตัว เปิดไฟ แล้วขึ้นรถไฟก่อนหมด 5 นาที' } },
  stand: { name: { en: 'Hold Out', th: 'ยืนหยัด' }, secs: 240, about: { en: 'Survive 6 waves in 4 minutes, each worse than the last', th: 'รับมือ 6 คลื่นใน 4 นาที คลื่นหลังหนักกว่าคลื่นแรก' } },
  zone: { name: { en: 'Take the Ground', th: 'แย่งพื้นที่' }, secs: 240, kill: 0.4, about: { en: 'Stand in the light to score. It moves every 40 seconds', th: 'ยืนในวงแสงได้แต้มทุกวินาที วงย้ายที่ทุก 40 วินาที' } },
  hunt: { name: { en: 'Boss Hunt', th: 'ล่าบอส' }, secs: 300, about: { en: 'Bring down 4 bosses. Points go by damage done', th: 'ล้มบอสให้ครบ 4 ตัว แบ่งแต้มตามความเสียหายที่ทำ' } },
  loot: { name: { en: 'Grab the Supplies', th: 'ชิงเสบียง' }, secs: 180, kill: 0.3, about: { en: 'Collect more crates than anyone else in 3 minutes', th: 'วิ่งเก็บลังเสบียงให้ได้มากกว่าคนอื่นใน 3 นาที' } },
};
export const MODE_IDS = Object.keys(MODES);
/** Numbers the page and the referee share. Metres, seconds, points. */
export const RULES = { lives: 3, hold: 25, wave: 40, zoneEvery: 40, zoneR: 7, zoneRate: 25, bosses: 4, crates: 3, crate: 250, fuse: 150, panel: 200, train: 200 };
export const isMode = (m) => typeof m === 'string' && Object.hasOwn(MODES, m);
/** Most votes; a tie is drawn by lot, and so is an empty ballot. `dice` gives 0..n-1. */
export function tally(votes, dice) { const n = new Map(); for (const v of votes) if (isMode(v)) n.set(v, (n.get(v) ?? 0) + 1); const top = Math.max(0, ...n.values()), l = top ? [...n].filter(([, c]) => c === top).map(([k]) => k) : MODE_IDS; return l[dice(l.length)]; }
