// Light is worked out for every dot from every lamp, even for lamps that do not reach it and for the side that is turned away. The sum is
// nothing in those cases, so asking first saves the whole of the work and changes not one dot. Called before anything is compiled.
import * as THREE from 'three';
// (A material with the define PLAIN3 is worked out the old way: that is how public/bench.js compares the two on one and the same picture.)
const ASK = `
#ifdef PLAIN3
#define ASKED( l ) true
#elif defined( USE_CLEARCOAT )
#define ASKED( l ) ( l.visible && ( dot( geometryNormal, l.direction ) > 0.0 || dot( geometryClearcoatNormal, l.direction ) > 0.0 ) )
#else
#define ASKED( l ) ( l.visible && dot( geometryNormal, l.direction ) > 0.0 )
#endif
`;
export function thrift() {
  const C = THREE.ShaderChunk, call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', from = C.lights_fragment_begin; if (from.includes('ASKED')) return;
  const cut = from.indexOf('#if ( NUM_SUN_LIGHTS > 0 ) && defined'), end = cut > 0 ? cut : from.length; let a = from.slice(0, end); // lamps and torches only: sun and moon reach everywhere
  a = a.split(call).join('if ( ASKED( directLight ) ) { ' + call + ' }').replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/, 'if ( directLight.visible && receiveShadow && ASKED( directLight ) ) directLight.color *= $1;');
  if (!a.includes('ASKED') || !a.includes('&& ASKED')) console.warn('three.js changed: lamps are not asked');
  C.lights_fragment_begin = ASK + a + from.slice(end);
}
