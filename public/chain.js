// Debug: repeat the chain-burst check from selftest.js and say what the misses hit.
export default function (runs = 24) {
  const k = window.kd, P = k.P, V = P.pos.clone().constructor, T = (n, d = 0.016) => { for (let i = 0; i < n; i++) k.tick(d); }, out = []; k.god(true); k.swap(0);
  for (let r = 0; r < runs; r++) {
    P.pos.set(-62, 6.6, 6); P.vel.set(0, 0, 0); P.vy = 0; T(2); k.zs.length = 0; k.setCap(0, 'mission'); T(20); k.guns[0].ammo = k.guns[0].mag; for (let i = 0; i < 72 && k.zs.length < 9; i++) { const z = k.spawn(true, 'drowned'); if (z && z.kind !== 'drowned') k.zs.pop(); }
    const g = [...k.zs]; g.forEach((z, i) => Object.assign(z, { x: P.pos.x + 5 + Math.floor(i / 3) * 0.9, z: P.pos.z - 1 + (i % 3) * 0.9, y: P.pos.y, state: 'chase', clip: 'w_zombie', t: 0, yaw: -Math.PI / 2, run: false, speed: 0.01, hp: 100, core: 45, mask: 0, fuse: 0, wake: 0, rag: 0, limb: { armR: 60, legL: 65, legR: 65 } })); T(3); const p0 = k.pops, k0 = k.kills, hits = [];
    const z = g[1], aim = () => { const d = k.model.joint('core', z.row, z.m, new V(), z.skin).sub(k.camera.position); P.yaw = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }; for (let i = 0; i < 4; i++) { T(7); aim(); T(1, 0.001); aim(); T(1, 0.001); const o = k.camera.position.clone(), D = k.camera.getWorldDirection(new V()), h = k.cast(o, D); hits.push(h.z ? (h.z === z ? h.part ?? h.hit?.part ?? 'z' : 'other') : 'wall' + h.dist.toFixed(1)); k.fire(); } T(60); out.push([k.pops - p0, k.kills - k0, g.length, z.skin, hits.join(' ')].join('|'));
  } return out;
}
