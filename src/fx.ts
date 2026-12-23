import * as THREE from 'three';
import { WATER } from './space';

const MAXP = 2200, MAXR = 90, MAXC = 70, MAXD = 90;
/** Particle looks: round glow, billowing smoke, burning gas, torn droplet, solid chip. */
const DOT = 0, SMOKE = 1, FIRE = 2, DROP = 3, CHIP = 4;
export type Surface = 'stone' | 'metal' | 'wood';

export class Fx {
  private pos = new Float32Array(MAXP * 3); private col = new Float32Array(MAXP * 4); private size = new Float32Array(MAXP);
  private vel = new Float32Array(MAXP * 3); private life = new Float32Array(MAXP); private span = new Float32Array(MAXP); private grav = new Float32Array(MAXP); private alpha = new Float32Array(MAXP); private look = new Float32Array(MAXP * 3); private grow = new Float32Array(MAXP); private base = new Float32Array(MAXP); private drag = new Float32Array(MAXP);
  private shells: THREE.InstancedMesh; private hulls: THREE.InstancedMesh; private brass: { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; t: number; hull: boolean; still: boolean }[] = []; private brassNext = 0;
  private holes: THREE.InstancedMesh; private holeNext = 0; onCasing: (p: THREE.Vector3, wet: boolean, hull: boolean) => void = () => {}; ground: (x: number, z: number, y: number) => number = () => 0;
  private next = 0; private geo = new THREE.BufferGeometry();
  private rings: THREE.InstancedMesh; private ring: { x: number; z: number; t: number; s: number }[] = []; private ringNext = 0;
  private flashes: { light: THREE.PointLight; t: number; len: number; power: number }[] = [];
  private bolts: THREE.LineSegments; private boltT = 0; private boltC = new THREE.Vector3(); private boltR = 0;
  private tracers: THREE.LineSegments; private streaks: { a: THREE.Vector3; d: THREE.Vector3; len: number; t: number }[] = []; private stains: THREE.InstancedMesh; private stainNext = 0;

  constructor(scene: THREE.Scene) {
    const attr = (a: Float32Array, n: number) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', attr(this.pos, 3)); this.geo.setAttribute('color', attr(this.col, 4)); this.geo.setAttribute('size', attr(this.size, 1));
    this.geo.setAttribute('look', attr(this.look, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { scale: { value: 600 } },
      vertexShader: 'attribute float size; attribute vec4 color; attribute vec3 look; varying vec4 c; varying vec3 k; uniform float scale; void main(){ c=color; k=look; vec4 v=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(size*scale/-v.z,0.,520.); c.a*=smoothstep(.25,.9,-v.z); gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec4 c; varying vec3 k;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.29+n(p*4.3+3.)*.16; }
        void main(){
          vec2 u=(gl_PointCoord-.5)*2.; float kind=k.x, seed=k.y*61., age=k.z, s=sin(seed+age*.7*(k.y-.5)), o=cos(seed+age*.7*(k.y-.5)); u=mat2(o,-s,s,o)*u; float r=length(u); vec3 rgb=c.rgb; float a, add=0.;
          if(kind<.5){ a=smoothstep(1.,0.,r); a*=a; add=1.; }
          else if(kind<1.5){ float f=fbm(u*1.7+seed+age*.5); a=smoothstep(.95,.15,r+(f-.5)*1.15)*smoothstep(.12,.62,f+(1.-age)*.3); rgb*=.62+.75*fbm(u*2.6+seed*1.7)+.18*u.y; }
          else if(kind<2.5){ float f=fbm(u*2.1+seed-vec2(0.,age*1.6)); float d=smoothstep(1.,.05,r+(f-.5)*1.1)-age*.75*(.45+f); a=smoothstep(.02,.3,d); rgb=mix(vec3(.55,.05,.005),mix(vec3(2.6,.72,.08),vec3(5.,3.1,1.25),smoothstep(.35,.8,d)),smoothstep(.05,.4,d))*c.r; add=.75; }
          else if(kind<3.5){ float f=fbm(u*2.3+seed); a=smoothstep(.62,.5,r+(f-.5)*1.05); rgb*=.7+.6*f; }
          else { a=step(max(abs(u.x),abs(u.y)*1.6),.62); }
          a*=c.a; if(a<.012) discard; gl_FragColor=vec4(rgb*a,a*(1.-add)); }`,
    });
    const pts = new THREE.Points(this.geo, mat); pts.frustumCulled = false; pts.layers.set(1); scene.add(pts);

    const rm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 u; varying float t; void main(){ u=uv*2.-1.; t=instanceMatrix[1][1]; mat4 m=instanceMatrix; m[1][1]=1.; gl_Position=projectionMatrix*modelViewMatrix*m*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; varying float t; void main(){ float d=length(u); float a=smoothstep(.12,.0,abs(d-.85*t-.08))+.5*smoothstep(.1,.0,abs(d-.5*t)); a*=(1.-t)*(1.-t)*.16*step(d,1.); gl_FragColor=vec4(.62,.72,.76,a); }',
    });
    this.rings = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), rm, MAXR); this.rings.frustumCulled = false; this.rings.layers.set(1); this.rings.position.y = WATER + 0.015; scene.add(this.rings);
    for (let i = 0; i < MAXR; i++) this.ring.push({ x: 0, z: 0, t: 1, s: 0 });

    // Spent brass and shotgun hulls that tumble, bounce and sink.
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.25, envMapIntensity: 3 }), hullMat = new THREE.MeshStandardMaterial({ color: 0x9c1512, roughness: 0.45 });
    this.shells = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0048, 0.0055, 0.04, 8), brassMat, MAXC); this.hulls = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.062, 10), hullMat, MAXC); for (const m of [this.shells, this.hulls]) { m.frustumCulled = false; m.layers.set(1); m.count = 0; scene.add(m); }
    for (let i = 0; i < MAXC; i++) this.brass.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), t: 0, hull: false, still: false });
    const holeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 u; varying float s; void main(){ u=uv*2.-1.; s=instanceMatrix[3][0]*7.3+instanceMatrix[3][2]*3.1; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(u)+(n(u*4.+s)-.5)*.34+(n(u*11.+s)-.5)*.16; float core=smoothstep(.3,.2,r), chip=smoothstep(.6,.52,r), dust=smoothstep(.95,.45,r)*.3; vec3 c=mix(vec3(.095,.088,.08)*(.6+.8*n(u*14.+s)),vec3(.004),core); gl_FragColor=vec4(c,max(core,max(chip*.85,dust))); }' });
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.11), holeMat, MAXD); this.holes.frustumCulled = false; this.holes.layers.set(1); this.holes.count = 0; scene.add(this.holes);
    const stainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u; varying float s; void main(){ u=uv*2.-1.; s=instanceMatrix[3][0]*5.1+instanceMatrix[3][2]*7.7+instanceMatrix[3][1]*3.3; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float s; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(u), a=atan(u.y,u.x); float ray=n(vec2(a*3.2+s,s))*.55+n(vec2(a*9.+s,2.))*.3; float blob=smoothstep(.36+ray*.5,.2+ray*.42,r+(n(u*5.+s)-.5)*.25), dots=smoothstep(.62,.72,n(u*11.+s*2.))*smoothstep(1.,.45,r); float run=smoothstep(.05,.0,abs(u.x-(n(vec2(s,1.))-.5)*.5))*smoothstep(.1,-.1,u.y)*smoothstep(-.95,-.5,u.y); float k=max(max(blob,dots*.85),run*.8); if(k<.03) discard; gl_FragColor=vec4(mix(vec3(.034,.002,.003),vec3(.012,.001,.0015),n(u*3.+s)),k*.92); }' });
    this.stains = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), stainMat, 60); this.stains.frustumCulled = false; this.stains.layers.set(1); this.stains.count = 0; scene.add(this.stains);

    // Lights are created once: adding them mid-game would recompile every material.
    for (let i = 0; i < 2; i++) { const light = new THREE.PointLight(0xffb060, 0, 16, 1.6); scene.add(light); this.flashes.push({ light, t: 0, len: 1, power: 0 }); }

    const line = (n: number, c: THREE.Color) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
      const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; l.visible = false; l.layers.set(1); scene.add(l); return l;
    };
    this.bolts = line(160, new THREE.Color(1.4, 3.2, 6)); this.tracers = line(10, new THREE.Color(9, 4.6, 1.5));
  }

  particle(p: THREE.Vector3, vx: number, vy: number, vz: number, r: number, g: number, b: number, a: number, size: number, life: number, grav = 9, kind = DOT, grow = 0, drag = 0) {
    const i = this.next; this.next = (i + 1) % MAXP; this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([r, g, b, a], i * 4); this.look.set([kind, Math.random(), 0], i * 3);
    this.size[i] = this.base[i] = size; this.life[i] = this.span[i] = life; this.grav[i] = grav; this.alpha[i] = a; this.grow[i] = grow; this.drag[i] = drag;
  }
  private puff(p: THREE.Vector3, dir: THREE.Vector3, speed: number, tone: number, a: number, size: number, life: number, grow: number, spread = 0.5) { this.particle(p, dir.x * speed + (Math.random() - 0.5) * spread, dir.y * speed + (Math.random() - 0.3) * spread, dir.z * speed + (Math.random() - 0.5) * spread, tone, tone, tone * 1.04, a, size, life, -0.25, SMOKE, grow, 3.2); }

  /** Burnt powder drifting from the muzzle, plus the odd unburnt grain. */
  muzzle(p: THREE.Vector3, d: THREE.Vector3, power: number) {
    for (let i = 0; i < 2 + power * 2; i++) this.puff(p, d, 3.5 + Math.random() * 6 * power, 0.24 + Math.random() * 0.08, 0.2 + 0.08 * power, 0.07 + Math.random() * 0.07 * power, 0.4 + Math.random() * 0.6 * power, 5.5);
    this.puff(p, d, 1.2 + Math.random(), 0.17, 0.1 + 0.05 * power, 0.1 + 0.1 * power, 1.5 + Math.random() * 1.2, 5, 0.35); // hangs in the wet air and thickens through a burst
    for (const s of [-1, 1]) if (Math.random() < 0.6) this.particle(p, d.x * 2 - d.z * s * 4, d.y * 2 + 0.6, d.z * 2 + d.x * s * 4, 0.26, 0.25, 0.24, 0.16, 0.06, 0.22 + Math.random() * 0.2, 0, SMOKE, 6, 6); // gas thrown sideways by the brake
    for (let i = 0; i < 2 + power * 4; i++) this.particle(p, d.x * 11 + (Math.random() - 0.5) * 5, d.y * 11 + (Math.random() - 0.5) * 5, d.z * 11 + (Math.random() - 0.5) * 5, 7, 3.4, 0.9, 1, 0.007 + Math.random() * 0.009, 0.05 + Math.random() * 0.13, 5, DOT, 0, 3);
  }
  eject(p: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3, carry: THREE.Vector3, hull: boolean) {
    const s = this.brass[this.brassNext]; this.brassNext = (this.brassNext + 1) % MAXC; const j = () => (Math.random() - 0.5) * 0.9; s.p.copy(p); s.v.copy(carry).addScaledVector(right, 2.3 + j()).addScaledVector(up, 1.7 + j()).addScaledVector(fwd, -0.35 + j() * 0.6); s.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fwd); s.w.set(j() * 30, j() * 30, 14 + j() * 26); s.t = 7; s.hull = hull; s.still = false; for (let i = 0; i < 2; i++) this.particle(p, s.v.x * 0.4, s.v.y * 0.4, s.v.z * 0.4, 0.3, 0.3, 0.3, 0.14, 0.02, 0.3 + Math.random() * 0.25, -0.3, SMOKE, 5, 2);
  }
  blood(p: THREE.Vector3, d: THREE.Vector3, n: number) {
    for (let i = 0; i < 2 + n * 0.25; i++) this.particle(p, d.x * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.7, 0.25 + Math.random() * 0.5, d.z * (0.8 + Math.random()) + (Math.random() - 0.5) * 0.7, 0.11, 0.008, 0.009, 0.5, 0.13 + Math.random() * 0.12, 0.22 + Math.random() * 0.2, 1.5, SMOKE, 4, 3);
    for (let i = 0; i < n * 1.6; i++) { const k = 1 + Math.random() * 4.5; this.particle(p, d.x * k + (Math.random() - 0.5) * 2, d.y * k + Math.random() * 1.9, d.z * k + (Math.random() - 0.5) * 2, 0.085, 0.004, 0.006, 0.95, 0.018 + Math.random() ** 3 * 0.075, 0.5 + Math.random() * 0.4, 10, DROP); }
  }
  /** Blood under pressure: a thick jet that breaks into drops. */
  jetBlood(p: THREE.Vector3, d: THREE.Vector3, v: number, n: number) { for (let i = 0; i < n; i++) { const k = v * (0.75 + Math.random() * 0.5); this.particle(p, d.x * k + (Math.random() - 0.5) * 0.5, d.y * k + (Math.random() - 0.5) * 0.5, d.z * k + (Math.random() - 0.5) * 0.5, 0.12, 0.005, 0.007, 1, 0.022 + Math.random() ** 2 * 0.05, 0.6 + Math.random() * 0.5, 9.8, DROP); } }
  /** A body coming apart: red fog that hangs, and drops thrown every way. */
  rend(p: THREE.Vector3, d: THREE.Vector3, k: number) {
    for (let i = 0; i < 9 * k; i++) this.particle(p, d.x * 1.6 + (Math.random() - 0.5) * 3.2, d.y + Math.random() * 1.8, d.z * 1.6 + (Math.random() - 0.5) * 3.2, 0.07, 0.004, 0.005, 0.55, 0.22 + Math.random() * 0.26, 0.5 + Math.random() * 0.7, 1.1, SMOKE, 3.4, 3.4);
    for (let i = 0; i < 46 * k; i++) { const a = Math.random() * 6.28, e = Math.random(), v = 1.5 + Math.random() * 5.5; this.particle(p, Math.cos(a) * v * (1 - e * 0.5) + d.x * 2.4, e * v + 0.6, Math.sin(a) * v * (1 - e * 0.5) + d.z * 2.4, 0.1, 0.004, 0.006, 1, 0.02 + Math.random() ** 3 * 0.1, 0.7 + Math.random() * 0.6, 10, DROP); }
  }
  /** Bullet striking the street: dust, chips, sparks on metal, and a lasting hole. */
  impact(p: THREE.Vector3, nrm: THREE.Vector3, kind: Surface | 'brick' | 'glass', mark = true) {
    const tone = kind === 'wood' ? [0.2, 0.13, 0.07] : kind === 'brick' ? [0.34, 0.22, 0.17] : [0.3, 0.29, 0.27]; this.light(p, 0xffc48a, 1.6, 0.05); for (let i = 0; i < 3; i++) { const v = 4 + Math.random() * 5; this.particle(p, nrm.x * v + (Math.random() - 0.5) * 1.4, nrm.y * v + (Math.random() - 0.4) * 1.4, nrm.z * v + (Math.random() - 0.5) * 1.4, tone[0] * 1.15, tone[1] * 1.15, tone[2] * 1.15, 0.5, 0.05, 0.35 + Math.random() * 0.25, 2.5, SMOKE, 6, 6); } for (let i = 0; i < 5; i++) this.particle(p, nrm.x * (0.8 + Math.random() * 2) + (Math.random() - 0.5), nrm.y * (0.8 + Math.random() * 2) + (Math.random() - 0.4), nrm.z * (0.8 + Math.random() * 2) + (Math.random() - 0.5), tone[0], tone[1], tone[2], 0.34, 0.08 + Math.random() * 0.08, 0.5 + Math.random() * 0.6, 0.3, SMOKE, 4.5, 3.5);
    for (let i = 0; i < 6; i++) this.particle(p, nrm.x * (1 + Math.random() * 3) + (Math.random() - 0.5) * 2.6, nrm.y * (1 + Math.random() * 3) + Math.random() * 1.8, nrm.z * (1 + Math.random() * 3) + (Math.random() - 0.5) * 2.6, tone[0] * 0.8, tone[1] * 0.8, tone[2] * 0.8, 1, 0.008 + Math.random() * 0.02, 0.6, 10, CHIP);
    if (kind === 'metal') this.sparks(p, 14); else if (Math.random() < 0.4) this.sparks(p, 5);
    if (!mark) return;
    const m = new THREE.Matrix4().compose(p.clone().addScaledVector(nrm, 0.012), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm), new THREE.Vector3().setScalar(0.7 + Math.random() * 0.6)); this.holes.setMatrixAt(this.holeNext, m); this.holeNext = (this.holeNext + 1) % MAXD; this.holes.count = Math.max(this.holes.count, this.holeNext || MAXD); this.holes.instanceMatrix.needsUpdate = true;
  }
  /** Blood thrown on whatever stood behind the target. */
  stain(p: THREE.Vector3, nrm: THREE.Vector3, size: number) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm); if (nrm.y > 0.5) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6.28));
    this.stains.setMatrixAt(this.stainNext, new THREE.Matrix4().compose(p.clone().addScaledVector(nrm, 0.014), q, new THREE.Vector3(size, size * (nrm.y > 0.5 ? 1 : 1.25), 1))); this.stainNext = (this.stainNext + 1) % 60; this.stains.count = Math.max(this.stains.count, this.stainNext || 60); this.stains.instanceMatrix.needsUpdate = true;
  }
  /** Heat leaving the barrel after a long burst. */
  wisp(p: THREE.Vector3, k: number) { this.particle(p, (Math.random() - 0.5) * 0.1, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.1, 0.22, 0.22, 0.23, 0.12 * k, 0.03, 0.9 + Math.random() * 0.5, -0.35, SMOKE, 5, 1.2); }
  /** Burning gas thrown forward. */
  jet(p: THREE.Vector3, d: THREE.Vector3) { for (let i = 0; i < 4; i++) { const v = 9 + Math.random() * 5, w = () => (Math.random() - 0.5) * 1.5; this.particle(p, d.x * v + w(), d.y * v + w() + 0.5, d.z * v + w(), 0.9, 0.9, 0.9, 0.95, 0.12 + Math.random() * 0.1, 0.42 + Math.random() * 0.3, -1.6, FIRE, 5.5, 1.5); } if (Math.random() < 0.35) this.particle(p, d.x * 8, d.y * 8 + 1, d.z * 8, 0.04, 0.04, 0.043, 0.3, 0.3, 1.1, -0.8, SMOKE, 4, 1.4); this.light(p.clone().addScaledVector(d, 2.2), 0xff7a28, 13, 0.12); }
  /** A bolt from point to point. */
  zap(pts: THREE.Vector3[]) { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(4, Math.ceil(a.distanceTo(b) * 7)); for (let q = 0; q <= n; q++) { const u = q / n, j = Math.sin(u * Math.PI) * 0.2; this.particle(new THREE.Vector3(a.x + (b.x - a.x) * u + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * u + (Math.random() - 0.5) * j, a.z + (b.z - a.z) * u + (Math.random() - 0.5) * j), 0, 0, 0, 1.6, 4.4, 9, 1, 0.035 + Math.random() * 0.04, 0.1 + Math.random() * 0.12, 0); } this.sparks(b, 5); } this.light(pts[pts.length - 1], 0x58b8ff, 20, 0.2); }
  /** One tongue of a standing fire, and the smoke that leaves it. */
  flame(p: THREE.Vector3, s: number) { this.particle(p, (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 1.1 * s, (Math.random() - 0.5) * 0.3, 0.8, 0.8, 0.8, 0.9, (0.3 + Math.random() * 0.25) * s, 0.45 + Math.random() * 0.4, -1.2, FIRE, 0.7, 0.6); if (Math.random() < 0.12) this.particle(p, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.8, 5, 1.9, 0.4, 1, 0.014, 1 + Math.random(), -0.4, DOT, 0, 0.5); }
  fume(p: THREE.Vector3, s: number) { const t = 0.03 + Math.random() * 0.03; this.particle(p, 0.25 + Math.random() * 0.3, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3, t, t, t * 1.08, 0.42, (0.4 + Math.random() * 0.4) * s, 2.6 + Math.random() * 1.6, -0.25, SMOKE, 2.6, 0.25); }
  sparks(p: THREE.Vector3, n = 6) { for (let i = 0; i < n; i++) this.particle(p, (Math.random() - 0.5) * 7, Math.random() * 4.5, (Math.random() - 0.5) * 7, 6, 3.2, 1.1, 1, 0.012 + Math.random() * 0.012, 0.18 + Math.random() * 0.3, 11); }
  splash(p: THREE.Vector3, n = 5) {
    for (let i = 0; i < n * 2; i++) { const o = Math.random() * 6.28, k = Math.random() * 0.9; this.particle(p, Math.cos(o) * k, 1.4 + Math.random() * 2.9, Math.sin(o) * k, 0.3, 0.35, 0.37, 0.75, 0.014 + Math.random() * 0.035, 0.6, 9.8, DROP); }
    for (let i = 0; i < 1 + n * 0.3; i++) this.particle(p, (Math.random() - 0.5) * 0.4, 0.9 + Math.random(), (Math.random() - 0.5) * 0.4, 0.25, 0.29, 0.31, 0.3, 0.12 + Math.random() * 0.1, 0.35, 5, SMOKE, 2.5, 1); this.ripple(p.x, p.z, 0.8);
  }
  /** where real water takes the push instead of a painted ring */ wave: ((x: number, z: number, s: number) => void) | null = null;
  ripple(x: number, z: number, s: number) { if (this.wave) { this.wave(x, z, s); return; } const r = this.ring[this.ringNext]; this.ringNext = (this.ringNext + 1) % MAXR; r.x = x; r.z = z; r.t = 0; r.s = s; }

  private light(p: THREE.Vector3, color: number, power: number, len: number) {
    const f = this.flashes[0].t <= this.flashes[1].t ? this.flashes[0] : this.flashes[1]; f.light.color.set(color); f.light.position.copy(p); f.t = f.len = len; f.power = power;
  }
  core(p: THREE.Vector3) {
    this.light(p, 0xffa53a, 22, 0.22);
    for (let i = 0; i < 24; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 0.4, k = 2 + Math.random() * 5; this.particle(p, Math.cos(a) * k, u * k * 0.7, Math.sin(a) * k, 4.5, 1.9, 0.25, 1, 0.05 + Math.random() * 0.08, 0.3 + Math.random() * 0.4, 6); }
    for (let i = 0; i < 5; i++) this.particle(p, (Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2, 2.6, 0.95, 0.12, 0.4, 0.5 + Math.random() * 0.4, 0.18, 0);
  }
  fire(p: THREE.Vector3) {
    this.light(p, 0xff8a30, 95, 0.55); const up = new THREE.Vector3(0, 1, 0);
    this.particle(p, 0, 0, 0, 2.6, 2, 1.25, 1, 2.6, 0.06, 0); // the flash itself
    for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, e = Math.random(), k = 2 + Math.random() * 7; this.particle(p, Math.cos(a) * k, e * 6, Math.sin(a) * k, 1, 1, 1, 1, 0.7 + Math.random() * 1.0, 0.28 + Math.random() * 0.42, -3, FIRE, 1.6, 4.2); }
    for (let i = 0; i < 24; i++) { const a = Math.random() * 6.28, k = 1 + Math.random() * 3.4, t = 0.03 + Math.random() * 0.05; this.particle(p, Math.cos(a) * k, 1.2 + Math.random() * 3.4, Math.sin(a) * k, t, t, t * 1.05, 0.62, 0.8 + Math.random() * 1.1, 1.6 + Math.random() * 2.2, -0.7, SMOKE, 0.9, 1.7); }
    for (let i = 0; i < 26; i++) this.particle(p, (Math.random() - 0.5) * 13, 2 + Math.random() * 8, (Math.random() - 0.5) * 13, 0.03, 0.028, 0.026, 1, 0.02 + Math.random() * 0.06, 1.2, 10, CHIP);
    this.sparks(p, 40); for (let i = 0; i < 5; i++) this.ripple(p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2, 2.2); void up;
  }
  burstGas(p: THREE.Vector3) { this.light(p, 0xa8e048, 40, 0.4); for (let i = 0; i < 34; i++) this.particle(p, (Math.random() - 0.5) * 6, Math.random() * 2.5, (Math.random() - 0.5) * 6, 0.2, 0.3, 0.05, 0.5, 0.7 + Math.random() * 0.9, 1.2 + Math.random(), -0.2, SMOKE, 0.9, 2.5); this.blood(p, new THREE.Vector3(0, 1, 0), 24); }
  /** Black water leaving something that should not have been moving. */
  murk(p: THREE.Vector3, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, k = Math.random() * 1.6; this.particle(p, Math.cos(a) * k, Math.random() * 1.8, Math.sin(a) * k, 0.02, 0.024, 0.03, 0.7, 0.03 + Math.random() * 0.12, 0.6 + Math.random() * 0.9, 1.5, SMOKE, 2, 1.6); } }
  /** Masonry dust: rolls out, hangs, and thins away. */
  dust(p: THREE.Vector3, d: THREE.Vector3, k: number) { for (let i = 0; i < 16 * k; i++) { const v = 0.6 + Math.random() * 3.4, t = 0.2 + Math.random() * 0.1; this.particle(new THREE.Vector3(p.x + (Math.random() - 0.5) * k, p.y + (Math.random() - 0.5) * k, p.z + (Math.random() - 0.5) * k), d.x * v + (Math.random() - 0.5) * 1.8, d.y * v + Math.random() * 0.7, d.z * v + (Math.random() - 0.5) * 1.8, t * 1.08, t, t * 0.9, 0.34, 0.25 + Math.random() * 0.45 * k, 1.8 + Math.random() * 2.2, 0.12, SMOKE, 3, 2.2); } }
  /** Bottled gas under pressure, alight. */
  torchJet(p: THREE.Vector3, d: THREE.Vector3) { for (let i = 0; i < 2; i++) { const v = 5 + Math.random() * 4; this.particle(p, d.x * v + (Math.random() - 0.5), d.y * v + (Math.random() - 0.5) + 0.6, d.z * v + (Math.random() - 0.5), 0.8, 0.85, 1, 0.8, 0.06 + Math.random() * 0.06, 0.2 + Math.random() * 0.16, -1, FIRE, 5, 2); } }
  gasPuff(p: THREE.Vector3) { const a = Math.random() * 6.28, r = Math.random() * 2.4, q = p.clone(); q.x += Math.cos(a) * r; q.z += Math.sin(a) * r; q.y = 0.5 + Math.random() * 0.8; this.particle(q, (Math.random() - 0.5) * 0.5, 0.25, (Math.random() - 0.5) * 0.5, 0.14, 0.21, 0.04, 0.34, 1.2 + Math.random(), 1.8 + Math.random(), -0.1, SMOKE, 0.5, 0.6); }
  electric(c: THREE.Vector3, r: number, len: number) { this.boltC.copy(c); this.boltR = r; this.boltT = len; this.light(c.clone().setY(1.6), 0x58b8ff, 160, len); }
  tracer(a: THREE.Vector3, b: THREE.Vector3[]) {
    for (const e of b.slice(0, 6)) { const d = e.clone().sub(a), len = d.length(); if (len > 2) this.streaks.push({ a: a.clone(), d: d.divideScalar(len), len, t: 1.5 + Math.random() * 3 }); } if (this.streaks.length > 10) this.streaks.splice(0, this.streaks.length - 10);
  }

  private m = new THREE.Matrix4();
  update(dt: number, viewH: number, fov: number) {
    for (let i = 0; i < MAXP; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt; this.vel[i * 3 + 1] -= this.grav[i] * dt; const age = 1 - Math.max(0, this.life[i]) / this.span[i], keep = this.drag[i] ? Math.exp(-this.drag[i] * dt) : 1; this.look[i * 3 + 2] = age; this.size[i] = this.base[i] * (1 + this.grow[i] * age); if (keep < 1) for (let k = 0; k < 3; k++) this.vel[i * 3 + k] *= keep;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      if (this.pos[i * 3 + 1] < WATER && this.look[i * 3] !== SMOKE && this.look[i * 3] !== FIRE) this.life[i] = 0;
      this.col[i * 4 + 3] = this.alpha[i] * (this.look[i * 3] === SMOKE ? Math.min(1, age * 9) * (1 - age) ** 1.3 : this.look[i * 3] >= DROP ? Math.min(1, (1 - age) * 4) : 1 - age);
    }
    this.stepBrass(dt); for (const k of ['position', 'color', 'size', 'look']) this.geo.attributes[k].needsUpdate = true;
    this.scale = viewH / (2 * Math.tan((fov * Math.PI) / 360));
    this.ring.forEach((r, i) => { r.t = Math.min(1, r.t + dt * 1.15); const s = r.t < 1 ? r.s : 0; this.m.makeScale(s, r.t, s).setPosition(r.x, 0, r.z); this.rings.setMatrixAt(i, this.m); }); this.rings.instanceMatrix.needsUpdate = true;
    for (const f of this.flashes) { f.t = Math.max(0, f.t - dt); f.light.intensity = f.power * (f.t / f.len) ** 2; }
    { // rounds are seen as short streaks in flight, not as a line from gun to wall
      const p = this.tracers.geometry.attributes.position as THREE.BufferAttribute; let i = 0; this.streaks = this.streaks.filter((s) => s.t < s.len); for (const s of this.streaks) { const e = Math.min(s.len, s.t + 3.2); p.setXYZ(i++, s.a.x + s.d.x * s.t, s.a.y + s.d.y * s.t, s.a.z + s.d.z * s.t); p.setXYZ(i++, s.a.x + s.d.x * e, s.a.y + s.d.y * e, s.a.z + s.d.z * e); s.t += dt * 260; }
      this.tracers.geometry.setDrawRange(0, i); p.needsUpdate = true; this.tracers.visible = i > 0; }
    this.bolts.visible = (this.boltT -= dt) > 0;
    if (this.bolts.visible) {
      const p = this.bolts.geometry.attributes.position as THREE.BufferAttribute; let i = 0;
      while (i < p.count) {
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * this.boltR; let x = this.boltC.x + Math.cos(a) * r, z = this.boltC.z + Math.sin(a) * r, y = WATER + 0.03;
        for (let k = 0; k < 8 && i < p.count; k++) { p.setXYZ(i++, x, y, z); x += (Math.random() - 0.5) * 0.7; z += (Math.random() - 0.5) * 0.7; y = WATER + Math.random() * 0.4; p.setXYZ(i++, x, y, z); }
      }
      p.needsUpdate = true; for (const f of this.flashes) if (f.len > 1) f.light.intensity = f.power * (0.3 + Math.random() * 0.7);
    }
  }
  private up = new THREE.Vector3(1, 1, 1); private dq = new THREE.Quaternion();
  private stepBrass(dt: number) {
    let a = 0, b = 0;
    for (const s of this.brass) {
      if (s.t <= 0) continue; s.t -= dt;
      if (!s.still) {
        s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); const l = s.w.length(); if (l > 0.01) s.q.premultiply(this.dq.setFromAxisAngle(s.w.clone().divideScalar(l), l * dt)); const g = this.ground(s.p.x, s.p.z, s.p.y);
        if (g < WATER && s.p.y < WATER) { this.ripple(s.p.x, s.p.z, 0.22); this.onCasing(s.p, true, s.hull); s.t = 0; continue; }
        if (s.p.y < g + 0.008) { s.p.y = g + 0.008; if (s.v.y < -0.7) { this.onCasing(s.p, false, s.hull); s.v.y *= -0.38; s.v.x *= 0.55; s.v.z *= 0.55; s.w.multiplyScalar(0.6); } else { s.still = true; s.q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.random() * 6)); } }
      }
      this.m.compose(s.p, s.q, this.up); if (s.hull) this.hulls.setMatrixAt(b++, this.m); else this.shells.setMatrixAt(a++, this.m);
    }
    this.shells.count = a; this.hulls.count = b; this.shells.visible = a > 0; this.hulls.visible = b > 0; this.shells.instanceMatrix.needsUpdate = this.hulls.instanceMatrix.needsUpdate = true;
  }
  scale = 600;
  bindScale(scene: THREE.Scene) { scene.traverse((o) => { if ((o as THREE.Points).isPoints && ((o as THREE.Points).material as THREE.ShaderMaterial).uniforms?.scale) o.onBeforeRender = () => { ((o as THREE.Points).material as THREE.ShaderMaterial).uniforms.scale.value = this.scale; }; }); }
}
