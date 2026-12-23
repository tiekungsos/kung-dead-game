// Building shells: real footprints and heights, windows with rooms behind them (interior mapping), shutters at street
// level, water stains. Close to the player real frames, ledges and air conditioners are added on top (see siam.ts).
import * as THREE from 'three';

/** [bay width, floor height, window width, window height, sill, glassiness, wall colours...] */
export const STYLE: Record<string, { i: number; cw: number; ch: number; ww: number; wh: number; sill: number; glass: number; walls: number[]; bare?: boolean }> = {
  mall: { i: 0, cw: 3.2, ch: 6, ww: 3.02, wh: 5.6, sill: 0.2, glass: 1, walls: [0x55636b, 0x6b6660, 0x4a5a62] },
  block: { i: 1, cw: 3.4, ch: 3.6, ww: 2.1, wh: 1.75, sill: 0.95, glass: 0.35, walls: [0xb4ab98, 0x9fa3a0, 0xb79f86, 0x8d948d, 0xc0b9ab] },
  tower: { i: 2, cw: 3, ch: 3.5, ww: 2.5, wh: 2.1, sill: 0.7, glass: 0.7, walls: [0x8f9aa0, 0xa9a59b, 0x76838c] },
  row: { i: 3, cw: 4, ch: 3.6, ww: 2.7, wh: 1.7, sill: 0.9, glass: 0.2, walls: [0xc4b490, 0xa8b3a4, 0xbd9c88, 0xb9b6ac, 0x93a5ab] },
  house: { i: 4, cw: 3.3, ch: 3.2, ww: 1.4, wh: 1.3, sill: 0.95, glass: 0.15, walls: [0xb8a98c, 0x9c8a74, 0xa9aca2, 0x8f7a63] },
  /** Large stone or metal panels, no windows. */
  panel: { i: 5, cw: 3, ch: 4, ww: 0.1, wh: 0.1, sill: 1, glass: 0, walls: [0xd8d4c8], bare: true },
  /** Ribbon windows between light spandrels. */
  bands: { i: 6, cw: 1.6, ch: 3.7, ww: 1.52, wh: 1.95, sill: 1.35, glass: 0.8, walls: [0xc9cac6, 0xa9b0b2, 0xb9ad9a], bare: true },
  /** Windows and panels alternating like a chessboard. */
  check: { i: 7, cw: 1.9, ch: 3.4, ww: 1.8, wh: 3.1, sill: 0.15, glass: 0.8, walls: [0xcdbf9f, 0xb9b6ac], bare: true },
  /** White metal sheets punched with dots. */
  dots: { i: 8, cw: 3.2, ch: 4, ww: 0.1, wh: 0.1, sill: 1, glass: 0, walls: [0xe9e9e6], bare: true },
  /** Frameless blue-green glass. */
  curtain: { i: 9, cw: 2.4, ch: 4.2, ww: 2.36, wh: 4.12, sill: 0.04, glass: 1, walls: [0x2f4a55], bare: true },
};
export const styleOf = (role: string) => (role === 'row' || role === 'centerpoint' ? 'row' : role === 'house' ? 'house' : role === 'tower' || role === 'hotel' ? 'tower' : role === 'block' || role === 'lane' ? 'block' : 'mall');

export function facadeMaterial(time: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.5, side: THREE.DoubleSide }), S = Object.values(STYLE);
  const arr = (f: (s: (typeof S)[0]) => string) => S.map(f).join(',');
  m.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; attribute vec2 kind; varying vec4 vW; flat varying vec2 vS; varying vec3 vP, vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = wall; vS = kind; vP = position; vN2 = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vW; flat varying vec2 vS; varying vec3 vP, vN2; uniform float time; float fGlass, fLit; vec3 fRoom;
      const vec4 CELL[10] = vec4[10](${arr((q) => `vec4(${[q.cw, q.ch, q.ww, q.wh].map((v) => v.toFixed(2))})`)}); const vec2 MISC[10] = vec2[10](${arr((q) => `vec2(${q.sill.toFixed(2)},${q.glass.toFixed(2)})`)});
      float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
      vec3 room(vec2 q, vec2 size, vec3 d, float id){ // q: position on the pane, d: view direction in wall space (z into the building)
        vec3 dep=vec3(size, 4.2), inv=1./(abs(d)+1e-4); vec3 to=vec3(d.x>0.?dep.x-q.x:q.x, d.y>0.?dep.y-q.y:q.y, dep.z)*inv; float t=clamp(min(to.x,min(to.y,to.z)),0.,40.); /* outside a window this can run off to infinity at eye level, and drew a black line there */ vec3 p=vec3(q,0.)+d*t; float back=step(to.z,min(to.x,to.y)); vec3 w=mix(vec3(.2,.19,.17),vec3(.16,.2,.21),h1(vec2(id,3.))); float shade=.35+.65*exp(-p.z*.5); vec3 c=w*shade*(to.y<min(to.x,to.z)?.55:1.); c*=1.-.45*back*step(.55,h1(floor(p.xy*1.2)+id)); return c; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        fGlass=0.; fLit=0.; fRoom=vec3(0.); if(vS.x<0.){ float a=vn(vP.xz*.16), b=vn(vP.xz*1.4), c=vn(vP.xz*vec2(.5,7.)); diffuseColor.rgb*=(.45+.6*a)*(.8+.4*b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.045,.03),smoothstep(.6,.8,a*.6+b*.4)*.7); vec2 s=abs(fract(vP.xz/6.)-.5); diffuseColor.rgb*=1.-.35*smoothstep(.485,.495,max(s.x,s.y)); }
        if(vS.x>=0.){ int k=int(vS.x+.5); vec4 C=CELL[k]; vec2 M=MISC[k]; float seed=vS.y; vec2 uv=vW.xy; float L=vW.z,H=vW.w; float n=max(1.,floor(L/C.x+.25)), cw=L/n; vec2 id=vec2(floor(uv.x/cw),floor(uv.y/C.y)); vec2 q=vec2(uv.x-id.x*cw,uv.y-id.y*C.y); vec2 aa=fwidth(uv)*.8+.001; float ww=min(C.z,cw-.14);
          vec2 a=vec2((cw-ww)*.5,M.x), b=a+vec2(ww,C.w); float near=1.-smoothstep(.25,1.2,max(aa.x,aa.y)); vec2 e=smoothstep(a-aa,a+aa,q)*(1.-smoothstep(b-aa,b+aa,q)); float win=e.x*e.y; if(uv.y>H-1.1||L<2.2) win=0.; float cov=(ww*C.w)/(cw*C.y); win=mix(uv.y>H-1.1?0.:cov*.9,win,near); bool plain=k==5||k==8; if(plain) win=0.; if(k==7){ float odd=mod(id.x+id.y,2.); win*=odd; if(near<1.) win=mix(cov*.45,win,near); }
          float grime=vn(uv*vec2(.9,.16)+seed*31.)*.6+vn(uv*vec2(4.,.5)+seed*7.)*.4, drip=smoothstep(.45,.9,vn(vec2(uv.x*3.1+seed*9.,uv.y*.12)))*smoothstep(0.,1.6,mod(-uv.y+M.x,C.y)); diffuseColor.rgb*=mix(.5,1.08,grime)*(1.-.38*drip)*(1.-.35*smoothstep(3.,0.,uv.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.035),.45*smoothstep(.62,.85,vn(uv*.35+seed*13.))*smoothstep(9.,0.,uv.y));
          if(k==5){ vec2 jq=vec2(mod(uv.x,3.),mod(uv.y,1.5)); float jl=1.-smoothstep(.015,.03+aa.x,min(jq.x,3.-jq.x)); jl=max(jl,1.-smoothstep(.012,.026+aa.y,min(jq.y,1.5-jq.y))); diffuseColor.rgb*=1.-.5*jl*near; diffuseColor.rgb*=.93+.1*h1(floor(vec2(uv.x/3.,uv.y/1.5))+seed); }
          if(k==8){ float pw=3.2, px=mod(uv.x,pw), pid=floor(uv.x/pw); diffuseColor.rgb*=1.-.75*(1.-smoothstep(.05,.09+aa.x,min(px,pw-px)))*near; vec2 dq=vec2(px-.35,uv.y)/vec2(.42,.46); vec2 di=floor(dq), dd=fract(dq)-.5; float big=step(abs(di.x-(1.+mod(pid,3.)*1.5)),1.); float rr=mix(.09,.3,big); float dt=(1.-smoothstep(rr-.04,rr+.02+aa.x*2.,length(dd)))*step(px,3.05)*step(.35,px)*step(8.,uv.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),dt*mix(.35,.9,near)); }
          if(k==6){ diffuseColor.rgb*=1.-.35*(1.-smoothstep(.0,.05+aa.y,abs(q.y-1.3))); }
          float slab=(k>=5?0.:1.)*smoothstep(.16+aa.y,.16,q.y)*step(1.,id.y); diffuseColor.rgb*=1.-.3*slab*near;
          vec3 t=normalize(cross(vec3(0,1,0),vN2)), vd=normalize(vP-cameraPosition); vec3 d=vec3(dot(vd,t),vd.y,-dot(vd,vN2)); d.z=abs(d.z); float rid=h1(id+seed*17.);
          if(uv.y<4.3&&k!=0&&k!=2&&k!=9){ float bay=floor(uv.x/4.), sx=mod(uv.x,4.); float sh=smoothstep(.12,.18,sx)*smoothstep(3.88,3.82,sx)*smoothstep(3.3+aa.y,3.3,uv.y); float ho=h1(vec2(bay,seed*91.)); float rib=.82+.18*sin(uv.y*62.)*near; vec3 sc=mix(vec3(.23,.27,.27),mix(vec3(.32,.2,.13),vec3(.13,.24,.3),step(.5,fract(ho*7.))),step(.35,ho)); diffuseColor.rgb=mix(diffuseColor.rgb*.8,sc*rib*mix(.6,1.,grime),sh); win=0.; }
          vec3 rm=room(q-a,b-a,d,rid*99.); float curt=step(.6,h1(id*3.1+seed))*(1.-M.y); if(k==9){ rm=rm*vec3(.35,.62,.72)+vec3(.012,.03,.04); curt*=.15; } rm=mix(rm,mix(vec3(.34,.3,.24),vec3(.2,.24,.27),rid)*.55,curt*.85); float bar=smoothstep(.035+aa.x,.03,abs(q.x-(a.x+b.x)*.5))*(1.-step(.95,M.y)); float broken=step(.86,h1(id*1.7+seed*5.)); fGlass=win*(1.-broken*.7); fRoom=rm; if(k==9) fGlass*=.55; diffuseColor.rgb=mix(diffuseColor.rgb,mix(rm*.6,vec3(.12),bar),win);
          fLit=win*step(.972,h1(id+seed*53.))*(.6+.4*step(.2,fract(time*.13+rid*9.)))*(1.-curt*.4); }
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.86, vS.x > 8.5 ? 0.24 : 0.07, fGlass);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.3 * fGlass;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fRoom * fLit * vec3(5.2, 3.6, 2.0);');
  }; return m;
}
