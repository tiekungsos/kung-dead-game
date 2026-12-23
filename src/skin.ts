// Shared finish for people: pores and fine wrinkles, uneven oil on the skin, a little light bleeding through it, and
// per-person dye for clothes. `_zone` marks each vertex: 1 skin, 2 clothes, 3 hair, 4 eyes.
export const FLESH_COMMON = `varying float vZone; float fh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float fnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
  float isZone(float z){ return step(abs(vZone-z),.45); }`;
/** Needs `vMapUv`. Bumps fade out with distance so they never shimmer. */
export const FLESH_NORMAL = `#include <normal_fragment_maps>
  { float sk=isZone(1.), cl=isZone(2.); vec2 q=vMapUv*(sk>.5?620.:900.); float w=max(fwidth(q.x),fwidth(q.y)), fade=1.-smoothstep(.25,.9,w); if(fade>0.&&sk+cl>.5){ float e=.35; vec2 q2=q*(sk>.5?.31:.12)+7.; float a=fnoise(q)+fnoise(q2)*.8, b=fnoise(q+vec2(e,0.))+fnoise(q2+vec2(e*.31,0.))*.8, c=fnoise(q+vec2(0.,e))+fnoise(q2+vec2(0.,e*.31))*.8; if(cl>.5){ a+=.35*sin(q.x*3.1)*sin(q.y*3.1); }
    vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); vec3 T=normalize(dx*uy.y-dy*ux.y+1e-6), B=normalize(-dx*uy.x+dy*ux.x+1e-6); normal=normalize(normal-(T*(b-a)+B*(c-a))*fade*(sk>.5?.4:.34)); } }`;
export const FLESH_ROUGH = `#include <roughnessmap_fragment>
  { float sk=isZone(1.); roughnessFactor=mix(roughnessFactor, clamp(roughnessFactor*(.62+.75*fnoise(vMapUv*46.)),.22,.95), sk); }`;
export const FLESH_LIGHT = `#include <lights_fragment_end>
  { float sk=isZone(1.); float nv=saturate(dot(normal,normalize(vViewPosition))); reflectedLight.directDiffuse*=mix(vec3(1.),vec3(1.14,.95,.88),sk); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.5,.13,.08)*pow(1.-nv,2.5)*.12*sk; float cl=isZone(2.); /* loose fibres catch light at the edge of cloth */ reflectedLight.directDiffuse*=1.+cl*.55*pow(1.-nv,2.); reflectedLight.indirectDiffuse*=1.+cl*.8*pow(1.-nv,2.); reflectedLight.directSpecular*=mix(1.,.45,cl); }`;
