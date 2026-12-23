// A small light and a sign over everything worth picking up, so it can be found in the dark: red cross for medicine,
// amber for ammunition, orange for things that burn or burst, cold blue for weapons.
import * as THREE from 'three';
import type { Loot } from './arsenal';
const MAXM = 90, V = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const LOOK = { med: { i: 0, c: V(0xff5548, 1.5) }, ammo: { i: 1, c: V(0xffb52e, 1.4) }, bomb: { i: 2, c: V(0xff7a24, 1.5) }, blade: { i: 3, c: V(0x8fd4ff, 1.3) }, gun: { i: 4, c: V(0x4fc4ff, 1.6) }, special: { i: 5, c: V(0xc98cff, 1.7) } };
export type Mark = keyof typeof LOOK;
export const markOf = (k: Loot): Mark => k === 'medkit' ? 'med' : k === 'frag' || k === 'molotov' ? 'bomb' : /^gun_(lmg|launcher|flamer|arc|minigun|saw)$/.test(k) || k === 'ammo_special' ? 'special' : k.startsWith('gun_') ? 'gun' : k.startsWith('ammo_') ? 'ammo' : 'blade';
export const MARK_CSS: Record<Mark, string> = { med: '#ff6a5c', ammo: '#ffc24d', bomb: '#ff8f45', blade: '#a9dcff', gun: '#6fcfff', special: '#d3a4ff' };
/** White signs on black, one per cell. */
function atlas() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 768, 128); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; const at = (i: number, f: () => void) => { g.save(); g.translate(i * 128, 0); f(); g.restore(); };
  at(0, () => { g.fillRect(48, 22, 32, 84); g.fillRect(22, 48, 84, 32); });
  at(1, () => { for (const x of [26, 54, 82]) { g.beginPath(); g.moveTo(x, 104); g.lineTo(x, 56); g.quadraticCurveTo(x + 1, 32, x + 10, 20); g.quadraticCurveTo(x + 19, 32, x + 20, 56); g.lineTo(x + 20, 104); g.fill(); g.clearRect(x - 2, 88, 24, 5); g.fillStyle = '#000'; g.fillRect(x - 2, 88, 24, 5); g.fillStyle = '#fff'; } });
  at(2, () => { g.beginPath(); g.ellipse(60, 76, 30, 34, 0, 0, 7); g.fill(); g.fillRect(48, 28, 24, 16); g.lineWidth = 9; g.beginPath(); g.moveTo(72, 30); g.quadraticCurveTo(100, 34, 100, 66); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(36, 28, 11, 0, 7); g.stroke(); });
  at(3, () => { g.beginPath(); g.moveTo(104, 18); g.quadraticCurveTo(106, 48, 80, 70); g.lineTo(54, 90); g.lineTo(38, 74); g.closePath(); g.fill(); g.lineWidth = 13; g.beginPath(); g.moveTo(36, 92); g.lineTo(22, 106); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(30, 70); g.lineTo(58, 98); g.stroke(); });
  at(4, () => { g.fillRect(14, 48, 100, 18); g.fillRect(20, 40, 40, 10); g.beginPath(); g.moveTo(30, 64); g.lineTo(52, 64); g.lineTo(44, 98); g.lineTo(24, 98); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(52, 76); g.quadraticCurveTo(66, 80, 68, 64); g.stroke(); });
  at(5, () => { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 20 : 48, a = (k * Math.PI) / 5 - Math.PI / 2; g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } g.fill(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export class Marks {
  private mesh: THREE.InstancedMesh; private kind = new THREE.InstancedBufferAttribute(new Float32Array(MAXM), 1); private tone = new THREE.InstancedBufferAttribute(new Float32Array(MAXM * 3), 3); private mat: THREE.ShaderMaterial; private m = new THREE.Matrix4();
  constructor(scene: THREE.Scene) {
    const g = new THREE.PlaneGeometry(0.62, 1.55).translate(0, 0.775, 0); g.setAttribute('kind', this.kind); g.setAttribute('tone', this.tone);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, map: { value: atlas() }, far: { value: 34 } },
      vertexShader: 'attribute float kind; attribute vec3 tone; varying vec2 u; varying vec3 c; varying float i, f, s; uniform float far; void main(){ u=uv; c=tone; i=kind; vec3 o=instanceMatrix[3].xyz; float d=distance(cameraPosition,o); s=clamp(d/8.,.85,2.4); f=smoothstep(far,far*.75,d)*smoothstep(1.3,2.8,d); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); gl_Position=projectionMatrix*viewMatrix*vec4(o+r*position.x*s+vec3(0.,position.y*s,0.),1.); }',
      fragmentShader: 'varying vec2 u; varying vec3 c; varying float i, f, s; uniform float t; uniform sampler2D map; void main(){ float x=(u.x-.5)*2.; float beam=exp(-x*x*26.)*pow(1.-u.y,1.4)*.6+exp(-x*x*3.5)*pow(max(0.,1.-u.y*5.),2.)*.55; vec2 q=vec2(u.x,(u.y-.58)*2.5); float a=0., halo=0.; if(q.y>0.&&q.y<1.){ vec2 p=(q-.5)*1.25+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.) a=texture2D(map,vec2((p.x+i)/6.,p.y)).r; halo=smoothstep(.5,.1,length(q-.5)); } float pulse=.86+.14*sin(t*3.2+i); vec3 rgb=c*(beam*.55+a*pulse+halo*.12)*f; gl_FragColor=vec4(rgb,(a*.9+halo*.45)*f); }' });
    this.mesh = new THREE.InstancedMesh(g, this.mat, MAXM); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  begin(time: number, far: number) { this.mat.uniforms.t.value = time; this.mat.uniforms.far.value = far; this.mesh.count = 0; }
  add(k: Mark, x: number, y: number, z: number) { const n = this.mesh.count; if (n >= MAXM) return; this.mesh.setMatrixAt(n, this.m.makeTranslation(x, y, z)); this.kind.setX(n, LOOK[k].i); LOOK[k].c.toArray(this.tone.array, n * 3); this.mesh.count = n + 1; }
  end() { this.mesh.instanceMatrix.needsUpdate = this.kind.needsUpdate = this.tone.needsUpdate = true; }
}
