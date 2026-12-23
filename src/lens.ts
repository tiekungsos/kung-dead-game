// Camera image. First pass works on scene light and depth: contact shadows, the torch beam hanging in wet air, and a
// soft near focus while aiming. Second pass is the finished picture: sharpening, grade, grain, vignette.
import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
class DepthPass extends ShaderPass {
  render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt: number, mask: boolean) { this.uniforms.tDepth.value = read.depthTexture; super.render(r, w, read, dt, mask); }
}
export class Lens {
  air = new DepthPass({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, inv: { value: new THREE.Matrix4() }, near: { value: 0.04 }, far: { value: 140 }, res: { value: new THREE.Vector2(1, 1) }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) }, power: { value: 0 }, aim: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, fp: { value: new THREE.Vector3() }, proj: { value: new THREE.Matrix4() }, world: { value: new THREE.Matrix4() }, wet: { value: 0.8 }, water: { value: 0.36 } },
    vertexShader: VERT,
    fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse,tDepth; uniform mat4 inv; uniform float near,far,power,aim,time,flash; uniform vec2 res; uniform vec3 tp,td,fp; uniform mat4 proj,world; uniform float wet,water;
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5453),e=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5453),g=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5453); return mix(mix(a,b,f.x),mix(e,g,f.x),f.y); }
      float vz(vec2 u){ float d=texture2D(tDepth,u).x; return near*far/(far-d*(far-near)); }
      vec3 at(vec2 u){ vec4 q=inv*vec4(u*2.-1.,.5,1.); vec3 r=normalize(q.xyz/q.w); return r*(vz(u)/-r.z); }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float z=vz(v), j=ign(gl_FragCoord.xy); vec4 src=texture2D(tDiffuse,v); vec3 c=src.rgb;
        float coc=aim*smoothstep(.17,.07,z); if(coc>.01){ vec3 s=c; float w=1.; for(int i=0;i<12;i++){ float a=(float(i)+j)*2.399963, r=sqrt((float(i)+.5)/12.)*11.*coc; vec2 u=v+vec2(cos(a),sin(a))*r/res*(res.y/900.); s+=texture2D(tDiffuse,u).rgb; w+=1.; } c=s/w; }
        if(z>.9&&z<60.){ float R=clamp(.42*res.y/z,3.,70.), o=0.; for(int i=0;i<7;i++){ float a=(float(i)+j)*2.399963, r=R*sqrt((float(i)+.6)/7.); vec2 d=vec2(cos(a),sin(a))*r/res; float s=(z-vz(v+d))+(z-vz(v-d)); o+=smoothstep(.02+z*.004,.16,s)*(1.-smoothstep(.7,1.5,s)); } c*=1.-.62*o/7.; }
        vec4 q=inv*vec4(v*2.-1.,.5,1.); vec3 ray=normalize(q.xyz/q.w); float end=min(z/-ray.z,17.), st=end/12., L=0., F=0.;
        if(z>1.1&&z<46.){ // standing water: find what each wet spot of floor would mirror
          vec2 px=1./res; vec3 P=ray*(z/-ray.z), A=at(v+vec2(px.x,0.))-P, A2=P-at(v-vec2(px.x,0.)), B=at(v+vec2(0.,px.y))-P, B2=P-at(v-vec2(0.,px.y)); A=dot(A,A)<dot(A2,A2)?A:A2; B=dot(B,B)<dot(B2,B2)?B:B2; vec3 up=vec3(world[0].y,world[1].y,world[2].y), nn=normalize(cross(A,B)); vec3 W=(world*vec4(P,1.)).xyz;
          if(dot(nn,up)>.94&&abs(W.y-water)>.04){
            float pud=n2(W.xz*.42+7.)*.65+n2(W.xz*1.7)*.35, m=mix(smoothstep(.42,.62,pud),1.,.25+.5*wet)*mix(.45,1.,wet); vec2 rp=vec2(n2(W.xz*vec2(9.,7.5)+time*1.3),n2(W.xz*vec2(8.,10.)-time*1.1))-.5; float far1=1./(1.+z*.12); rp=rp*(.035+.055*wet)*far1+(j-.5)*.003; vec3 vx=vec3(world[0].x,world[1].x,world[2].x), vzz=vec3(world[0].z,world[1].z,world[2].z), N=normalize(up+vx*rp.x+vzz*rp.y), R=reflect(ray,N);
            if(dot(R,up)>0.){ float t=.12+.03*j, hit=0.; vec2 hu=v; for(int i=0;i<26;i++){ vec3 q3=P+R*t; vec4 cp=proj*vec4(q3,1.); vec2 u=cp.xy/cp.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||q3.z>-.2) break; float dz=-q3.z-vz(u); if(dz>0.&&dz<.25+t*.22){ hit=1.; hu=u; break; } t*=1.2; t+=.03; }
              if(hit>.5){ vec2 ed=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(1.),vec2(.88),hu); float fr=.1+.9*pow(1.-max(dot(-ray,up),0.),3.2); vec3 rc=min(texture2D(tDiffuse,hu).rgb,vec3(5.)); c=mix(c,rc*.92,fr*m*ed.x*ed.y); } } } }
        for(int i=0;i<12;i++){ vec3 p=ray*(float(i)+j)*st, d=p-tp; float l=length(d); float k=dot(d/max(l,.01),td); float cone=smoothstep(.885,.985,k); L+=cone*st/(1.+l*l*.09)*(.45+.9*n3(p*1.3+vec3(time*.25,-time*.9,0.))); vec3 e=p-fp; F+=st/(.25+dot(e,e)*1.6); }
        c+=vec3(.82,.92,1.)*L*power+vec3(1.,.62,.3)*F*flash; c=min(max(c,vec3(0.)),vec3(14.)); { float t=max(c.r,max(c.g,c.b)); if(t>.5) c*=(.5+1.15*(1.-exp((.5-t)/1.15)))/t; } /* bright things keep their colour instead of going white */ gl_FragColor=vec4(c.r==c.r?c:vec3(0.),src.a); }`,
  });
  film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, hurt: { value: 0 }, daze: { value: 0 }, dark: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform vec2 res; uniform float time,hurt,daze,dark; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 e=v-.5; float r2=dot(e,e); vec2 px=1./res, ab=e*r2*(.006+.05*daze); vec3 c=vec3(texture2D(tDiffuse,v+ab).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-ab).b);
        vec3 nn=texture2D(tDiffuse,v+vec2(0.,px.y)).rgb,s=texture2D(tDiffuse,v-vec2(0.,px.y)).rgb,a=texture2D(tDiffuse,v+vec2(px.x,0.)).rgb,b=texture2D(tDiffuse,v-vec2(px.x,0.)).rgb;
        if(daze>.01){ vec2 d=vec2(.006,.003)*daze; c=mix(c,(texture2D(tDiffuse,v+d).rgb+texture2D(tDiffuse,v-d).rgb)*.5,.6*daze); }
        vec3 lo=min(c,min(min(nn,s),min(a,b))),hi=max(c,max(max(nn,s),max(a,b))); c=clamp(c+(c*4.-nn-s-a-b)*.16,lo*.92,hi*1.06);
        // end-of-the-world print: silver left in the film, blue-black night, and lamps, neon and blood the only colours that carry
        float l=dot(c,vec3(.2126,.7152,.0722)), red=smoothstep(.22,.62,(c.r-max(c.g,c.b))/(c.r+.03))*smoothstep(.01,.05,c.r); float hue=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); vec3 g=mix(vec3(l),c,mix(mix(.62,.96,smoothstep(.05,.4,hue)),1.,red)*(1.-.6*hurt));
        vec3 hard=mix(2.*g*l,1.-2.*(1.-g)*(1.-l),smoothstep(.35,.65,l)); g=mix(g,hard,.42); g*=mix(vec3(.72,.96,1.2),vec3(1.05,1.,.93),smoothstep(.03,.5,l))*mix(vec3(1.),vec3(1.16,.9,.86),red); g=max(g-.012,0.)*1.12; { float t=max(g.r,max(g.g,g.b)); if(t>.74) g*=(.74+.22*(1.-exp((.74-t)/.22)))/t; } c=g;
        float beat=.5+.5*sin(time*.9); vec2 w=e*vec2(1.,.92); float d2=dot(w,w); c*=1.-smoothstep(.07,.5,d2)*(.7+.05*beat+.3*hurt+.25*dark);
        float smear=n(v*vec2(3.1,2.2)+4.)*n(v*vec2(9.,7.)); c+=(vec3(.012,.016,.02)+.05*texture2D(tDiffuse,v*.3+.35).rgb)*smoothstep(.34,.7,smear)*smoothstep(.05,.35,r2);
        float gr=h(gl_FragCoord.xy+fract(time)*vec2(311.,173.))+h(floor(gl_FragCoord.xy*.5)+fract(time*1.3)*vec2(97.,231.))-1.; c+=gr*.042*(1.15-l); gl_FragColor=vec4(max(c,0.),1.); }`,
  });
  private m = new THREE.Matrix3();
  size(w: number, h: number) { this.air.uniforms.res.value.set(w, h); this.film.uniforms.res.value.set(w, h); }
  update(camera: THREE.PerspectiveCamera, torch: THREE.SpotLight, flash: THREE.PointLight, time: number, aim: number, hurt: number, daze: number, dark = 0, wet = 0.8) {
    const u = this.air.uniforms, f = this.film.uniforms, v = camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); u.inv.value.copy(camera.projectionMatrixInverse); u.proj.value.copy(camera.projectionMatrix); u.world.value.copy(camera.matrixWorld); u.wet.value += (wet - u.wet.value) * 0.06; u.near.value = camera.near; u.far.value = camera.far; u.tp.value.copy(torch.position).applyMatrix4(v); u.td.value.copy(torch.target.position).sub(torch.position).normalize().applyMatrix3(this.m.setFromMatrix4(v));
    u.fp.value.copy(flash.position).applyMatrix4(v); u.flash.value = flash.intensity * 0.0011; u.power.value = torch.intensity * 0.00032; u.aim.value = aim; u.time.value = f.time.value = time; f.hurt.value = hurt; f.daze.value = daze; f.dark.value = dark;
  }
}
