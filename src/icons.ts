// Side views of the real weapon models, drawn once and used as pictures in the HUD.
import * as THREE from 'three';
import type { Gun } from './guns';

export function gunPictures(r: THREE.WebGLRenderer, guns: Gun[]): { url: string; w: number; h: number }[] {
  const W = 640, H = 240, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), px = new Uint8Array(W * H * 4), was = r.getRenderTarget(), alpha = r.getClearAlpha(), col = r.getClearColor(new THREE.Color());
  cam.layers.enableAll(); r.setClearColor(0, 0); scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 n; void main(){ vec3 m = normalize(n); float l = .5 + .32 * m.y + .28 * abs(m.z); gl_FragColor = vec4(vec3(l), 1.); }' });
  const out = guns.map((g) => {
    const m = g.model, home = m.parent, vis = m.visible, p = m.position.clone(), q = m.quaternion.clone(), sc = m.scale.clone(), hide = [...g.hands, g.grab].map((o) => [o, o.visible] as const); hide.forEach(([o]) => (o.visible = false)); m.visible = true; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1); scene.add(m); m.updateMatrixWorld(true);
    const b = new THREE.Box3(), t = new THREE.Box3(); m.traverseVisible((o) => { const e = o as THREE.Mesh; if (e.isMesh) { e.geometry.computeBoundingBox(); b.union(t.copy(e.geometry.boundingBox!).applyMatrix4(e.matrixWorld)); } }); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = Math.max(s.z / W, s.y / H) * 0.51; cam.left = -k * W; cam.right = k * W; cam.top = k * H; cam.bottom = -k * H; cam.near = 0.01; cam.far = 6; cam.position.set(c.x - 3, c.y, c.z); cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); const w = Math.min(W, Math.ceil(s.z / k / 2) + 4), h = Math.min(H, Math.ceil(s.y / k / 2) + 4), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g2 = cv.getContext('2d')!, im = g2.createImageData(w, h), x0 = (W - w) >> 1, y0 = (H - h) >> 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((H - 1 - y0 - y) * W + x0 + x) * 4, o = (y * w + x) * 4, l = Math.min(255, 70 + px[i] * 0.95); im.data[o] = l; im.data[o + 1] = l * 1.01; im.data[o + 2] = l * 0.98; im.data[o + 3] = px[i + 3]; } g2.putImageData(im, 0, 0);
    m.position.copy(p); m.quaternion.copy(q); m.scale.copy(sc); m.visible = vis; hide.forEach(([o, v]) => (o.visible = v)); if (home) home.add(m); return { url: cv.toDataURL(), w, h };
  });
  r.setRenderTarget(was); r.setClearColor(col, alpha); rt.dispose(); return out;
}
