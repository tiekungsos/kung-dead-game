// Debug: every survivor's skill used on nine of the dead. `await (await import('/skill.js')).all()`
export async function all() {
  window.requestAnimationFrame = () => 0; const k = window.kd, o = []; const key = (c) => dispatchEvent(new KeyboardEvent('keydown', { code: c }));
  for (const h of ['rescue', 'police', 'rider', 'auntie']) {
    k.pick(h); await k.handsOf(h); k.setUp('stand'); k.god(true); const hold = () => { k.P.pos.set(-88, 6.6, 1); k.P.yaw = -1.57; k.P.vel.set(0, 0, 0); }; for (let i = 0; i < 400; i++) { k.zs.length = 0; hold(); k.tick(1 / 60); }
    for (let i = 0; i < 9; i++) { const z = k.spawn(true, 'drowned'); if (z) Object.assign(z, { x: -85 + (i % 3), z: 1 + ((i % 5) - 2) * 0.6, y: 6.6, state: 'chase', rag: 0, wake: 0 }); }
    for (let i = 0; i < 4; i++) k.tick(1 / 60); k.P.hp = 30; key('KeyZ'); if (h === 'rider') k.keys.add('KeyW').add('ShiftLeft'); const x = k.P.pos.x; let top = 0; for (let i = 0; i < 70; i++) { k.P.yaw = -1.57; k.tick(1 / 60); top = Math.max(top, k.P.speed); } k.keys.clear();
    o.push([h, 'hp ' + Math.round(k.P.hp), 'speed ' + top.toFixed(1), 'moved ' + (k.P.pos.x - x).toFixed(1), k.zs.map((z) => z.state + (k.burning.has(z) ? '*' : '')).join(' ')]);
  } k.render(); return o;
}
