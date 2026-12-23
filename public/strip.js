// Debug helper: film strip of consecutive moments. strip(moments, step) runs step(i) then draws the frame.
export default function (n, step, cols = 3, crop = null) {
  document.querySelector('#strip')?.remove(); const k = window.kd, cv = document.querySelector('canvas'), c = Object.assign(document.createElement('canvas'), { id: 'strip', width: 1536, height: Math.ceil(n / cols) * (1536 / cols) * 0.75 }), x = c.getContext('2d'), w = 1536 / cols;
  for (let i = 0; i < n; i++) { step(i, k); k.render(); const q = crop ?? [0, 0, 1, 1]; x.drawImage(cv, q[0] * cv.width, q[1] * cv.height, q[2] * cv.width, q[3] * cv.height, (i % cols) * w, Math.floor(i / cols) * w * 0.75, w, w * 0.75); }
  c.style.cssText = 'position:fixed;inset:0;z-index:99;width:100%;background:#000'; document.body.append(c);
}
