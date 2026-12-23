// The flood round the player is a real sheet of water: a grid of heights that feet, bodies, floating things and rain push down,
// and that swings back and spreads. Its slope bends the reflection, so a wake is seen in the lights and not drawn on top of them.
import * as THREE from 'three';
const W = 192, CELL = 0.15, SPAN = W * CELL;
export class Pond {
  private h = new Float32Array(W * W); private v = new Float32Array(W * W); private px = new Uint8Array(W * W * 4).fill(128); private tmp = new Float32Array(W * W); private cx = 1e9; private cz = 1e9; private left = 0; private steps = 0; private calm = 0; /** rows of the grid where the water is moving, and rows whose picture is still to be made flat */ private live = new Uint8Array(W); private seen = new Uint8Array(W);
  tex = new THREE.DataTexture(this.px, W, W); at = new THREE.Vector3();
  constructor() { this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.tex.needsUpdate = true; }
  /** Push the water down over a patch `r` wide; it answers with a ring. */
  drop(x: number, z: number, r: number, depth: number) {
    const i0 = (x - this.at.x) / CELL + W / 2, j0 = (z - this.at.z) / CELL + W / 2, n = Math.max(1, r / CELL), a = Math.ceil(n * 2.2); if (i0 < a + 2 || j0 < a + 2 || i0 > W - a - 3 || j0 > W - a - 3) return; this.calm = 0; this.live.fill(1, Math.max(0, Math.round(j0) - a), Math.min(W, Math.round(j0) + a + 1)); for (let j = -a; j <= a; j++) for (let i = -a; i <= a; i++) { const I = Math.round(i0) + i, J = Math.round(j0) + j, d = Math.hypot(I - i0, J - j0) / n; if (d < 2.2) this.v[J * W + I] -= depth * (1 - d * d) * Math.exp(-d * d); } // what is pushed down here comes up round it: the flood neither sinks nor swells
  }
  private move(x: number, z: number) {
    const cx = Math.round(x / CELL), cz = Math.round(z / CELL), dx = cx - this.cx, dz = cz - this.cz; if (Math.abs(dx) < 10 && Math.abs(dz) < 10) return; this.cx = cx; this.cz = cz; this.at.set(cx * CELL, 0, cz * CELL);
    for (const f of [this.h, this.v]) { const t = this.tmp; t.fill(0); if (Math.abs(dx) < W && Math.abs(dz) < W) for (let j = Math.max(0, -dz); j < Math.min(W, W - dz); j++) { const i = Math.max(0, -dx), e = Math.min(W, W - dx); t.set(f.subarray((j + dz) * W + i + dx, (j + dz) * W + e + dx), j * W + i); } f.set(t); } this.live.fill(1); this.seen.fill(1);
  }
  step(dt: number, x: number, z: number, rain: number) {
    this.move(x, z); const drops = rain * 900 * dt; for (let i = Math.floor(drops + Math.random()); i > 0; i--) this.drop(this.at.x + (Math.random() - 0.5) * SPAN * 0.92, this.at.z + (Math.random() - 0.5) * SPAN * 0.92, 0.16, 0.014 + Math.random() * 0.02);
    this.left = Math.min(0.05, this.left + dt); let ran = false; const { h, v } = this; while (this.left >= 1 / 60) {
      this.left -= 1 / 60; ran = true; if ((this.calm += 1 / 60) > 7) continue;
      const L = this.live; for (let j = 1; j < W - 1; j++) if (L[j - 1] || L[j] || L[j + 1]) for (let k = j * W + 1, e = j * W + W - 1; k < e; k++) v[k] = (v[k] + ((h[k - 1] + h[k + 1] + h[k - W] + h[k + W]) * 0.8 + (h[k - W - 1] + h[k - W + 1] + h[k + W - 1] + h[k + W + 1]) * 0.2 - h[k] * 4) * 0.038) * 0.9875;
      const look = ++this.steps % 15 === 0; let before = 0; for (let j = 0; j < W; j++) { const was = L[j]; if (!(before || was || L[j + 1])) { before = 0; continue; } before = was; const a = j * W, e = a + W; for (let k = a; k < e; k++) h[k] = (h[k] + v[k]) * 0.997; this.seen[j] = 1; L[j] = 1; if (!look) continue; let k = a; while (k < e && Math.abs(h[k]) < 2e-5 && Math.abs(v[k]) < 2e-5) k++; if (k === e) { L[j] = 0; h.fill(0, a, e); v.fill(0, a, e); } } // a row too still to be seen is let go: a fiftieth of the smallest slope a picture can hold
    }
    if (!ran || this.calm > 7.1) return; const p = this.px, S = this.seen; for (let j = 1; j < W - 1; j++) { if (!S[j - 1] && !S[j] && !S[j + 1]) continue; const ej = Math.min(1, Math.min(j, W - 1 - j) / 14); for (let i = 1; i < W - 1; i++) { const k = j * W + i, e = Math.min(ej, Math.min(i, W - 1 - i) / 14) * 1300, a = (h[k - 1] - h[k + 1]) * e, b = (h[k - W] - h[k + W]) * e; p[k * 4] = a > 127 ? 255 : a < -127 ? 1 : 128 + a; p[k * 4 + 1] = b > 127 ? 255 : b < -127 ? 1 : 128 + b; } } S.fill(0); this.tex.needsUpdate = true;
  }
  /** Put the slope into the water's own shader. */
  into(m: THREE.ShaderMaterial, taps = 12) {
    m.uniforms.pond = { value: this.tex }; m.uniforms.pondAt = { value: this.at }; const was = 'vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );'; if (!m.fragmentShader.includes(was)) { console.warn('water shader changed: no ripples'); return; }
    m.fragmentShader = m.fragmentShader.replace('uniform float distortionScale;', 'uniform float distortionScale; uniform sampler2D pond; uniform vec3 pondAt;').replace(was, `vec2 pq = ( worldPosition.xz - pondAt.xz ) / ${SPAN.toFixed(2)} + ${(0.5 + 0.5 / W).toFixed(5)}; vec2 slope = pq == clamp( pq, 0., 1. ) ? ( texture2D( pond, pq ).rg * 255. - 128. ) / 127. : vec2( 0. ); vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) + vec3( slope.x, 0., slope.y ) * .95 );`);
    // a rough, moving surface draws a light out towards you and frays it; it does not hand back a clean picture with a hard edge
    const hard = 'vec3 reflectionSample = vec3( texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion ) );'; if (!m.fragmentShader.includes(hard)) { console.warn('water shader changed: hard reflections'); return; }
    m.fragmentShader = m.fragmentShader.replace(hard, `vec2 mir = mirrorCoord.xy / mirrorCoord.w; float gone = 1. / ( 1. + .035 * length( worldToEye ) ), spread = .05 * gone + .006; vec4 fine = getNoise( worldPosition.xz * size * 5.3 + 11. ); vec2 chop = fine.xy * .022 * gone; float seed = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); vec3 reflectionSample = vec3( 0. ); float sumW = 0.; for ( int i = 0; i < ${taps}; i ++ ) { float t = ( float( i ) + seed ) / ${taps}. - .5, w = 1. - 1.5 * t * t * 2.; vec2 o = distortion * ( .62 + .5 * t ) + chop * ( 1. + t ) + vec2( t * .22 * ( fine.x * 2. ), t * 1.5 ) * spread; vec3 q = texture2D( mirrorSampler, mir + o ).rgb; reflectionSample += min( q, vec3( 2.2 ) ) * w; sumW += w; } reflectionSample = reflectionSample / sumW * vec3( .86, .95, .93 );`);
  }
}
