// Debug: pictures through the player's own eyes, with bodies, fires and mist. see([[x,y,z, tx,ty,tz], ...], columns)
export default function (list, cols = 2, wait = 50) {
  document.querySelector('#strip')?.remove(); const k = window.kd, P = k.P, cv = document.querySelector('canvas'), w = 1536 / cols, h = w * 0.62, c = Object.assign(document.createElement('canvas'), { id: 'strip', width: 1536, height: Math.ceil(list.length / cols) * h }), x = c.getContext('2d');
  k.god(true); list.forEach((s, i) => { P.pos.set(s[0], s[1], s[2]); P.vel.set(0, 0, 0); P.vy = 0; const dx = s[3] - s[0], dz = s[5] - s[2]; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(s[4] - s[1] - 1.6, Math.hypot(dx, dz)); for (let q = 0; q < wait; q++) { k.tick(0.05); P.yaw = Math.atan2(-dx, -dz); } k.render(); x.drawImage(cv, (i % cols) * w, Math.floor(i / cols) * h, w, h); });
  c.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;background:#000'; document.body.append(c); return 1;
}
