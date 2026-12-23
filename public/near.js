// Debug: the four survivors close up in the game, over the shoulder and from the front. near()
export default async function () {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), k = window.kd, c = k.renderer.domElement, S = document.createElement('canvas'); S.width = 1440; S.height = 940; S.style.cssText = 'position:fixed;inset:0;z-index:99;width:1440px;height:940px'; S.id = 'near'; document.querySelector('#near')?.remove(); const g = S.getContext('2d'); k.zs.length = 0; k.setCap(0, 'mission'); k.P.third = true; let i = 0;
  for (const h of ['rescue', 'police', 'rider', 'auntie']) { k.pick(h); await wait(700); k.zs.length = 0; k.P.pos.set(-40, 6.6, 3.5); k.P.yaw = -1.57; k.P.pitch = -0.08; k.P.vel.set(0, 0, 0); for (let n = 0; n < 60; n++) k.tick(0.016); k.render(); g.drawImage(c, c.width * 0.12, c.height * 0.1, c.width * 0.42, c.height * 0.9, i * 360, 0, 360, 470);
    const cam = k.camera, p = k.P.pos, sv = cam.position.clone(), q = cam.quaternion.clone(); cam.position.set(p.x + 1.7, p.y + 1.55, p.z + 0.9); cam.lookAt(p.x, p.y + 1.25, p.z); cam.updateMatrixWorld(true); k.renderer.toneMappingExposure *= 1.8; k.render(); g.drawImage(c, c.width * 0.29, c.height * 0.1, c.width * 0.42, c.height * 0.9, i * 360, 470, 360, 470); k.renderer.toneMappingExposure /= 1.8; cam.position.copy(sv); cam.quaternion.copy(q); i++; }
  document.body.append(S); return 'ok';
}
