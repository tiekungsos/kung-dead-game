// Camera image. First pass works on scene light and depth: contact shadows, the torch beam hanging in wet air, and a
// soft near focus while aiming. Second pass is the finished picture: sharpening, grade, grain, vignette.
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
class DepthPass extends ShaderPass {
  render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt: number, mask: boolean) { this.uniforms.tDepth.value = read.depthTexture; super.render(r, w, read, dt, mask); }
}
/** Smoke as a block of numbers that repeats on every side: three sizes of lump, one inside the other. Read, not worked out, so it costs next to nothing. */
function smoke() {
  const N = 48, d = new Uint8Array(N * N * N), grid = (n: number, seed: number) => { const g = new Float32Array(n * n * n); let q = seed; for (let i = 0; i < g.length; i++) { q = (q * 48271) % 2147483647; g[i] = q / 2147483647; } return (x: number, y: number, z: number) => { const f = (v: number) => { const u = (v / N) * n, i = Math.floor(u), t = u - i; return [i % n, (i + 1) % n, t * t * (3 - 2 * t)]; }, [a, b, s] = f(x), [c, e, t] = f(y), [h, k, w] = f(z), G = (i: number, j: number, l: number) => g[(l * n + j) * n + i], m = (p: number, o: number, v: number) => p + (o - p) * v; return m(m(m(G(a, c, h), G(b, c, h), s), m(G(a, e, h), G(b, e, h), s), t), m(m(G(a, c, k), G(b, c, k), s), m(G(a, e, k), G(b, e, k), s), t), w); }; }, A = grid(4, 71), B = grid(9, 1303), C = grid(20, 977);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[i++] = 255 * (A(x, y, z) * 0.56 + B(x, y, z) * 0.3 + C(x, y, z) * 0.14);
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export class Lens {
  air = new DepthPass({
    defines: { STEPS: 18, AOS: 7, FLOOR: 1 }, uniforms: { /** the film camera turns the grain of the fog between pictures */ turn: { value: 0 }, tDiffuse: { value: null }, tDepth: { value: null }, inv: { value: new THREE.Matrix4() }, near: { value: 0.04 }, far: { value: 140 }, res: { value: new THREE.Vector2(1, 1) }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) }, power: { value: 0 }, aim: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, fp: { value: new THREE.Vector3() }, proj: { value: new THREE.Matrix4() }, world: { value: new THREE.Matrix4() }, wet: { value: 0.8 }, water: { value: 0.36 }, lp: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4()) }, lc: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) }, haze: { value: 1 }, sky: { value: new THREE.Vector3() }, low: { value: 0 }, was: { value: new THREE.Matrix4() }, blur: { value: 0 }, own: { value: 0.9 }, puff: { value: smoke() }, thick: { value: 0.5 }, floorY: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse,tDepth; uniform mat4 inv; uniform float near,far,power,aim,time,flash; uniform vec2 res; uniform vec3 tp,td,fp; uniform mat4 proj,world; uniform float wet,water; uniform vec4 lp[6]; uniform vec3 lc[6]; uniform float haze,low,blur,own,turn; uniform vec3 sky; uniform mat4 was; uniform highp sampler3D puff; uniform float thick,floorY;
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5453),e=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5453),g=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5453); return mix(mix(a,b,f.x),mix(e,g,f.x),f.y); }
      float vz(vec2 u){ float d=texture2D(tDepth,u).x; return near*far/(far-d*(far-near)); }
      vec3 at(vec2 u){ vec4 q=inv*vec4(u*2.-1.,.5,1.); vec3 r=normalize(q.xyz/q.w); return r*(vz(u)/-r.z); }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      // A surface seen edge-on can come out as no number at all. Such a dot takes the colour of a sound one beside it, before the blur and the glow carry it about.
      // Told from the bits themselves: Metal, on a Mac, takes it for granted that no number is ever 'no number' and throws an ordinary question about it away.
      bool odd(float x){ return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u; }
      bool sound(vec3 q){ return !odd(q.r)&&!odd(q.g)&&!odd(q.b)&&max(q.r,max(q.g,q.b))<1e5&&min(q.r,min(q.g,q.b))>=0.; }
      vec3 see(vec2 u){ vec3 q=texture2D(tDiffuse,u).rgb; if(sound(q)) return q; vec2 px=1./res; for(int i=0;i<8;i++){ float a=float(i)*1.5708+.0; float r=i<4?1.:2.; q=texture2D(tDiffuse,u+vec2(cos(a),sin(a))*px*r).rgb; if(sound(q)) return q; } return sky; }
      // How much smoke hangs at a spot of the world: lumps with clear air between them, low over the ground, drifting and turning over.
      float hang(vec3 w){ vec3 q=w*vec3(.068,.115,.068)+vec3(time*.009,-time*.004,time*.006); float a=texture(puff,q).r; a+=(texture(puff,q*2.7+vec3(-time*.012,time*.008,.3)).r-.5)*.5; float low=exp(-max(w.y-floorY-.25,0.)*1.05); return smoothstep(.535-.035*low,.72,a)*mix(.035,1.,low); }
      void main(){
        float z=vz(v), j=fract(ign(gl_FragCoord.xy)+turn); vec4 src=texture2D(tDiffuse,v); src.rgb=see(v); vec3 c=src.rgb;
        // the shutter is open for part of a frame: what the camera sweeps past is drawn out along its path; what is held in the hands is not
        if(blur>0.&&z>own){ vec3 P=at(v); vec4 o=was*vec4(P,1.); vec2 m=(v-(o.xy/o.w*.5+.5))*blur; float l=length(m*res); if(l>1.2&&o.w>0.){ m*=min(1.,res.y*.055/l); vec3 s=c; float w=1.; for(int i=0;i<9;i++){ vec2 u=v+m*((float(i)+j)/9.-.5); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) continue; float k=step(own,vz(u)); s+=see(u)*k; w+=k; } c=s/w; } }
        float coc=aim*smoothstep(.17,.07,z); if(coc>.01){ vec3 s=c; float w=1.; for(int i=0;i<12;i++){ float a=(float(i)+j)*2.399963, r=sqrt((float(i)+.5)/12.)*11.*coc; vec2 u=v+vec2(cos(a),sin(a))*r/res*(res.y/900.); s+=see(u); w+=1.; } c=s/w; }
        if(z>.9&&z<60.){ float R=clamp(.5*res.y/z,3.,84.), o=0.; for(int i=0;i<AOS;i++){ float a=(float(i)+j)*2.399963, r=R*sqrt((float(i)+.6)/float(AOS)); vec2 d=vec2(cos(a),sin(a))*r/res; float s=(z-vz(v+d))+(z-vz(v-d)); o+=smoothstep(.02+z*.004,.16,s)*(1.-smoothstep(.7,1.5,s)); } c*=1.-.74*o/float(AOS); }
        vec4 q=inv*vec4(v*2.-1.,.5,1.); vec3 ray=normalize(q.xyz/q.w); float end=min(z/-ray.z,17.), L=0., F=0.;
        if(FLOOR==1&&z>1.1&&z<46.){ // standing water: find what each wet spot of floor would mirror
          vec2 px=1./res; vec3 P=ray*(z/-ray.z), A=at(v+vec2(px.x,0.))-P, A2=P-at(v-vec2(px.x,0.)), B=at(v+vec2(0.,px.y))-P, B2=P-at(v-vec2(0.,px.y)); A=dot(A,A)<dot(A2,A2)?A:A2; B=dot(B,B)<dot(B2,B2)?B:B2; vec3 up=vec3(world[0].y,world[1].y,world[2].y), cr=cross(A,B), nn=cr/max(length(cr),1e-9); vec3 W=(world*vec4(P,1.)).xyz;
          if(dot(cr,cr)>1e-16&&dot(nn,up)>.94&&abs(W.y-water)>.04){
            float pud=n2(W.xz*.42+7.)*.65+n2(W.xz*1.7)*.35, m=mix(smoothstep(.42,.62,pud),1.,.25+.5*wet)*mix(.45,1.,wet); vec2 rp=vec2(n2(W.xz*vec2(9.,7.5)+time*1.3),n2(W.xz*vec2(8.,10.)-time*1.1))-.5; float far1=1./(1.+z*.12); rp=rp*(.035+.055*wet)*far1+(j-.5)*.003; vec3 vx=vec3(world[0].x,world[1].x,world[2].x), vzz=vec3(world[0].z,world[1].z,world[2].z), N=normalize(up+vx*rp.x+vzz*rp.y), R=reflect(ray,N);
            if(dot(R,up)>0.){ float t=.12+.03*j, hit=0.; vec2 hu=v; for(int i=0;i<26;i++){ vec3 q3=P+R*t; vec4 cp=proj*vec4(q3,1.); vec2 u=cp.xy/cp.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||q3.z>-.2) break; float dz=-q3.z-vz(u); if(dz>0.&&dz<.25+t*.22){ hit=1.; hu=u; break; } t*=1.2; t+=.03; }
              if(hit>.5){ vec2 ed=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(1.),vec2(.88),hu); float fr=.1+.9*pow(1.-max(dot(-ray,up),0.),3.2); vec3 rc=min(see(hu),vec3(5.)); c=mix(c,rc*.92,fr*m*ed.x*ed.y); } } } }
        { // walk into the picture: every lump takes light away from what is behind it and shows the light that falls on it
          float far2=min(z/-ray.z,30.), T=1., j2=fract(j+floor(time*60.)*.618034); /* the steps fall elsewhere in every picture, and the eye makes one smooth cloud of them */ vec3 S=vec3(0.); for(int i=0;i<STEPS;i++){ float u0=float(i)/float(STEPS), u1=float(i+1)/float(STEPS), t0=far2*u0*sqrt(u0), t1=far2*u1*sqrt(u1), dt=t1-t0; vec3 p=ray*mix(t0,t1,j2); float q=hang((world*vec4(p,1.)).xyz)*smoothstep(.5,2.6,length(p)); vec3 d=p-tp; float l=length(d), cone=smoothstep(.86,.985,dot(d/max(l,.01),td)); L+=cone*dt/(1.+l*l*.09); 
#ifndef PLAIN3
if(q<.0004) continue; // clear air: nothing to light
#endif
 vec3 li=sky*.95;
            for(int k=0;k<6;k++){ if(lp[k].w<=0.) continue; vec3 e=p-lp[k].xyz; float l2=dot(e,e); if(l2>150.) continue; float dn=dot(e,-vec3(world[0].y,world[1].y,world[2].y))/sqrt(l2+.01); li+=lc[k]*lp[k].w*mix(.25,1.,smoothstep(.1,.85,dn))/(3.+l2)*.05*(1.-l2/150.); }
            li+=vec3(.82,.92,1.)*cone*power*2.2/(1.+l*l*.1); vec3 e=p-fp; F+=q*dt/(.25+dot(e,e)*1.6); float o=1.-exp(-q*thick*dt); S+=T*o*li; T*=1.-o; }
          c=c*T+S; L*=.16; F=F*2.+.0; }
        // clear air: the distance goes grey-blue, and right round a lamp the damp glows a little
        { vec3 A=vec3(0.); float far1=min(z/-ray.z,60.); for(int i=0;i<6;i++){ if(lp[i].w<=0.) continue; vec3 q3=lp[i].xyz; float b=dot(ray,q3), cc=max(dot(q3,q3)-b*b,.25), s=1./sqrt(cc), l=s*(atan((far1-b)*s)+atan(b*s)); A+=lc[i]*lp[i].w*l*exp(-cc*.55); }
          float f=1.-exp(-pow(far1*.0068*haze,1.4)); c=mix(c,sky*.85,f*(1.-smoothstep(60.,110.,z)*.6)); A*=.0032; A/=1.+11.*max(A.r,max(A.g,A.b)); c+=A; }
        c+=vec3(.82,.92,1.)*L*power+vec3(1.,.62,.3)*F*flash; c=min(max(c,vec3(0.)),vec3(14.)); { float t=max(c.r,max(c.g,c.b)); if(t>.5) c*=(.5+1.15*(1.-exp((.5-t)/1.15)))/t; } /* bright things keep their colour instead of going white */ gl_FragColor=vec4(odd(c.r)||odd(c.g)||odd(c.b)?min(src.rgb,vec3(14.)):c,1.); }`,
  });
  film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, hurt: { value: 0 }, daze: { value: 0 }, dark: { value: 0 }, drops: { value: 0 }, red: { value: 0 }, dread: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `bool odd(float x){ return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u; } varying vec2 v; uniform sampler2D tDiffuse; uniform vec2 res; uniform float time,hurt,daze,dark,drops,red,dread; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      // rain on the glass: beads that sit, swell and are wiped; each bends the picture behind it
      vec3 bead(vec2 u,float n,float s){ vec2 q=u*vec2(res.x/res.y,1.)*n+s*7.3, id=floor(q); float a=h(id+s), life=fract(time*(.05+.09*a)+a*9.); vec2 c=(vec2(h(id+3.1),h(id+8.7))-.5)*.56, d=fract(q)-.5-c; d.y*=.86-.25*smoothstep(0.,.2,d.y); float r=mix(.045,.17,a*a*a)*smoothstep(0.,.12,life)*(1.-smoothstep(.72,1.,life)), l=length(d), on=step(1.-drops*.3,h(id+21.7)); float m=on*smoothstep(r,r*.86,l), t=l/max(r,.01); return vec3(-normalize(d+1e-5)*(.35+t*t)*m,m*(.25+.75*t*t*t)); }
      float spat(vec2 u){ vec2 q=u*vec2(res.x/res.y,1.)*3.6+floor(red*0.+3.), id=floor(q), d=fract(q)-.5; float a=h(id+5.3), g=0.; d-=(vec2(h(id+1.7),h(id+9.2))-.5)*.5; float w=atan(d.y,d.x), r=length(d); float R=mix(.03,.2,a*a)*(1.+.3*sin(w*5.+a*30.)+.22*sin(w*9.+a*70.)); g=smoothstep(R,R*.7,r); vec2 e=d; e.y+=.14*a; g=max(g,smoothstep(.022*a+.006,.004,abs(e.x))*step(-.2*a,d.y)*step(d.y,0.)*.8); return g*step(1.-red*.75,h(id+31.)); }
      void main(){ vec2 v0=v, e=v-.5; float r2=dot(e,e), glass=0., glint=0.; vec2 v=v0; v+=e*r2*dread*(.05*sin(time*.7)-.06); /* the edge of what you see draws breath */ if(drops>.01){ vec3 b=bead(v0,9.,1.)+bead(v0,17.,2.); v=clamp(v0+b.xy*vec2(.07,.12),0.,1.); glass=min(1.,b.z); glint=smoothstep(.55,1.2,dot(b.xy,vec2(-.45,-.8))); } vec2 px=1./res, ab=e*r2*(.006+.05*daze); vec3 c=vec3(texture2D(tDiffuse,v+ab).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-ab).b);
        vec3 nn=texture2D(tDiffuse,v+vec2(0.,px.y)).rgb,s=texture2D(tDiffuse,v-vec2(0.,px.y)).rgb,a=texture2D(tDiffuse,v+vec2(px.x,0.)).rgb,b=texture2D(tDiffuse,v-vec2(px.x,0.)).rgb;
        if(daze>.01){ vec2 d=vec2(.006,.003)*daze; c=mix(c,(texture2D(tDiffuse,v+d).rgb+texture2D(tDiffuse,v-d).rgb)*.5,.6*daze); }
        vec3 lo=min(c,min(min(nn,s),min(a,b))),hi=max(c,max(max(nn,s),max(a,b))); c=clamp(c+(c*4.-nn-s-a-b)*.16,lo*.92,hi*1.06);
        // end-of-the-world print: silver left in the film, blue-black night, and lamps, neon and blood the only colours that carry
        float l=dot(c,vec3(.2126,.7152,.0722)), red=smoothstep(.22,.62,(c.r-max(c.g,c.b))/(c.r+.03))*smoothstep(.01,.05,c.r); float hue=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); vec3 g=mix(vec3(l),c,mix(mix(.5,.9,smoothstep(.05,.4,hue)),1.,red)*(1.-.6*hurt)*(1.-.45*dread*(1.-red)));
        vec3 hard=mix(2.*g*l,1.-2.*(1.-g)*(1.-l),smoothstep(.35,.65,l)); g=mix(g,hard,.56); g*=mix(vec3(.64,.97,1.1),vec3(1.04,1.,.9),smoothstep(.03,.5,l))*mix(vec3(1.),vec3(1.16,.9,.86),red); g=max(g-.02-.012*dread,0.)*1.17; { float t=max(g.r,max(g.g,g.b)); if(t>.74) g*=(.74+.22*(1.-exp((.74-t)/.22)))/t; } c=g;
        float beat=.5+.5*sin(time*.9); vec2 w=e*vec2(1.,.92); float d2=dot(w,w); c*=1.-smoothstep(.06,.46,d2)*(.78+.05*beat+.22*hurt+.2*dark); { /* and the dark comes in from the sides, uneven, like something leaning over you */ float s=n(v0*vec2(3.2,2.1)+vec2(time*.05,-time*.03))*.6+n(v0*vec2(8.,6.)-time*.06)*.4; c*=1.-dread*.86*smoothstep(.1,.42,d2*1.25+(s-.5)*.16); }
        float smear=n(v*vec2(3.1,2.2)+4.)*n(v*vec2(9.,7.)); c+=(vec3(.012,.016,.02)+.05*texture2D(tDiffuse,v*.3+.35).rgb)*smoothstep(.34,.7,smear)*smoothstep(.05,.35,r2);
        float gr=h(gl_FragCoord.xy+fract(time)*vec2(311.,173.))+h(floor(gl_FragCoord.xy*.5)+fract(time*1.3)*vec2(97.,231.))-1.; c+=gr*.026*(1.15-l); if(red>.01){ float sp=max(spat(v0),spat(v0*1.7+3.1)*.9)*smoothstep(.0,.2,red)*smoothstep(.05,.3,length(e)); c=mix(c,vec3(.17,.008,.008)*(.35+1.3*l),sp*.88*min(1.,red*2.)); } c*=1.-.22*glass*step(0.,1.-glint); c+=vec3(.62,.7,.74)*glint*(.1+.5*l); if(odd(c.r)||odd(c.g)||odd(c.b)) c=vec3(0.); gl_FragColor=vec4(max(c,0.),1.); }`,
  });
  /** How finely the air is worked out (1 to 3), and whether wet floors mirror. */
  detail(air: number, floor: number) { const m = this.air.material as THREE.ShaderMaterial, d = { STEPS: [9, 9, 18, 28][air], AOS: [4, 4, 7, 11][air], FLOOR: floor }; if (m.defines.STEPS === d.STEPS && m.defines.FLOOR === d.FLOOR) return; Object.assign(m.defines, d); m.needsUpdate = true; }
  private then = new THREE.Matrix4(); private fresh = 3; /** the blur of a moving camera, on or off */ sweep = true;
  /** Forget where the camera was: it has been put somewhere else. */
  cut() { this.fresh = 3; }
  private m = new THREE.Matrix3();
  private at = new THREE.Vector3(); private t3 = new THREE.Vector3();
  size(w: number, h: number) { this.air.uniforms.res.value.set(w, h); this.film.uniforms.res.value.set(w, h); }
  update(camera: THREE.PerspectiveCamera, torch: THREE.SpotLight, flash: THREE.PointLight, time: number, aim: number, hurt: number, daze: number, dark = 0, wet = 0.8, more?: { dt: number; own: number; dread: number; floor: number; red: number; haze: number; low: number; drops: number; sky: THREE.Color; lamps: { p: THREE.Vector3; c: THREE.Color; k: number }[] }) {
    const u = this.air.uniforms, f = this.film.uniforms, v = camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); u.inv.value.copy(camera.projectionMatrixInverse); u.proj.value.copy(camera.projectionMatrix); u.world.value.copy(camera.matrixWorld); u.wet.value += (wet - u.wet.value) * 0.06; u.near.value = camera.near; u.far.value = camera.far; u.tp.value.copy(torch.position).applyMatrix4(v); u.td.value.copy(torch.target.position).sub(torch.position).normalize().applyMatrix3(this.m.setFromMatrix4(v));
    if (more) {
      const now = u.proj.value.clone().multiply(v), jump = camera.position.distanceTo(this.at) > 2.5; this.at.copy(camera.position); if (jump) this.fresh = 2; u.was.value.copy(this.then).multiply(camera.matrixWorld); this.then.copy(now); u.blur.value = this.sweep && this.fresh <= 0 && more.dt > 0.001 ? Math.min(1, 0.0125 / more.dt) : 0; this.fresh--; u.own.value = more.own; u.floorY.value += (more.floor - u.floorY.value) * 0.08; u.thick.value += (0.035 + 0.3 * Math.pow(more.haze, 2.2) * (0.35 + 0.65 * more.low) - u.thick.value) * 0.03; u.haze.value += (more.haze - u.haze.value) * 0.03; u.low.value += (more.low - u.low.value) * 0.03; u.sky.value.set(more.sky.r, more.sky.g, more.sky.b); f.drops.value += (more.drops - f.drops.value) * 0.02; f.red.value = more.red; f.dread.value = more.dread;
      for (let i = 0; i < 6; i++) { const l = more.lamps[i], q = u.lp.value[i]; if (!l || l.k < 0.05) { q.w = 0; continue; } this.t3.copy(l.p).applyMatrix4(v); q.set(this.t3.x, this.t3.y, this.t3.z, l.k); u.lc.value[i].set(l.c.r, l.c.g, l.c.b); }
    }
    u.fp.value.copy(flash.position).applyMatrix4(v); u.flash.value = flash.intensity * 0.0011; u.power.value = torch.intensity * 0.00032; u.aim.value = aim; u.time.value = f.time.value = time; f.hurt.value = hurt; f.daze.value = daze; f.dark.value = dark;
  }
}
