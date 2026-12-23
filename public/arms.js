// Debug: every weapon at the hip and through the sights. arms()
export default function (ids = [0, 1, 2, 3, 4, 5], pos = [-60, 6.6, 3], yaw = -1.3) {
  document.querySelector('#strip')?.remove(); const k = window.kd, P = k.P, cv = document.querySelector('canvas'), cols = 2, w = 1536 / cols, h = w * 0.62, c = Object.assign(document.createElement('canvas'), { id: 'strip', width: 1536, height: Math.ceil((ids.length * 2) / cols) * h }), x = c.getContext('2d'); k.god(true); let n = 0;
  for (const g of ids) for (const aim of [false, true]) { P.pos.set(...pos); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = -0.03; k.swap(g); k.aim(aim); for (let i = 0; i < 60; i++) { k.zs.length = 0; k.darkT = 40; k.tick(0.03); } k.render(); x.drawImage(cv, (n % cols) * w, Math.floor(n / cols) * h, w, h); n++; } k.aim(false);
  c.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;background:#000'; document.body.append(c); return 1;
}
