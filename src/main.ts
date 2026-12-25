import { setupFullscreen } from './fullscreen';
import { menuSound } from './menuSound';
// KRUNG DEAD: throwaway single-player prototype. Question it answers: is shooting a big realistic horde fun and smooth in a browser?
import { SKILLS } from './skill';
import { Shards } from './shards';
import { Breach } from './breach';
import { Wreck, carvable, carving, type Blow } from './wreck';
import type { Wall } from './space';
import { Loose, type Walker } from './loose';
import { GONE, Gibs, LIMBS, type LimbName } from './gibs';
import { Choose, PIC } from './choose';
import { Coach, brief as herald } from './coach';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HordeModel, CORE, LIMB, MAX, SKINS, CROWD, coreBit, type Clip, type Kind, type Part, type Skin } from './horde';
import { City } from './city';
import { BLOWS, Hero, HEROES, type HeroId } from './hero';
import { World, type Barrel } from './siam';
import { WATER, CURB } from './space';
import { Mission } from './mission';
import { START, reseed } from './plan';
import type { Sky } from './weather';
import { Net, publicRooms, type Line, type End, STATES, pack, packMe, unpack, unpackMe, type Ghost, type Msg } from './net';
import { Mate } from './mates';
import { Bot, FALLEN } from './bots';
import { Hud } from './hud';
import { Fx } from './fx';
import { Sound } from './audio';
import { Beat } from './beat';
import { build, rest, thrift } from './thrift';
import { letGo, loadGlb, useSizes } from './load';
import { CHARMS, CHARM_IDS, Charms, PAIRS, type CharmId } from './charms';
import { FEATS, Rank, type Gain } from './rank';
import { BIGS, Bosses, LOOKS, isBig, type Act, type Big, type Deed } from './bosses';
import { arms, dress, loadGuns, loadHands, ONCE, short, type Gun, type GunId, type Hands } from './guns';
import { Ally, Drop, type Prey } from './events';
import { markOf, MARK_CSS } from './marks';
import { Talk, type Who } from './talk';
import { ViewModel } from './viewmodel';
import { Bodies, newPose, type Pose, type Push } from './bodies';
import { Lens } from './lens';
import { reseedLoot, type Ammo, Arsenal, KITS, MELEE, SPECIAL, POOL_OF, Swing, type Loot, type MeleeId } from './arsenal';
import type { Dead } from './ruin';
import { Gore, JET, POOL, SPRAY, WALL } from './gore';
import { progress, useLite } from './load';
import { Finale, type Who as Stood } from './finale';
import { bare, cull, guess, isLevel, readOwn, READY, rows, show as showGfx, type Gfx, type Level } from './gfx';
import { gunPictures } from './icons';
import { IDS, Stage } from './stage';
import { keep } from './keep';
import { MODES, MODE_IDS, RULES, isMode, type ModeId } from '../server/modes.mjs';
import { Referee } from '../server/referee.mjs';
import { both, L, nth, onLang, put, t, why, type Both } from './lang';
import { drawWait, early, goBack, launch as ticket, stop, toPlatform } from './lobby';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
/** A match opened by the platform: no test switches from the address, no settings that would make it easier. */
const naka = ticket !== null, asks = new URLSearchParams(location.search), params = naka ? new URLSearchParams([...asks].filter(([k]) => k === 'q' || k === 'touch')) : asks;
const touch = matchMedia('(pointer: coarse)').matches || params.has('touch');
const startFullscreen = setupFullscreen(touch);
const store = (k: string, d: string) => params.get(k) ?? keep.getItem('kd.' + k) ?? d;
let level: Level = (() => { const q = store('q', ''); return isLevel(q) ? q : touch ? 'low' : guess(); })(); const high = level !== 'low'; let gfx: Gfx = !high ? { ...READY.low, res: Math.min(150, Math.max(50, +store('res', '100') || 100)) } : level === 'own' ? readOwn(keep.getItem('kd.gfx')) : { ...READY[level] };
let cap = naka ? (high ? 120 : 60) : Math.min(200, Math.max(1, +store('n', high ? '120' : '50')));
let mode = params.get('mode') === 'stress' ? 'stress' : 'mission'; /** 'stress' only fills the street, to measure */
/** The way of playing picked on the front page; empty means by lot. */
let game: ModeId | '' = (() => { const g = params.get('game') ?? keep.getItem('kd.game') ?? 'escape'; return isMode(g) ? g : ''; })();
/** Alone, the referee sits in this page and keeps the same rules as the server. */
const ME = 1; let solo: Referee | null = null; const meId = () => (net.live ? net.me : ME);
document.body.classList.toggle('t', touch); document.body.classList.toggle('plain', !high); useLite(!high); useSizes(level === 'low' ? { colour: 1024, bump: 512, shine: 256 } : level === 'mid' ? { colour: 1024, bump: 512, shine: 256 } : level === 'ultra' ? { colour: 4096, bump: 2048, shine: 1024 } : { colour: 2048, bump: 1024, shine: 512 }); progress.on = (k) => { const b = $<HTMLButtonElement>('#go'); if (b.disabled) put(b, () => k > 0.995 ? L('Setting the scene', 'กำลังเตรียมเมือง') : `${L('Loading', 'กำลังโหลด')} ${Math.round(k * 100)}%`); };

carving();
// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: !high, powerPreference: 'high-performance' });
/** As many pixels as this machine is asked for; `pace60` may go under it. */ const wish = () => Math.min(devicePixelRatio, high ? 1.25 : touch ? 1.35 : 1) * gfx.res / 100; let FULL = wish(); renderer.setPixelRatio(FULL);
rest();
/* A lamp is not a point: right beside it the light stops growing, so walls and ceilings do not burn out. Small lights made for the hands are left alone. */ THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( max( pow( lightDistance, decayExponent ), 0.01 ) + ( cutoffDistance > 8.0 ? 1.6 : 0.0 ) )'); THREE.ShaderChunk.lights_fragment_end += '\nreflectedLight.directSpecular /= 1.0 + 1.6 * max( reflectedLight.directSpecular.r, max( reflectedLight.directSpecular.g, reflectedLight.directSpecular.b ) );\n'; /* a wet floor shines, it does not dazzle */ thrift(); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.4;
renderer.shadowMap.enabled = high; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 600)); // the card lost everything and there is no copy to give it: begin afresh, the seat is kept
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 420); camera.rotation.order = 'YXZ'; camera.layers.enable(1); camera.layers.enable(2); scene.add(camera);

// ---------- playing together ----------
/** A room is joined before the city is built, because everyone in it needs the same places. */
const net = new Net(), asked = params.get('room'); if (ticket) { try { const room = await net.join('naka', '', '', keep.getItem('kd.hero') ?? '', ticket); reseed(room.seed); reseedLoot(room.seed); early(net); } catch (e) { stop(why(e)); await new Promise(() => {}); } }
else if (asked) { try { const known = asked === 'new' || asked === 'public' || asked === 'quick'; const room = await net.join(known ? asked : 'code', known ? '' : asked.toUpperCase(), keep.getItem('kd.name') ?? '', keep.getItem('kd.hero') ?? 'rescue'); reseed(room.seed); reseedLoot(room.seed); const q = new URLSearchParams(location.search); q.set('room', room.code); history.replaceState(null, '', '?' + q); mode = 'mission'; } catch (e) { net.lost = why(e); } }
const model = new HordeModel();
const city = new City(), [guns] = await Promise.all([loadGuns(), model.load('cast', high), city.load()]);
await Promise.all((['office', 'aunt', 'runner'] as Skin[]).map((k) => model.loadKind(k)));
const gore = new Gore(scene, high), layer0 = new Bodies(model), rests = layer0.settle(40); // not flushed: the first upload has to carry every row
World.lampsAtOnce = level === 'mid' ? 5 : 8; const world = new World(scene, high, renderer, city, gore, rests); await world.load(); world.hang(); carvable(scene, () => false); const moved = clearSpots(); const mission = new Mission(world, scene); Hero.floor = (x, z, y) => world.ground(x, z, y); const loose = new Loose(scene, world.space, high);
/** The dressing of the ruins is different every round: if something ended up on a stop, step aside to the nearest free floor. */
function clearSpots() {
  const S = world.space, s = world.spots, out: string[] = [], free = (p: THREE.Vector3) => { const q = p.clone(); S.collide(q, 0.36); return q.distanceTo(p) < 0.05 && Math.abs(S.surface(p.x, p.z, p.y + 0.1) - p.y) < 0.08; }, near = (p: THREE.Vector3, ok: (q: THREE.Vector3) => boolean) => { const q = p.clone(); for (let i = 0; i < 260; i++) { const d = 9 * Math.sqrt(i / 260); q.set(p.x + Math.cos(i * 2.4) * d, p.y, p.z + Math.sin(i * 2.4) * d); if (ok(q)) { if (i) { out.push(`${p.x},${p.y},${p.z} ${d.toFixed(1)}`); p.copy(q); } return; } } out.push(`${p.x},${p.y},${p.z} ไม่ได้`); };
  S.aim(s.train.x, s.train.y, s.train.z); const go = (q: THREE.Vector3) => free(q) && S.reachable(q.x, q.z, q.y); for (const p of [s.start, s.office, ...s.fuse, s.panel]) near(p, go); near(s.generator, (q) => S.reachable(q.x, q.z, q.y)); s.safe.copy(s.start); return out;
}
const fx = new Fx(scene); fx.bindScale(scene);
fx.ground = (x, z, y) => world.ground(x, z, y);
menuSound(document.getElementById('menu')!);
const sound = new Sound(); fx.onCasing = (p, wet, hull) => sound.casing(p, wet, hull); world.onThunder = () => sound.thunder();  { const k = params.get('sky') ?? store('sky', ''), show = (v: string) => world.weather.hold((v || null) as Sky | null); if (k) show(k); for (const i of document.querySelectorAll<HTMLInputElement>('#sky input')) { i.checked = i.value === k; i.onchange = () => { keep.setItem('kd.sky', i.value); show(i.value); }; } }
for (const s of model.sets.values()) s.lods.forEach((m) => scene.add(m));

const torch = new THREE.SpotLight(0xf1efdf, 58, 50, 0.54, 0.9, 1.05);
torch.castShadow = high; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 0.3; torch.shadow.bias = -0.002; torch.shadow.normalBias = 0.03;
scene.add(torch, torch.target);
if (high) { const k = new THREE.SpotLight(0xffffff, 0, 18, 1.18, 0.75, 1.5); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.camera.near = 0.35; k.shadow.camera.far = 14; k.shadow.bias = -0.003; k.shadow.normalBias = 0.04; scene.add(k, k.target); world.key = k; torch.shadow.autoUpdate = k.shadow.autoUpdate = false; }
const gunFill = new THREE.PointLight(0xc4d8ea, 0.8, 3.4, 1.5); gunFill.position.set(-0.24, 0.26, -0.12); camera.add(gunFill); // spill from the torch, so the weapon reads in the dark
const muzzleLight = new THREE.PointLight(0xffc070, 0, 14, 1.6); scene.add(muzzleLight); /** A gun that fires without a break lights the street with one steady glow, never a strobe: what that glow is heading for. */ let blaze = 0;

/** Frames a second at most (0: as many as the screen shows), and whether the picture may shrink by itself. -1: what suits the screen */ let limit = ['0', '30', '60', '120'].includes(store('fps', '')) ? +store('fps', '') : -1, auto = store('auto', '1') === '1', rateT = 0; const rate = $('#rate'); rate.hidden = store('showfps', '0') !== '1';
/** How far things are drawn at each level, before any help: less to draw is what a small graphics chip is grateful for, far more than fewer pixels. */
const BASE = () => (high ? [0.62, 0.62, 1, 1.15][gfx.crowd] : 1);
/** Smooth edges only in a grade the card really knows for this kind of picture. */
function edges(n: number) { if (!n) return 0; const gl = renderer.getContext() as WebGL2RenderingContext, l = [...((gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null) ?? [])].filter((q) => q >= n); return l.length ? Math.min(...l) : 0; }
/** How much of the picture's finishing has had to be given up on this machine because the screen stayed black: 1 smooth edges, 2 the glow, 3 fog and beams, 4 all of it. Remembered, but tried afresh with every new edition of this list. */
const HEAL = 'kd.heal1'; let healed = Math.min(4, Math.max(0, +(keep.getItem(HEAL) ?? 0) || 0));
/** Nothing at all on the screen? Not one dot in nine rows of it. */
function black() { render(); const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * 4); for (let i = 1; i < 10; i++) { gl.readPixels(0, Math.floor((h * i) / 10), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let k = 0; k < px.length; k += 4) if (px[k] + px[k + 1] + px[k + 2] > 9) return false; } return true; }
/** Look, and while there is nothing to see leave out one thing after another until there is. True when there is a picture. */
function heal() { if (!high) return true; while (black()) { if (healed > 3 || !composer) return false; healed++; keep.setItem(HEAL, String(healed)); console.warn('nothing on the screen, leaving out part', healed); if (healed > 3) { composer = null; bloom = null; resize(); } else applyGfx(); } return true; }
/** What was tried last to make it lighter, how slow it was before, and how often it was no use. */
let paced = { was: 0, by: '', vain: 0, done: false };
let relief = 0; const lens = new Lens(); let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null;
if (high) {
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) }));
  bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.05, 0.75, 0); // no threshold and a low blend, so only truly bright things bleed
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(lens.air); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(lens.film);
}
function resize() {
  const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom!.setSize(w / 2, h / 2); lens.size(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); }
}
addEventListener('resize', resize); resize();
/** Put the chosen picture on the screen, now. */
function applyGfx() {
  relief = 0; paced = { was: 0, by: '', vain: 0, done: false }; FULL = wish(); renderer.setPixelRatio(FULL); setReach(); if (composer) {
    const n = healed > 0 ? 0 : edges([0, 2, 4][gfx.edge]); for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } bloom!.enabled = gfx.glow > 0 && healed < 2; lens.air.enabled = healed < 3; lens.detail(gfx.air, gfx.floor); world.polish(renderer, gfx.water);
    for (const l of [torch, world.key]) if (l) { const s = [512, 512, 1024, 2048][gfx.shadow]; l.shadow.intensity = gfx.shadow ? 1 : 0; if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } } }
  resize();
}

// ---------- player ----------
const P = { pos: world.spots.start.clone(), vel: new THREE.Vector3(), vy: 0, yaw: 0, pitch: 0, hp: 100, hurtAt: -9, dead: 0, third: false, view: 0, aim: 0, bob: 0, step: 0, speed: 0, sprint: 0, running: false, crouch: false, low: 0, slide: 0, air: false, lookX: 0, lookY: 0, stamina: 100, safe: world.spots.start.clone(), hits: [] as { a: number; t: number }[] };
let gun: Gun = guns.find((g) => g.id === store('gun', 'rifle') && KITS[g.id]) ?? guns[2]; let cool = 0, reloading = 0, recoil = 0, kickPitch = 0, climb = 0, heat = 0, daze = 0, bloomSpread = 0;
const arsenal = new Arsenal(), swing = new Swing(); await arsenal.load(scene, guns); await swing.load(arsenal); let wield = false, healT = 0;
const HELD_LENS = 54, FP = 0.82; // first-person weapon scale
const hand = new THREE.Group(), spare = new THREE.Group(), /** what is held is seen through a longer lens than the world, or the arms would be drawn out like rubber */ held = new THREE.Group(); camera.add(held); held.add(hand, swing.group); const view = new ViewModel(); arsenal.place(world);
guns.forEach((g) => { hand.add(g.model); g.model.visible = g === gun; });
// Muzzle flash: burning powder gas. A ragged star seen end-on, and two crossed plumes along the barrel, so it has depth
// from every side. A new shape every shot, gone in about a twentieth of a second.
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }', flame = { k: { value: 0 }, s: { value: 0 }, side: { value: 0 }, age: { value: 0 } };
const gasMat = (frag: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: flame, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float k,s,side,age; ${NOISE} vec3 heat(float d){ return mix(mix(vec3(.9,.13,.012),vec3(3.6,1.15,.2),smoothstep(.05,.45,d)),vec3(7.,4.8,2.4),smoothstep(.5,1.,d)); } ${frag}` });
const flashTex = new THREE.Group(), star = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), gasMat('void main(){ vec2 p=u*2.-1.; float r=length(p), a=atan(p.y,p.x); float arms=pow(abs(cos(a*(side>.5?1.5:2.5)+s)),6.); float reach=.16+.3*n(vec2(cos(a),sin(a))*3.+s)+arms*.5*(.5+.6*n(vec2(s,a*2.))); float d=1.-r/reach; d+=(n(p*8.+s)-.5)*.55; d=clamp(d,0.,1.); float e=smoothstep(1.,.7,r); vec3 c=heat(d)*smoothstep(0.,.25,d)+vec3(1.,.42,.12)*.12*exp(-r*r*5.); gl_FragColor=vec4(c*k*e*(1.-age*.5),1.); }')), plume = gasMat('void main(){ float x=u.x, y=abs(u.y*2.-1.); float w=mix(.1,.62,smoothstep(0.,.38,x))*mix(1.,.25,smoothstep(.45,1.,x)); w*=.65+.7*n(vec2(x*5.-age*2.,s)); float d=1.-y/max(w,.02); d+=(n(vec2(x*9.-age*5.,u.y*7.+s))-.5)*.9*smoothstep(.05,.4,x); d*=smoothstep(1.,.55,x+n(vec2(s,u.y*4.))*.3); d=clamp(d,0.,1.); float gap=1.-.6*exp(-pow((x-.17)*15.,2.)); gl_FragColor=vec4(heat(d*(1.-x*.45))*smoothstep(0.,.3,d)*k*gap*.62,1.); }');
flashTex.add(star); const jets = new THREE.Group(); for (const a of [0.4, 0.4 + Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24).rotateY(Math.PI / 2).translate(0, 0, -0.29).rotateZ(a), plume); jets.add(m); } flashTex.add(jets);
scene.add(flashTex);
const wardrobe = new Map<HeroId, Promise<Hands>>(); /** The chosen survivor's own hands on every weapon. */
function handsOf(id: HeroId) { let h = wardrobe.get(id); if (!h) wardrobe.set(id, (h = loadHands(id))); return h.then((q) => { if (heroId !== id) return; for (const g of guns) dress(g.model, q); dress(swing.group, q); }); }
const onLayer = (o: THREE.Object3D, l: number) => o.traverse((c) => c.layers.set(l));
onLayer(flashTex, 1);

let started = false; let heroId = (keep.getItem('kd.hero') ?? 'rescue') as HeroId; if (!HEROES[heroId]) heroId = 'rescue'; const pictures = gunPictures(renderer, guns);
const stage = new Stage(scene, () => new Hero(scene, high, true)); await Promise.all(IDS.map((id) => stage.cast[id].use(id))); let hero = stage.cast[heroId]; const perk = () => HEROES[heroId]; await handsOf(heroId);

view.on = (e) => sound.foley(e, e === 'cloth' ? 0.35 : 0.6); view.onMag = (all) => { const n = Math.min(gun.mag - gun.ammo, all ? 999 : 1, arsenal.spare(gun)); gun.ammo += n; arsenal.use(gun, n); };
// Empty magazines fall, splash and sink.
const litter: { o: THREE.Object3D; v: THREE.Vector3; w: number; t: number }[] = [];
view.onDrop = (m) => { const o = m.clone(); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(o.position, o.quaternion, o.scale); o.visible = true; scene.add(o); onLayer(o, 0); litter.push({ o, v: P.vel.clone().add(new THREE.Vector3(0, -0.6, 0)), w: 2 + Math.random() * 3, t: 6 }); };
function stepLitter(dt: number) { for (let i = litter.length - 1; i >= 0; i--) { const l = litter[i]; l.t -= dt; if (l.t < 0) { scene.remove(l.o); litter.splice(i, 1); continue; } const at = l.o.position, floor = world.ground(at.x, at.z, at.y), wet = floor < WATER - 0.06, g = floor + 0.03; if (l.v.lengthSq() === 0) continue; const was = l.o.position.y; l.v.y -= (wet && was < WATER ? 1.5 : 9.8) * dt; l.o.position.addScaledVector(l.v, dt); l.o.rotateX(l.w * dt); if (wet && was >= WATER && l.o.position.y < WATER) { fx.splash(l.o.position, 4); sound.splash(l.o.position, 0.2); l.v.multiplyScalar(0.2); } if (l.o.position.y < g) { l.o.position.y = g; if (!wet) sound.foley('magout', 0.35); l.v.set(0, 0, 0); } } }

// ---------- zombies ----------
type State = 'rise' | 'chase' | 'attack' | 'swim' | 'dying' | 'shocked' | 'corpse' | 'wake' | 'wire' | 'lure' | 'stun' | 'trance' | 'down' | 'leap' | 'turn' | 'spit' | 'windup' | 'charge' | /** one of the big ones, in the middle of something */ 'act' | /** standing under the one lamp that is left */ 'posed';
// ---------- speech ----------
const talk = new Talk(sound, (w) => HEROES[w as HeroId]?.name ?? '');
/** The one you play says something; friends hear it from where you stand. */
function speak(cue: string, force = false) { if (!running || mode === 'stress') return; const i = talk.cue(heroId, cue, { force, key: 'me' }); if (i >= 0 && net.live) net.send({ t: 'talk', c: cue, i }); }
/** Whose voice the dead borrow. */
const LURES: Partial<Record<Skin, Who>> = { grandpa: 'lure_old', student: 'lure_girl' };
function callOut(z: Z, dist: number) { if (weeper(z)) { if (net.guest && dist < 26) { z.groan = 4.6 + Math.random() * 1.6; sound.sob(v1.set(z.x, z.y + 1.4, z.z)); } return; } if (dist > 30 || (z.kind !== 'mimic' && z.id % 3)) return; v1.set(z.x, z.y + 1.5, z.z); talk.lure(LURES[z.skin] ?? (z.id % 2 ? 'lure_whisper' : 'lure_woman'), z.id, v1); }
/** What the big ones are called. */
const BOSS: Record<string, Both> = { hunter: both('The Hunter', 'ผู้ล่า'), bloater: both('The Drowned Giant', 'ยักษ์อืด'), mimic: both('The Brood Mother', 'แม่ฝูง'), ...Object.fromEntries(BIGS.map((k) => [k, LOOKS[k].name])) };
interface Z { /** seconds the hoarder still runs with its gold */ thief?: number; /** seconds without getting anywhere, and where that began */ jam?: number; jx?: number; jz?: number; act?: Act; cool?: number; last?: Deed; mad?: boolean; seen?: boolean; rush?: number; /** seconds it stands frozen by the whistle */ still?: number; /** thirds of her strength the weeping woman has left */ third?: number; /** what the riot gear still takes */ armor?: number; /** speed through the air, and seconds until it can do its trick again */ lx?: number; ly?: number; lz?: number; rest?: number; /** torn apart when it dies: 1 limbs off, 2 nothing left whole */ rip?: number; /** hurt taken in the last moment, how long it stays down, when it last got up */ jolt?: number; lie?: number; felt?: number; /** ground speed, being knocked back, and speed of turning */ vx?: number; vz?: number; kx?: number; kz?: number; tv?: number; kind: Kind; skin: Skin; x: number; z: number; y: number; yaw: number; state: State; clip: Clip; t: number; run: boolean; hp: number; core: number; limb: Record<'armL' | 'armR' | 'legL' | 'legR', number>; mask: number; speed: number; scale: number; tint: number; blood: number; glow: number; hit: boolean; age: number; groan: number; wake: number; flinch: number; fuse: number; gen: number; row: number; m: THREE.Matrix4; vis: boolean; far: number; rag: number; lost: number; pose: Pose; push: Push[]; pushAt: number; spin: number; high: number; gait: Clip; stand: Clip; dye: number[]; girth: number; /** same number on every screen */ id: number; /** who hurt it last */ by: number; /** where the leader says it is */ to?: Ghost; /** one of the big ones */ hurt?: Map<number, number>; elite?: { /** which of BOSS */ name: string; max: number; t: number } }
const zs: Z[] = [];
let kills = 0, money = 0, combo = 0, comboT = 0, bestCombo = 0, pops = 0;
const bodies = new Bodies(model), alive = new Set<object>(); bodies.ground = (x, z, y) => world.ground(x, z, y); bodies.push = (p) => world.collide(p, 0.07);
bodies.onLand = (p, wet, v) => { sound.bodyfall(p, wet, v); if (wet) { fx.splash(p, 9); fx.ripple(p.x, p.z, 1.4); } else { const up = new THREE.Vector3(0, 1, 0); gore.fresh(pickOne(POOL), p, up, 1.1 + Math.random() * 0.9, Math.random() * 6.28, true); gore.fresh(pickOne(SPRAY), p, up, 1.1 + Math.random() * 0.8, Math.random() * 6.28); } };
/** Speed a hit gives the body part it strikes, in m/s. */
const SHOVE: Record<GunId, number> = { pistol: 3.2, smg: 2.4, rifle: 4.2, shotgun: 2.1, lmg: 5, launcher: 5, flamer: 0.5, arc: 6, minigun: 3.4, saw: 1.6, ak: 4.8, revolver: 6, sniper: 8.5, double: 2.8, crossbow: 5 }; let force: number | null = null;
const shoved = (z: Z, x: number, y: number, k: number, part: string) => { if (time - z.pushAt > 0.12) z.push.length = 0; z.pushAt = time; if (z.push.length < 6) z.push.push({ x, y, z: k, part }); };
/** A body that was not dead: it gathers its legs, pushes itself up and stands. `lie` is the pose it was found in when no ragdoll holds it. */
const RISING = 2.3;
function waken(z: Z, yaw: number | null = null, lie: { row: number; m: THREE.Matrix4 } | null = null) {
  if (!z.rag) { const row = bodies.drop(z, lie?.row ?? z.row, lie?.m ?? z.m, v2.set(0, 0, 0), []); if (row > 0) z.rag = row; }
  z.yaw = yaw ?? (z.rag > 0 ? bodies.facing(z) : z.yaw); if (yaw === null && z.rag > 0 && bodies.centre(z, v1)) { z.x = v1.x; z.z = v1.z; v1.y = z.y; world.collide(v1, 0.3); z.x = v1.x; z.z = v1.z; z.y = world.ground(z.x, z.z, z.y + 0.3); }
  eul.set(0, z.yaw, 0); z.m.compose(v1.set(z.x, z.y, z.z), quat.setFromEuler(eul), v2.set(z.scale * z.girth, z.scale, z.scale * z.girth)); z.state = 'wake'; z.clip = crawling(z) ? 'crawl' : 'i_zombie'; z.t = 0; z.age = 0; z.glow = 1.4; if (z.rag > 0) { bodies.raise(z, z.m, model.frame(z.clip, 0, true), RISING); z.row = z.rag; }
}
/** On its feet: the animation takes over from exactly the pose it stood up into. */
function risen(z: Z) { if (z.rag > 0) bodies.rise(z, z.m, z.pose); z.rag = 0; }
/** Knocked off its feet but not dead: it falls with all the speed it had, lies a moment, and gets up again. */
function fell(z: Z, lie = 0.7 + Math.random() * 0.9) {
  if (net.guest || z.rag || z.elite || z.kind === 'hunter' || z.kind === 'bloater' || z.kind === 'siren' || !['chase', 'attack', 'lure', 'trance'].includes(z.state) || (z.felt ?? -9) > time - 2.5) return; z.state = 'down'; z.age = 0; z.t = 0; z.lie = lie; z.jolt = 0; collapse(z); if (!(z.rag > 0)) { z.rag = 0; z.state = 'chase'; return; } if (Math.random() < 0.5) sound.cry(v1.set(z.x, z.y + 1, z.z), 'pain', z.high);
}
function collapse(z: Z) { if (z.rag) { bodies.limp(z, time - z.pushAt < 0.3 ? z.push : []); return; } const still = z.vx === undefined, row = bodies.drop(z, z.row, z.m, v2.set(still ? Math.sin(z.yaw) * z.speed * 0.8 : z.vx! + (z.kx ?? 0) * 0.6, 0, still ? Math.cos(z.yaw) * z.speed * 0.8 : z.vz! + (z.kz ?? 0) * 0.6), time - z.pushAt < 0.3 ? z.push : []); if (row > 0) z.rag = row; }
const living = (z: Z) => z.state === 'trance' || z.state === 'wire' || z.state === 'lure' || z.state === 'stun' || z.state === 'chase' || z.state === 'attack' || z.state === 'rise' || z.state === 'wake' || z.state === 'down' || z.state === 'leap' || z.state === 'turn' || z.state === 'spit' || z.state === 'windup' || z.state === 'charge' || z.state === 'act' || z.state === 'posed';
// ---------- coming apart ----------
// ---------- things that break ----------
const shards = new Shards(scene, high); shards.ground = (x, z, y) => world.ground(x, z, y); shards.push = (p, r) => world.collide(p, r); shards.onLand = (p, k, v, wet) => { if (wet) { fx.splash(p, 1); return; } if (Math.random() < 0.55) sound.knock(p, k === 'glass' ? 'glass' : k === 'splinter' ? 'wood' : k === 'brick' ? 'brick' : 'soft', Math.min(2.4, v * (k === 'brick' ? 0.8 : 0.3))); };
const breach = new Breach(world.space, shards); breach.place([...Object.values(world.spots).flat(), ...world.barrels.map((b) => b.pos), ...world.switches.map((s) => s.at)]); world.space.seal(); breach.draw(scene, high);
breach.onBreak = (p, k, many) => { sound.break(p, k === 'brick' ? (many > 3 ? 'wall' : 'plastic') : k); if (k === 'brick') { fx.dust(p, tpUp, Math.min(2.4, 0.5 + many * 0.09)); if (many > 5 && P.pos.distanceTo(p) < 12) shake = Math.max(shake, 0.35); } };
for (const q of arsenal.items) if (breach.panels.some((p) => Math.abs(p.y - q.y) < 2 && Math.abs(q.x - p.x) < Math.max(0.5, p.ux * p.cols * p.w * 0.5 + 0.3) && Math.abs(q.z - p.z) < Math.max(0.5, p.uz * p.cols * p.w * 0.5 + 0.3))) arsenal.take(q);
/** What somebody bricked up and meant to come back for. */
const wreck = new Wreck(scene, world.space, { remove: (x, y, z, r, walls) => { const d = world.dress?.own(walls); if (d) return d; const n = city.knock(x, y, z, r); return n ? { name: n, size: r, high: 1.4, kind: /crate|tent|sand|bags|bench/.test(n) ? 'wood' : walls[0]?.kind ?? 'metal' } : null; }, car: (x, z, y) => city.things.car(x, z, y), mend: () => city.mend() }, high);
/** How each kind of thing comes apart: what flies, what colour it is, and what it sounds like. */
wreck.onGo = (what, p, n, size, o) => {
  const near = P.pos.distanceTo(p), out = n.clone().multiplyScalar(2.2).setY(1.1), half = [size * 0.7, Math.min(1.2, o.high * 0.45), size * 0.7];
  if (what === 'car') { fx.fire(p.clone().setY(p.y + 0.3)); sound.boom(p); shards.burst('glass', p, out.set(0, 2.5, 0), 40, 0.09, 0xb9cdd0, [1, 0.6, 1], null, 4); shards.burst('chip', p, out, 26, 0.3, 0x24272a, [1, 0.5, 1], null, 5); if (!net.guest) blast(p.clone().setY(p.y + 0.4), 4.6, 230, 2); return; }
  if (what === 'thing') { const wood = o.kind === 'wood' || /table|stall|rack|crate|kiosk|shelf|board|bench|shutter/i.test(o.name), stone = o.kind === 'stone' || o.kind === 'brick', c = wood ? 0x5e4430 : stone ? 0x6f6a60 : 0x7c8488, m = Math.min(1.6, 0.6 + size * o.high * 0.4); p.y += Math.min(0.9, o.high * 0.4); shards.burst(wood ? 'splinter' : stone ? 'brick' : 'chip', p, out, Math.round(20 * m), wood ? 0.42 : 0.3, c, half, null, 2.8); shards.burst('chip', p, out, Math.round(12 * m), 0.2, pickOne([0xa8483a, 0x2f6fa8, 0xd8b23a, 0xcfd2cc]), half, null, 2.6); if (/vend|atm|kiosk|fridge|case|machine|tv|lamp|light|booth/i.test(o.name) || o.kind === 'glass') { shards.burst('glass', p, out, 26, 0.12, 0xcfe0de, half, null, 2); sound.break(p, 'glass'); fx.sparks(p, 14); } sound.break(p, wood ? 'wood' : stone ? 'wall' : 'metal'); fx.dust(p, tpUp, 0.5 * m); if (near < 8) shake = Math.max(shake, 0.15); return; }
  const big = what === 'pillar' ? 2 : Math.max(0.4, o.r); sound.break(p, 'wall'); if (big > 0.8) sound.thud(p); fx.dust(p, n, Math.min(2.4, big * 1.5)); if (what === 'pillar') { for (let i = 0; i < 4; i++) { v1.set(p.x, p.y - 0.7 + i * 0.75, p.z); shards.burst('brick', v1, out, 11, 0.42, i % 2 ? 0x77756a : 0x5c2c1d, [size, 0.3, size], null, 2.6); } shards.burst('lump', p, out, 24, 0.14, 0x8a877c, half, null, 2.4); fx.dust(v1.set(p.x, p.y + 1.4, p.z), tpUp, 2.2); if (!net.guest) for (const z of zs) if (living(z) && Math.abs(z.y - p.y) < 2.5 && Math.hypot(z.x - p.x + n.x, z.z - p.z + n.z) < 1.9) { v2.set(-n.x, 0.2, -n.z); damage(z, 'body', 190, v2.clone(), v1.set(z.x, z.y + 1.2, z.z).clone()); if (living(z)) fell(z, 1.4); } }
  else { shards.burst('brick', p, out, Math.round(9 + 16 * big), 0.1 + 0.2 * big, 0x5c2c1d, [o.r * 0.6, o.r * 0.6, o.r * 0.6], null, 2.2); shards.burst('lump', p, out, Math.round(8 + 14 * big), 0.05 + 0.07 * big, 0x86837a, [o.r * 0.6, o.r * 0.6, o.r * 0.6], null, 2); }
  if (near < 14) shake = Math.max(shake, Math.min(0.7, big * 0.42) * (1 - near / 14));
};
/** The big ones, and what they may do to the rest of the world. `struckAt`: nobody is hit twice by the same blow. */
let struckAt = -9;
const bosses = new Bosses({ scene, model, high, water: WATER, leads: () => !net.guest, send: (m) => { if (net.live && net.leads) net.send(m); }, ground: (x, z, y) => world.ground(x, z, y), over: (x, z, y) => world.space.over(x, z, y), collide: (p, r) => world.collide(p, r),
  look: (o, d, far) => { const q = new THREE.Ray(o, d), l = world.space.trace(q, far); return { d: l, n: world.space.hitNormal.clone(), wall: world.space.hitWall }; }, me: { pos: P.pos, vel: P.vel, get air() { return P.air; }, get dead() { return P.dead > 0; } },
  harm: (test, dmg, from, how) => {
    let any = false; dmg *= net.live && crowd() > 1 ? 0.9 : 0.62; const away = (p: THREE.Vector3) => { const x = p.x - from.x, z = p.z - from.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    if (!P.dead) { const k = test(P.pos, P.air); if (k > 0) { any = true; if (time - struckAt > 0.4) { struckAt = time; const [ux, uz] = away(P.pos), t = how.throws ?? 0; P.hits.unshift({ a: Math.atan2(-ux, uz), t: time }); P.hits.length = Math.min(3, P.hits.length); hero.flinch(P.yaw, Math.atan2(-ux, -uz), 1.8); hurt(dmg * k); P.vel.x += ux * t; P.vel.z += uz * t; if (how.up) { P.pos.y += 0.08; P.vy = Math.max(P.vy, how.up * (0.5 + 0.5 * k)); } shake = Math.max(shake, 0.5 + 0.4 * k); if (dmg * k > 14) view.dipBy(0.9); } } }
    if (!net.guest) for (const b of squad) { if (b.down > 0) continue; const k = test(b.pos, Math.random() < 0.5); if (k <= 0) continue; const T = foes().find((f) => f.id === b.id); if (T) { const [ux, uz] = away(b.pos); bitten.delete(T); bite(T, dmg * k * 0.55, ux, uz, true); } } return any; },
  shake: (k) => { shake = Math.max(shake, k); }, smash: (p, r, dmg) => { const q = p.clone(); wrecked(wreck.blast(q, r, dmg)); const l = breach.blast(q, r, 5); if (net.live) for (const [k, c] of l) net.send({ t: 'breach', k, c }); }, hole: (w, p, n) => { const l = breach.blast(p, 1.4, 6); if (net.live) for (const [k, c] of l) net.send({ t: 'breach', k, c }); const b = wreck.strike(w as Wall, p, n, 6000), ok = !!b && wreck.apply(b); if (ok && net.live) net.send({ t: 'smash', l: [b] }); return ok || l.length > 0; },
  jolt: (p, r, power) => { loose.blast(p, r, power); gibs.shove(p, r, power); bodies.shove(p, r * 0.6, power * 0.7); shards.shove(p, r, power * 0.7); }, topple: (p, r) => { if (net.guest) return; for (const z of zs) { if (!living(z) || z.elite || z.kind === 'hunter' || Math.abs(z.y - p.y) > 1.6) continue; const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz); if (d > r) continue; const k = 6 * (1 - d / r) + 2; shoved(z, (dx / (d || 1)) * k, 3, (dz / (d || 1)) * k, 'body'); fell(z, 1 + Math.random()); } },
  fx, bits: (kind, p, v, n, size, color, half = [0.1, 0.1, 0.1], wild = 2) => shards.burst(kind, p, v, n, size, color, half, null, wild), get sound() { return sound; } } as ConstructorParameters<typeof Bosses>[0]);
/** Do what was done to the city here, and tell the others. */
function wrecked(l: (Blow | null)[]) { const did = l.filter((b): b is Blow => !!b && wreck.apply(b)); if (did.length && net.live) net.send({ t: 'smash', l: did }); }
/** Harm to whatever a ray ended on, and to the light things it passed. */
function ruinAt(from: THREE.Vector3, d: THREE.Vector3, dist: number, wall: Wall | null, at: THREE.Vector3, n: THREE.Vector3, dmg: number, wide = 0) { const q = world.dress?.poke(from, d, dist, dmg, wide); if (q) { shards.burst('chip', q.p, d.clone().multiplyScalar(1.5).setY(0.8), q.gone ? 16 : 3, q.gone ? 0.2 : 0.07, pickOne([0x8a8f90, 0x5e4a34, 0xa8483a]), [q.size * 0.5, 0.15, q.size * 0.5], null, 2); if (q.gone) sound.break(q.p, 'wood'); } if (wall) { const b = wreck.strike(wall, at, n, dmg); if (b) rank.now.smashed++; wrecked([b]); } }
breach.rooms.forEach((r, i) => { (([['gun_lmg', 'ammo_special', 'medkit'], ['gun_launcher', 'medkit', 'frag'], ['gun_sniper', 'ammo_rifle', 'medkit'], ['gun_arc', 'ammo_special', 'frag'], ['gun_flamer', 'medkit', 'molotov'], ['gun_double', 'ammo_shell', 'medkit']] as Loot[][])[i % 6]).forEach((k, j) => arsenal.drop(k, r.x + (j - 1) * 0.42, r.y, r.z + (j % 2) * 0.4, j * 1.3)); });
const gibs = new Gibs(scene, model, high); gibs.ground = (x, z, y) => world.ground(x, z, y); gibs.push = (p, r) => world.collide(p, r); let lensRed = 0;
gibs.onLand = (p, wet, v, big) => { if (wet) { fx.splash(p, big ? 5 : 1); if (big) sound.splash(p, 0.2); } else if (big || Math.random() < 0.3) sound.slap(p, Math.min(1, v * (big ? 0.2 : 0.09))); };
gibs.onDrip = (p, v) => fx.jetBlood(p, v.multiplyScalar(0.12), 1, 1); gibs.onMark = (p, w) => gore.fresh(pickOne(w > 0.28 ? POOL : SPRAY), v1.copy(p).setY(world.ground(p.x, p.z, p.y + 0.2)), tpUp, w, Math.random() * 6.28, w > 0.28);
/** Hearts that have not noticed yet: what is left of a limb pumps for a few seconds. */
const spurts: { z: Z; l: number; t: number; n: number; m: number }[] = []; const gibM = new THREE.Matrix4(), gibP = new THREE.Vector3(), gibD = new THREE.Vector3();
/** Blood on the glass when it happens in one's face. */
const inFace = (p: THREE.Vector3, k: number) => { const d = p.distanceTo(P.pos) - 1; if (d < 3.4 && !P.dead) lensRed = Math.min(1, lensRed + k * (1 - Math.max(0, d) / 3.4)); };
/** A limb comes off and goes flying; `v` is how it is thrown. */
function lose(z: Z, l: LimbName, v: THREE.Vector3, quiet = false) { if (z.kind === 'imp' || z.kind === 'siren') return;
  const i = LIMBS.indexOf(l), bit = LIMB[l]; if (z.mask & bit) return; if (z.far < 45) { gibs.sever(z, l, v); model.boneAt(model.cutBone[i], z.row, gibM).premultiply(z.m); gibP.copy(model.cuts[i]).applyMatrix4(gibM); gibD.copy(model.limbDir[i]).transformDirection(gibM); fx.blood(gibP, gibD, 12); gibs.burst(gibP, v.clone().multiplyScalar(0.5), 2, 0.7, 1.2, [0, 1]); if (spurts.length < 14) spurts.push({ z, l: i, t: 0, n: 0, m: 0.15 }); if (!quiet) sound.rip(gibP); inFace(gibP, 0.35); } z.mask |= bit; z.blood = 1;
}
/** The whole body gives way. 1: arms, legs and head are torn off a trunk; 2: only pieces are left. */
function rend(z: Z, how: number, dir: THREE.Vector3) {
  if (z.mask & GONE || z.kind === 'imp' || z.kind === 'siren') return; const p = model.joint('body', z.row, z.m, new THREE.Vector3(), z.skin), big = z.scale * z.girth; if (z.far < 60) { for (const l of LIMBS) if (!(z.mask & LIMB[l])) { gibD.set((Math.random() - 0.5) * 5, 0.9 + Math.random() * 2.4, (Math.random() - 0.5) * 5).addScaledVector(dir, 2.6); if (how > 1 || l === 'head' || Math.random() < 0.75) lose(z, l, gibD.clone(), true); }
    p.y += 0.2; fx.rend(p, dir, how > 1 ? 1.5 : 1); gibs.burst(p, dir.clone().multiplyScalar(2.6).setY(1.6), how > 1 ? 30 : 13, big, how > 1 ? 4 : 2.8, how > 1 ? [0, 0, 0, 1, 1, 2, 2, 3] : [0, 0, 1, 1, 2]); if (how > 1) gibs.burst(p, dir, 2, big, 1.6, [3]); sound.rip(p, 1); sound.pop(p); inFace(p, how > 1 ? 1 : 0.6);
    const g = world.ground(p.x, p.z, p.y); if (g > WATER) { gore.fresh(pickOne(POOL), v1.set(p.x, g, p.z), tpUp, how > 1 ? 2.6 : 1.8, Math.random() * 6, true); for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; gore.fresh(JET, v1.set(p.x + Math.cos(a) * 0.9, g, p.z + Math.sin(a) * 0.9), tpUp, 1.2 + Math.random(), -a); } }
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28; ray.origin.copy(p); ray.direction.set(Math.cos(a), (Math.random() - 0.4) * 0.7, Math.sin(a)).normalize(); const d = world.trace(ray, 3.2); if (d < 3.1 && world.hitKind !== 'water') { const n = world.hitNormal; gore.fresh(n.y > 0.6 ? JET : pickOne(WALL), ray.at(d, v2), n, 0.8 + Math.random() * 1.2); } } }
  z.mask |= how > 1 ? GONE | CORE | 31 : CORE; if (how > 1) z.mask |= 31; z.wake = 0; z.fuse = 0; z.blood = 1;
}
function stepGibs(dt: number) {
  lensRed = Math.max(0, lensRed - dt * 0.2); gibs.step(dt, treads); for (let i = spurts.length - 1; i >= 0; i--) { const s = spurts[i], z = s.z; s.t += dt; if (s.t > (living(z) ? 4.5 : 2.6) || z.mask & GONE || z.far > 30) { spurts.splice(i, 1); continue; }
    model.boneAt(model.cutBone[s.l], z.row, gibM).premultiply(z.m); gibP.copy(model.cuts[s.l]).applyMatrix4(gibM); gibD.copy(model.limbDir[s.l]).transformDirection(gibM); const beat = Math.max(0, Math.sin(s.t * 9.5)) ** 2 * Math.exp(-s.t * 0.55); s.n += dt * (8 + 150 * beat) * (high ? 1 : 0.5); while (s.n > 1) { s.n--; fx.jetBlood(gibP, gibD, 0.6 + 2.9 * beat, 1); }
    if ((s.m -= dt) < 0) { s.m = 0.28; const x = gibP.x + gibD.x * beat, zz = gibP.z + gibD.z * beat, g = world.ground(x, zz, gibP.y); if (g > WATER) gore.fresh(pickOne(SPRAY), v1.set(x, g, zz), tpUp, 0.25 + Math.random() * 0.4, Math.random() * 6.28); } }
}
const wetAt = (z: Z) => z.y < WATER && world.wet(z.x, z.z);

/** What makes each type different: health, core health, speed range, clip, scale. */
const TYPE: Record<Kind, { hp: number; core: number; v: [number, number]; clip: Clip; size: number; bite: number; pay: number }> = {
  drowned: { hp: 100, core: 45, v: [0.75, 1.4], clip: 'walk', size: 1, bite: 9, pay: 50 }, runner: { hp: 70, core: 40, v: [3.2, 4], clip: 'run', size: 0.98, bite: 8, pay: 70 }, swimmer: { hp: 95, core: 55, v: [3, 3.5], clip: 'run', size: 0.99, bite: 12, pay: 110 },
  climber: { hp: 80, core: 50, v: [3.1, 3.8], clip: 'crawl', size: 1, bite: 10, pay: 110 }, bloater: { hp: 330, core: 120, v: [0.75, 0.95], clip: 'walk', size: 1.1, bite: 16, pay: 160 }, mimic: { hp: 130, core: 55, v: [4.2, 4.6], clip: 'run', size: 0.95, bite: 14, pay: 180 }, hunter: { hp: 1100, core: 1e9, v: [2.1, 2.1], clip: 'walk', size: 1.42, bite: 27, pay: 2000 },
  // Springs from ten metres off; stands crying until you come, and then she is something else; keeps away and spits; small, quick and never alone; armoured in front; runs you down and through the wall behind you.
  leaper: { hp: 85, core: 50, v: [2.7, 3.3], clip: 'run', size: 1.02, bite: 10, pay: 120 }, siren: { hp: 1150, core: 60, v: [1, 1.2], clip: 'walk', size: 1, bite: 12, pay: 600 }, spitter: { hp: 125, core: 60, v: [1.1, 1.5], clip: 'walk', size: 1.02, bite: 9, pay: 140 },
  imp: { hp: 42, core: 1e9, v: [4.1, 4.9], clip: 'run', size: 0.69, bite: 5, pay: 60 }, riot: { hp: 150, core: 90, v: [1, 1.35], clip: 'walk', size: 1.05, bite: 14, pay: 160 }, charger: { hp: 430, core: 170, v: [1.2, 1.5], clip: 'walk', size: 1.24, bite: 17, pay: 260 },
  ...(Object.fromEntries(BIGS.map((k) => [k, { hp: LOOKS[k].hp, core: 1e9, v: [LOOKS[k].v[0], LOOKS[k].v[0]], clip: 'walk', size: LOOKS[k].size, bite: LOOKS[k].bite, pay: 1500 }])) as Record<Big, { hp: number; core: number; v: [number, number]; clip: Clip; size: number; bite: number; pay: number }>),
};
/** Each person keeps one way of walking: the old man shuffles, others limp, drag a leg or sway. */
const pickOne = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const gaitFor = (s: Skin): Clip => isBig(s) ? (LOOKS[s].walk as Clip) : s === 'grandpa' ? pickOne<Clip>(['w_old', 'w_old', 'w_limp']) : s === 'aunt' ? pickOne<Clip>(['w_zombie', 'w_dragR', 'w_old']) : s === 'student' ? pickOne<Clip>(['w_drunk', 'w_zombie', 'w_limpR']) : s === 'office' ? pickOne<Clip>(['w_zombie', 'w_dragL', 'w_drunk']) : s === 'runner' || s === 'swimmer' || s === 'mimic' ? pickOne<Clip>(['r_drunk', 'p_run', 'r_drunk']) : s === 'leaper' || s === 'imp' ? pickOne<Clip>(['p_run', 'r_drunk']) : s === 'siren' ? 'w_old' : s === 'spitter' ? 'w_drunk' : s === 'riot' ? 'w_zombie' : s === 'charger' ? 'w_dragR' : s === 'bloater' || s === 'tourist' ? 'w_drunk' : s === 'worker' ? pickOne<Clip>(['w_limp', 'w_dragL']) : s === 'athlete' ? pickOne<Clip>(['w_zombie', 'w_limpR']) : s === 'guard' ? pickOne<Clip>(['w_zombie', 'w_old']) : s === 'hunter' ? 'w_zombie' : pickOne<Clip>(['w_zombie', 'w_dragL', 'w_limp', 'w_dragR']);
/** No two dressed alike: shirt colour, skin tone (and with it hair) are picked per zombie. */
const CLOTH = [[0.55, 0.52, 0.46], [0.1, 0.13, 0.2], [0.32, 0.06, 0.06], [0.08, 0.2, 0.17], [0.42, 0.31, 0.12], [0.2, 0.2, 0.21], [0.12, 0.22, 0.38], [0.44, 0.2, 0.26], [0.3, 0.36, 0.3], [0.05, 0.05, 0.06], [0.5, 0.38, 0.28], [0.2, 0.1, 0.24]];
function dyeFor(s: Skin): number[] { const c = pickOne(CLOTH), k = 0.75 + Math.random() * 0.5, own = Math.random() < (/aunt|student|tourist|athlete|shopper|grandpa/.test(s) ? 0.72 : 0.25) /* flowers, checks and stripes are mostly left as they were woven */ || !CROWD.includes(s), tone = s === 'athlete' ? 0.55 + Math.random() * 0.3 : 0.34 + Math.random() * 0.62; return [c[0] * k, c[1] * k, c[2] * k, own ? -tone : tone]; }
function choose(near: boolean): Kind {
  const r = Math.random(), few = (k: Kind, n: number) => model.has(k) && zs.filter((z) => z.kind === k && living(z)).length < n, late = mode === 'stress' || mission.grade >= 2.5;
  if (mission.grade < 1.3 && mode !== 'stress') if (r > 0.97 && few('spitter', 1)) return 'spitter'; if (r > 0.945 && few('leaper', 1)) return 'leaper'; return r < 0.76 ? 'drowned' : r < 0.95 ? 'runner' : near ? 'drowned' : 'swimmer';
  if (r < 0.05 && few('bloater', late ? 5 : 2)) return 'bloater'; if (r < 0.12 && few('climber', late ? 9 : 4)) return 'climber'; if (r < 0.145 && few('mimic', 2)) return 'mimic'; if (r < 0.19 && !near && few('swimmer', 6)) return 'swimmer'; if (r > 0.975 && few('charger', late ? 2 : 1)) return 'charger'; if (r > 0.955 && few('siren', 2)) return 'siren'; if (r > 0.93 && few('spitter', late ? 4 : 2)) return 'spitter'; if (r > 0.9 && few('riot', late ? 4 : 2)) return 'riot'; if (r > 0.868 && few('leaper', late ? 5 : 3)) return 'leaper'; if (r > 0.845 && few('imp', late ? 9 : 6)) return 'imp'; return r < 0.27 + 0.035 * mission.grade ? 'runner' : 'drowned';
}
function spawn(near = false, kind: Kind = choose(near)): Z | null { if (net.guest) return null; if (kind === 'imp' && !pack3) { pack3 = true; const a = spawn(near, 'imp'); if (a) for (let i = 0; i < 2; i++) { const b = spawn(near, 'imp'); if (b) { v1.set(a.x + (Math.random() - 0.5) * 2, a.y, a.z + (Math.random() - 0.5) * 2); world.collide(v1, 0.3); b.x = v1.x; b.z = v1.z; b.y = world.ground(b.x, b.z, a.y + 0.3); b.state = a.state; } } pack3 = false; return a; } const F = pickOne(foes().filter((q) => !q.dead)) ?? foes()[0]; world.space.use(F.field); const z = spawnNear(F, near, kind); world.space.use(0); return z; }
let pack3 = false; let nextId = 1; const births: Z[] = [];
function spawnNear(F: Foe, near: boolean, kind: Kind): Z | null {
  const i = zs.findIndex((z) => z.state === 'corpse');
  if (zs.length >= MAX - 4) { if (i < 0) return null; zs.splice(i, 1); }
  const way = world.space.spot(near ? 6 : kind === 'hunter' ? 24 : 18, near ? 46 : 62, v1); let at: THREE.Vector3 | null = way && way.clone();
  for (let k = 0; at && k < 14; k++) { // out of sight, or at least far off, and somewhere its kind belongs
    const d = Math.hypot(at.x - F.pos.x, at.z - F.pos.z), wetHere = at.y < WATER, over = world.space.over(at.x, at.z, at.y); let ok = near || d > 34; if (!ok) { ray.origin.set(F.pos.x, F.pos.y + 1.5, F.pos.z); ray.direction.set(at.x - F.pos.x, at.y + 1.2 - F.pos.y - 1.5, at.z - F.pos.z).normalize(); ok = world.trace(ray, d) < d - 1 || (at.x - F.pos.x) * -Math.sin(F.yaw) + (at.z - F.pos.z) * -Math.cos(F.yaw) < 0; }
    if (kind === 'swimmer' && !wetHere || kind === 'climber' && (over > at.y + 9 || over < at.y + 3)) ok = false; if ((kind === 'hunter' && over < at.y + 3) || (isBig(kind) && over < at.y + LOOKS[kind].tall + 0.5)) ok = false; if (ok) break; const q = world.space.spot(near ? 6 : 18, near ? 46 : 62, v1); at = k > 11 && (kind === 'climber' || kind === 'swimmer') ? null : q && q.clone();
  } if (!at) { if (kind === 'climber' || kind === 'swimmer') return spawnNear(F, near, 'drowned'); return null; }
  const x = at.x, z = at.z, base = at.y, wet = base < WATER, t = TYPE[kind], swim = kind === 'swimmer' && wet, r01 = Math.random(), hang = kind === 'climber' ? world.space.over(x, z, base) - 0.42 : 0;
  const folk = CROWD.filter((k) => model.has(k)), skin = kind === 'drowned' ? folk[Math.floor(Math.random() * folk.length)] : kind;
  zs.push({ id: (nextId = nextId % 65000 + 1), by: 0, kind, skin, x, z, y: kind === 'climber' ? hang : base, yaw: Math.random() * 6, state: swim ? 'swim' : kind === 'climber' ? 'wire' : kind === 'mimic' || kind === 'siren' || (!near && mode !== 'stress' && !mission.defending && mission.mode !== 'stand' && mission.grade < 3.6 && (kind === 'drowned' || kind === 'runner') && frenzy <= 0 && Math.random() < 0.42) ? 'lure' : wet ? 'rise' : 'chase', clip: t.clip === 'crawl' ? t.clip : 'i_zombie', t: Math.random() * 3, run: t.v[0] > 2.5, hp: t.hp, core: t.core, limb: { armL: 60, armR: 60, legL: 65, legR: 65 }, mask: 0, speed: t.v[0] + r01 * (t.v[1] - t.v[0]), scale: t.size * (0.93 + Math.random() * 0.14), tint: kind === 'siren' ? 0.62 : 0.7 + Math.random() * 0.5, blood: 0.12 + Math.random() ** 2 * 0.6, glow: 1, hit: false, age: 0, groan: Math.random() * 5, wake: 0, flinch: 0, fuse: 0, gen: 0, row: 0, m: new THREE.Matrix4(), vis: false, far: 99, rag: -1 /* not placed yet */, lost: 0, pose: newPose(), push: [], pushAt: 0, spin: 0, high: (skin === 'aunt' || skin === 'student' || skin === 'shopper' || skin === 'mimic' || skin === 'swimmer' || skin === 'siren' ? 1.24 : skin === 'imp' ? 1.55 : skin === 'charger' ? 0.68 : skin === 'riot' ? 0.86 : skin === 'bloater' ? 0.76 : skin === 'hunter' ? 0.6 : skin === 'grandpa' ? 0.92 : 0.98) * (0.93 + Math.random() * 0.14), gait: gaitFor(skin), dye: dyeFor(skin), girth: kind === 'drowned' ? 0.9 + Math.random() * 0.26 : 0.96 + Math.random() * 0.08, stand: Math.random() < 0.6 ? 'i_zombie' : 'i_drunk' }); const made = zs[zs.length - 1]; if (kind === 'imp') { made.blood = 0; made.dye = [0, 0, 0, -0.62]; made.tint = 1.05; } /* always in the school's own white shirt */ made.hp *= 1 + 0.07 * (crowd() - 1); if (net.live || solo) births.push(made); if (frenzy > 0 && (kind === 'drowned' || kind === 'runner')) rage(made); return made;
}

// ---------- what the night throws in ----------
let frenzy = 0, trance = 0, evT = 38 + Math.random() * 15; let lastEv = ''; const ally = new Ally(scene, world), drop_ = new Drop(scene, world, fx); let dropItem: { gone: boolean } | null = null;
function rage(z: Z) { z.state = z.state === 'wire' ? 'wire' : 'chase'; z.run = true; z.speed = crawling(z) ? 2.9 : 4.3 + Math.random() * 1; z.clip = gaitOf(z); z.glow = 1.7; z.flinch = 0; }
/** What a big one leaves behind. */
function prize(z: Z) { const y = world.ground(z.x, z.z, z.y), l: Loot[] = ['medkit', 'ammo_special', pickOne<Loot>(['gun_lmg', 'gun_launcher', 'gun_flamer', 'gun_arc']), 'ammo_rifle', 'ammo_shell', 'ammo_pistol']; l.forEach((k, i) => { v1.set(z.x + Math.cos(i * 1.05) * 0.9, y, z.z + Math.sin(i * 1.05) * 0.9); world.collide(v1, 0.2); leave(k, v1.x, Math.max(y, WATER), v1.z); }); }
let lastBig: Kind | '' = '';
type Ev = 'frenzy' | 'boss' | 'ally' | 'drop' | 'gold';
/** What the hoarder is worth: enough for a charm there and then. */ const GOLD = 901;
function event(k: Ev, as?: Kind): boolean {
  if (k === 'frenzy') { const l = zs.filter((z) => living(z) && z.kind !== 'hunter' && !z.elite && z.state !== 'wire' && z.state !== 'rise'); if (l.length < 6) return false; trance = 4.6; for (const z of l) { z.state = 'trance'; z.t = Math.random() * 3; } sound.chorus(l.sort((a, b) => a.far - b.far).map((z) => new THREE.Vector3(z.x, z.y + 1.5, z.z)), false); tell(both('They have stopped moving... something is wrong', 'พวกมันหยุดนิ่ง... มีบางอย่างผิดปกติ'), 3.4, 'hum'); darkT = Math.max(darkT, 30); return true; }
  if (k === 'boss') { if (boss) return false; const kind = as ?? pickOne<Kind>((BIGS.filter((q) => q !== lastBig) as Kind[]).filter((q) => model.has(q))); if (!kind || !model.has(kind)) return false; const z = spawn(false, kind); if (!z || z.kind !== kind) return false; z.state = 'chase'; z.clip = gaitOf(z); if (isBig(kind)) { const q = LOOKS[kind]; lastBig = kind; z.elite = { name: kind, max: q.hp * (1 + 0.45 * (crowd() - 1)), t: 5 }; z.hp = z.elite.max; z.scale = q.size; z.girth = 1; z.speed = q.v[0]; z.high = q.high; z.run = true; z.tint = q.tint; z.pose.style = [q.stoop, 0, 0, 0, z.pose.style[4]]; z.blood = 0.35; z.dye = [0, 0, 0, -0.55]; z.cool = 0.8; z.wake = 0; } else if (kind !== 'hunter') { const big = kind === 'bloater'; z.elite = { name: kind, max: (big ? 4200 : 2800) * (1 + 0.45 * (crowd() - 1)), t: 5 }; z.hp = z.elite.max; z.scale = big ? 1.72 : 1.38; z.girth = big ? 1.08 : 1; z.speed = big ? 1.75 : net.live && crowd() > 1 ? 3.5 : 3; z.high = big ? 0.5 : 0.7; z.run = !big; } if (kind === 'hunter') z.hp = TYPE.hunter.hp * (1 + 0.45 * (crowd() - 1)); boss = z; setTimeout(() => speak('boss'), 900); tell(kind === 'hunter' ? both('The Hunter. Only electricity stops it', 'ผู้ล่า ใช้ไฟช็อตเท่านั้น') : both('', ''), 0, 'roar'); sound.roar(v1.set(z.x, z.y + 2, z.z), z.kind); return true; }
  if (k === 'gold') { if (!model.has('runner') || zs.some((z) => z.thief)) return false; const z = spawn(true, 'runner'); if (!z || z.kind !== 'runner') return false; Object.assign(z, { state: 'chase', hp: 210 * (1 + 0.3 * (crowd() - 1)), run: true, speed: 5.1, thief: 26, tint: 1.5, dye: [1.5, 0.95, 0.2, 0.7], blood: 0, high: 1.25, rest: 99 }); lair.at = null; sound.giggle(v1.set(z.x, z.y + 1.5, z.z)); tell(both('A hoarder with gold on its back! Catch it before it gets away', 'ผีหอบทองโผล่มา! รีบล้มก่อนมันหนีไป'), 3.4); return true; }
  if (k === 'ally') { if (ally.on || net.live) return false; const free = IDS.filter((q) => q !== heroId && !squad.some((b) => b.who === q)); if (!free.length) return false; const id = pickOne(free); let at: THREE.Vector3 | null = null; for (let i = 0; i < 40 && !at; i++) { const q = world.space.spot(7, 18, v1); if (q && q.y > WATER && Math.abs(q.y - P.pos.y) < 1.5 && (q.x - P.pos.x) * -Math.sin(P.yaw) + (q.z - P.pos.z) * -Math.cos(P.yaw) < 1) at = q.clone(); } if (!at) return false; talk.caption(ally.come(id, stage.cast[id], guns[2], at, 85), 3.6); void talk.ready(id).then(() => talk.cue(id, 'ally', { at: ally.pos, only: 0 })); sound.chime(); return true; }
  if (drop_.state !== 'none') return false; let at: THREE.Vector3 | null = null, sky = false; for (let i = 0; i < 80 && !sky; i++) { const q = world.space.spot(5, 26, v1); if (!q || q.y < WATER || !world.space.reachable(q.x, q.z, q.y)) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => Math.abs(world.space.surface(q.x + a, q.z + b, q.y + 0.1) - q.y) > 0.1)) continue; /* level floor only */ const open = world.space.over(q.x, q.z, q.y) > 1e8 && !(Math.abs(q.x) < 86 && q.z > -13 && q.z < 14 && q.y > 5) /* the station roof is not a floor, but it is there */; if (open || !at) { at = q.clone(); sky = open; } } if (!at) return false; const id = pickOne<GunId>(['minigun', 'saw', 'minigun', 'saw', 'launcher']); drop_.start(guns.find((g) => g.id === id)!, at.x, at.y, at.z, sky); sound.chopper(); if (net.live) net.send({ t: 'wdrop', gun: id, x: at.x, y: at.y, z: at.z, sky }); say(sky ? both('A weapon drop! Follow the red smoke', 'มีคนทิ้งอาวุธลงมา! ตามควันแดงไป') : both('The ceiling gave way. Something fell through!', 'เพดานถล่ม มีของหล่นลงมา!'), 3.4); return true;
}
// ---------- the one under the lamp ----------
/** Everything stops. The dead are gone, the city is black, and far in front one lamp still burns over somebody standing with their back to you. Come close, and it goes out. */
const lone = { phase: '' as '' | 'hush' | 'lit' | 'black' | 'after', t: 0, next: 62 + Math.random() * 30, p: new THREE.Vector3(), z: null as Z | null, hp: 0, sob: 0, lamp: null as (typeof world.lamps)[number] | null, k: 0, /** what is left of your own torch */ torch: 1, gift: null as Z | null, said: false };
const cone = (() => { const g = new THREE.CylinderGeometry(0.16, 1.75, 1, 40, 1, true).translate(0, 0.5, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n, w; varying float h; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; h = position.y; n = normalize(mat3(modelMatrix) * vec3(position.x, 0., position.z)); gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: 'varying vec3 n, w; varying float h; uniform float k, t; float r(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(r(i), r(i + vec3(1,0,0)), f.x), mix(r(i + vec3(0,1,0)), r(i + vec3(1,1,0)), f.x), f.y), mix(mix(r(i + vec3(0,0,1)), r(i + vec3(1,0,1)), f.x), mix(r(i + vec3(0,1,1)), r(i + vec3(1,1,1)), f.x), f.y), f.z); } void main(){ vec3 v = normalize(cameraPosition - w); float e = abs(dot(n, normalize(vec3(v.x, 0., v.z)))); float d = pow(e, 2.6) * mix(.35, 1., h * h) * smoothstep(0., .06, h) * (.62 + .5 * ns(w * vec3(1.6, 1.1, 1.6) + vec3(0., -t * .16, t * .05))); gl_FragColor = vec4(vec3(1., .9, .72) * d * k, 1.); }' }), o = new THREE.Group(), c = new THREE.Mesh(g, m), pool = new THREE.Mesh(new THREE.CircleGeometry(2.5, 48).rotateX(-Math.PI / 2).translate(0, 0.012, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: m.uniforms.k }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float r = length(u); gl_FragColor = vec4(vec3(1., .88, .68) * smoothstep(.98, .5, r) * .34 * k, 1.); }', polygonOffset: true, polygonOffsetFactor: -2 })); o.add(c, pool); c.frustumCulled = pool.frustumCulled = false; o.userData.mat = m; o.userData.cone = c; scene.add(o); return o; })();
/** Begin it at a place in sight, or say that there is none. */
function startLone(force = false) {
  if (lone.phase || net.guest || (!force && (boss || mission.defending || trance > 0 || frenzy > 0 || dark > 0 || P.dead || mission.rest < 45))) return false; let at: THREE.Vector3 | null = null;
  for (let i = 0; i < 140 && !at; i++) { const q = world.space.spot(9, 24, v1); if (!q) break; const dx = q.x - P.pos.x, dz = q.z - P.pos.z, d = Math.hypot(dx, dz); if (Math.abs(q.y - P.pos.y) > 0.7 || d < 9 || (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / d < (i < 80 ? 0.55 : -0.2) || world.space.over(q.x, q.z, q.y) < q.y + 2.7 || !roomyWet(q)) continue; let open = true; for (const [h, s] of [[0.35, 0], [1.6, 0], [1, 0.8], [1, -0.8]]) { ray.origin.set(P.pos.x, P.pos.y + 1.5, P.pos.z); ray.direction.set(dx - (dz / d) * s, q.y + h - P.pos.y - 1.5, dz + (dx / d) * s); const l = ray.direction.length(); ray.direction.divideScalar(l); if (world.trace(ray, l) < l - 0.35) { open = false; break; } } if (!open) continue; at = q.clone(); }
  if (!at) return false; phaseLone('hush', at); if (net.live) net.send({ t: 'wlone', ph: 'hush', p: at.toArray() }); return true;
}
const roomyWet = (q: THREE.Vector3) => { const p = q.clone(); world.collide(p, 1.35); return p.distanceTo(q) < 0.05; };
function phaseLone(ph: typeof lone.phase, at?: THREE.Vector3) {
  lone.phase = ph; lone.t = 0; if (at) lone.p.copy(at); if (ph === 'hush') { ghost.on = false; dark = 0; sound.powerDown(); lone.k = 0; lone.said = false; } if (ph === 'lit') { const p = lone.p, up = Math.min(world.space.over(p.x, p.z, p.y) - 0.15, p.y + 4.6), y = Math.max(world.ground(p.x, p.z, p.y), WATER); cone.position.set(p.x, y, p.z); cone.userData.cone.scale.set(1, up - y, 1); { const dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz) || 1; v1.set((dx / d) * 0.95, 0, (dz / d) * 0.95); } /* a little behind it: what you see is a shape, not a face */ lone.lamp = { x: p.x + v1.x, y: up - 0.25, z: p.z + v1.z, c: 0xffe2b4, k: 0.1, r: 11, bad: 2 }; world.lamps.push(lone.lamp); sound.relay(p); }
  if (ph === 'black') { sound.powerDown(); sound.breath(v1.set(P.pos.x + Math.sin(P.yaw) * 1.4, P.pos.y + 1.5, P.pos.z + Math.cos(P.yaw) * 1.4)); sound.heart(3.4); } if (ph === 'after') { if (lone.lamp) { const i = world.lamps.indexOf(lone.lamp); if (i >= 0) world.lamps.splice(i, 1); lone.lamp = null; } sound.powerUp(); } if (ph === '') { lone.next = 105 + Math.random() * 50; lone.torch = 1; }
}
function stepLone(dt: number) {
  const go = (ph: typeof lone.phase) => { phaseLone(ph); if (net.live && net.leads) net.send({ t: 'wlone', ph, p: lone.p.toArray() }); }; const L0 = !net.guest; cone.visible = lone.k > 0.01; const u = (cone.userData.mat as THREE.ShaderMaterial).uniforms; u.k.value = lone.k * 0.13; u.t.value = time; if (lone.lamp) lone.lamp.k = 0.1 + 14 * lone.k;
  const T = lone.phase === 'hush' ? 0.05 : lone.phase === 'lit' ? 0.3 : lone.phase === 'black' ? 0.015 : 1; lone.torch += (T - lone.torch) * Math.min(1, dt * (lone.phase === 'after' ? 1.7 : 2.6)); world.gloom += ((lone.phase && lone.phase !== 'after' ? 1 : 0) - world.gloom) * Math.min(1, dt * 1.8);
  if (!lone.phase) { if (L0 && running && !won && !quiet && mode !== 'stress' && (lone.next -= dt) < 0 && !startLone()) lone.next = 5; return; } lone.t += dt; const t = lone.t;
  if (P.dead && lone.phase !== 'after' && L0 && !net.live) { if (lone.z) { zs.splice(zs.indexOf(lone.z), 1); lone.z = null; } lone.k = 0; go('after'); return; }
  if (lone.phase === 'hush') { if (L0 && t > 1.5) for (let i = zs.length - 1; i >= 0; i--) if (!zs[i].elite && zs[i].kind !== 'hunter') { burning.delete(zs[i]); zs.splice(i, 1); } if (L0 && t > 3.2) { const z = (model.has('siren') ? spawn(true, 'siren') : null) ?? spawn(true, 'drowned'); if (!z) { if (t > 6) go('after'); return; } zs.splice(0, zs.length, ...zs.filter((q) => q === z || q.elite)); Object.assign(z, { x: lone.p.x, z: lone.p.z, y: world.ground(lone.p.x, lone.p.z, lone.p.y), state: 'posed', t: 0, age: 0, rag: 0, glow: 0.35, yaw: Math.atan2(lone.p.x - P.pos.x, lone.p.z - P.pos.z) + 0.25 }); lone.z = z; lone.hp = z.hp; go('lit'); } }
  else if (lone.phase === 'lit') { lone.k += (1 - lone.k) * Math.min(1, dt * 1.5); if ((lone.sob -= dt) < 0) { lone.sob = 4.8 + Math.random() * 1.6; sound.sob(v1.copy(lone.p).setY(lone.p.y + 1.4)); } if (L0) { const z = lone.z, near = Math.min(...foes().filter((f) => !f.dead && !squad.some((b) => b.id === f.id)).map((f) => Math.hypot(f.pos.x - lone.p.x, f.pos.z - lone.p.z))); if (!z || !zs.includes(z) || z.hp < lone.hp || (near < 4.4 && t > 1) || t > 30) go('black'); } }
  else if (lone.phase === 'black') { lone.k = Math.max(0, lone.k - dt * 2.2); if (L0 && t > 0.7 && lone.z) { const i = zs.indexOf(lone.z); if (i >= 0) zs.splice(i, 1); lone.z = null; } if (!lone.said && t > 1.7) { lone.said = true; talk.cue('lure_whisper', 'call', { at: v1.set(P.pos.x - Math.sin(P.yaw) * 0.7, P.pos.y + 1.55, P.pos.z - Math.cos(P.yaw) * 0.7).clone(), key: 'lone', force: true }); } if (L0 && t > 3.3) { pounce(); go('after'); } }
  else if (t > 3.5) phaseLone('');
}
/** She is where you were not looking for her: right there. And she is no longer alone. */
function pounce() {
  const F = foes().filter((f) => !f.dead && !squad.some((b) => b.id === f.id)), T = F.sort((a, b) => a.pos.distanceTo(lone.p) - b.pos.distanceTo(lone.p))[0] ?? self, a = T.yaw, z = spawn(true, 'siren'); if (z) { v1.set(T.pos.x - Math.sin(a) * 2.5, T.pos.y, T.pos.z - Math.cos(a) * 2.5); world.collide(v1, 0.35); Object.assign(z, { x: v1.x, z: v1.z, y: world.ground(v1.x, v1.z, T.pos.y + 0.2), state: 'chase', run: true, speed: 3, hp: VEIL() * 0.75, third: 3, glow: 1.3, rag: 0, age: 0, rest: 2.4, t: 0, yaw: a, flinch: 0.55 }); z.clip = 'claw'; lone.gift = z; sound.shriek(v1.setY(v1.y + 1.5)); sound.chorus([v1.clone()], true); }
  for (let i = 0, n = Math.round(5 + 2 * crowd()); i < n; i++) { const q = spawn(true, i % 4 === 3 ? 'runner' : 'drowned'); if (q) rage(q); } shake = Math.max(shake, 0.7); setTimeout(() => speak('run'), 700);
}
function stepEvents(dt: number) {
  if (net.guest) { trance = zs.some((z) => z.state === 'trance') ? 1 : 0; } else if (trance > 0) { trance -= dt; if (Math.random() < dt * 9) shake = Math.max(shake, 0.12); if (trance <= 0) { const l = zs.filter((z) => z.state === 'trance'); sound.chorus(l.sort((a, b) => a.far - b.far).map((z) => new THREE.Vector3(z.x, z.y + 1.5, z.z)), true); for (const z of zs) if ((living(z) && z.kind !== 'hunter' && !z.elite && z.state !== 'wire') || z.state === 'trance') rage(z); frenzy = 22; shake = Math.max(shake, 0.6); setTimeout(() => speak('run'), 350); tell(both('They have gone mad. Run!', 'มันคลั่งแล้ว วิ่ง!'), 2.4, 'scream'); } }
  frenzy = Math.max(0, frenzy - dt);
  if (drop_.step(dt, time)) { const p = drop_.at, y = Math.max(world.ground(p.x, p.z, p.y), WATER); dropItem = arsenal.drop(`gun_${drop_.kind}`, p.x, y, p.z, 0.6); for (const [i, k] of (['medkit', 'ammo_rifle', 'ammo_pistol', 'ammo_shell'] as Loot[]).entries()) { v1.set(p.x + Math.cos(i * 1.57) * 0.8, y, p.z + Math.sin(i * 1.57) * 0.8); world.collide(v1, 0.2); arsenal.drop(k, v1.x, y, v1.z); } sound.bodyfall(p, y <= WATER, 5); sound.clang(p); shake = Math.max(shake, 0.25); for (let i = 0; i < 12; i++) fx.particle(v1.copy(p).setY(y + 0.1), (Math.random() - 0.5) * 4, 0.5, (Math.random() - 0.5) * 4, 0.24, 0.23, 0.22, 0.4, 0.4, 1.2, 0, 1, 2.5, 2.5); }
  if (drop_.state === 'down' && dropItem?.gone) { drop_.end(); dropItem = null; }
  if (ally.on) { const l: (Z & Prey)[] = zs.filter((z) => living(z) && z.state !== 'lure' && z.state !== 'trance' && z.state !== 'wire'), line = ally.step(dt, P.pos, l, (a, b) => { ray.origin.set(a.x, a.y + 1.45, a.z); ray.direction.set(b.x - a.x, b.y + 1.1 - a.y - 1.45, b.z - a.z); const d = ray.direction.length(); ray.direction.divideScalar(d); return world.trace(ray, d) > d - 0.4; }, (from, to) => { const z = to as Z, at = model.joint(Math.random() < 0.25 ? 'head' : 'body', z.row, z.m, new THREE.Vector3(), z.skin), dir = at.clone().sub(from).normalize(); fx.muzzle(from, dir, 0.7); fx.sparks(from, 1); fx.tracer(from, [at.clone()]); sound.shotAt(from); if (Math.random() < 0.72) { force = 3; damage(z, Math.random() < 0.2 ? 'head' : 'body', 30, dir, at); force = null; if (!living(z)) ally.kills++; } }, camera.position.distanceTo(ally.pos) < 40 && v1.copy(ally.pos).sub(camera.position).dot(fwd) > 0); if (line) { talk.caption(line, 2.8); talk.cue(ally.id, 'ally', { at: ally.pos, only: ally.said }); if (ally.leaving) arsenal.drop('medkit', ally.pos.x, ally.pos.y, ally.pos.z); } }
  if (mode === 'stress' || won || (P.dead && !net.live) || quiet || net.guest) return; if (!mission.defending && trance <= 0) evT -= dt; if (evT > 0) return;
  const l = (['frenzy', 'drop', 'ally', 'boss', 'gold', 'gold', 'drop', 'frenzy'] as Ev[]).filter((e) => e !== lastEv && !(e === 'boss' && (mission.mode === 'hunt' || mission.grade < 1.6)) && !(e === 'frenzy' && mission.mode === 'hunt')); for (let i = 0; i < 4; i++) { const e = pickOne(l); if (event(e)) { lastEv = e; evT = (42 + Math.random() * 30) / (1 + 0.28 * (crowd() - 1)); if (e === 'boss' && crowd() > 4) { const b = boss; boss = null; event('boss'); boss = b; } return; } } evT = 6;
}
/** Which piece of music fits what is going on. */
let heat3 = 0; /** How much the picture closes in: when the lights go, when it is too quiet, when blood runs low, and most of all under the one lamp. */
let dread = 0; function fear(dt: number) { let near = 0; for (const z of zs) if (z.far < 14 && living(z) && z.state !== 'lure') near++; const to = !started ? 0 : ending ? (ending.sum.won ? 0 : 0.42) : lone.phase === 'black' ? 1 : lone.phase && lone.phase !== 'after' ? 0.8 : Math.max(dark > 0 ? 0.75 : 0, P.hp < 40 ? 0.6 * (1 - P.hp / 40) + 0.2 : 0, boss && living(boss) && boss.far < 18 ? 0.45 : 0, near ? 0.08 : 0.22); return (dread += (to - dread) * Math.min(1, dt * 0.9)); }
function mood(dt: number) { let near = 0; for (const z of zs) if ((z.state === 'chase' || z.state === 'attack') && z.far < 24) near++; if (running) talk.ghost(near < 3 && !mission.defending && trance <= 0 && frenzy <= 0 && !P.dead, () => new THREE.Vector3(P.pos.x + Math.sin(P.yaw + 0.7) * 2.2, P.pos.y + 1.6, P.pos.z + Math.cos(P.yaw + 0.7) * 2.2)); const hot = mission.defending || frenzy > 0 || trance > 0 || near >= 12 || (mode === 'stress'); heat3 = hot ? Math.max(heat3, 7) : heat3 - dt; sound.music(!running || (lone.phase && lone.phase !== 'after') ? 'off' : boss && living(boss) && boss.far < 60 ? 'boss' : heat3 > 0 ? 'fight' : near >= 3 || P.hp < 35 || (mission.rest < 60 && mission.mode !== 'escape') ? 'tense' : 'calm'); }
const quiet = params.has('auto') && !params.has('events');

/** The leader only reports who fell to whom; the server decides what it is worth and keeps the ranking. */
function claim(z: Z, how: { head?: boolean; kneel?: boolean } = {}) { if (net.guest || (!net.live && !solo)) return; if (births.length) hello(); if (net.live && !shotSeen) tellShot(); const by = z.by || net.me; if (squad.some((b) => b.id === by) && !z.elite && z.kind !== 'hunter') return; /* what a bot does is not your score */ const share = z.hurt ? [...z.hurt] : undefined; if (z.hurt && !how.kneel) z.hurt = undefined; if (!net.live) solo!.hear(ME, false, { t: 'shot' }); post({ t: 'wkill', id: z.id, by: net.live ? by : ME, share: net.live ? share : undefined, ...how }); }
/** Whoever is being counted just now, for the charms that care where it fell. */ let dead3: Z | null = null;
function award(base: number, by = 0) { { const b = by ? squad.find((q) => q.id === by) : undefined; if (b) { b.kills++; if (b.kills % 14 === 0) talk.cue(b.who, 'spree', { at: b.pos }); return; } } if (net.live && by && by !== net.me) { if (net.leads) net.send({ t: 'wpay', to: by, n: base, z: dead3?.id ?? 0 }); return; } reap(base, dead3); combo++; comboT = 3.2; if (combo % 9 === 6) speak('spree'); bestCombo = Math.max(bestCombo, combo); kills++; money += Math.round(base * (1 + Math.min(combo, 50) * 0.05) * (perk().pay ?? 1)); }
function kill(z: Z, base = TYPE[z.kind].pay) {
  if (!living(z) || net.guest) return; if (z.kind === 'hunter') return wound(z); if (z.thief) { z.thief = 0; base = GOLD; const y = Math.max(world.ground(z.x, z.z, z.y), WATER); for (const [k, a] of [['medkit', 0], ['ammo_special', 1.6], ['ammo_rifle', 3.1], ['frag', 4.7]] as [Loot, number][]) { v1.set(z.x + Math.cos(a) * 0.8, y, z.z + Math.sin(a) * 0.8); world.collide(v1, 0.2); leave(k, v1.x, y, v1.z); } sound.chime(); tell(both('The hoarder dropped everything', 'ผีหอบทองทำของตกหมดแล้ว'), 2.4); } claim(z, { head: base > TYPE[z.kind].pay }); if (z.elite) { base = 1500; awe = 1.1; rank.now.bosses++; setTimeout(() => speak('win'), 700); tell({ en: `${BOSS[z.elite.name].en} is down!`, th: `ล้ม${BOSS[z.elite.name].th}ได้แล้ว!` }, 3); sound.boom(v1.set(z.x, z.y + 1, z.z)); prize(z); if (boss === z) boss = null; mission.bosses++; huntT = 5; z.elite = undefined; z.act = undefined; } const bit = coreBit(z.skin);
  z.state = 'dying'; z.clip = 'shot'; z.t = 0.75; z.age = 0; z.hp = 0; z.glow = z.mask & bit ? 0 : 0.8;
  if (weeper(z)) { z.rip = 0; z.wake = 0; z.t = 0.4; sound.fade(v1.set(z.x, z.y + 1.3, z.z)); fx.murk(v1, 30); dead3 = z; award(base, z.by); dead3 = null; burning.delete(z); spoils(z); return; } if (Math.random() < 0.55) sound.cry(v1.set(z.x, 1.2, z.z), 'death', z.high); if (z.kind !== 'imp') collapse(z); else { z.state = 'corpse'; z.age = 0; } z.wake = !(z.mask & bit) && !(z.mask & 16) && z.kind !== 'bloater' && !isBig(z.kind) && Math.random() < 0.28 ? 6 + Math.random() * 6 : 0; dead3 = z; award(base, z.by); dead3 = null; burning.delete(z); spoils(z); if (z.kind === 'bloater') z.rip = 2; if (z.kind === 'imp') { z.rip = 0; z.wake = 0; fx.murk(v1.set(z.x, z.y + 0.7, z.z), 40); } if (z.rip) rend(z, z.rip, ripDir); if (z.kind === 'bloater') gas(z); if (z.kind === 'spitter') { const p = new THREE.Vector3(z.x, world.ground(z.x, z.z, z.y), z.z); puddle(p, 1.3); if (net.live) net.send({ t: 'wacid', p: p.toArray(), r: 1.3 }); }
}
// The hunter only goes down for good at the end; before that enough damage or a shock makes it kneel.
let boss: Z | null = null; /** short matches: it goes down for good the second time */ const weak = () => mission.mode === 'hunt' || mission.grade >= 3;
function wound(z: Z) {
  if ((weak() && z.gen > 0) || z.gen > 2) { prize(z); z.state = 'dying'; z.clip = 'shot'; z.t = 0.75; z.age = 0; z.hp = 0; z.wake = 0; collapse(z); boss = null; mission.bosses++; huntT = 5; claim(z); award(TYPE.hunter.pay, z.by); setTimeout(() => speak('win'), 700); tell(both('The Hunter is down!', 'ล้มผู้ล่าได้แล้ว!'), 3); sound.boom(v1.set(z.x, 1, z.z)); return; }
  z.gen++; z.state = 'stun'; z.clip = 'shock'; z.t = 0.4; z.age = 0; z.hp = TYPE.hunter.hp; claim(z, { kneel: true }); award(300, z.by); tell(weak() ? both('It is down on its knees. Again!', 'มันทรุดแล้ว ซ้ำอีก!') : both('The Hunter is stunned. Get away', 'ผู้ล่าหยุดชั่วคราว หนีก่อน'), 2);
}
// ---------- acid ----------
const spat: { p: THREE.Vector3; v: THREE.Vector3; t: number }[] = [], pools: { p: THREE.Vector3; t: number; r: number }[] = []; let burnT = 0;
function spew(p: THREE.Vector3, v: THREE.Vector3) { spat.push({ p, v, t: 0 }); sound.gurgle(p); }
function puddle(p: THREE.Vector3, r: number) { pools.push({ p, t: 5, r }); if (pools.length > 14) pools.shift(); sound.hiss(p); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, k = Math.random() * 3; fx.particle(p, Math.cos(a) * k, 1 + Math.random() * 2.4, Math.sin(a) * k, 0.28, 0.42, 0.04, 0.95, 0.02 + Math.random() * 0.04, 0.6 + Math.random() * 0.4, 9.8); } }
function stepAcid(dt: number) {
  for (let i = spat.length - 1; i >= 0; i--) { const s = spat[i]; s.t += dt; const l = s.v.length(); ray.origin.copy(s.p); ray.direction.copy(s.v).divideScalar(l); const d = world.trace(ray, l * dt + 0.1), me = !P.dead && Math.hypot(s.p.x - P.pos.x, s.p.z - P.pos.z) < 0.5 && s.p.y > P.pos.y && s.p.y < P.pos.y + 1.9; for (let k = 0; k < 2; k++) fx.particle(s.p, s.v.x * 0.25 + (Math.random() - 0.5), s.v.y * 0.25 + (Math.random() - 0.5), s.v.z * 0.25 + (Math.random() - 0.5), 0.3, 0.46, 0.05, 0.9, 0.05 + Math.random() * 0.05, 0.35, 5);
    if (me || d < l * dt + 0.1 || s.t > 3) { const at = s.p.clone().addScaledVector(ray.direction, Math.min(d, l * dt)); at.y = world.ground(at.x, at.z, at.y + 0.1); if (at.y < WATER) { fx.splash(at.clone().setY(WATER), 8); sound.splash(at, 0.4); } else puddle(at, 1.5); if (me) { hurt(7); view.dipBy(0.5); } spat.splice(i, 1); continue; } s.p.addScaledVector(s.v, dt); s.v.y -= 11 * dt; }
  let in_ = false; for (let i = pools.length - 1; i >= 0; i--) { const q = pools[i]; if ((q.t -= dt) < 0) { pools.splice(i, 1); continue; } const k = Math.min(1, q.t / 1.5); if (Math.random() < dt * 34 * k) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * q.r; v1.set(q.p.x + Math.cos(a) * r, q.p.y + 0.04, q.p.z + Math.sin(a) * r); fx.particle(v1, 0, 0.35 + Math.random() * 0.4, 0, 0.2, 0.32, 0.05, 0.4 * k, 0.16, 1.1, -0.2, 1, 1.6, 0.6); fx.particle(v1, (Math.random() - 0.5) * 0.4, 0.8, (Math.random() - 0.5) * 0.4, 0.34, 0.5, 0.05, 0.9, 0.025, 0.4, 8); } if (Math.hypot(P.pos.x - q.p.x, P.pos.z - q.p.z) < q.r && Math.abs(P.pos.y - q.p.y) < 0.7) in_ = true; } if (in_ && !P.dead && (burnT -= dt) < 0) { burnT = 0.6; hurt(4); }
}
const clouds: { p: THREE.Vector3; t: number; /** how long it has hung there: it takes a moment to thicken, so there is time to step out */ age?: number }[] = [];
function gas(z: Z) { if (net.live && net.leads) net.send({ t: 'wgas', p: [z.x, z.y + 1, z.z], s: 6 }); const p = new THREE.Vector3(z.x, z.y + 1, z.z); clouds.push({ p, t: 6 }); fx.burstGas(p); sound.pop(p); blast(p, 2.8, 120, 3); }
function stepGas(dt: number) {
  for (let i = clouds.length - 1; i >= 0; i--) { const c = clouds[i]; c.age = (c.age ?? 0) + dt; if ((c.t -= dt) < 0) { clouds.splice(i, 1); continue; } if (Math.random() < dt * 26) fx.gasPuff(c.p); if (c.age > 1.1 && P.pos.distanceTo(c.p) < 2.7 && !P.dead) { gasT += dt; if (gasT > 0.6) { gasT = 0; hurt(net.live && crowd() > 1 ? 5 : 4); } } }
}
let gasT = 0;
const corePos = (z: Z) => model.joint('core', z.row, z.m, new THREE.Vector3(), z.skin);
function pop(z: Z) {
  if (net.guest) return; const bit = coreBit(z.skin); if (z.elite) { z.fuse = 0; if ((z.hp -= 260) <= 0) kill(z); return; } if (weeper(z)) { z.fuse = 0; if (z.hp <= 0) kill(z); return; } if (z.mask & bit || z.kind === 'hunter') return; const p = corePos(z); z.mask |= bit; z.fuse = 0; pops++; if (z.by === net.me) rank.now.bursts++; z.blood = 1;
  { const a = Math.random() * 6.28; shoved(z, Math.cos(a) * 4, 3.5, Math.sin(a) * 4, 'core'); } if (living(z)) kill(z, TYPE[z.kind].pay * 2); z.wake = 0; z.glow = 0; fx.core(p); sound.pop(p); gibs.burst(p, gibD.set(0, 1.6, 0), 7, 0.9, 2.8, [0, 0, 1, 1, 2]); blast(p, 2.6, 140 * 0.85 ** z.gen, z.gen + 1);
}
// A chain weakens with every link and stops after four, or one barrel would clear the street.
function blast(p: THREE.Vector3, r: number, dmg: number, gen: number) {
  if (!net.live || net.leads || striker === net.me) wrecked(wreck.blast(p, r > 3.5 ? 4.4 : 2.2, dmg * (r > 3.5 ? 1.15 : 0.8)));
  { const l = breach.blast(p, r, r > 3.5 ? 6 : 3); if (l.length && net.live && (net.leads || striker === net.me)) for (const [k, c] of l) net.send({ t: 'breach', k, c }); } shards.shove(p, r, r > 3.5 ? 6 : 2.5);
  if (r > 3.5) for (const q of world.dress?.shatter(p, r * 0.42) ?? []) { const m = /rack|table|stall|bench|board|crate|kiosk|shelf|sign/i.test(q.name), out = v1.copy(q.p).sub(p).setY(0.6).normalize().multiplyScalar(4.5); shards.burst(m ? 'splinter' : 'chip', q.p, out, 9, 0.24, m ? 0x5e4a34 : 0x8a8f90, [0.4, 0.4, 0.4], null, 2.6); shards.burst('chip', q.p, out, 7, 0.16, 0xa8483a, [0.4, 0.4, 0.4], null, 2.4); sound.break(q.p, m ? 'wood' : 'metal'); }
  loose.blast(p, r, r > 3.5 ? 7.5 : 3.6); gibs.shove(p, r, r > 3.5 ? 7 : 3); for (let i = 0; i < 8; i++) { const x = Math.cos(i * 0.785), z = Math.sin(i * 0.785); city.nudge(p.x + x * r * 0.55, p.z + z * r * 0.55, x, z, r > 3.5 ? 5.5 : 1.6, r * 0.32); }
  bodies.shove(p, r, r > 3.5 ? 11 : 5); if (r > 4) { const k = Math.max(0, 1 - P.pos.distanceTo(p) / 9); if (k > 0.25) { daze = Math.max(daze, k); sound.daze(k); } }
  for (const z of zs) {
    if (gen > 4 || !living(z) || z.fuse || net.guest) continue; const d = Math.hypot(z.x - p.x, z.z - p.z, z.y + 1 - p.y); if (d > r) continue; if (z.kind === 'riot' && (z.armor ?? 170) > 0 && r > 3.5) strip(z, v1.set(z.x - p.x, 0.3, z.z - p.z).normalize());
    z.hp -= dmg * (1 - (d / r) * 0.6); if (striker || gen <= 2) z.by = striker || net.me; if (z.kind !== 'imp' && !weeper(z)) z.blood = Math.min(1, z.blood + 0.6); z.flinch = 0.3; { const k = (r > 3.5 ? 13 : 6.5) * (1 - (d / r) * 0.65), l = Math.max(0.3, Math.hypot(z.x - p.x, z.z - p.z)); shoved(z, ((z.x - p.x) / l) * k, k * 0.62, ((z.z - p.z) / l) * k, 'body'); bodies.strike(z.pose, (z.x - p.x) / l, (z.z - p.z) / l, z.yaw, 'body', 2.4); }
    if (z.hp <= 0 && !z.elite && z.kind !== 'hunter' && z.kind !== 'imp' && (r > 3.5 || d < 0.9)) { z.rip = r > 3.5 && d < r * 0.42 ? 2 : r > 3.5 ? (d < r * 0.75 ? 1 : 0) : Math.random() < 0.3 ? 1 : 0; ripDir.set(z.x - p.x, 0, z.z - p.z).normalize(); }
    if (z.hp <= 0) { if (z.rip === 2 || z.kind === 'imp' || weeper(z) || z.mask & coreBit(z.skin) || gen > 3 || z.kind === 'hunter' || z.elite) kill(z); else { z.fuse = 0.07 + Math.random() * 0.13; z.gen = gen; } } else if (weeper(z)) thirds(z); else fell(z, 1.2 + Math.random());
  }
  for (const b of world.barrels) if (b.alive && b.pos.distanceTo(p) < r * 0.7) setTimeout(() => explode(b), 140);
  const pd = P.pos.distanceTo(p); if (r > 4 && pd < r) hurt(45 * (1 - pd / r)); shake = Math.max(shake, Math.max(0, (r / 3) * (1 - pd / 16)) * 0.5);
}
function explode(b: Barrel, told = false) {
  if (!b.alive) return; if (net.live && !told) net.send({ t: 'barrel', i: world.barrels.indexOf(b) }); b.alive = false; b.mesh.visible = false; b.box.on = false; fx.fire(b.pos); sound.boom(b.pos); blast(b.pos, 5, 260, 2);
}
/** Which way the last thing that tore somebody up was going. */
const ripDir = new THREE.Vector3(0, 0, 1);
/** The gear comes off in pieces. */
function strip(z: Z, dir: THREE.Vector3) { z.armor = 0; const p = new THREE.Vector3(z.x, z.y + 1.3, z.z); shards.burst('chip', p, dir.clone().multiplyScalar(2), 14, 0.16, 0x15181c, [0.25, 0.4, 0.2], null, 2.4); shards.burst('glass', p.setY(z.y + 1.65), dir.clone().multiplyScalar(1.5), 8, 0.07, 0x9fb4bc, [0.12, 0.08, 0.1]); sound.break(p, 'metal'); z.flinch = 0.6; if (!z.rag) fell(z, 0.9); }
/** Plate and helmet: from the front nearly everything is spent on them, until they give. Legs, back and blasts are the way in. */
const plated = (z: Z, part: Part, dir: THREE.Vector3) => z.kind === 'riot' && (z.armor ?? 170) > 0 && part !== 'legL' && part !== 'legR' && dir.x * Math.sin(z.yaw) + dir.z * Math.cos(z.yaw) < 0.15;
function damage(z: Z, part: Part, n: number, dir: THREE.Vector3, at: THREE.Vector3) {
  if (weeper(z)) return pierce(z, part, n, dir, at); if (z.kind === 'imp' || plated(z, part, dir)) { // no blood: black water out of the small ones, sparks off the armour
    const imp = z.kind === 'imp', push = force ?? SHOVE[gun.id]; if (imp) { fx.murk(at, 5); sound.hit(at, false); } else { fx.sparks(at, 9); sound.impact(at, 'metal', 0.5); } shoved(z, dir.x * push, dir.y * push + 0.5, dir.z * push, part); bodies.strike(z.pose, dir.x, dir.z, z.yaw, part, push * 0.45);
    if (net.guest) { hitsOut.push([z.id, part, Math.round(n * 10) / 10, +dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2), push]); return; } z.by = striker || net.me; if (z.state === 'lure') startle(z); z.flinch = imp ? 0.2 : 0.08;
    if (!imp) { z.armor = (z.armor ?? 170) - n; n *= 0.14; if (z.armor <= 0) strip(z, dir); } else if (part === 'head') n *= 1.6; z.hp -= n; if (z.hp <= 0) kill(z); return;
  } if (z.kind !== 'hunter' && !z.elite) { const k = Math.min(2.4, n * 0.02) * (part === 'legL' || part === 'legR' ? 0.5 : 1), l = Math.max(0.2, Math.hypot(dir.x, dir.z)), was = Math.hypot(z.kx ?? 0, z.kz ?? 0), f = Math.min(1, Math.max(0, 3.2 - was) / 3.2); z.kx = (z.kx ?? 0) + (dir.x / l) * k * f; z.kz = (z.kz ?? 0) + (dir.z / l) * k * f; } /* a round has weight: it stops a walker, or drives it back a step */
  z.blood = Math.min(1, z.blood + (z.kind === 'hunter' ? 0.01 : 0.12)); if (z.kind !== 'hunter') z.flinch = z.kind === 'bloater' ? 0.05 : 0.22; fx.blood(at, dir, 5); sound.hit(at, part === 'head'); const push = force ?? SHOVE[gun.id]; shoved(z, dir.x * push, dir.y * push + 0.5, dir.z * push, part); bodies.strike(z.pose, dir.x, dir.z, z.yaw, part, push * (z.kind === 'hunter' ? 0.12 : z.kind === 'bloater' ? 0.3 : 0.62));
  if (Math.random() < 0.5) { ray.origin.copy(at); ray.direction.copy(dir); const d = world.trace(ray, 3.4); if (d < 3.3 && world.hitKind !== 'water') { const n = world.hitNormal, floor = n.y > 0.6; gore.fresh(floor ? JET : pickOne(WALL), ray.at(d, v2), n, 0.6 + Math.random() * 0.9, floor ? Math.atan2(-dir.z, dir.x) : 0); } } if (living(z) && Math.random() < 0.12) sound.cry(at, 'pain', z.high); if (net.guest) { hitsOut.push([z.id, part, Math.round(n * 10) / 10, +dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2), push]); return; } z.by = striker || net.me; if (z.state === 'lure') startle(z); if (z.state === 'wire') drop(z);
  if (z.kind === 'hunter' || z.elite) (z.hurt ??= new Map()).set(z.by || net.me, (z.hurt.get(z.by || net.me) ?? 0) + n);
  if (z.kind === 'hunter') { z.hp -= n * (part === 'core' ? 1.6 : part === 'head' ? 0.7 : 0.3); if (z.hp <= 0 && z.state !== 'stun') kill(z); else if (z.state === 'stun' && weak() && part === 'core') { z.hp -= n * 2; if (z.hp <= 0) kill(z); } return; }
  if (z.elite) { z.flinch = 0.02; if (isBig(z.kind)) n *= bosses.open(z); z.hp -= n * (part === 'core' ? 1.7 : part === 'head' ? 1.3 : 0.6); if (z.hp <= 0) kill(z); return; }
  if (part === 'core') { z.core -= n; if (z.core <= 0) return pop(z); z.hp -= n * 0.4; }
  else if (part === 'head') { z.hp -= n * 2.7; if (z.hp <= 0 && living(z)) { { const blade = force !== null, k = blade ? 0.75 : n > 60 || gun.id === 'shotgun' ? 0.95 : n > 34 ? 0.75 : 0.35; if (Math.random() < k && !(z.mask & LIMB.head)) { const v = dir.clone().multiplyScalar(blade ? 2.6 : 3.4).add(gibD.set((Math.random() - 0.5) * 1.6, 1 + Math.random() * 1.3, (Math.random() - 0.5) * 1.6)); if (blade || Math.random() < 0.35) lose(z, 'head', v); else { model.joint('head', z.row, z.m, gibP, z.skin); const p = gibP.clone(); z.mask |= LIMB.head; fx.rend(p, dir, 0.55); gibs.burst(p, dir.clone().multiplyScalar(3.4).setY(1.4), 9, 0.85, 2.2, [0, 0, 0, 1, 2]); sound.rip(p, 0.8); inFace(p, 0.6); if (spurts.length < 14) spurts.push({ z, l: 4, t: 0, n: 0, m: 0.1 }); } } } return kill(z, TYPE[z.kind].pay * 1.5); } }
  else if ((part === 'armL' && z.skin !== 'drowned') || part === 'armR' || part === 'legL' || part === 'legR') {
    z.hp -= n * 0.6; z.limb[part] -= n;
    if (z.limb[part] <= 0 && !(z.mask & LIMB[part])) { lose(z, part, dir.clone().multiplyScalar(2.2 + Math.random() * 1.6).add(gibD.set((Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 1.3, (Math.random() - 0.5) * 1.5))); if (part[0] === 'l') { z.speed = z.kind === 'climber' ? 2 : 0.85; z.run = false; if (z.hp > 0) fell(z, 0.35); if (z.state === 'chase') z.clip = 'crawl'; } }
  } else z.hp -= n;
  if (z.hp <= 0) { const over = (z.jolt ?? 0) + n; if (!z.rip && !force && z.kind !== 'bloater' && (gun.id === 'shotgun' ? over > 95 && z.far < 5.5 && Math.random() < 0.45 : over > 150 && Math.random() < 0.3)) { z.rip = 1; ripDir.copy(dir); } else if (Math.random() < (gun.id === 'lmg' || gun.id === 'minigun' ? 0.4 : 0.12) && !force) lose(z, pickOne<LimbName>(['armR', 'legL', 'legR']), dir.clone().multiplyScalar(2.6).setY(2)); kill(z); } else if (living(z)) { z.jolt = (z.jolt ?? 0) + n * (force ? 1.3 : 1); const leg = part[0] === 'l', quick = Math.hypot(z.vx ?? 0, z.vz ?? 0) > 2.4; if (leg && quick ? Math.random() < 0.55 : z.jolt > (crawling(z) ? 1e9 : quick ? 58 : 74) && Math.random() < 0.6) fell(z); } // a runner shot in the leg goes over on its own speed
}
/** The weeping woman. She does not walk, she comes; she does not fall over, bleed or lose a hand; and she takes most of a magazine. */
const VEIL = () => TYPE.siren.hp * (1 + 0.3 * (crowd() - 1)), weeper = (z: Z) => z.kind === 'siren';
function pierce(z: Z, part: Part, n: number, dir: THREE.Vector3, at: THREE.Vector3) {
  fx.murk(at, 5); sound.hit(at, false); bodies.strike(z.pose, dir.x, dir.z, z.yaw, part, 1.1); if (net.guest) { hitsOut.push([z.id, part, Math.round(n * 10) / 10, +dir.x.toFixed(2), +dir.y.toFixed(2), +dir.z.toFixed(2), 1]); return; }
  z.by = striker || net.me; if (z.state === 'lure') { startle(z); return; } if (z.state === 'turn') n *= 0.3; else if (z.state === 'windup' || z.state === 'charge') n *= 0.6; /* nothing stops her once she has begun to scream */ z.hp -= n * (part === 'core' ? 1.8 : part === 'head' ? 1.5 : part === 'body' ? 1 : 0.7); z.flinch = 0.05; if (z.hp <= 0) kill(z); else thirds(z);
}
/** Each third of her that goes, she cries out and is somewhere else. */
function thirds(z: Z) { if (z.state !== 'chase' && z.state !== 'attack' && z.state !== 'windup' && z.state !== 'charge') return; const k = Math.ceil((3 * z.hp) / VEIL()); if (k >= (z.third ?? 3)) return; z.third = k; slip(z); }
function slip(z: Z) {
  const T = foeFor(z), was = new THREE.Vector3(z.x, z.y + 1, z.z); sound.wail(was.clone()); fx.murk(was, 34); if (net.live) net.send({ t: 'wveil', p: was.toArray() });
  for (let i = 0; i < 14; i++) { const a = T.yaw + (i % 2 ? 1 : -1) * (0.75 + Math.random() * 1.5), r = 6 + Math.random() * 4; v1.set(T.pos.x - Math.sin(a) * r, T.pos.y, T.pos.z - Math.cos(a) * r); world.collide(v1, 0.4); const y = world.ground(v1.x, v1.z, T.pos.y + 0.3), d = Math.hypot(v1.x - T.pos.x, v1.z - T.pos.z); if (Math.abs(y - T.pos.y) > 0.7 || d < 4.5) continue; ray.origin.set(v1.x, y + 1.3, v1.z); ray.direction.set((T.pos.x - v1.x) / d, 0, (T.pos.z - v1.z) / d); if (world.trace(ray, d) < d - 0.4) continue; z.x = v1.x; z.z = v1.z; z.y = y; break; }
  z.yaw = Math.atan2(T.pos.x - z.x, T.pos.z - z.z); z.state = 'chase'; z.age = 0; z.rest = 0.7 + Math.random() * 0.5; z.kx = z.kz = 0; fx.murk(was.set(z.x, z.y + 1, z.z), 26);
}
/** She goes the way she came: into the water, crying. True when nothing is left. */
function melt(z: Z, dt: number) { z.clip = 'shock'; z.t += dt * 0.7; z.y -= dt * (0.25 + z.age * 0.9); z.glow = 0.2; if (Math.random() < dt * 34) fx.murk(v1.set(z.x + (Math.random() - 0.5) * 0.4, z.y + 0.6 + Math.random() * 0.8, z.z + (Math.random() - 0.5) * 0.4), 3); return z.age > 1.75; }
const crawling = (z: Z) => z.kind === 'climber' || (z.mask & (LIMB.legL | LIMB.legR)) !== 0;
const gaitOf = (z: Z): Clip => (isBig(z.kind) ? (((z.speed > LOOKS[z.kind].v[0] + 0.1 || z.kind === 'bull') ? LOOKS[z.kind].run : LOOKS[z.kind].walk) as Clip) : z.kind === 'siren' ? z.stand : crawling(z) ? 'crawl' : z.speed > 2.6 && z.gait[0] === 'w' ? 'r_drunk' : z.gait);
/** Playback rate that keeps the feet planted: ground speed over the actor's own speed. */
const pace = (z: Z, v: number) => { const m = model.moves[z.clip]; return m && m.speed ? Math.min(2.5, Math.max(0.55, v / (m.speed * z.scale))) : 1; };
function startle(z: Z) { if (z.kind === 'siren') { if (z.state === 'turn') return; z.state = 'turn'; z.age = 0; z.t = 0.3; sound.giggle(v1.set(z.x, z.y + 1.5, z.z)); return; } z.state = 'chase'; z.clip = gaitOf(z); z.speed = 4.5; z.glow = 1.6; sound.scream(v1.set(z.x, 1.5, z.z), z.kind); }
function drop(z: Z) { z.state = 'chase'; z.clip = 'crawl'; z.age = 0; z.glow = 1.3; sound.groan(v1.set(z.x, z.y, z.z), true, z.high, z.kind); }

const eul = new THREE.Euler(0, 0, 0, 'YXZ'), quat = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Everyone the dead can smell: you, and in a shared match the others. */
interface Foe { id: number; field: number; pos: THREE.Vector3; yaw: number; dead: boolean }
const mates = new Map<number, Mate>(), self: Foe = { id: 0, field: 0, pos: P.pos, get yaw() { return P.yaw; }, get dead() { return P.dead > 0; } }; let foeList: Foe[] = [self], foeAt = -1;
function foes(): Foe[] { if (foeAt === time && foeList.length === mates.size + 1) return foeList; foeAt = time; self.id = net.me; let k = 1; foeList = [self]; for (const m of mates.values()) if (!m.away && m.heard) foeList.push({ id: m.id, field: k++, pos: m.pos, yaw: m.yaw, dead: m.dead }); else k++; return foeList; }
function foeFor(z: Z) { const l = foes(); if (l.length < 2) return l[0]; let b = l[0], d = 1e9; for (const f of l) { const q = Math.hypot(f.pos.x - z.x, (f.pos.y - z.y) * 2.5, f.pos.z - z.z) + (f.dead ? 60 : 0); if (q < d) { d = q; b = f; } } return b; }
/** When each person was last bitten: a crowd takes turns, so there is always a moment to shove free. */
const bitten = new Map<Foe, number>();
/** Only so many can get their teeth in at once; the rest press round behind them. */
const ringed = (T: Foe, z: Z) => { let n = 0; for (const o of zs) if (o !== z && o.state === 'attack' && Math.abs(o.x - T.pos.x) < 2.2 && Math.abs(o.z - T.pos.z) < 2.2 && Math.abs(o.y - T.pos.y) < 1.5) n++; return n >= (mission.grade < 3 ? 2 : 3); };
function bite(T: Foe, n: number, ux: number, uz: number, throws: boolean) { if (!throws && time - (bitten.get(T) ?? -9) < (boss && n > 14 ? 1.4 : 0.8)) return; bitten.set(T, time); if (T !== self && T.id !== net.me) { const b = squad.find((q) => q.id === T.id); if (b) { if (b.hurt(n, ux, uz, throws, time)) { talk.cue(b.who, 'down', { at: b.pos, force: true }); sound.bodyfall(b.pos, wetAt({ x: b.pos.x, z: b.pos.z, y: b.pos.y } as Z), 4); say(L(`${HEROES[b.who].name} is down. Stand close to help`, `${HEROES[b.who].name} ล้มแล้ว ยืนใกล้ๆ เพื่อช่วยพยุง`), 2.4); } return; } net.send({ t: 'wbite', to: T.id, n, ux, uz, throws }); return; } P.hits.unshift({ a: Math.atan2(-ux, uz), t: time }); P.hits.length = Math.min(3, P.hits.length); hero.flinch(P.yaw, Math.atan2(-ux, -uz), throws ? 1.8 : 1); hurt(n); if (throws) { P.vel.x += ux * 16; P.vel.z += uz * 16; } }
/** How many are playing: the more there are, the harder the night. */
const crowd = () => (net.live ? Math.max(1, net.room!.seats.filter((q) => !q.away).length) : 1 + squad.length * 0.5);
/** Say it to everyone in the match. */
/** Say it on every screen, to each in their own language. */
function tell(q: Both, s = 2.5, snd = '') { say(q, s); if (net.live && net.leads) net.send({ t: 'wtell', text: q, s, snd }); }
/** Leave something on the ground, on every screen. Each survivor picks up their own. */
function leave(k: Loot, x: number, y: number, z: number) { if (net.live && net.leads) net.send({ t: 'wloot', k, x, y, z }); return arsenal.drop(k, x, y, z); }
let striker = 0; const hitsOut: unknown[][] = [], burnOut: number[] = [];
/** Where the hoarder is making for: always somewhere away from everybody. Nothing, once it has got away. */
const lair: { at: Foe | null } = { at: null };
function lairOf(z: Z, dt: number): Foe | null {
  if (living(z) && (z.thief = z.thief! - dt) <= 0) { fx.murk(new THREE.Vector3(z.x, z.y + 1, z.z), 40); sound.fade(v1.set(z.x, z.y + 1.3, z.z)); tell(both('The hoarder got away', 'ผีหอบทองหนีไปแล้ว'), 2); return null; } z.rest = 99; z.speed = 5.1; z.core = 1e9;
  const L = lair.at; if (L && Math.hypot(L.pos.x - z.x, L.pos.z - z.z) > 3.2 && (z.jam = (z.jam ?? 0) + dt) < 7) return L; z.jam = 0; let best: THREE.Vector3 | null = null, top = -1; for (let i = 0; i < 24; i++) { const q = world.space.spot(12, 44, v1); if (!q || Math.abs(q.y - z.y) > 0.8 || !world.space.reachable(q.x, q.z, q.y)) continue; const near = Math.min(...foes().map((f) => Math.hypot(f.pos.x - q.x, f.pos.z - q.z))), s = near - Math.hypot(q.x - z.x, q.z - z.z) * 0.25; if (s > top) { top = s; best = q.clone(); } }
  if (!best) { const f = foeFor(z); best = new THREE.Vector3(z.x + (z.x - f.pos.x) * 2, z.y, z.z + (z.z - f.pos.z) * 2); } world.space.use(41); world.space.chase(best.x, best.y, best.z); world.space.use(0); return (lair.at = { id: -1, field: 41, pos: best, yaw: 0, dead: false });
}
/** Something that size is not held up by a kiosk for long: it goes through, and if even that is no use it comes round another way. */
function unjam(z: Z, T: Foe, dist: number, dt: number) {
  if (Math.hypot(z.x - (z.jx ?? 1e9), z.z - (z.jz ?? 1e9)) > 0.9 || dist < 3.5) { z.jx = z.x; z.jz = z.z; z.jam = 0; return; } const was = z.jam ?? 0; z.jam = was + dt; const at = new THREE.Vector3(z.x, z.y + 0.8, z.z);
  if ((was < 1.6 && z.jam >= 1.6) || (was < 3 && z.jam >= 3)) { sound.roar(at, z.kind); shake = Math.max(shake, 0.4 * Math.max(0, 1 - z.far / 16)); fx.dust(at, tpUp, 1.5); wrecked(wreck.blast(at, 3.4, 700)); const l = breach.blast(at, 3, 6); if (net.live) for (const [k, c] of l) net.send({ t: 'breach', k, c }); }
  if (z.jam > 4.5) { z.jam = 0; for (let i = 0; i < 40; i++) { const q = world.space.spot(7, 18, v1); if (!q || Math.abs(q.y - T.pos.y) > 1 || Math.hypot(q.x - T.pos.x, q.z - T.pos.z) > 20 || !world.space.reachable(q.x, q.z, q.y) || world.space.over(q.x, q.z, q.y) < q.y + (isBig(z.kind) ? LOOKS[z.kind].tall : 2)) continue; fx.murk(at, 30); z.x = q.x; z.y = q.y; z.z = q.z; fx.dust(at.set(z.x, z.y + 0.6, z.z), tpUp, 2); fx.murk(at, 30); sound.quake(at); z.cool = 0.6; break; } }
}
function stepZombie(z: Z, i: number, dt: number) {
  if (z.kind === 'imp' && z.state === 'corpse' && z.age > 0.4) { zs.splice(i, 1); return; } /* nothing is left of the small ones but dark water */ if (z.rag < 0) z.rag = 0; z.age += dt; if (z.kind === 'imp' && z.state === 'corpse') { z.m.scale(v2.set(0.9, 0.8, 0.9)); return; } if (z.jolt) z.jolt *= Math.exp(-dt * 3.2); z.flinch = Math.max(0, z.flinch - dt);
  if (z.fuse && (z.fuse -= dt) <= 0) { z.fuse = 0; pop(z); }
  if (z.rag) { // physics owns the body until it gets up or sinks
    z.row = z.rag; if (z.state === 'dying' && z.age > 1.6) { z.state = 'corpse'; z.age = 0; } if (z.state === 'corpse' && z.age > 14) z.m.elements[13] -= dt * 0.3;
    if (z.state === 'corpse' && z.wake && z.age > z.wake) { waken(z); z.hp = TYPE[z.kind].hp * 0.7; sound.groan(v1.set(z.x, 0.5, z.z), true, z.high, z.kind); return; }
    if (z.state === 'down' && z.age > (z.lie ?? 1)) { const hp = z.hp; waken(z); z.hp = hp; z.felt = time + RISING; return; }
    if (z.state === 'wake') { z.glow = 1.4; if (z.age < RISING) return; risen(z); } else return;
  }
  const T = z.thief ? lairOf(z, dt) : foeFor(z); if (!T) { zs.splice(i, 1); return; } world.space.use(T.field); const yaw0 = z.yaw, dx = T.pos.x - z.x, dz = T.pos.z - z.z, dist = Math.hypot(dx, dz) || 1e-3, wet = wetAt(z), ground = world.ground(z.x, z.z, z.y), dy = Math.abs(T.pos.y - z.y), level = dy < 1.3;
  let move = 0, targetY = ground;
  switch (z.state) {
    case 'rise': z.t += dt * 0.6; targetY = ground; if (z.age > 0.9) z.state = 'chase'; if (z.age < dt * 1.5) { z.y = -1.8; fx.splash(v1.set(z.x, WATER, z.z), 3); } break;
    case 'swim': {
      targetY = z.y = -2.1; move = 2.3; if (Math.random() < dt * 5) fx.ripple(z.x, z.z, 0.65);
      if (!world.wet(z.x + (dx / dist) * 0.8, z.z + (dz / dist) * 0.8) || (dist < 2.4 && level && !T.dead)) { z.state = 'rise'; z.age = 0.55; z.y = -1.1; z.run = true; z.speed = 3.2; fx.splash(v1.set(z.x, WATER, z.z), 22); sound.splash(v1, 0.8); sound.groan(v1, true, z.high, z.kind); } break;
    }
    case 'wire': { // creeping along the cables above
      const roof = world.space.over(z.x, z.z, T.pos.y); move = 2.6; targetY = roof < 1e8 ? roof - 0.42 : z.y; z.t += dt * 1.3; if ((z.groan -= dt) < 0) { z.groan = 2 + Math.random() * 3; if (dist < 18) { sound.scuttle(v1.set(z.x, z.y, z.z)); fx.sparks(v1, 4); } }
      if (roof > 1e8 || targetY > z.y + 1.5 || targetY < z.y - 1.5 || (dist < 3.6 && z.y > T.pos.y + 1 && !T.dead)) drop(z); break;
    }
    case 'lure': { // stands still and calls like a person
      z.t += dt; z.clip = z.stand; const calls = z.kind === 'mimic'; if ((z.groan -= dt) < 0) { z.groan = 3 + Math.random() * 4; callOut(z, z.far); }
      // the rest just stand in the rain with their heads down, until you come near, put the torch in their face, or fire
      const lit = !calls && dist < 13 && (-dx / dist) * -Math.sin(T.yaw) + (-dz / dist) * -Math.cos(T.yaw) > 0.985; if (lit) z.age += dt * 2; if (z.kind === 'siren') { if ((z.wake -= dt) < 0 && z.far < 26) { z.wake = 4.6 + Math.random() * 1.6; sound.sob(v1.set(z.x, z.y + 1.4, z.z)); } } if (dist < (calls ? 5 : 6.5) && level && !T.dead || (lit && z.age > 5 && level)) startle(z); break;
    }
    case 'trance': { z.clip = crawling(z) ? 'crawl' : z.stand; z.t += dt * (0.25 + Math.random() * 0.5); z.glow = 1.2 + Math.random() * 1.6; z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * dt * 1.5 + (Math.random() - 0.5) * 0.12; break; }
    case 'stun': z.t += dt * (z.t < 2 ? 1 : -0.4) * 0.8; z.t = Math.min(z.t, 2.4); z.glow = isBig(z.kind) ? 1.9 : 1 + Math.random() * 1.2; if (z.age > (z.still ?? (z.kind === 'charger' ? 2.4 : weak() ? 5 : 8))) { z.still = undefined; z.state = 'chase'; z.clip = gaitOf(z); z.glow = 1; } break;
    case 'chase': {
      const slow = z.flinch > 0 ? 0.25 : 1; move = z.speed * (wet ? 0.78 : 1) * slow; z.clip = gaitOf(z); { const made = Math.hypot(z.vx ?? 0, z.vz ?? 0), ideal = z.speed * (wet ? 0.78 : 1), part = Math.min(1.25, Math.max(0.1, made / Math.max(0.2, ideal))); z.t += dt * (z.clip === 'run' ? z.speed * 0.235 : z.clip === 'crawl' ? z.speed * 0.42 : pace(z, ideal)) * part; }
      if (z.kind === 'hunter' && (z.wake -= dt) < 0) { z.wake = 0.72; sound.thud(v1.set(z.x, 0.5, z.z)); shake = Math.max(shake, 0.4 * Math.max(0, 1 - dist / 14)); if (wet) fx.splash(v1.setY(WATER), 8); }
      if ((z.groan -= dt) < 0) { z.groan = 3 + Math.random() * 8; if (weeper(z)) { z.groan = 5 + Math.random() * 2; sound.weep(v1.set(z.x, z.y + 1.4, z.z), 0.75); } else if (dist < 16) sound.groan(v1.set(z.x, 1, z.z), z.run, z.high, z.kind); }
      if (z.elite && (z.elite.t -= dt) < 0) { z.elite.t = z.kind === 'mimic' ? 11 : 9; if (dist < 26) { sound.roar(v1.set(z.x, z.y + 1.5, z.z), z.kind); shake = Math.max(shake, 0.35); if (z.kind === 'mimic') { for (let q = 0; q < 4; q++) { const n = spawn(true, 'runner'); if (n) { n.state = 'chase'; n.speed = 4.6; } } tell(both('The Brood Mother calls her young', 'แม่ฝูงเรียกลูกมันมา'), 1.6); } else { const p = new THREE.Vector3(T.pos.x + (Math.random() - 0.5) * 4, T.pos.y + 1, T.pos.z + (Math.random() - 0.5) * 4); clouds.push({ p, t: 4.5 }); fx.burstGas(p); sound.pop(p); if (net.live) net.send({ t: 'wgas', p: p.toArray(), s: 4.5 }); } } }
      if (z.elite && z.kind === 'bloater' && (z.wake -= dt) < 0) { z.wake = 0.6; sound.thud(v1.set(z.x, z.y, z.z)); shake = Math.max(shake, 0.25 * Math.max(0, 1 - dist / 12)); }
      if (isBig(z.kind)) { // the big ones walk up, and then do one of their own things
        const q = LOOKS[z.kind]; z.speed = q.v[z.mad ? 1 : 0]; if ((z.wake -= dt) < 0) { z.wake = 0.62 * (z.kind === 'pret' ? 1.25 : 1); if (z.kind !== 'naga') { sound.thud(v1.set(z.x, z.y, z.z)); shake = Math.max(shake, 0.3 * Math.max(0, 1 - z.far / 13)); } if (wet) fx.splash(v1.set(z.x, WATER, z.z), 8); }
        const eye = () => { ray.origin.set(z.x, z.y + 1.5, z.z); ray.direction.set(dx, T.pos.y + 1.2 - z.y - 1.5, dz); const l = ray.direction.length(); ray.direction.divideScalar(l); return world.trace(ray, l) > l - 0.5; };
        if (z.flinch <= 0 || z.cool! > 0) bosses.think(z, T, T === self ? P.vel : v2.set(0, 0, 0).clone(), foes(), dist, dy, eye, dt); if ((z.state as State) === 'act') { z.jam = 0; move = 0; break; } unjam(z, T, dist, dt);
        if (level && dist < (z.kind === 'pret' ? 7 : z.kind === 'naga' ? 5 : 2)) move *= dist < 2.2 ? 0 : 0.35; if (wet && Math.random() < dt * 4) fx.ripple(z.x, z.z, 1.4); break;
      }
      if (wet && Math.random() < dt * (z.run ? 4 : 1.2)) { fx.ripple(z.x, z.z, z.run ? 0.9 : 0.6); }
      if ((z.rest = (z.rest ?? 0.8 + Math.random() * 2) - dt) < 0 && !T.dead && !crawling(z) && z.flinch <= 0 && !z.fuse && dy < 3.2) { // each has its own trick, and needs to see you to do it
        const sees = () => { ray.origin.set(z.x, z.y + 1.4, z.z); ray.direction.set(dx, T.pos.y + 1.2 - z.y - 1.4, dz); const l = ray.direction.length(); ray.direction.divideScalar(l); return world.trace(ray, l) > l - 0.5; };
        if (z.kind === 'leaper' && dist > 3.2 && dist < 10.5) { if (sees()) { z.state = 'leap'; z.age = 0; break; } z.rest = 0.5; } else if (z.kind === 'spitter' && dist > 3 && dist < 17) { if (sees()) { z.state = 'spit'; z.age = 0; z.hit = false; sound.gurgle(v1.set(z.x, z.y + 1.5, z.z)); break; } z.rest = 0.5; } else if (z.kind === 'charger' && dist > 5 && dist < 19 && dy < 1) { if (sees()) { z.state = 'windup'; z.age = 0; sound.roar(v1.set(z.x, z.y + 1.5, z.z), z.kind); break; } z.rest = 0.5; }
        else if (weeper(z) && dist > 2 && dist < 21 && dy < 1.2) { if (sees()) { z.state = 'windup'; z.age = 0; sound.shriek(v1.set(z.x, z.y + 1.5, z.z)); if (dist < 16) shake = Math.max(shake, 0.25); break; } z.rest = 0.35; }
      }
      if (z.kind === 'spitter' && level && dist < 6.5 && dist > 1.6) move *= dist < 5 ? -0.55 : 0; if (z.kind === 'imp') move *= 1 + 0.25 * Math.sin(z.t * 9 + z.id);
      if (dist < (z.kind === 'hunter' || z.elite ? 1.9 : 1.25) && !T.dead && level) { if (z.kind !== 'hunter' && !z.elite && ringed(T, z)) { move *= 0.12; break; } z.state = 'attack'; if (!crawling(z)) z.clip = 'claw'; z.t = 0.05; z.hit = false; if (weeper(z)) sound.wail(v1.set(z.x, z.y + 1.4, z.z)); else sound.groan(v1.set(z.x, 1, z.z), true, z.high, z.kind); } break;
    }
    case 'attack': z.t += dt * (z.kind === 'hunter' ? 0.8 : 1.15); if (!z.hit && z.t > 0.62) { z.hit = true; if (dist < (z.kind === 'hunter' || z.elite ? 2.5 : 1.65) && level) { bite(T, TYPE[z.kind].bite * (z.elite || z.kind === 'hunter' ? (net.live && crowd() > 1 ? 1.1 : 0.7) : 1) * (z.mask & 2 ? 0.55 : 1), dx / dist, dz / dist, z.kind === 'hunter'); } } if (z.t > 1.2) { z.state = 'chase'; z.t = Math.random(); } break;
    case 'leap': // crouch, gather, and fly
      if (z.age < 0.5) { z.clip = 'crawl'; z.t = 0.2; z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * Math.min(1, dt * 10); targetY = ground; if (z.age + dt >= 0.5) { const f = Math.min(1.05, 0.5 + dist * 0.055); z.lx = (dx + (T === self ? P.vel.x * f * 0.55 : 0)) / f; z.lz = (dz + (T === self ? P.vel.z * f * 0.55 : 0)) / f; z.ly = 4.9 * f + (T.pos.y - z.y) / f; z.hit = false; sound.cry(v1.set(z.x, z.y + 1, z.z), 'rage', z.high); if (wet) fx.splash(v1.setY(WATER), 10); } break; }
      z.clip = 'claw'; z.t = Math.min(0.62, 0.2 + (z.age - 0.5) * 0.9); z.ly = z.ly! - 9.8 * dt; v1.set(z.x + z.lx! * dt, z.y, z.z + z.lz! * dt); world.collide(v1, 0.3); if (Math.hypot(v1.x - z.x, v1.z - z.z) < Math.hypot(z.lx!, z.lz!) * dt * 0.4) { z.lx! *= 0.2; z.lz! *= 0.2; } z.x = v1.x; z.z = v1.z; z.y += z.ly * dt; targetY = z.y;
      if (!z.hit && dist < 1.25 && dy < 1.5 && !T.dead) { z.hit = true; bite(T, TYPE.leaper.bite, dx / dist, dz / dist, false); if (T === self) { P.vel.x += (z.lx ?? 0) * 0.7; P.vel.z += (z.lz ?? 0) * 0.7; shake = Math.max(shake, 0.6); view.dipBy(0.9); } z.lx! *= 0.15; z.lz! *= 0.15; }
      { const g = world.ground(z.x, z.z, z.y + 0.3); if (z.ly < 0 && z.y <= g + 0.05) { z.y = g; targetY = g; z.state = 'chase'; z.clip = gaitOf(z); z.t = 0; z.rest = 3 + Math.random() * 2.5; sound.bodyfall(v1.set(z.x, g, z.z), wetAt(z), 2.2); } } break;
    case 'turn': // the crying stops, and what she was comes off her like a coat
      z.t += dt * 2.4; z.clip = 'shock'; z.glow = 1.1 + z.age * 0.3; z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * dt * 4; if (Math.random() < dt * 30) fx.murk(v1.set(z.x, z.y + 0.3 + Math.random() * 1.3, z.z), 3); if (z.age > 1.25) { z.state = 'chase'; z.run = true; z.speed = 3; z.hp = Math.max(1, z.hp - TYPE.siren.hp + VEIL()); z.third = 3; z.rest = 0.05; z.glow = 1.3; if (dist < 14) shake = Math.max(shake, 0.4); } break;
    case 'posed': z.clip = z.stand; z.t += dt * 0.32; z.glow = 0.35; break;
    case 'act': bosses.step(z, dt, T); if (z.act && (z.act.k === 'slam' || z.act.k === 'burst' || z.act.k === 'rush')) targetY = z.y; break;
    case 'spit': z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * Math.min(1, dt * 7); z.clip = 'claw'; z.t = Math.min(0.6, z.age * 0.75); z.glow = 1.25; if (!z.hit && z.age > 0.72) { z.hit = true; const from = new THREE.Vector3(z.x + Math.sin(z.yaw) * 0.35, z.y + 1.5, z.z + Math.cos(z.yaw) * 0.35), f = 0.35 + dist * 0.055, to = new THREE.Vector3(T.pos.x + (T === self ? P.vel.x : 0) * f * 0.6, T.pos.y + 0.5, T.pos.z + (T === self ? P.vel.z : 0) * f * 0.6), v = to.sub(from).divideScalar(f); v.y += 5.5 * f; spew(from, v); if (net.live) net.send({ t: 'wspit', p: from.toArray(), v: v.toArray() }); } if (z.age > 1.3) { z.state = 'chase'; z.rest = 2.6 + Math.random() * 2; } break;
    case 'windup': if (weeper(z)) { z.clip = 'claw'; z.t = Math.min(0.42, 0.1 + z.age * 0.6); z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * Math.min(1, dt * 12); if (z.age > 0.62) { z.state = 'charge'; z.age = 0; z.hit = false; z.wake = 0; z.lx = dx / dist; z.lz = dz / dist; } break; } z.clip = 'claw'; z.t = Math.min(0.4, z.age * 0.5); z.glow = 1.35; z.yaw += wrap(Math.atan2(dx, dz) - z.yaw) * Math.min(1, dt * 6); if (z.age > 0.85) { z.state = 'charge'; z.age = 0; z.hit = false; z.lx = Math.sin(z.yaw); z.lz = Math.cos(z.yaw); } break;
    case 'charge': { if (weeper(z)) { // arms out, feet still, faster than anybody can run
        z.clip = 'claw'; z.t = 0.6; const a0 = Math.atan2(z.lx!, z.lz!), a = a0 + Math.max(-2.1 * dt, Math.min(2.1 * dt, wrap(Math.atan2(dx, dz) - a0))), v = Math.min(12.5, 4 + z.age * 42) * (z.hit ? 0.75 : 1); z.lx = Math.sin(a); z.lz = Math.cos(a); z.yaw = a; v1.set(z.x + z.lx * v * dt, z.y, z.z + z.lz * v * dt); const wx = v1.x, wz = v1.z; world.collide(v1, 0.34); const stopped = Math.hypot(v1.x - wx, v1.z - wz) > v * dt * 0.7; z.x = v1.x; z.z = v1.z;
        if ((z.wake -= dt) < 0) { z.wake = 0.045; fx.murk(v1.set(z.x, z.y + 0.25 + Math.random() * 1.2, z.z), 2); if (wet) fx.splash(v1.setY(WATER), 3); }
        if (!z.hit && dist < 1.2 && dy < 1.3 && !T.dead) { z.hit = true; z.age = 0; bitten.delete(T); bite(T, TYPE.siren.bite, z.lx, z.lz, false); if (T === self) { shake = Math.max(shake, 0.75); view.dipBy(0.8); P.vel.x += z.lx * 4; P.vel.z += z.lz * 4; } }
        if ((z.hit && z.age > 0.3) || (stopped && z.age > 0.08) || z.age > 1.5 || (!z.hit && dist > 2 && (dx * z.lx + dz * z.lz) / dist < -0.2)) { z.state = 'chase'; z.age = 0; z.rest = 2.6 + Math.random() * 1.8; if (z.hit && Math.random() < 0.45) sound.giggle(v1.set(z.x, z.y + 1.4, z.z)); } break; }
      z.clip = 'r_drunk'; z.t += dt * 2.3; { const a = Math.atan2(z.lx!, z.lz!) + Math.max(-0.5 * dt, Math.min(0.5 * dt, wrap(Math.atan2(dx, dz) - Math.atan2(z.lx!, z.lz!)))); z.lx = Math.sin(a); z.lz = Math.cos(a); z.yaw = a; } const v = Math.min(8.6, 3 + z.age * 14); v1.set(z.x + z.lx * v * dt, z.y, z.z + z.lz * v * dt); const wx = v1.x, wz = v1.z; world.collide(v1, 0.42); const stopped = Math.hypot(v1.x - wx, v1.z - wz) > v * dt * 0.6; z.x = v1.x; z.z = v1.z;
      if ((z.wake -= dt) < 0) { z.wake = 0.24; sound.thud(v1.set(z.x, z.y, z.z)); shake = Math.max(shake, 0.32 * Math.max(0, 1 - dist / 14)); if (wet) fx.splash(v1.setY(WATER), 8); } for (const o of zs) if (o !== z && living(o) && !o.elite && o.kind !== 'hunter' && o.state !== 'down' && Math.hypot(o.x - z.x, o.z - z.z) < 0.9 && Math.abs(o.y - z.y) < 1) { shoved(o, z.lx * 6, 3, z.lz * 6, 'body'); fell(o, 1); }
      if (!z.hit && dist < 1.35 && dy < 1.3 && !T.dead) { z.hit = true; bite(T, TYPE.charger.bite, z.lx, z.lz, true); }
      if (stopped && z.age > 0.12) { const at = new THREE.Vector3(z.x + z.lx * 0.6, z.y + 1, z.z + z.lz * 0.6), l = breach.blast(at, 5, 5); if (net.live) for (const [k, c] of l) net.send({ t: 'breach', k, c }); shake = Math.max(shake, 0.6 * Math.max(0, 1 - dist / 12)); if (!l.length) { sound.impact(at, 'stone'); sound.thud(at); fx.dust(at, v2.set(-z.lx, 0.2, -z.lz), 0.7); z.state = 'stun'; z.clip = 'shock'; z.t = 0.4; z.age = 0; z.rest = 5; } } else if (z.age > 2.3 || (dist > 5 && (dx * z.lx + dz * z.lz) / dist < -0.3)) { z.state = 'chase'; z.clip = gaitOf(z); z.rest = 4 + Math.random() * 2; } break; }
    case 'dying': if (weeper(z)) { targetY = ground; if (melt(z, dt)) { zs.splice(i, 1); return; } targetY = z.y; break; } z.t += dt * 1.45; if (z.t > 3.3) { z.state = 'corpse'; z.age = 0; } break;
    case 'shocked': z.t += dt * 1.5; z.glow = 1.6 + Math.random() * 2; if (z.t > 6.1) { z.state = 'corpse'; z.glow = 0.5; z.age = 0; } break;
    case 'corpse': if (z.wake && z.age > z.wake) { waken(z); z.hp = TYPE[z.kind].hp * 0.7; sound.groan(v1.set(z.x, 0.5, z.z), true, z.high, z.kind); } break;
    case 'wake': z.t += dt; z.glow = 1.4; if (z.age >= RISING) { z.state = 'chase'; if ((z.felt ?? -9) < time - 0.5) { z.run = true; z.speed = Math.max(z.speed * 1.5, 2.2); z.core = 45; } else z.clip = gaitOf(z); z.wake = 0; } break;
  }
  if (!weeper(z) && (z.state === 'dying' || z.state === 'corpse' || z.state === 'shocked')) { targetY = wet ? 0.2 * Math.min(1, z.t / 3) : ground; if (z.state === 'corpse' && z.age > 14) targetY = -0.8; }
  if (z.state === 'lure') z.yaw += wrap(Math.atan2(dx, dz) + Math.PI - z.yaw) * dt * 2;
  if (move || z.state === 'attack' || z.state === 'rise') {
    // Close and on the same floor: straight at the player. Otherwise follow the way round, up or down.
    let gx = dx / dist, gz = dz / dist; if (z.state !== 'wire' && z.state !== 'swim' && !(level && dist < 3)) { world.space.toward(z.x, z.y, z.z, v2); if (v2.y >= 0) { const ex = v2.x - z.x, ez = v2.z - z.z, l = Math.hypot(ex, ez); if (l > 0.05) { gx = ex / l; gz = ez / l; } } else if (!level || dist > 12) { move = 0; z.clip = crawling(z) ? 'crawl' : z.stand; z.lost += dt; if (z.lost > 7 && dist > 16) { zs.splice(i, 1); return; } } } else z.lost = 0;
    if (z.kind === 'imp' && dist > 2.5) { const s = Math.sin(time * 2.3 + z.id * 2.1) * 0.75, c = Math.sqrt(1 - s * s * 0.5); const x = gx * c - gz * s; gz = gz * c + gx * s; gx = x; } const want = Math.atan2(gx * (move < 0 ? 1 : 1), gz), da = wrap(want - z.yaw); { const quick = z.run ? 5.5 : 3.4, to = Math.max(-quick, Math.min(quick, da * 6)); z.tv = (z.tv ?? 0) + (to - (z.tv ?? 0)) * Math.min(1, dt * 9); z.yaw += z.tv * dt; } // a body has to swing itself round
    if (!z.run && move && z.kind !== 'hunter') move *= 1 + 0.34 * Math.sin(z.t * 4.4 + z.id * 1.7) + 0.12 * Math.sin(z.t * 1.9 + z.id); // the dead lurch: a heave, then a drag
    let mx = gx * move, mz = gz * move; if (dist < 0.85 && level && move) { mx = -mx * 0.3; mz = -mz * 0.3; }
    for (let j = 0; j < zs.length; j++) {
      if (j === i) continue; const o = zs[j]; if (!living(o) || Math.abs(o.y - z.y) > 1.2) continue; const ox = z.x - o.x, oz = z.z - o.z, d2 = ox * ox + oz * oz;
      if (d2 < 0.55 && d2 > 1e-6) { const d = Math.sqrt(d2), k = ((0.74 - d) / d) * 7; mx += ox * k; mz += oz * k; }
    }
    if (T.dead) { mx *= 0.25; mz *= 0.25; }
    else if (level && z.state !== 'swim' && z.state !== 'wire') { const gap = isBig(z.kind) ? 1.7 : z.kind === 'hunter' || z.elite ? 1.3 : z.kind === 'bloater' ? 0.95 : 0.8; if (dist < gap) { z.x = T.pos.x - (dx / dist) * gap; z.z = T.pos.z - (dz / dist) * gap; } }
    if (z.state === 'wire') { z.x += gx * move * dt; z.z += gz * move * dt; mx = mz = 0; }
    if (z.state !== 'wire') { const g = Math.min(1, dt * (z.kind === 'hunter' || z.elite ? 3.2 : z.run ? 6 : 4.6)), ox = z.vx ?? 0, oz = z.vz ?? 0; z.vx = ox + (mx - ox) * g; z.vz = oz + (mz - oz) * g; if (z.vis && dt > 0.002) { const ax = (z.vx - ox) / dt, az = (z.vz - oz) / dt, s = Math.sin(z.yaw), c = Math.cos(z.yaw), q = z.pose; q.fpv -= (ax * s + az * c) * dt * 0.42; q.frv += (ax * c - az * s) * dt * 0.34; } mx = z.vx + (z.kx ?? 0); mz = z.vz + (z.kz ?? 0); } // nobody starts, stops or turns in no time, and the chest comes after the feet
    const real = Math.hypot(z.vx ?? 0, z.vz ?? 0), ax = z.x, az = z.z; v1.set(z.x + mx * dt, z.y, z.z + mz * dt); if (z.state !== 'wire' && z.state !== 'swim') { world.collide(v1, z.kind === 'hunter' ? 0.45 : 0.28); z.x = v1.x; z.z = v1.z; }
    if (z.state === 'swim') { z.x = v1.x; z.z = v1.z; }
    // Blocked head-on: slide around the obstacle.
    if (move && z.state !== 'wire' && z.state !== 'swim' && real > move * 0.5 && Math.hypot(z.x - ax, z.z - az) < real * dt * 0.35 && dist > 1.5) { const s = (Math.sin(time * 0.7 + i) > 0 ? 1 : -1) * move * dt * 0.9; v1.set(z.x - gz * s, z.y, z.z + gx * s); world.collide(v1, 0.28); z.x = v1.x; z.z = v1.z; }
  }
  else if (z.vx) { z.vx *= Math.exp(-dt * 6); z.vz! *= Math.exp(-dt * 6); }
  if (z.kx || z.kz) { const f = Math.exp(-dt * 6.5); z.kx! *= f; z.kz! *= f; if (Math.abs(z.kx!) + Math.abs(z.kz!) < 0.03) z.kx = z.kz = 0; }
  if (z.act?.k === 'burst' && !z.act.done) { /* inside the walls */ } else if (z.state !== 'leap' || z.age < 0.5) z.y += (targetY - z.y) * Math.min(1, dt * (z.state === 'rise' ? 3.6 : z.kind === 'climber' ? 5 : 9));
  // On the wire the climber hangs upside down.
  eul.set(0, z.yaw, z.state === 'wire' ? Math.PI : 0); quat.setFromEuler(eul); v1.set(z.x, z.y + (z.state === 'wire' ? 0.55 : crawling(z) && wet && living(z) ? 0.16 : 0), z.z);
  z.spin = dt > 0.002 ? wrap(z.yaw - yaw0) / dt : z.spin; z.m.compose(v1, quat, v2.set(z.scale * z.girth, z.scale, z.scale * z.girth)); z.row = model.frame(z.clip, z.t, model.loops(z.clip));
}

// ---------- combat ----------
const ray = new THREE.Raycaster().ray, aimDir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), mz = new THREE.Vector3();
let swayX = 0, swayY = 0, drift = 0, /** rounds in this burst, how long until it is over, and how this one wanders */ burstN = 0, burstT = 0, burstS = 0, kickYaw = 0, climbYaw = 0; let shake = 0, hitT = 0, hitHot = false, flashAge = 9, brassLater: { t: number; go: () => void } | null = null;
const wide = (z: Z) => (z.scale > 1.3 ? z.scale : 1);
function cast(origin: THREE.Vector3, dir: THREE.Vector3) {
  ray.origin.copy(origin); ray.direction.copy(dir); let best = world.trace(ray, 120), zed: Z | null = null, part: Part = 'body', barrel: Barrel | null = null; const at = new THREE.Vector3();
  for (const b of world.barrels) {
    if (!b.alive) continue; v1.copy(b.pos); const t = v1.sub(origin).dot(dir); if (t < 0 || t > best + 0.5) continue; ray.at(t, v1);
    if (Math.hypot(v1.x - b.pos.x, v1.z - b.pos.z) < 0.34 && Math.abs(v1.y - b.pos.y) < 0.5) { best = t; barrel = b; }
  }
  for (const z of zs) {
    if (!living(z)) continue; const t = (z.x - origin.x) * dir.x + (z.y + 0.9 - origin.y) * dir.y + (z.z - origin.z) * dir.z; if (t < -1 || t > best + 1.3 * wide(z)) continue;
    v1.copy(origin).addScaledVector(dir, Math.max(t, 0)); if (Math.abs(v1.x - z.x) > 1.4 * wide(z) || Math.abs(v1.z - z.z) > 1.4 * wide(z) || Math.abs(v1.y - z.y - 0.9 * wide(z)) > 1.9 * wide(z)) continue;
    const h = model.raycast(ray, best, z.m, z.row, z.mask, z.skin); if (h && !(h.point.y < WATER && world.wet(h.point.x, h.point.z))) { best = h.dist; zed = z; part = h.part; barrel = null; at.copy(h.point); }
  }
  if (!zed) ray.at(best, at);
  return { dist: best, z: zed, part, barrel, at };
}
/** Listen to the street: how far the walls are on each side decides the echo of this shot. */
function probe() {
  const w: { d: number; pan: number }[] = []; let near = 0; for (const [a, pan] of [[0, 0], [Math.PI / 2, -0.85], [Math.PI, 0], [-Math.PI / 2, 0.85]] as const) { ray.origin.set(P.pos.x, P.pos.y + 1.6, P.pos.z); ray.direction.set(-Math.sin(P.yaw + a), 0.02, -Math.cos(P.yaw + a)); const d = world.trace(ray, 60); if (d < 5) near++; if (d < 59) w.push({ d, pan }); } sound.walls(w, near >= 3 ? 0.15 : world.space.over(P.pos.x, P.pos.z, P.pos.y) < P.pos.y + 7 ? 0.5 : 1);
}
/** A shot carries: those standing near enough turn and run. */
let rouseT = 0; function rouse(r: number, at = P.pos) { if (net.guest) { if (time - rouseT > 0.4) { rouseT = time; net.send({ t: 'rouse', r }); } return; } for (const z of zs) if (z.state === 'lure' && z.kind !== 'mimic' && Math.hypot(z.x - at.x, z.z - at.z) < r && Math.abs(z.y - at.y) < 4 && Math.random() < 0.6) startle(z); }
/** Nothing left for this one: take the next gun that still has rounds, or the blade. */
function runDry() { speak('dry'); if (ONCE.includes(gun.id)) { gun.owned = false; sound.motor(null, 0); } const i = guns.findIndex((g) => g.owned && g !== gun && (g.ammo > 0 || arsenal.spare(g) > 0)); if (i >= 0) { say(L(`${gun.label}: out of ammo`, `${gun.label} กระสุนหมด`), 1.4); swap(i); } else { say(L('Every gun is empty. Use your melee weapon', 'กระสุนหมดทุกกระบอก ใช้อาวุธประชิด'), 2.2); arm(true); } }
let spool = 0; const burning = new Map<Z, number>();
/** Fire clings: whoever it touches burns for a while. */
const lit3 = new WeakSet<Z>();
function ignite(z: Z, t: number) { if (!living(z)) return; if (net.guest) { if (!burnOut.includes(z.id)) burnOut.push(z.id); if (!lit3.has(z)) { lit3.add(z); rank.now.burns++; } return; } z.by = striker || net.me; if (!burning.has(z)) { if (z.by === net.me) rank.now.burns++; if (Math.random() < 0.6) sound.cry(v1.set(z.x, 1.4, z.z), 'rage', z.high); if (z.state === 'lure') startle(z); if (z.state === 'wire') drop(z); } burning.set(z, Math.max(burning.get(z) ?? 0, t)); }
function stepBurning(dt: number) { for (const [z, t] of burning) { if (t <= 0 || !zs.includes(z) || !living(z) || (wetAt(z) && t < 0.6)) { burning.delete(z); continue; } burning.set(z, t - dt); z.hp -= dt * (z.kind === 'hunter' ? 26 : 42); z.tint = Math.max(0.16, z.tint - dt * 0.12); if (Math.random() < dt * 26) fx.flame(v1.set(z.x + (Math.random() - 0.5) * 0.4, z.y + 0.4 + Math.random() * 1.1, z.z + (Math.random() - 0.5) * 0.4), 0.55); if (z.hp <= 0) { burning.delete(z); kill(z); } } }
function spray(from: THREE.Vector3, dir: THREE.Vector3) {
  fx.jet(mz, dir); for (const z of zs) { if (!living(z)) continue; v1.set(z.x - from.x, z.y + 1 - from.y, z.z - from.z); const d = v1.length(); if (d > gun.range || v1.dot(dir) < d * (d < 2 ? 0.7 : 0.93)) continue; ray.origin.copy(from); ray.direction.copy(v1).divideScalar(d); if (world.trace(ray, d) < d - 0.4) continue; ignite(z, 4); z.flinch = 0.12; if (net.guest) continue; z.hp -= gun.damage; if (z.hp <= 0) { burning.delete(z); kill(z); } }
  for (const b of world.barrels) if (b.alive && v1.copy(b.pos).sub(from).length() < gun.range && v1.normalize().dot(dir) > 0.95) explode(b);
}
/** The chain bites whatever is within reach in front, again and again. */
function rip() {
  let n = 0; const fx0 = -Math.sin(P.yaw), fz0 = -Math.cos(P.yaw); for (const z of [...zs]) { if (!living(z) || Math.abs(z.y - P.pos.y) > 1.5 || n > 3) continue; const dx = z.x - P.pos.x, dz = z.z - P.pos.z, d = Math.hypot(dx, dz) || 1; if (d > gun.range || (d > 0.7 && (dx * fx0 + dz * fz0) / d < 0.76)) continue; n++; const part: Part = pickOne<Part>(['body', 'body', 'armR', 'head', 'legL']), at = model.joint(part === 'head' ? 'head' : 'body', z.row, z.m, new THREE.Vector3(), z.skin), dir = new THREE.Vector3(dx / d, 0.12, dz / d); damage(z, part, gun.damage, dir, at); if (living(z)) z.flinch = 0.5; fx.blood(at, dir.multiplyScalar(-0.6).setY(0.9), 13); if (Math.random() < 0.35) sound.thwack(at, true); }
  if (n) { hitT = 1; shake = Math.max(shake, 0.22); view.rumble(0.9); return; } ray.origin.set(P.pos.x, P.pos.y + 1.35, P.pos.z); ray.direction.set(fx0, 0, fz0); const d = world.trace(ray, 1.5); if (d < 1.45 && world.hitKind !== 'water') { fx.sparks(ray.at(d, v1), 6); shake = Math.max(shake, 0.2); }
}
/** Lightning takes the one you aim at, then jumps to its neighbours. */
function bolt(start: THREE.Vector3, dir: THREE.Vector3) {
  const h = cast(start, dir), pts = [mz.clone(), h.at.clone()]; if (h.barrel) explode(h.barrel); let from = h.at.clone(), power = gun.damage; const done = new Set<Z>(); let z = h.z; if (!z && h.dist < gun.range) z = zs.filter((q) => living(q) && Math.hypot(q.x - from.x, q.y + 1 - from.y, q.z - from.z) < 1.6)[0] ?? null;
  for (let i = 0; z && i < 7; i++) { done.add(z); const at = new THREE.Vector3(z.x, z.y + 1.15, z.z); if (i) pts.push(at); z.glow = 3; bodies.strike(z.pose, dir.x, dir.z, z.yaw, 'body', 2.6); damage(z, 'body', power, dir, at); if (living(z)) z.flinch = 0.9; power *= 0.82; from = at; let b: Z | null = null, d = 4.6; for (const q of zs) { if (done.has(q) || !living(q)) continue; const e = Math.hypot(q.x - from.x, q.y - from.y + 1.1, q.z - from.z); if (e < d) { d = e; b = q; } } z = b; }
  fx.zap(pts); if (done.size) { hitT = 1; sound.ding(true); } else if (h.dist < 119) fx.impact(h.at, world.hitNormal.clone(), 'metal');
}

// ---------- blades, grenades and medicine ----------
/** Put the gun away and hold the melee weapon, or the other way round. */
function arm(on: boolean) { if (wield === on) return; wield = on; if (reloading > 0) { reloading = 0; view.stop(); } cool = 0.25; sound.foley('cloth', 0.6); }
function strike() {
  did.swings++;
  if (swing.busy || P.dead || healT > 0) return; if (net.live) net.send({ t: 'slash' }); const m = MELEE[arsenal.melee]; if (reloading > 0) { reloading = 0; view.stop(); } const tired = P.stamina < m.cost; P.stamina = Math.max(0, P.stamina - m.cost); swing.start(m.id, m.time * (tired ? 1.45 : 1)); cool = Math.max(cool, m.time * 0.9); sound.whoosh(m.time > 0.6 ? 1 : m.time > 0.5 ? 0.5 : 0); P.running = false; if (P.speed < 5 && !P.air) { P.vel.x += -Math.sin(P.yaw) * 1.4; P.vel.z += -Math.cos(P.yaw) * 1.4; }
}
function land() {
  const m = MELEE[arsenal.melee], from = v2.set(P.pos.x, P.pos.y + 1.5, P.pos.z).clone(), fx0 = -Math.sin(P.yaw), fz0 = -Math.cos(P.yaw), side = new THREE.Vector3(-fz0, 0, fx0), l: { z: Z; d: number }[] = []; shake = Math.max(shake, 0.16);
  for (const z of zs) { if (!living(z) || Math.abs(z.y - P.pos.y) > 1.5) continue; const dx = z.x - P.pos.x, dz = z.z - P.pos.z, d = Math.hypot(dx, dz); if (d > m.reach + 0.25 || (d > 0.6 && (dx * fx0 + dz * fz0) / d < Math.cos(m.arc / 2 + 0.12))) continue; ray.origin.copy(from); ray.direction.set(dx / d, 0, dz / d); if (world.trace(ray, d) < d - 0.25) continue; l.push({ z, d }); }
  l.sort((a, b) => a.d - b.d); let n = 0; const before = kills;
  for (const { z, d } of l.slice(0, m.cleave)) {
    const unaware = z.state === 'lure', low = crawling(z), q = Math.random(), part: Part = low ? 'head' : unaware || q < 0.34 ? 'head' : q < 0.5 ? 'armR' : 'body', at = model.joint(part === 'head' ? 'head' : 'body', z.row, z.m, new THREE.Vector3(), z.skin), dir = new THREE.Vector3((z.x - P.pos.x) / d, 0.05, (z.z - P.pos.z) / d).addScaledVector(side, (n % 2 ? 1 : -1) * 0.35).normalize(); force = m.shove; const dmg = m.damage * (unaware ? 3 : 1) * (n ? 0.75 : 1) * (1 + 0.4 * charms.n('fist')); if (charms.n('fist')) mend(2); how3.set(z, 'hand'); if (m.blade && part === 'armR') z.limb.armR -= dmg; damage(z, part, dmg, dir, at); force = null; if (living(z) && z.kind !== 'hunter' && z.kind !== 'bloater') z.flinch = m.blade ? 0.35 : 0.7; fx.blood(at, dir, m.blade ? 16 : 8); sound.thwack(at, m.blade); n++;
  }
  if (n) { hitT = 1; hitHot = kills > before; shake = Math.max(shake, 0.34); view.dipBy(0.2); rouse(5); return; }
  camera.getWorldDirection(aimDir); const h = cast(from, aimDir.clone()), wall = world.space.hitWall, wn = world.hitNormal.clone(); if (h.barrel && h.dist < m.reach) return; { const o = loose.shot(from, aimDir, Math.min(m.reach, h.dist), 4, m.damage * 1.6); if (o) { fx.impact(o, v2.copy(aimDir).negate().clone(), 'wood'); shake = Math.max(shake, 0.2); } } ruinAt(from, aimDir.clone(), Math.min(m.reach, h.dist), h.dist < m.reach && breach.at(h.at) === null && world.hitKind !== 'water' ? wall : null, h.at, wn, m.damage * (m.blade && m.id !== 'axe' ? 0.8 : 2.2), 0.3); if (h.dist < m.reach && world.hitKind !== 'water') { const soft = breach.at(h.at) !== null; fx.impact(h.at, world.hitNormal.clone(), world.hitKind, !soft); if (soft) { sound.impact(h.at, world.hitKind); crackAt(h.at, aimDir.clone(), m.damage * (m.blade && m.id !== 'axe' ? 0.35 : 0.8)); } else sound.clang(h.at); shake = Math.max(shake, 0.3); rouse(8); }
}
interface Thrown { by: number; p: THREE.Vector3; v: THREE.Vector3; t: number; kind: 'frag' | 'molotov'; mesh: THREE.Mesh; spin: number }
const thrown: Thrown[] = [], pyres: { p: THREE.Vector3; t: number; f: { p: THREE.Vector3; s: number; t: number }[]; lamp: (typeof world.lamps)[number] }[] = [];
function toss() {
  if (swing.busy || P.dead || healT > 0) return; let k = arsenal.throwing; if (!arsenal.count[k]) { k = k === 'frag' ? 'molotov' : 'frag'; if (!arsenal.count[k]) { say(L('No grenades left', 'ไม่มีระเบิดเหลือ'), 1.4); return; } arsenal.throwing = k; } if (reloading > 0) { reloading = 0; view.stop(); } if (!arsenal.endless) arsenal.count[k]--; did.thrown++; swing.start(k, 0.78, true); cool = Math.max(cool, 0.75); sound.foley('gear', 0.7); speak('throw');
}
function release() {
  const k = swing.what as 'frag' | 'molotov', src = arsenal.models.get(k)!, mesh = new THREE.Mesh(src.geometry, src.material); camera.getWorldDirection(aimDir); right.set(1, 0, 0).applyQuaternion(camera.quaternion); const p = new THREE.Vector3(P.pos.x, P.pos.y + 1.52 - P.low * 0.5, P.pos.z).addScaledVector(right, 0.22).addScaledVector(aimDir, 0.45); ray.origin.set(P.pos.x, p.y, P.pos.z); ray.direction.copy(aimDir); if (world.trace(ray, 0.7) < 0.7) p.addScaledVector(aimDir, -0.45); scene.add(mesh); sound.whoosh(0.2); thrown.push({ by: net.me, p, v: aimDir.clone().multiplyScalar(15.5).add(new THREE.Vector3(P.vel.x * 0.6, 3.1, P.vel.z * 0.6)), t: k === 'frag' ? 2.3 : 6, kind: k, mesh, spin: Math.random() * 6 }); { const g = thrown[thrown.length - 1]; if (net.live) net.send({ t: 'throw', k, p: g.p.toArray(), v: g.v.toArray() }); }
}
/** A grenade somebody else threw. */
function caught(by: number, k: 'frag' | 'molotov', p: number[], v: number[]) { const src = arsenal.models.get(k)!, mesh = new THREE.Mesh(src.geometry, src.material); scene.add(mesh); thrown.push({ by, p: new THREE.Vector3(...p), v: new THREE.Vector3(...v), t: k === 'frag' ? 2.3 : 6, kind: k, mesh, spin: 0 }); }
/** A patch of floor that burns for `t` seconds. */
function pyreAt(at: THREE.Vector3, t: number) { const f = Array.from({ length: 7 }, (_, q) => ({ p: new THREE.Vector3(at.x + Math.cos(q * 2.4) * 0.72 * Math.sqrt(q), at.y + 0.12, at.z + Math.sin(q * 2.4) * 0.72 * Math.sqrt(q)), s: 1.15, t: 0 })), lamp = { x: at.x, y: at.y + 1.1, z: at.z, c: 0xff7a28, k: 26, r: 15, bad: 2 }; world.lamps.push(lamp); world.ruin.fires.push(...f); pyres.push({ p: at, t, f, lamp }); }
function stepThrown(dt: number) {
  for (let i = thrown.length - 1; i >= 0; i--) {
    const g = thrown[i]; g.t -= dt; const sp = g.v.length(); let burst = g.t < 0;
    if (sp > 0.25) { ray.origin.copy(g.p); ray.direction.copy(g.v).divideScalar(sp); const d = world.trace(ray, sp * dt + 0.06), nrm = world.hitNormal.clone(), kind = world.hitKind; let body = false; if (g.kind === 'molotov') body = zs.some((z) => living(z) && Math.hypot(z.x - g.p.x, z.z - g.p.z) < 0.45 && g.p.y > z.y && g.p.y < z.y + 1.8);
      if (d < sp * dt + 0.06 || body) { if (g.kind === 'molotov') burst = true; else if (kind === 'water') { fx.splash(g.p, 8); sound.splash(g.p, 0.4); g.v.multiplyScalar(0.12); } else { g.p.addScaledVector(ray.direction, Math.max(0, d - 0.05)); g.v.addScaledVector(nrm, -1.42 * g.v.dot(nrm)).multiplyScalar(0.62); if (sp > 1.4) sound.clang(g.p); } } else g.p.addScaledVector(g.v, dt); }
    const floor = world.ground(g.p.x, g.p.z, g.p.y); if (g.p.y < floor + 0.04) { g.p.y = floor + 0.04; if (g.kind === 'molotov') burst = true; else { g.v.y = Math.abs(g.v.y) > 1 ? Math.abs(g.v.y) * 0.34 : 0; g.v.x *= 0.7; g.v.z *= 0.7; } } else g.v.y -= 11 * dt;
    g.mesh.position.copy(g.p); g.spin += dt * Math.min(14, sp * 1.6); g.mesh.rotation.set(g.spin, g.spin * 0.3, 0.4); if (g.kind === 'molotov' && Math.random() < dt * 40) fx.flame(v1.copy(g.p), 0.25);
    if (!burst) continue; scene.remove(g.mesh); thrown.splice(i, 1); striker = g.by; if (!net.guest) rouse(32, g.p); if (g.kind === 'frag') { const at = g.p.clone().setY(Math.max(g.p.y, WATER) + 0.25); fx.fire(at); sound.boom(at); blast(at, 5.4, 300, 2); shake = Math.max(shake, 0.4); }
    else { const at = g.p.clone().setY(world.ground(g.p.x, g.p.z, g.p.y + 0.4)); if (at.y < WATER) at.y = WATER; sound.glass(at); fx.fire(at.clone().setY(at.y + 0.3)); pyreAt(at, 9); for (const z of zs) if (living(z) && Math.hypot(z.x - at.x, z.z - at.z) < 2.4 && Math.abs(z.y - at.y) < 1.8 && !net.guest) ignite(z, 5); } striker = 0;
  }
  for (let i = pyres.length - 1; i >= 0; i--) { const q = pyres[i]; if ((q.t -= dt) < 0) { world.ruin.fires = world.ruin.fires.filter((f) => !q.f.includes(f)); world.lamps.splice(world.lamps.indexOf(q.lamp), 1); pyres.splice(i, 1); continue; } for (const z of zs) if (living(z) && Math.hypot(z.x - q.p.x, z.z - q.p.z) < 2.1 && Math.abs(z.y - q.p.y) < 1.5 && !net.guest) ignite(z, 3.5); if (P.pos.distanceTo(q.p) < 1.9 && Math.random() < dt * 3) hurt(5); }
}
// ---------- friends for somebody alone ----------
const squad: Bot[] = []; let botsWanted = Math.max(0, Math.min(3, +(store('bots', '2')) || 0));
/** As many as were asked for, beside you at the start. Every one of them is somebody you did not pick. */
function muster() { for (const b of squad.splice(0)) { mates.delete(b.id); b.go(scene); } if (net.room || mode === 'stress' || (params.has('auto') && !params.has('bots'))) return; const n = params.has('bots') ? +params.get('bots')! : botsWanted; IDS.filter((q) => q !== heroId).slice(0, n).forEach((id, i) => { const h = stage.cast[id]; h.root.visible = true; const b = new Bot(101 + i, id, h, scene, world, guns, P.pos); b.catchUp(P.pos, P.yaw + i * 1.4); squad.push(b); mates.set(b.id, b.mate); void talk.ready(id); }); if (squad.length) setTimeout(() => running && squad[0] && talk.cue(squad[0].who, 'start', { at: squad[0].pos }), 9000); }
const botHands = {
  clear: (a: THREE.Vector3, b: { x: number; y: number; z: number }) => { ray.origin.set(a.x, a.y + 1.45, a.z); ray.direction.set(b.x - a.x, b.y + 1.1 - a.y - 1.45, b.z - a.z); const d = ray.direction.length(); ray.direction.divideScalar(d); return world.trace(ray, d) > d - 0.4; },
  shoot: (b: Bot, to: object, hit: boolean, head: boolean) => { const z = to as Z, g = b.gun, from = (b.mate.muzzle ?? b.mate.hero.root).getWorldPosition(new THREE.Vector3()), at = model.joint(head ? 'head' : 'body', z.row, z.m, new THREE.Vector3(), z.skin); if (!hit) at.add(v2.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.4) * 0.9, (Math.random() - 0.5) * 1.3)); const dir = at.clone().sub(from).normalize(); fx.muzzle(from, dir, g.flash * 0.7); fx.sparks(from, 1); fx.tracer(from, [hit ? at : at.clone().addScaledVector(dir, 6)]); sound.shotAt(from, g.id); if (!hit) return; striker = b.id; force = 3; damage(z, head ? 'head' : Math.random() < 0.14 ? 'legL' : 'body', g.pellets > 1 ? 74 * Math.max(0.4, 1 - z.far / 40) : g.damage * 0.62, dir, at); force = null; striker = 0; },
  hack: (b: Bot, to: object) => { const z = to as Z; setTimeout(() => { if (!living(z) || b.dead) return; const at = model.joint('body', z.row, z.m, new THREE.Vector3(), z.skin), dir = at.clone().sub(b.pos).setY(0.1).normalize(); striker = b.id; force = 5; damage(z, 'body', 70, dir, at); force = null; striker = 0; sound.thwack(at, true); if (living(z)) z.flinch = 0.6; }, 200); },
  skill: (b: Bot) => { const by = (r: number, f = -1) => zs.filter((z) => living(z) && z.state !== 'lure' && z.state !== 'posed' && Math.abs(z.y - b.pos.y) < 1.8 && Math.hypot(z.x - b.pos.x, z.z - b.pos.z) < r && ((z.x - b.pos.x) * -Math.sin(b.yaw) + (z.z - b.pos.z) * -Math.cos(b.yaw)) > f * Math.hypot(z.x - b.pos.x, z.z - b.pos.z)).length; let go = false;
    if (b.who === 'rescue') go = !P.dead && P.hp < 50 && b.pos.distanceTo(P.pos) < 7.5 || squad.some((q) => !q.dead && q.hp < 35 && q.pos.distanceTo(b.pos) < 7.5); else if (b.who === 'police') go = by(8) >= 6; else if (b.who === 'rider') go = by(2.6) >= 2; else go = by(6, 0.5) >= 5 && Math.hypot(b.pos.x - Math.sin(b.yaw) * 2.6 - P.pos.x, b.pos.z - Math.cos(b.yaw) * 2.6 - P.pos.z) > 3.4;
    if (!go) { b.knack = 0.7; return; } b.knack = SKILLS[b.who].cool * 1.25; if (b.who === 'auntie') b.mate.toss(); perform(b.who, b.pos.clone(), b.yaw, b.id); if (b.who === 'rider') { striker = b.id; for (const z of zs) if (living(z) && !z.elite && z.kind !== 'hunter' && Math.hypot(z.x - b.pos.x, z.z - b.pos.z) < 2.6 && Math.abs(z.y - b.pos.y) < 1.2) { const d = new THREE.Vector3(z.x - b.pos.x, 0.4, z.z - b.pos.z).normalize(); shoved(z, d.x * 7, 3, d.z * 7, 'body'); fell(z, 1.2); } striker = 0; } },
  say: (b: Bot, cue: string) => void talk.cue(b.who, cue, { at: b.pos }),
};
function stepSquad(dt: number) { if (!squad.length) return; const l = zs.filter((z) => living(z) && z.far < 34 && z.state !== 'lure' && z.state !== 'trance' && z.state !== 'wire' && z.state !== 'posed'), me = { pos: P.pos, yaw: P.yaw, dead: P.dead > 0, crouch: P.crouch }; for (const b of squad) b.step(dt, time, me, l, squad, botHands as unknown as import('./bots').Hands2, lone.phase !== ''); world.space.use(0); }
// ---------- what only this survivor can do ----------
const knack = { wait: 0, t: 0, shown: '' };
function skill() {
  if (P.dead || !running || swing.busy || healT > 0) return; const s = SKILLS[heroId]; if (knack.wait > 0) { say(L(`${s.name}: ${Math.ceil(knack.wait)} s`, `${s.name}: อีก ${Math.ceil(knack.wait)} วิ`), 1); return; }
  knack.wait = s.cool * (1 - 0.2 * charms.n('craft')); knack.t = s.secs; say(s.name, 1.4); if (net.live) net.send({ t: 'skill', h: heroId, p: P.pos.toArray(), yaw: +P.yaw.toFixed(3) }); if (heroId === 'auntie') { swing.start('molotov', 0.7, true); swing.t = 0.05; cool = Math.max(cool, 0.7); oilT = 0.3; } else perform(heroId, P.pos.clone(), P.yaw, net.me); speak('spree');
}
let oilT = 0;
/** What everybody sees; the leader's game (or your own, alone) also does it to the dead. */
function perform(h: HeroId, p: THREE.Vector3, yaw: number, by: number) {
  const mine = by === net.me, near = p.distanceTo(P.pos), fx0 = -Math.sin(yaw), fz0 = -Math.cos(yaw); striker = by;
  if (h === 'rescue') { sound.pickup('med'); sound.chime(); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.28; fx.particle(v1.set(p.x + Math.cos(a) * 0.6, p.y + 0.2, p.z + Math.sin(a) * 0.6), Math.cos(a) * 3.4, 0.5 + Math.random() * 0.7, Math.sin(a) * 3.4, 0.5, 1.1, 0.75, 0.5, 0.05, 0.9, 0.2, 0, 0.5, 1.6); } if ((mine || near < 8) && !P.dead) { P.hp = Math.min(100, P.hp + 45); numb = 8; if (!mine) say(L('A friend patched you up', 'เพื่อนช่วยทำแผลให้'), 1.6); } for (const b of squad) if (!b.dead && b.pos.distanceTo(p) < 8) b.hp = Math.min(100, b.hp + 45); }
  else if (h === 'police') { sound.whistle(p); fx.ripple(p.x, p.z, 2); if (!net.guest) for (const z of zs) { if (!living(z) || Math.hypot(z.x - p.x, z.z - p.z) > 10 || Math.abs(z.y - p.y) > 2.5 || z.state === 'wire' || z.state === 'swim' || z.rag > 0 || z.state === 'wake' || z.state === 'leap') continue; if (z.elite || z.kind === 'hunter') { z.flinch = 1.2; continue; } if (z.state === 'lure') startle(z); z.state = 'stun'; z.clip = 'shock'; z.t = 0.4; z.age = 0; z.still = 3; } }
  else if (h === 'rider') { sound.rev(p); if (mine) P.stamina = 100; }
  else { const at = new THREE.Vector3(p.x + fx0 * 2.6, p.y, p.z + fz0 * 2.6); sound.glass(at); sound.hiss(at); for (let i = 0; i < 46; i++) { const a = yaw + (Math.random() - 0.5) * 1.1, v = 4 + Math.random() * 5; fx.flame(v1.set(p.x + fx0 * 0.6 - Math.sin(a) * v * 0.45, p.y + 0.3 + Math.random() * 0.9, p.z + fz0 * 0.6 - Math.cos(a) * v * 0.45), 0.7 + Math.random() * 0.4); } const y = world.ground(at.x, at.z, p.y + 0.4); pyreAt(at.setY(Math.max(y, WATER)), 7); if (!net.guest) for (const z of zs) { const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz) || 1; if (living(z) && d < 6 && Math.abs(z.y - p.y) < 1.8 && (dx * fx0 + dz * fz0) / d > 0.62) { ignite(z, 5); z.flinch = 0.5; } } }
  striker = 0;
}
/** Pain held off for a while. */ let numb = 0;
function stepSkill(dt: number) {
  knack.wait = Math.max(0, knack.wait - dt * (mission.mode === 'loot' ? 1.3 : 1)); knack.t = Math.max(0, knack.t - dt); numb = Math.max(0, numb - dt); if (oilT > 0 && (oilT -= dt) <= 0) perform('auntie', P.pos.clone(), P.yaw, net.me);
  if (heroId === 'rider' && knack.t > 0) { P.stamina = 100; if (P.speed > 4) { if (Math.random() < dt * 30) fx.dust(v1.copy(P.pos).setY(P.pos.y + 0.1), tpUp, 0.08); for (const z of zs) { if (!living(z) || z.elite || z.kind === 'hunter' || z.state === 'down' || Math.abs(z.y - P.pos.y) > 1.2) continue; const dx = z.x - P.pos.x, dz = z.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 1.15 || (dx * P.vel.x + dz * P.vel.z) < 0) continue; const k = new THREE.Vector3(P.vel.x, 1.2, P.vel.z).normalize(); force = 9; damage(z, 'body', 42, k, v1.set(z.x, z.y + 1, z.z).clone()); force = null; if (!net.guest) fell(z, 1.2); shake = Math.max(shake, 0.3); } } }
  const s = SKILLS[heroId]; for (const id of ['#k-skill', '#bz']) { const e = $(id); if (knack.shown !== heroId) (id === '#bz' ? e : e.firstElementChild!).innerHTML = s.svg; e.style.setProperty('--full', String(1 - knack.wait / s.cool)); e.classList.toggle('ready', knack.wait <= 0); e.classList.toggle('on', knack.t > 0); } knack.shown = heroId;
}
/** Bandage up: takes a moment, both hands busy. */
function patch() { if (healT > 0 || P.dead || swing.busy) return; if (P.hp > 96) { say(L('You are not hurt', 'ยังไม่บาดเจ็บ'), 1.2); return; } if (!arsenal.count.medkit) { say(L('No medkits', 'ไม่มีกล่องยา'), 1.4); return; } if (reloading > 0) { reloading = 0; view.stop(); } arsenal.count.medkit--; did.healed++; healT = 1.7; cool = 1.7; sound.pickup('med'); }
const LABEL: Record<string, string> = { get frag() { return L('Grenade', 'ระเบิดมือ'); }, get molotov() { return L('Firebomb', 'ระเบิดขวด'); }, get medkit() { return L('Medkit', 'กล่องยา'); }, get ammo_pistol() { return L('Pistol ammo', 'กระสุนปืนพก'); }, get ammo_rifle() { return L('Rifle ammo', 'กระสุนไรเฟิล'); }, get ammo_shell() { return L('Shotgun shells', 'กระสุนลูกซอง'); }, get ammo_special() { return L('Special ammo', 'ลังอาวุธพิเศษ'); } };
let fullAt = -9;
/** Picks up what lies underfoot; returns false when there is no room for it. */
function grab(kind: Loot): boolean {
  const got = (t: string, k: 'ammo' | 'med' | 'arm' = 'ammo') => { sound.pickup(k); void t; speak(k === 'med' ? 'med' : k === 'ammo' ? 'ammo' : kind.startsWith('gun_') && (SPECIAL.includes(kind.slice(4) as GunId) || ONCE.includes(kind.slice(4) as GunId)) ? 'big' : kind.startsWith('gun_') || kind in MELEE ? 'gun' : 'ammo'); return true; };
  if (kind === 'medkit' || kind === 'frag' || kind === 'molotov') { const top = { medkit: 3, frag: 5, molotov: 4 }[kind]; if (arsenal.count[kind] >= top) return false; arsenal.count[kind]++; return got(L(`Got ${LABEL[kind]}`, `ได้${LABEL[kind]}`), kind === 'medkit' ? 'med' : 'arm'); }
  const full = () => { if (time - fullAt > 2.5) { fullAt = time; say(L('Your ammo is full', 'กระสุนเต็มแล้ว'), 1.3); } return false; }, mine = guns.filter((g) => g.owned && !SPECIAL.includes(g.id) && !ONCE.includes(g.id));
  /** Rounds nobody here can fire are no use: a box always holds something for a gun you carry. */
  const box = (want: Ammo | null, times = 1) => { const has = mine.some((g) => POOL_OF[g.id] === want), l = has ? [want!] : [...new Set([gun, ...mine].filter((g) => mine.includes(g)).map((g) => POOL_OF[g.id]))]; for (const k of l) { const n = arsenal.add(k, (({ pistol: 28, rifle: 30, shell: 8, bolt: 8 } as Record<string, number>)[k] ?? 0) * times); if (n) return n; } return 0; };
  if (kind === 'ammo_special') { const l = guns.filter((g) => g.owned && SPECIAL.includes(g.id)); if (!l.length) { return box(null, 2) ? got('') : full(); } let n = 0; for (const g of l) n += arsenal.add(POOL_OF[g.id], g.id === 'lmg' ? 60 : g.id === 'flamer' ? 80 : g.id === 'arc' ? 8 : 5); return n ? got(L('Got special ammo', 'ได้กระสุนอาวุธพิเศษ')) : full(); }
  if (kind.startsWith('ammo_')) return box(kind.slice(5) as Ammo) ? got('') : full();
  if (kind.startsWith('gun_')) { const i = guns.findIndex((g) => g.id === kind.slice(4)), g = guns[i]; const fresh = !g.owned; if (fresh) { g.owned = true; g.ammo = g.mag; } if (!fresh && ONCE.includes(g.id)) { if (g.ammo >= g.mag) return false; g.ammo = g.mag; return got(L(`${g.label} refilled`, `เติม${g.label}เต็มแล้ว`), 'arm'); } const n = arsenal.add(POOL_OF[g.id], g.id === 'pistol' ? 0 : g.id === 'revolver' ? 24 : g.id === 'sniper' ? 15 : g.id === 'crossbow' ? 10 : g.id === 'double' ? 12 : g.id === 'rifle' || g.id === 'ak' ? 45 : g.id === 'shotgun' ? 10 : g.id === 'smg' ? 34 : g.id === 'lmg' ? 60 : g.id === 'flamer' ? 80 : g.id === 'arc' ? 8 : 6); if (!fresh && !n) return full(); got(fresh ? L(`Got ${g.label}`, `ได้${g.label}`) : L(`${g.label} ammo +${n}`, `กระสุน${g.label} +${n}`), 'arm'); if (fresh) { arm(false); swap(i); } return true; }
  const m = kind as MeleeId; if (arsenal.owned.has(m)) return false; arsenal.owned.add(m); arsenal.melee = m; got(L(`Got ${MELEE[m].label}`, `ได้${MELEE[m].label}`), 'arm'); if (wield) sound.foley('cloth', 0.6); return true;
}
function stepLoot(dt: number) {
  if (healT > 0) { const was = healT; healT -= dt; if (was > 0.35 && healT <= 0.35) { P.hp = Math.min(100, P.hp + 70); say(L('Patched up', 'ทำแผลแล้ว'), 1.2); } }
  if (!P.dead) for (const q of arsenal.items) { if (q.gone || Math.abs(q.y - P.pos.y) > 1.5) continue; const d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (d < 9 && Math.random() < dt * 0.9) fx.particle(v1.set(q.x + (Math.random() - 0.5) * 0.3, q.y + 0.1 + Math.random() * 0.15, q.z + (Math.random() - 0.5) * 0.3), 0, 0.25, 0, 1.5, 1.15, 0.6, 0.8, 0.022, 0.8, 0); if (d < 1.45 + 1.3 * charms.n('luck') && !(q.kind in MELEE) && (!q.kind.startsWith('gun_') || guns.some((g) => g.owned && 'gun_' + g.id === q.kind)) && grab(q.kind)) arsenal.take(q); }
}
/** The dead still carry what they carried. */
function spoils(z: Z) { const q = Math.random() / (z.by === net.me ? 1 + 0.6 * charms.n('luck') : 1), y = world.ground(z.x, z.z, z.y); if (z === lone.gift) { lone.gift = null; const h = Math.max(y, WATER); leave('medkit', z.x, h, z.z); leave('ammo_special', z.x + 0.5, h, z.z + 0.3); leave('frag', z.x - 0.4, h, z.z + 0.4); return; } if (mode === 'stress' || y < WATER || q > 0.2) return; const low = guns.filter((g) => g.owned && !SPECIAL.includes(g.id) && g.id !== 'pistol').every((g) => arsenal.spare(g) < g.mag); leave(q < 0.018 ? 'medkit' : q < 0.03 ? 'frag' : q < 0.038 ? 'molotov' : q < (low ? 0.2 : 0.13) ? (['ammo_pistol', 'ammo_rifle', 'ammo_shell'] as const)[Math.floor(Math.random() * 3)] : 'ammo_pistol', z.x, y, z.z); } // where it stood, so never inside a wall

let shotSeen = true, shotT = 0;
function fire() {
  if (gun.pump && reloading > 0 && gun.ammo > 0) { reloading = 0; view.stop(); cool = 0.18; } if (cool > 0 || reloading > 0 || P.dead || P.sprint > 0.45 || swing.busy || healT > 0 || (gun.id === 'minigun' && trigger && spool < 0.8)) return;
  if (gun.ammo <= 0) { sound.click(); cool = 0.25; if (arsenal.spare(gun) > 0) reload(); else runDry(); return; }
  gun.ammo--; did.shots++; cool = gun.rate; shotSeen = false; if (gun.id !== 'saw') probe(); sound.shot(gun.id); if (gun.pump) { setTimeout(() => sound.foley('pumpback', 0.55), 290); setTimeout(() => sound.foley('pumpfwd', 0.6), 470); } else if (gun.boltAction) { if (gun.ammo) { setTimeout(() => sound.foley('boltback', 0.75), gun.rate * 480); setTimeout(() => sound.foley('boltfwd', 0.8), gun.rate * 700); } } else if (!gun.auto) setTimeout(() => sound.foley('reset', 0.4), 90); if (gun.auto && gun.ammo < 6) sound.foley('dry', 0.28 + 0.07 * (6 - gun.ammo)); if (!gun.ammo && (gun.auto || gun.id === 'pistol')) sound.foley('boltback', 0.5);
  rouse(gun.quiet ? 4 : gun.id === 'saw' ? 14 : gun.id === 'sniper' ? 34 : 24); shake = Math.max(shake, Math.min(0.75, 0.16 + gun.kick * 6.5)); view.fire(gun, P.aim, gun.ammo); heat = Math.min(1, heat + (gun.auto ? 0.045 : 0.12)); { // the push goes back along the barrel, above the shoulder, so the muzzle climbs; the longer the burst the more it is dragged to one side
    const [side, wander, back] = gun.drag, hold = (heroId === 'police' && knack.t > 0 ? 0.45 : 1) * (1 - P.aim * 0.22) * (P.crouch ? 0.7 : 1) * (P.air ? 1.5 : 1 + Math.min(1, P.speed / 5) * 0.28), /* the first rounds go straight up, then the hands catch it and it swings from side to side instead */ ramp = gun.auto ? (burstN < 2 ? 0.85 : burstN < 10 ? 1.15 : Math.max(0.42, 1.15 - (burstN - 10) * 0.06)) : 1, k = gun.kick * (0.8 + Math.random() * 0.4) * hold * ramp * (touch ? 1.1 : 1.8); kickPitch += k; climb += k * back;
    drift += (Math.random() - 0.5) * 0.8 - drift * 0.12; const y = (side * Math.min(1, 0.25 + burstN / 9) + Math.sin(burstN * 0.83 + burstS) * wander * 0.75 + drift * 0.35 + (Math.random() - 0.5) * 0.35) * gun.kick * hold * (gun.auto ? 1.7 + Math.min(1, burstN / 12) : 1.3); kickYaw -= y; climbYaw -= y * back * 0.8; burstN++; burstT = 0.24 + gun.rate;
    if (!P.air && gun.kick > 0.03) { const v = gun.kick * (P.crouch ? 7 : 17); P.vel.x += Math.sin(P.yaw) * v; P.vel.z += Math.cos(P.yaw) * v; } /* big guns move the one who fires them */
  }
  gun.muzzle.getWorldPosition(mz); camera.getWorldDirection(aimDir); muzzleLight.position.copy(mz).addScaledVector(aimDir, 0.45); if (gun.rate < 0.14) blaze = 8 * Math.min(1.4, gun.flash); else muzzleLight.intensity = (15 + Math.random() * 7) * Math.min(1.4, gun.flash);
  flashTex.position.copy(mz); { const q = gun.flash * (0.75 + Math.random() * 0.55), long = short(gun.id) ? 0.6 : gun.pellets > 1 ? 1.25 : gun.id === 'minigun' || gun.id === 'lmg' ? 1.15 : 0.95; flashTex.scale.setScalar(1); star.scale.setScalar(q); jets.scale.set(q, q, q * long); jets.rotation.z = Math.random() * 3; gun.muzzle.getWorldQuaternion(jets.quaternion); jets.rotateZ(Math.random() * 3); } flame.k.value = gun.id === 'launcher' ? 0.35 : 0.8 + Math.random() * 0.45; flame.s.value = Math.random() * 60; flame.side.value = short(gun.id) || gun.pellets > 1 ? 0 : Math.random() < 0.7 ? 1 : 0; flame.age.value = 0; flashAge = 0;
  camera.getWorldDirection(aimDir); right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  if (gun.id === 'saw') { flame.k.value = 0; muzzleLight.intensity = blaze = 0; rip(); return; }
  if (gun.id === 'flamer' || gun.id === 'arc') { flame.k.value = 0; muzzleLight.color.set(gun.id === 'arc' ? 0x7fc4ff : 0xffb070); const at = camera.position.clone(); if (P.view > 0.5) at.addScaledVector(aimDir, camera.position.distanceTo(v1.copy(P.pos).setY(P.pos.y + 1.5))); if (gun.id === 'arc') bolt(at, aimDir.clone()); else spray(at, aimDir.clone()); return; }
  muzzleLight.color.set(0xffc98a); if (gun.quiet) { flame.k.value = 0; muzzleLight.intensity = 0; } else fx.muzzle(mz, aimDir, gun.flash); if (gun.id !== 'launcher' && gun.id !== 'revolver' && gun.id !== 'double' && !gun.quiet) { v2.copy(mz).addScaledVector(aimDir, gun.id === 'pistol' ? -0.12 : gun.scope ? -0.7 : -0.5).addScaledVector(right, 0.03).addScaledVector(up, 0.01); const hull = !!gun.pump, at = v2.clone(), r = right.clone(), u = up.clone(), f = aimDir.clone(), c = P.vel.clone(); if (hull || gun.boltAction) brassLater = { t: hull ? 0.33 : gun.rate * 0.56, go: () => fx.eject(at, r, u, f, c, hull) }; else fx.eject(at, r, u, f, c, false); }
  const sp = (gun.spread + bloomSpread) * (1 - P.aim * 0.62) * (P.crouch ? 0.75 : 1) * (1 + Math.min(1, P.speed / 5) * 0.7 + (P.air ? 1 : 0)); bloomSpread = Math.min(gun.auto ? 0.052 : 0.04, bloomSpread + (gun.auto ? 0.0028 + gun.kick * 0.16 : gun.kick * 0.35)); { /* the round leaves along the barrel, and the barrel is never still */ const W = view.sway, q = P.view > 0.5 ? 0.35 : 1; aimDir.addScaledVector(right, -W.y * 0.32 * q).addScaledVector(up, W.x * 0.1 * q).normalize(); }
  const start = camera.position.clone(); if (P.view > 0.5) start.addScaledVector(aimDir, camera.position.distanceTo(v1.copy(P.pos).setY(P.pos.y + 1.5)));
  if (gun.id === 'launcher') { launch(start, aimDir); return; }
  const before = kills, ends: THREE.Vector3[] = []; let struck = false; hitHot = false;
  for (let i = 0; i < gun.pellets; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp, d = aimDir.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    let h = cast(start, d), wall = world.space.hitWall; for (let g = 0; g < 3 && !h.z && !h.barrel && world.hitKind === 'glass' && h.dist < 60; g++) { crackAt(h.at, d, 999); h = cast(h.at.clone().addScaledVector(d, 0.05), d); h.dist = h.at.distanceTo(start); wall = world.space.hitWall; } const nrm = world.hitNormal.clone(), surf = world.hitKind; if (i < 6) { const o = loose.shot(start, d, h.dist, Math.min(5, 1.2 + gun.damage * 0.045) / Math.sqrt(Math.min(4, gun.pellets)), gun.damage); if (o) fx.impact(o, v2.copy(d).negate().clone(), 'wood'); if (!h.z && surf !== 'water' && h.dist < 119 && i < 2) city.nudge(h.at.x, h.at.z, d.x, d.z, Math.min(1.6, 0.35 + gun.damage * 0.012), 0.15); } if (Math.random() < 0.34 || gun.pellets > 1) ends.push(h.at.clone());
    if (h.z) { struck = true; if (h.part === 'core' || h.part === 'head') hitHot = true; mineHit(i === 0, h.z, h.part, gun.damage * Math.max(0.35, 1 - (h.dist / gun.range) ** (gun.pellets > 1 ? 1 : 2) * 0.6), d, h.at);
      let from = h.at, power = 0.75; for (let q = 1; q < (gun.pierce ?? 1); q++) { from = from.clone().addScaledVector(d, 0.6); const n = cast(from, d); if (n.barrel) { explode(n.barrel); break; } if (!n.z) { if (n.dist < 40 && world.hitKind !== 'water') { fx.impact(n.at, world.hitNormal.clone(), world.hitKind); ends.push(n.at.clone()); if (gun.quiet) lodge(n.at, d); } break; } mineHit(true, n.z, n.part, gun.damage * power, d, n.at); power *= 0.75; from = n.at; } if (gun.quiet && Math.random() < 0.6) leaveBolt(h.at); }
    else if (h.barrel) { struck = true; explode(h.barrel); }
    else if (surf === 'water') { fx.splash(h.at, 5); if (!i) sound.splash(h.at, 0.14); }
    else if (h.dist < 119) { const soft = breach.at(h.at) !== null; fx.impact(h.at, nrm, surf, !soft); if (soft) crackAt(h.at, d, gun.damage); if (gun.id !== 'crossbow') ruinAt(start, d, h.dist, soft ? null : wall, h.at, nrm, gun.damage * (gun.id === 'sniper' ? 0.8 : 1)); if (i < 2) sound.impact(h.at, surf, Math.max(0, 1 + 1.6 * d.dot(nrm))); if (gun.quiet) lodge(h.at, d); }
  }
  if (ends.length && !gun.quiet) fx.tracer(mz.clone(), ends); if (struck) { hitT = 1; sound.ding(kills > before); }
}
// Crossbow bolts stay where they hit, and can be pulled out again.
/** A blow on something that can give way: whatever comes out is told to the others. */
function crackAt(at: THREE.Vector3, d: THREE.Vector3, dmg: number) { const r = breach.hit(at, d, dmg); if (r && net.live) net.send({ t: 'breach', k: r[0], c: r[1] }); }
let scoped = false; const stuck: { o: THREE.Object3D; p: THREE.Vector3; t: number }[] = [], boltGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.42, 6).rotateX(Math.PI / 2).translate(0, 0, 0.13), boltMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.35, metalness: 0.3 }), fletchMat = new THREE.MeshStandardMaterial({ color: 0xd8541c, roughness: 0.7, side: THREE.DoubleSide });
function lodge(at: THREE.Vector3, d: THREE.Vector3) { const o = new THREE.Group(); o.add(new THREE.Mesh(boltGeo, boltMat)); for (let i = 0; i < 3; i++) o.add(new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.06).translate(0.014, 0, 0).rotateX(Math.PI / 2).rotateZ(i * 2.094).translate(0, 0, 0.3), fletchMat)); o.position.copy(at); o.lookAt(v1.copy(at).sub(d)); scene.add(o); stuck.push({ o, p: at.clone(), t: 40 }); if (stuck.length > 24) scene.remove(stuck.shift()!.o); }
function leaveBolt(at: THREE.Vector3) { const y = world.ground(at.x, at.z, at.y); if (y > WATER - 0.05) lodge(v2.set(at.x, y + 0.01, at.z), new THREE.Vector3(Math.random() - 0.5, -0.12, Math.random() - 0.5).normalize()); }
function stepBolts(dt: number) { for (let i = stuck.length - 1; i >= 0; i--) { const q = stuck[i]; if ((q.t -= dt) > 0 && (P.dead || q.p.distanceTo(v1.copy(P.pos).setY(P.pos.y + 0.9)) > 1.5)) continue; if (q.t > 0) { arsenal.add('bolt', 1); sound.foley('gear', 0.5); } scene.remove(q.o); stuck.splice(i, 1); } }
// Grenades fly in an arc and burst on the first thing they touch.
const shells: { p: THREE.Vector3; v: THREE.Vector3; t: number; mesh: THREE.Mesh; by: number }[] = [], shellGeo = new THREE.CapsuleGeometry(0.03, 0.05, 4, 10).rotateX(Math.PI / 2), shellMat = new THREE.MeshStandardMaterial({ color: 0xb8872e, metalness: 0.8, roughness: 0.3, emissive: 0xff6a10, emissiveIntensity: 1.5 });
function launch(from: THREE.Vector3, dir: THREE.Vector3, by = net.me) { if (net.live && by === net.me) net.send({ t: 'shell', p: from.toArray(), d: dir.toArray() }); const mesh = new THREE.Mesh(shellGeo, shellMat); scene.add(mesh); shells.push({ p: from.clone().addScaledVector(dir, 0.6), v: dir.clone().multiplyScalar(30).add(new THREE.Vector3(0, 1.6, 0)), t: 3, mesh, by }); }
function stepShells(dt: number) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i], sp = s.v.length(), h = cast(s.p, v2.copy(s.v).divideScalar(sp).clone()); s.t -= dt;
    if (h.dist <= sp * dt || s.t < 0) { const at = h.dist <= sp * dt ? h.at.clone() : s.p; at.y = Math.max(at.y, WATER + 0.1); scene.remove(s.mesh); shells.splice(i, 1); fx.fire(at); sound.boom(at); striker = s.by; blast(at, 4.3, 260, 2); striker = 0; continue; }
    s.p.addScaledVector(s.v, dt); s.v.y -= 9 * dt; s.mesh.position.copy(s.p); s.mesh.lookAt(v2.copy(s.p).add(s.v));
    fx.particle(s.p, 0, 0.3, 0, 0.3, 0.3, 0.3, 0.25, 0.12, 0.4, -0.5);
  }
}
function reload() { if (reloading > 0 || gun.ammo === gun.mag || wield || swing.busy || healT > 0) return; gun.spare = arsenal.spare(gun); if (!gun.spare) { say(L('No spare ammo', 'ไม่มีกระสุนสำรอง'), 1.2); return; } reloading = view.start(gun); did.reloads++; speak('reload'); }
/** Next gun you own in that direction. */
function cycle(d: number) { let i = guns.indexOf(gun); for (let k = 0; k < guns.length; k++) { i = (i + d + guns.length) % guns.length; if (guns[i].owned) break; } if (wield) arm(false); else swap(i); }
function swap(i: number) { i = (i + guns.length) % guns.length; if (guns[i] === gun || healT > 0) return; view.draw(gun); gun = guns[i]; reloading = 0; cool = 0.42; heat = 0; }
/** Lives left, and whether they are all gone. The referee counts too, and its count wins: a new page is not a new life. */
let lives: number = RULES.lives, out = false, watch = 0; const drawLives = () => { const e = $('#lives'); if (e.childElementCount !== RULES.lives || e.dataset.h !== heroId) { e.dataset.h = heroId; e.innerHTML = `<img alt="" src="ui/face_${heroId}.webp">`.repeat(RULES.lives); } [...e.children].forEach((c, i) => c.classList.toggle('lost', i >= lives)); };
/** Where our own body lies, which way it fell, and for how long it has been there. */
const grave = { p: new THREE.Vector3(), yaw: 0, t: -1 };
function fall() {
  grave.p.copy(P.pos); grave.t = 0; { let best = -1; for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const y = P.yaw + o; ray.origin.set(P.pos.x, P.pos.y + 0.45, P.pos.z); ray.direction.set(Math.sin(y), 0, Math.cos(y)); const free = Math.min(1.9, world.trace(ray, 2.2)) - Math.abs(o) * 0.05; if (free > best + 0.02) { best = free; grave.yaw = y; } } } // back to where there is room to fall
  P.hp = 0; combo = 0; trigger = tapPending = false; reloading = 0; healT = 0; view.stop(); lives = Math.max(0, lives - 1); drawLives(); if (!lives) { goOut(); return; }
  P.dead = 5; say(lives > 1 ? L(`You are down. ${lives} lives left. Back in 5 seconds`, `คุณล้มแล้ว เหลืออีก ${lives} ชีวิต กลับมาใน 5 วินาที`) : L('You are down. This is your last life. Back in 5 seconds', 'คุณล้มแล้ว เหลือชีวิตสุดท้าย กลับมาใน 5 วินาที'), 4.5);
}
/** No more getting up: watch the friends who still stand. */
function goOut() { out = true; P.dead = Infinity; P.hp = 0; trigger = ads = false; if (net.live) { P.third = true; P.hp = 100; /* a clear picture to watch with */ document.body.classList.add('watching'); } say(net.live && standing().length ? L('No lives left. You can watch your friends', 'หมดชีวิตแล้ว ดูเพื่อนเล่นต่อได้') : L('No lives left', 'หมดชีวิตแล้ว'), 4.5); }
const standing = () => [...mates.values()].filter((m) => !m.dead && !m.away && m.heard);
/** The camera goes along with a friend; a click or the jump key moves on to the next. */
function stepWatch() { const l = standing(); if (!l.length) return; const m = l[((watch % l.length) + l.length) % l.length]; P.pos.copy(m.pos); P.vel.set(0, 0, 0); if (sayT <= 0) say(L(`Watching ${m.name}. ${touch ? 'Tap jump' : 'Click'} for the next one`, `กำลังดู ${m.name} ${touch ? 'แตะปุ่มกระโดด' : 'คลิก'}เพื่อเปลี่ยนคน`), 1.5); }
/** Up again with what one starts with, and never less than that. */
function refit() { const base = guns.find((g) => g.id === store('gun', 'rifle') && KITS[g.id]) ?? guns[2], k = KITS[base.id]!; for (const [a, n] of Object.entries(k.bag)) arsenal.bag[a as Ammo] = Math.max(arsenal.bag[a as Ammo], n); arsenal.count.medkit = Math.max(arsenal.count.medkit, k.medkit); arsenal.count.frag = Math.max(arsenal.count.frag, k.frag); base.owned = true; for (const g of guns) if (g.owned && !SPECIAL.includes(g.id) && !ONCE.includes(g.id)) { g.ammo = g.mag; arsenal.bag[POOL_OF[g.id]] = Math.max(arsenal.bag[POOL_OF[g.id]], g.mag * 2); } reloading = 0; healT = 0; heat = 0; cool = 0.3; view.stop(); if (gun.ammo <= 0 && arsenal.spare(gun) <= 0) swap(guns.indexOf(base)); }
/** Nobody bites somebody who has only just got up. */
let calmT = 0, /** and for a while after a fall, or while someone is nearly gone, fewer come */ mercy = 0;
function hurt(n: number, own = false) {
  if (!own && net.live && charms.offer.length && charms.open < 3) n *= 0.5; /* with others in the match time cannot slow down for one who is choosing, so the blows do */
  if (!own) n *= (1 - 0.13 * charms.n('skin')) / ((perk().tough ?? 1) * (numb > 0 ? 1.8 : 1));
  if (P.dead || god || (!own && time < calmT)) return; P.hp -= n; P.hurtAt = time; shake = Math.max(shake, 0.35); sound.hurt(); speak(P.hp <= 0 ? 'down' : P.hp < 28 ? 'low' : 'hurt');
  if (P.hp <= 0 && charms.n('life') && !charms.spent) { charms.spent = true; P.hp = 45; calmT = time + 2.6; const p = P.pos.clone(); bosses.shove(p, 5.5); fx.light(p.clone().setY(p.y + 1.2), 0xffd98a, 60, 0.7); sound.bell(true); say(L('The amulet took it for you', 'พระรับเคราะห์แทนคุณ'), 2.4); drawCharms(); return; }
  if (P.hp <= 0) { fall(); }
}
function shockWater(i: number, by = net.me) {
  const s = world.switches[i]; if (net.guest && by === net.me) { net.send({ t: 'shock', i }); return; } if (s.ready > 0) return; if (net.live && net.leads) net.send({ t: 'wshock', i }); s.ready = 18; const c = s.at.clone(); fx.electric(c, 14, 2.4); sound.shock(c); let n = 0;
  if (!net.guest) for (const z of zs) if ((living(z) || z.state === 'swim') && wetAt(z) && Math.hypot(z.x - c.x, z.z - c.z) < 15) { if (z.state === 'swim') { z.y = -0.3; } if (z.kind === 'hunter') { z.by = by; wound(z); continue; } if (z.elite) { z.hp -= isBig(z.kind) ? 420 : 700; z.glow = 3; if (z.hp <= 0) kill(z); else if (isBig(z.kind) && z.y > -20) { z.act = undefined; z.state = 'stun'; z.clip = 'shock'; z.t = 0.4; z.age = 0; z.still = 2.6; } continue; } if (weeper(z)) { z.hp -= 320; if (z.hp <= 0) kill(z); else if (z.state === 'lure' || z.state === 'posed') startle(z); else slip(z); continue; } if (z.state === 'wire') continue; z.state = 'shocked'; z.clip = 'shock'; z.t = Math.random() * 0.5; z.wake = 0; award(TYPE[z.kind].pay, by); n++; if (z.kind === 'bloater') gas(z); if (Math.random() < 0.3) z.fuse = 0.9 + Math.random() * 1.6; }
  if (world.wet(P.pos.x, P.pos.z) && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 15 && P.pos.y < WATER) { hurt(55); say(L('You were standing in the water!', 'ยืนในน้ำตอนปล่อยไฟ!'), 1.6); } else if (n) say(L(`${n} electrocuted`, `ไฟช็อต ${n} ตัว`), 1.6);
}

// ---------- mission ----------
let chaseAt = 0; let bossT = 40, use = 0, wave = 0, spawnT = 0, chaseT = 0, won = false, god = params.has('god');
const sayEl = $('#say'); let sayT = 0; function say(q: Both | string, s = 2.5) { put(sayEl, () => t(q)); sayEl.style.opacity = '1'; sayT = s; }
/** To the server when playing together, to the referee in this page when alone. */
function post(m: Msg) { if (net.live) net.send(m); else solo?.hear(ME, true, m); }
/** One piece of the escape, done by anyone. In a shared match the leader's game keeps the books. */
function act(what: string, i = 0, by = meId()) {
  if (net.guest) { net.send({ t: 'do', what, i }); return; } const m = mission; if (m.mode !== 'escape') return;
  if (what === 'fuse' && m.stage === 0 && !m.got[i] && i >= 0 && i < 3) { post({ t: 'wtask', by, i }); m.got[i] = true; m.sync(); sound.chime(); earn(260); if (by === meId()) speak('find'); const n = m.got.filter(Boolean).length; if (n === 3) { P.safe.copy(P.pos); m.next(); tell(both('All three', 'ครบแล้ว'), 3, 'chime'); } else if (net.live) net.send({ t: 'wtell', text: both('', ''), s: 0, snd: 'chime' }); }
  else if (what === 'panel' && m.stage === 1 && !m.defending) { post({ t: 'wtask', by, i: 3 }); m.hold = RULES.hold; P.safe.copy(P.pos); sound.alarm(); post({ t: 'wpa', c: 'power' }); talk.cue('station', 'power', { force: true }); tell(both('The noise draws them in!', 'เสียงเรียกฝูงใหญ่มาแล้ว!'), 3, 'alarm'); world.strike(); }
  else if (what === 'train' && m.stage === 2) { post({ t: 'wtask', by, i: 4 }); m.next(); world.trainDoor = true; if (net.live) snapshot(); }
}

// ---------- the ways of playing ----------
let told60 = false; let huntT = 7, clockT = 0, soloT = 0, seekT = 0, waveAt = 0; let huntFrom = 0; const WALK = 40; // a spare set of walking distances, for looking round a place nobody stands at
/** Open, level, dry floor: somebody can stand here, and `r` metres round it too. */
function roomy(p: THREE.Vector3, r: number) { const S = world.space, q = p.clone(); S.collide(q, 0.45); if (q.distanceTo(p) > 0.05) return false; let n = 0; for (let k = 0; k < 8; k++) { const x = p.x + Math.cos(k * 0.785) * r, z = p.z + Math.sin(k * 0.785) * r; if (Math.abs(S.surface(x, z, p.y + 0.3) - p.y) < 0.25) n++; } return n >= (r > 2 ? 6 : 8); }
/** A place `lo` to `hi` metres on foot from here, away from the places already taken; towards `to` when there is somewhere to end up. */
function find(from: THREE.Vector3, lo: number, hi: number, taken: THREE.Vector3[] = [], gap = 14, to: THREE.Vector3 | null = null, r = 1.2) {
  const S = world.space; S.use(WALK); S.chase(from.x, from.y, from.z); let best: THREE.Vector3 | null = null, low = 1e9; for (let i = 0; i < 160; i++) { const q = S.spot(lo, hi, v1); if (!q || q.y < WATER + 0.04 || taken.some((t) => Math.hypot(t.x - q.x, (t.y - q.y) * 3, t.z - q.z) < gap)) continue; const c = to ? Math.hypot(q.x - to.x, (q.y - to.y) * 4, q.z - to.z) : Math.random(); if (c >= low || !roomy(q, r)) continue; low = c; best = q.clone(); if (!to && i > 20) break; } S.use(0); return best;
}
/** Something to shoot with and to heal with, a few steps away. */
function stock(at: THREE.Vector3, l: Loot[]) { const S = world.space; S.use(WALK); S.chase(at.x, at.y, at.z); const p: THREE.Vector3[] = []; for (let i = 0; i < 60 && p.length < l.length; i++) { const q = S.spot(2, 9, v1); if (q && q.y > WATER && Math.abs(q.y - at.y) < 1.5) p.push(q.clone()); } S.use(0); p.forEach((q, i) => leave(l[i], q.x, q.y, q.z)); }
/** Set the match up: everyone at the same start, everything to do within a short run of it. The leader (or you, alone) picks the places. */
/** Everywhere a match can begin: every open, dry, roomy place that can be walked to, on every level, about nine metres apart. The same list on every machine, because friends must begin together. */
/** Alone, never near where the last few matches began; together, the room's number decides for all. */
function begins(l: readonly (readonly [number, number, number])[], seed: number) {
  if (net.room) { // the dice pick a point on the map and the open place nearest to it is used, so a place more or less in somebody's list still brings friends together
    const roll = (k: number) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, y = [0.5, 0.5, 6.6, 6.6, 12.6, 18.5][Math.floor(roll(1) * 6)], w = y < 1 ? 190 : 95, x = (roll(2) * 2 - 1) * w, z = (roll(3) * 2 - 1) * w; return l.reduce((b, q) => { const d = (r: readonly number[]) => Math.hypot(r[0] - x, (r[1] - y) * 6, r[2] - z); return d(q) < d(b) ? q : b; });
  } let past: number[][] = []; try { past = JSON.parse(keep.getItem('kd.starts') ?? '[]') as number[][]; } catch { /* nothing kept */ } const far = l.filter((q) => past.every((b) => Math.hypot(q[0] - b[0], q[2] - b[2]) > 45)), s = pickOne((far.length ? far : l) as (readonly [number, number, number])[]); keep.setItem('kd.starts', JSON.stringify([[s[0], s[1], s[2]], ...past].slice(0, 5))); return s;
}
const PLACES: (readonly [number, number, number])[] = (() => {
  const S = world.space, l: [number, number, number][] = START.filter((p) => !breach.inside(p[0], p[2], p[1])).map((p) => [...p]), p = new THREE.Vector3(), mix = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (const y of [0.5, 6.6, 12.6, 18.5]) for (let x = -190; x <= 190; x += 9) for (let z = -170; z <= 190; z += 9) { p.set(x + (mix(x, z + y) - 0.5) * 5, y, z + (mix(z, x - y) - 0.5) * 5); p.y = S.surface(p.x, p.z, y + 0.3); if (Math.abs(p.y - y) > 0.5 || p.y < WATER + 0.05 || !S.reachable(p.x, p.z, p.y) || breach.inside(p.x, p.z, p.y) || !roomy(p, 1.3) || l.some((q) => Math.abs(q[1] - p.y) < 2 && Math.hypot(q[0] - p.x, q[2] - p.z) < 7)) continue; l.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]); }
  return l;
})();
function setUp(g: ModeId) {
  const seed = net.room ? net.room.seed : Math.floor(Math.random() * 1e6), train = world.spots.train, l = g === 'escape' ? PLACES.filter((q) => { const d = Math.hypot(q[0] - train.x, q[2] - train.z); return d > 26 && d < 92; }) : PLACES, s = begins(l, seed), p = world.spots.start.set(s[0], s[1], s[2]); for (let i = 0; i < 200; i++) { const d = 7 * Math.sqrt(i / 200), q = v1.set(s[0] + Math.cos(i * 2.4) * d, s[1], s[2] + Math.sin(i * 2.4) * d); q.y = world.space.surface(q.x, q.z, s[1] + 0.2); if (Math.abs(q.y - s[1]) < 0.4 && roomy(q, 0.9)) { p.copy(q); break; } }
  newNight(); bosses.reset(); huntFrom = Math.floor(Math.random() * BIGS.length); P.pos.copy(p); P.safe.copy(p); P.vel.set(0, 0, 0); knack.wait = 6; knack.t = numb = 0; if (lone.phase) phaseLone('after'); phaseLone(''); lone.next = 55 + Math.random() * 40; lone.k = 0; lone.z = lone.gift = null; world.gloom = 0; muster(); loose.clear(); gibs.clear(); shards.clear(); breach.reset(); world.dress?.mend(); wreck.reset(); spat.length = pools.length = 0; spurts.length = 0; mission.begin(g); mission.rest = MODES[g].secs; bossT = 12; evT = 38 + Math.random() * 15; huntT = 7; waveAt = 0; if (!net.live) { soloT = 0; solo = new Referee({ seats: [ME], mode: g, now: () => soloT * 1000 }); } if (net.guest) return;
  if (g === 'escape') { const S = world.spots, t = S.train, near: THREE.Vector3[] = [p]; for (let i = 0; i < 3; i++) { const q = find(near[near.length - 1], 20, 38, near, 15) ?? find(p, 8, 50, near, 8); if (q) { S.fuse[i].copy(q); near.push(q); } } const q = find(near[near.length - 1], 14, 42, [...near, t], 12, t); if (q) S.panel.copy(q); mission.place(); if (!net.live) post({ t: 'wspots', l: spotList() }); }
  stock(p, ['ammo_rifle', 'ammo_shell', 'ammo_pistol', 'medkit', 'frag', 'ammo_rifle']); if (g === 'hunt') stock(p, ['gun_launcher', 'ammo_special', 'ammo_rifle', 'medkit']); if (g === 'stand') stock(p, ['gun_lmg', 'molotov', 'frag', 'medkit']); if (g === 'zone') stock(p, ['gun_flamer', 'ammo_special']);
}
/** What a late or returning player has to be told. */
function brief(to: number) { net.send({ t: 'wspots', to, l: spotList() }); if (mission.zone) net.send({ t: 'wzone', to, p: mission.zone.toArray() }); for (const c of mission.crates) net.send({ t: 'wcrate', to, id: c.id, p: c.p.toArray() }); }
function putCrate(id: number, p: THREE.Vector3) { if (mission.crates.some((c) => c.id === id)) return; const src = arsenal.models.get('ammo_special')!, o = new THREE.Mesh(src.geometry, src.material); o.scale.setScalar(2.6); o.castShadow = true; o.position.copy(p).setY(p.y + 0.02); o.rotation.y = Math.random() * 6; scene.add(o); mission.crates.push({ id, p, o }); }
function dropCrate(id: number, by: number) { const i = mission.crates.findIndex((c) => c.id === id); if (i < 0) return; const [c] = mission.crates.splice(i, 1); c.o?.removeFromParent(); if (by === meId()) { mission.mine++; rank.now.crates++; earn(330); sound.chime(); speak('find'); } }
function setZone(p: THREE.Vector3) { mission.zone = p; mission.zones++; sound.chime(); if (mission.zones > 1) say(both('The light has moved', 'วงย้ายแล้ว'), 2); }
let crateId = 0;
/** Runs the clock everywhere, and the match itself where it is being led. */
function stepMatch(dt: number) {
  if (mode === 'stress' || won) return; const m = mission, secs = MODES[m.mode].secs; m.rest = Math.max(0, m.rest - dt); m.past = secs - m.rest; if (m.rest < 60 && m.rest > 55 && !told60) { told60 = true; talk.cue('station', 'late', { force: true }); } m.prey = boss && living(boss) ? (m.prey ?? new THREE.Vector3()).set(boss.x, boss.y, boss.z) : null;
  if (solo && !net.live) { soloT += dt; m.rest = secs - soloT; solo.place(ME, P.pos.x, P.pos.y, P.pos.z, P.dead > 0); solo.step(m.stage); if ((clockT -= dt) < 0) { clockT = 0.25; solo.tick(); net.score = solo.score() as unknown as typeof net.score; race(); } if (solo.over) { net.end = { why: solo.why as End['why'], mode: m.mode, secs: solo.seconds(), l: solo.table().map((q) => ({ ...q, name: nameEl.value.trim() || L('You', 'คุณ') })) }; finish(); return; } }
  if (net.guest) return; seekT -= dt; const up = foes().filter((q) => !q.dead), any = () => pickOne(up.length ? up : foes());
  if (m.mode === 'zone' && m.zones < Math.floor(m.past / RULES.zoneEvery) + 1 && seekT < 0 && m.rest > 12) { const from = m.zone ?? P.pos, p = find(from, m.zone ? 24 : 10, m.zone ? 48 : 26, m.zone ? [m.zone] : [], 18, null, 3.4) ?? find(from, 10, 60, [], 0); if (p) { setZone(p); post({ t: 'wzone', p: p.toArray() }); if (m.zones % 2 === 0) stock(p, ['ammo_rifle', 'medkit', 'ammo_shell']); } else seekT = 0.5; }
  if (m.mode === 'loot') { if (m.crates.length < RULES.crates && seekT < 0) { const p = find(any().pos, 16, 44, [...m.crates.map((c) => c.p), ...up.map((q) => q.pos)], 13); if (p) { putCrate(++crateId, p); post({ t: 'wcrate', id: crateId, p: p.toArray() }); if (crateId % 3 === 0) stock(p, ['ammo_rifle', 'medkit']); } seekT = 0.25; } for (const c of [...m.crates]) { const q = up.filter((f) => Math.hypot(f.pos.x - c.p.x, f.pos.z - c.p.z) < 1.7 && Math.abs(f.pos.y - c.p.y) < 1.8).sort((a, b) => a.pos.distanceToSquared(c.p) - b.pos.distanceToSquared(c.p))[0]; if (q) { const by = net.live ? q.id : ME; post({ t: 'wtake', id: c.id, by }); dropCrate(c.id, by); } } }
  if (m.mode === 'hunt' && !boss && m.bosses < RULES.bosses && (huntT -= dt) < 0) { huntT = 0.6; if (event('boss', BIGS[(huntFrom + m.bosses) % BIGS.length])) huntT = 5; }
  if (m.mode === 'stand' && m.wave > waveAt && m.wave < 7) { waveAt = m.wave; tell(waveAt > 5 ? both('Last wave!', 'คลื่นสุดท้าย!') : both(`Wave ${waveAt}`, `คลื่นที่ ${waveAt}`), 2.6, waveAt > 1 ? 'alarm' : 'chime'); if (waveAt > 1) { sound.alarm(); for (const q of up) stock(q.pos, ['ammo_rifle', 'ammo_shell', waveAt % 2 ? 'medkit' : 'frag']); } if (waveAt === 3 || waveAt === 5) event('boss'); }
}
function interact(): { text: string; run: () => void; hold?: boolean } | null {
  if (omen.at && Math.abs(omen.at.y - P.pos.y) < 1.4 && Math.hypot(omen.at.x - P.pos.x, omen.at.z - P.pos.z) < 2) return { text: L('Hold to take the curse: 24 seconds of the dead, then 2 charms', 'กดค้างรับคำสาป ทนฝูงผี 24 วินาที แล้วได้ของขลัง 2 ชิ้น'), hold: true, run: curse };
  const near = (p: THREE.Vector3, r: number) => Math.abs(p.y - P.pos.y) < 1.6 && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < r, s = world.spots;
  if (mode !== 'stress') {
    if (mission.mode === 'escape') { if (mission.stage === 0) { const i = s.fuse.findIndex((f, k) => !mission.got[k] && near(f, 2.2)); if (i >= 0) return { text: L('Take the fuse', 'หยิบฟิวส์'), run: () => act('fuse', i) }; }
      if (mission.stage === 1 && !mission.defending && near(s.panel, 2.2)) return { text: L('Hold to fit the fuses', 'กดค้างเพื่อใส่ฟิวส์'), hold: true, run: () => act('panel') }; if (mission.stage === 2 && near(s.train, 2.6)) return { text: L('Hold to board the train', 'กดค้างเพื่อขึ้นรถไฟ'), hold: true, run: () => act('train') }; }
  }
  { let b: (typeof arsenal.items)[number] | null = null, d = 1.9; for (const q of arsenal.items) { if (q.gone || !(q.kind in MELEE || q.kind.startsWith('gun_')) || Math.abs(q.y - P.pos.y) > 1.3) continue; const e = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (e < d) { d = e; b = q; } } if (b) { const q = b, g = guns.find((k) => `gun_${k.id}` === q.kind), name = g ? g.label : MELEE[q.kind as MeleeId].label; if (g || !arsenal.owned.has(q.kind as MeleeId)) return { text: L(`Take ${name}`, `เก็บ${name}`), run: () => { if (grab(q.kind)) arsenal.take(q); else say(L(`${name} is full`, `${name} เต็มแล้ว`), 1.2); } }; } }
  const i = world.switches.findIndex((s) => near(s.pos, 1.9)); if (i >= 0) { const s = world.switches[i]; return s.ready > 0 ? { text: L(`Charging ${Math.ceil(s.ready)}`, `ตู้ไฟกำลังชาร์จ ${Math.ceil(s.ready)}`), run: () => {} } : { text: L('Electrify the water', 'ปล่อยไฟลงน้ำ'), run: () => shockWater(i) }; }
  return null;
}
function direct(dt: number) {
  if (net.guest) return; const n0 = crowd(), full = Math.min(200, cap * (0.36 + 0.17 * (n0 - 1))) /* what one person can keep off, and more for everyone who joins; 200 at once is all we draw */, alive = zs.reduce((n, z) => n + (living(z) || z.state === 'swim' ? 1 : 0), 0); let target = 0; wave += dt;
  if (lone.phase && lone.phase !== 'after') target = 0;
  else if (mode === 'stress') target = cap;
  else if (mission.defending) target = full * Math.min(1, 0.55 + (RULES.hold - mission.hold) / 40);
  else if (mission.mode === 'stand') target = trance > 0 ? 0 : full * [0.4, 0.46, 0.54, 0.62, 0.7, 0.8][Math.min(5, mission.wave - 1)] * (mission.past % RULES.wave < 4 || mission.past % RULES.wave > RULES.wave - 7 ? 0.35 : 1);
  else { const c = wave % 44, g = mission.grade, k = Math.min(3, Math.floor(g)), D = [0.24, 0.34, 0.46, 0.6, 0.8], base = mission.mode === 'hunt' ? 0.26 : D[k] + (D[k + 1] - D[k]) * (g - k); target = full * base * (mission.mode === 'escape' ? 1.3 : 1.1) * (c < 10 ? 0.45 : c < 34 ? 1 : 0.55); if (frenzy > 0) target = Math.max(target, full * 0.6); if (trance > 0) target = 0; }
  if (mode !== 'stress') target *= 1 + 0.055 * charms.taken; /* the stronger you grow, the more of them there are to try it on */
  world.space.chaseStep(); if ((chaseT -= dt) < 0 && !world.space.busy) { const l = foes(); chaseT = 0.28 / Math.min(4, l.length); const q = l[chaseAt++ % l.length]; world.space.chaseSoon(q.field, q.pos.x, q.pos.y, q.pos.z); for (let i = zs.length - 1; i >= 0; i--) if (l.every((f) => Math.hypot(zs[i].x - f.pos.x, zs[i].z - f.pos.z) > 92) && zs[i].kind !== 'hunter' && !zs[i].elite) zs.splice(i, 1); if (boss && !zs.includes(boss)) boss = null; }
  mercy = Math.max(mercy - dt, P.hp < 35 && !P.dead ? 5 : 0); if (mercy > 0 && mode !== 'stress' && !mission.defending) target *= 1 - 0.55 / n0; // the night breathes with those who are in it
  if ((spawnT -= dt) <= 0 && alive < target && !won) { const burst = mode === 'stress' ? 12 : mission.defending || mission.mode === 'stand' || mission.grade >= 3 ? 3 : 1; for (let i = 0; i < burst && alive + i < target; i++) spawn(mode === 'stress'); spawnT = (mode === 'stress' ? 0.02 : mission.defending || mission.mode === 'stand' || mission.grade >= 3 ? 0.42 : 0.4) / (1 + 0.25 * (n0 - 1)); }
  if (mode !== 'stress' && mission.mode !== 'hunt' && mission.mode !== 'stand' && mission.grade >= 2 && !boss && !won && (bossT -= dt) < 0 && !zs.some((z) => z.kind === 'hunter' || z.elite)) { if (event('boss')) lastEv = 'boss'; bossT = 90 / (1 + 0.2 * (n0 - 1)); }
  if (mission.defending) { const g = world.spots.panel, away = Math.min(...foes().map((q) => Math.hypot(q.pos.x - g.x, q.pos.z - g.z))); if (away < 26) mission.hold -= dt; else if (sayT <= 0) tell(both('Get back to the fuse box', 'กลับไปที่ตู้ไฟ'), 1); if (mission.hold <= 0) { mission.hold = 0; P.safe.copy(g); mission.next(); sound.alarm(); post({ t: 'wpa', c: 'train' }); talk.cue('station', 'train', { force: true }); tell(both('The train is leaving!', 'รถไฟกำลังจะออก!'), 3.5, 'alarm'); } }
  let n = 0; for (let i = zs.length - 1; i >= 0; i--) if (zs[i].state === 'corpse') { n++; if (zs[i].age > 17 || n > 60) zs.splice(i, 1); }
}

// ---------- the shared match ----------
/** The menu is open but the match goes on: nobody can stop the night for the others. */
let frozen = false, meT = 0, snapT = 0, pingT = 0; const byId = new Map<number, Z>(), blades = new Map<number, THREE.Mesh>();
const matBlade = (m: Mate) => { let b = blades.get(m.id); if (!b) { const q = arsenal.models.get('machete')!; blades.set(m.id, (b = new THREE.Mesh(q.geometry, q.material))); } return b; };
/** Keep one body per seat, and hand the dead over when the leader changes. */
let ledBefore = false;
const heard = new Set<string>();
function seats() {
  const room = net.room; if (!room) return; drawParty(); if (net.lost && started) { say(net.lost, 5); }
  if (room.started) { for (const q of room.seats) { if (q.id === net.me) continue; let m = mates.get(q.id); if (!m) { const h = new Hero(scene, false); h.root.visible = false; void h.use(q.hero as HeroId); m = new Mate(q.id, q.name, h, q.hero as HeroId, scene, guns); mates.set(q.id, m); } if (!heard.has(q.hero)) { heard.add(q.hero); void talk.ready(q.hero as HeroId); } if (m.away !== q.away) { m.away = q.away; if (started) say(q.away ? L(`${q.name} dropped out`, `${q.name} หลุด รอกลับมา`) : L(`${q.name} is back`, `${q.name} กลับมาแล้ว`), 2); } } }
  if (net.live && started && net.leads && !ledBefore && !won) { for (const z of zs) { z.to = undefined; z.lost = 0; z.wake = 0; if (z.state === 'attack') z.state = 'chase'; if (z.core <= 0) z.core = TYPE[z.kind].core; } nextId = zs.reduce((n, z) => Math.max(n, z.id), nextId); evT = 30; bossT = 60; }
  ledBefore = net.leads;
}
net.changed = seats;
const bornNote = (z: Z) => ({ id: z.id, kind: z.kind, skin: z.skin, x: +z.x.toFixed(2), y: +z.y.toFixed(2), z: +z.z.toFixed(2), yaw: +z.yaw.toFixed(2), state: z.state, scale: +z.scale.toFixed(3), girth: +z.girth.toFixed(3), tint: +z.tint.toFixed(2), blood: +z.blood.toFixed(2), high: +z.high.toFixed(2), gait: z.gait, stand: z.stand, dye: z.dye.map((v) => +v.toFixed(2)), speed: +z.speed.toFixed(2), hp: Math.round(z.hp), mask: z.mask, name: z.elite?.name, max: z.elite?.max });
function born(q: ReturnType<typeof bornNote>) {
  if (byId.has(q.id)) return; if (zs.length >= MAX - 4) { const i = zs.findIndex((z) => z.state === 'corpse'); if (i < 0) return; zs.splice(i, 1); }
  const z: Z = { id: q.id, by: 0, kind: q.kind, skin: q.skin, x: q.x, y: q.y, z: q.z, yaw: q.yaw, state: q.state, clip: 'i_zombie', t: Math.random() * 3, run: q.speed > 2.5, hp: q.hp, core: TYPE[q.kind].core, limb: { armL: 60, armR: 60, legL: 65, legR: 65 }, mask: q.mask, speed: q.speed, scale: q.scale, tint: q.tint, blood: q.blood, glow: 1, hit: false, age: 0, groan: Math.random() * 5, wake: 0, flinch: 0, fuse: 0, gen: 0, row: 0, m: new THREE.Matrix4(), vis: false, far: 99, rag: 0, lost: 0, pose: newPose(), push: [], pushAt: 0, spin: 0, high: q.high, gait: q.gait, stand: q.stand, dye: q.dye, girth: q.girth, elite: q.name ? { name: q.name, max: q.max ?? 1, t: 5 } : undefined }; if (isBig(z.kind)) z.pose.style = [LOOKS[z.kind].stoop, 0, 0, 0, z.pose.style[4]]; zs.push(z); byId.set(z.id, z); if (q.state === 'rise') fx.splash(v1.set(z.x, WATER, z.z), 3);
}
/** Introduce the newly dead, to everyone or to one who came back. */
function hello(to = 0) { const l = (to ? zs.filter((z) => z.state !== 'corpse') : births).map(bornNote); for (let i = 0; i < l.length; i += 30) post({ t: 'wborn', to: to || undefined, l: l.slice(i, i + 30) }); if (!to) births.length = 0; else for (let i = 0; i < wreck.log.length; i += 40) post({ t: 'wreck', to, l: wreck.log.slice(i, i + 40) }); }
/** The leader's word on where everybody is, twelve times a second. */
function snapshot(to = 0) {
  if (births.length || to) hello(to);
  const l: Ghost[] = zs.filter((z) => z.state !== 'corpse' || z.age < 3).map((z) => ({ id: z.id, x: z.x, y: z.y, z: z.z, yaw: z.yaw, state: STATES.indexOf(z.state), speed: z.speed, mask: z.mask, hp: z.hp / (z.elite?.max ?? TYPE[z.kind].hp), glow: z.glow, flags: (burning.has(z) ? 1 : 0) | (z.run ? 2 : 0) })), g = mission.got;
  net.raw(pack({ time, stage: mission.stage, got: (g[0] ? 1 : 0) | (g[1] ? 2 : 0) | (g[2] ? 4 : 0), hold: mission.hold, boss: boss && living(boss) ? boss.id : 0, bossHp: boss ? boss.hp / (boss.elite?.max ?? TYPE.hunter.hp) : 0, frenzy, count: l.length }, l));
}
let bossShare = -1;
function hearWorld(d: DataView) {
  if (!net.guest || !started) return; const [w, l] = unpack(d), seen = new Set<number>(); frenzy = w.frenzy; mission.hold = w.hold; bossShare = w.boss ? w.bossHp : -1; boss = w.boss ? byId.get(w.boss) ?? null : null;
  const got = [1, 2, 4].map((b) => (w.got & b) > 0); if (w.stage !== mission.stage || got.some((g, i) => g !== mission.got[i])) { mission.got = got; if (w.stage > mission.stage) P.safe.copy(P.pos); mission.stage = w.stage; mission.sync(); if (w.stage >= 3) world.trainDoor = true; }
  for (const g of l) {
    seen.add(g.id); const z = byId.get(g.id); if (!z) continue; const st = STATES[g.state], was = z.state; if (!z.to) { z.x = g.x; z.y = g.y; z.z = g.z; } z.to = g; z.speed = g.speed; z.glow = g.glow; z.hp = g.hp * (z.elite?.max ?? TYPE[z.kind].hp); z.run = !!(g.flags & 2); if (g.flags & 1) burning.set(z, 0.5); else burning.delete(z);
    const fresh = g.mask & ~z.mask; if (fresh) { z.mask |= g.mask; z.blood = 1; v1.set(z.x, z.y + 1.1, z.z); const torn = fresh & GONE || [1, 2, 4, 8, 16].filter((b) => fresh & b).length > 2; if (fresh & coreBit(z.skin) && !torn) { const p = v1.clone(); fx.core(p); sound.pop(p); gibs.burst(p, v2.set(0, 1.6, 0), 6, 0.9, 2.8, [0, 0, 1, 1, 2]); } else if (torn || (fresh & 31 && [1, 2, 4, 8, 16].filter((b) => fresh & b).length > 2)) { z.mask &= ~fresh; rend(z, fresh & GONE ? 2 : 1, ripDir.set(Math.sin(z.yaw), 0, Math.cos(z.yaw)).negate()); z.mask |= g.mask; } else { z.mask &= ~(fresh & 31); LIMBS.forEach((l) => { if (fresh & LIMB[l]) lose(z, l, new THREE.Vector3((Math.random() - 0.5) * 2 - Math.sin(z.yaw) * 2.4, 2 + Math.random() * 1.4, (Math.random() - 0.5) * 2 - Math.cos(z.yaw) * 2.4)); }); z.mask |= g.mask; } }
    if (z.kind === 'imp' && (st === 'corpse' || st === 'dying')) { if (living(z)) { fx.murk(v1.set(z.x, z.y + 0.7, z.z), 40); byId.delete(z.id); zs.splice(zs.indexOf(z), 1); } continue; }
    if (weeper(z) && (st === 'dying' || st === 'corpse')) { if (living(z)) { z.state = 'dying'; z.age = 0; z.t = 0.4; z.hp = 0; z.to = undefined; sound.fade(v1.set(z.x, z.y + 1.3, z.z)); fx.murk(v1, 30); } continue; }
    if (st === 'chase' && z.act && z.act.t < 0.4) continue; if (st !== 'act' && z.act) z.act = undefined; if (st === was) continue; if (st === 'act') { z.state = st; z.age = 0; continue; } if (st === 'corpse') { if (living(z)) { z.state = 'dying'; z.age = 0; collapse(z); } continue; }
    if (st === 'dying') { if (was === 'corpse' || was === 'dying') continue; z.state = 'dying'; z.clip = 'shot'; z.t = 0.75; z.age = 0; z.hp = 0; collapse(z); if (Math.random() < 0.55) sound.cry(v1.set(z.x, z.y + 1.2, z.z), 'death', z.high); continue; }
    if (st === 'down') { if (living(z) && !(z.rag > 0)) { z.state = 'down'; z.age = 0; collapse(z); } continue; }
    if (z.rag > 0) { z.x = g.x; z.y = g.y; z.z = g.z; z.yaw = g.yaw; eul.set(0, z.yaw, 0); z.m.compose(v1.set(z.x, z.y, z.z), quat.setFromEuler(eul), v2.set(z.scale * z.girth, z.scale, z.scale * z.girth)); if (st === 'wake') waken(z, z.yaw); else risen(z); sound.groan(v1.set(z.x, z.y + 0.5, z.z), true, z.high, z.kind); }
    if (was === 'lure' && st === 'chase') sound.scream(v1.set(z.x, z.y + 1.5, z.z), z.kind); if (weeper(z)) { const at = v1.set(z.x, z.y + 1.5, z.z).clone(); if (st === 'turn') sound.giggle(at); else if (st === 'windup') sound.shriek(at); else if (st === 'attack') sound.wail(at); if (st === 'attack') z.t = 0.05; z.state = st; z.age = 0; continue; } if (st === 'turn' || st === 'spit') sound.gurgle(v1.set(z.x, z.y + 1.5, z.z)); if (st === 'windup') sound.roar(v1.set(z.x, z.y + 1.5, z.z), z.kind); if (was === 'turn') sound.scream(v1.set(z.x, z.y + 1.5, z.z), z.kind); if (st === 'attack') { z.t = 0.05; if (Math.hypot(z.x - P.pos.x, z.z - P.pos.z) < 14) sound.groan(v1.set(z.x, z.y + 1, z.z), true, z.high, z.kind); } if (st === 'stun' || st === 'shocked') z.t = 0.4; z.state = st; z.age = 0;
  }
  for (let i = zs.length - 1; i >= 0; i--) { const z = zs[i]; if (!seen.has(z.id) && living(z) && z.to) { byId.delete(z.id); zs.splice(i, 1); } }
}
/** On everyone else's screen the dead only act: they glide to where the leader has them and play the part. */
function stepPuppet(z: Z, i: number, dt: number) {
  z.age += dt; z.flinch = Math.max(0, z.flinch - dt); const veil = weeper(z); if (veil && z.hp <= 0 && z.age > 1.75) { byId.delete(z.id); zs.splice(i, 1); return; } if (!veil && z.state === 'dying' && z.age > 1.6) { z.state = 'corpse'; z.age = 0; } if (z.state === 'corpse' && z.age > 17) { byId.delete(z.id); zs.splice(i, 1); return; } if (z.rag > 0) { z.row = z.rag; if (z.state === 'corpse' && z.age > 14) z.m.elements[13] -= dt * 0.3; return; }
  const g = z.to, yaw0 = z.yaw, x0 = z.x, z0 = z.z; if (g) { const far = Math.hypot(g.x - z.x, g.z - z.z), k = far > 5 ? 1 : 1 - Math.exp(-dt * 9); z.x += (g.x - z.x) * k; z.z += (g.z - z.z) * k; z.y += (g.y - z.y) * k; z.yaw += wrap(g.yaw - z.yaw) * k; }
  const v = Math.min(7, Math.hypot(z.x - x0, z.z - z0) / Math.max(dt, 1e-3)), wet = wetAt(z), dist = Math.hypot(P.pos.x - z.x, P.pos.z - z.z);
  switch (z.state) {
    case 'chase': case 'rise': z.clip = v < 0.12 && !crawling(z) ? z.stand : gaitOf(z); z.t += dt * (z.clip === 'crawl' ? v * 0.42 : z.clip === 'run' ? v * 0.235 : pace(z, Math.max(v, 0.3))); if ((z.groan -= dt) < 0) { z.groan = 3 + Math.random() * 8; if (weeper(z)) { z.groan = 5 + Math.random() * 2; sound.weep(v1.set(z.x, z.y + 1.4, z.z), 0.75); } else if (dist < 16) sound.groan(v1.set(z.x, z.y + 1, z.z), z.run, z.high, z.kind); } if (wet && Math.random() < dt * (z.run ? 4 : 1.2)) fx.ripple(z.x, z.z, z.run ? 0.9 : 0.6); if ((z.kind === 'hunter' || (z.elite && z.kind === 'bloater')) && (z.wake -= dt) < 0) { z.wake = 0.7; sound.thud(v1.set(z.x, z.y, z.z)); shake = Math.max(shake, 0.35 * Math.max(0, 1 - dist / 14)); } break;
    case 'act': bosses.step(z, dt, null); break;
    case 'attack': if (!crawling(z)) z.clip = 'claw'; z.t = Math.min(1.25, z.t + dt * (z.kind === 'hunter' ? 0.8 : 1.15)); break;
    case 'swim': if (Math.random() < dt * 5) fx.ripple(z.x, z.z, 0.65); break; case 'wire': z.clip = 'crawl'; z.t += dt * 1.3; break; case 'lure': z.clip = z.stand; z.t += dt; if ((z.groan -= dt) < 0) { z.groan = 3 + Math.random() * 4; callOut(z, z.far); } break; case 'trance': z.clip = crawling(z) ? 'crawl' : z.stand; z.t += dt * (0.25 + Math.random() * 0.5); break;
    case 'posed': z.clip = z.stand; z.t += dt * 0.32; break; case 'leap': if (z.age < 0.45) { z.clip = 'crawl'; z.t = 0.2; } else { z.clip = 'claw'; z.t = Math.min(0.62, 0.2 + (z.age - 0.45) * 0.9); } break; case 'turn': z.clip = 'shock'; z.t += dt * 2.4; if (Math.random() < dt * 30) fx.murk(v1.set(z.x, z.y + 0.3 + Math.random() * 1.3, z.z), 3); break; case 'spit': case 'windup': z.clip = 'claw'; z.t = Math.min(0.6, z.age * 0.7); break; case 'charge': if (weeper(z)) { z.clip = 'claw'; z.t = 0.6; if ((z.wake -= dt) < 0) { z.wake = 0.045; fx.murk(v1.set(z.x, z.y + 0.25 + Math.random() * 1.2, z.z), 2); } break; } z.clip = 'r_drunk'; z.t += dt * 2.3; if ((z.wake -= dt) < 0) { z.wake = 0.24; sound.thud(v1.set(z.x, z.y, z.z)); shake = Math.max(shake, 0.3 * Math.max(0, 1 - dist / 14)); } break;
    case 'stun': z.clip = 'shock'; z.t = Math.min(2.4, z.t + dt * 0.8); break; case 'shocked': z.clip = 'shock'; z.t += dt * 1.5; break; case 'wake': z.t += dt; break; case 'dying': if (weeper(z)) { melt(z, dt); break; } z.clip = 'shot'; z.t += dt * 1.45; break;
  }
  eul.set(0, z.yaw, z.state === 'wire' ? Math.PI : 0); quat.setFromEuler(eul); v1.set(z.x, z.y + (z.state === 'wire' ? 0.55 : crawling(z) && wet ? 0.16 : 0), z.z); z.spin = dt > 0.002 ? wrap(z.yaw - yaw0) / dt : z.spin; z.m.compose(v1, quat, v2.set(z.scale * z.girth, z.scale, z.scale * z.girth)); z.row = model.frame(z.clip, z.t, model.loops(z.clip));
}
function tellShot() { shotSeen = true; shotT = 0.085; camera.getWorldDirection(aimDir); net.send({ t: 'shot', d: aimDir.toArray().map((v) => +v.toFixed(3)) }); }
/** Everything that goes out: your place, your shots, what you hit; and for the leader, the state of the world. */
function stepNet(dt: number) {
  if ((meT -= dt) < 0) { meT = 1 / 15; net.raw(packMe({ x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, pitch: P.pitch, vx: P.vel.x, vz: P.vel.z, low: Math.min(1, P.low + (P.slide > 0 ? 0.4 : 0)), air: P.air ? 1 : 0, gun: guns.indexOf(gun), hp: P.hp, dead: P.dead > 0, wield, firing: trigger && !wield, aim: P.aim > 0.3, loading: reloading > 0, slide: P.slide > 0, kills, money })); }
  if (hitsOut.length) { net.send({ t: 'hits', l: hitsOut.splice(0, 60) }); } if (burnOut.length) net.send({ t: 'burn', l: burnOut.splice(0) });
  shotT -= dt; if (!shotSeen && shotT <= 0) tellShot();
  if (net.leads && (snapT -= dt) < 0) { snapT = 1 / 12; snapshot(); } if ((pingT -= dt) < 0) { pingT = 3; net.beat(); }
}
const mateRay = new THREE.Ray();
net.bytes = (from, kind, d) => { if (kind === 1) hearWorld(d); else if (kind === 2) mates.get(from)?.hear(unpackMe(d), time); };
/** The server's count of lives: mine, and who else has run out. */
const outs = new Set<number>(); function tally3(q: typeof net.score & object) { for (const [id, , , , n] of q.l) { if (id === net.me) { if (n < lives) { lives = n; drawLives(); } if (!n && !out) goOut(); } else if (n === 0 && !outs.has(id)) { outs.add(id); const name = net.seat(id)?.name; if (name && !out) say(L(`${name} has no lives left`, `${name} หมดชีวิตแล้ว`), 2.6); } } }
net.on = (m: Msg) => {
  const from = m.from ?? 0, mate = mates.get(from), num = (k: string) => +(m[k] as number) || 0; if (m.t === 'go') { begin(); return; } if (m.t === 'score') { const q = net.score!; if (started && Math.abs(mission.rest - q.left) > 1.2) mission.rest = q.left; mission.bosses = Math.max(mission.bosses, q.bosses ?? 0); if (started) tally3(q); race(); return; } if (m.t === 'end') { if (started) finish(); return; } if (m.t === 'gone') { const q = mates.get(m.id as number); if (q) { say(L(`${q.name} left the game`, `${q.name} ออกจากเกม`), 2); q.gone(); mates.delete(q.id); } return; } if (m.t === 'back') { if (net.leads && started) { brief(m.id as number); snapshot(m.id as number); } return; } if (!started) return;
  switch (m.t) {
    case 'shot': { if (!mate?.muzzle) return; mate.kick(); const g = guns[mate.gunAt], p = mate.muzzle.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(...(m.d as number[])); if (!g || g.id === 'saw') return; if (g.id === 'flamer') { fx.jet(p, dir); return; } if (!g.quiet) { fx.muzzle(p, dir, g.flash); fx.sparks(p, 2); } mateRay.origin.copy(p); mateRay.direction.copy(dir); const d = world.trace(mateRay, 60); if (g.id === 'arc') fx.zap([p, mateRay.at(Math.min(d, 14), new THREE.Vector3())]); else if (!g.quiet) fx.tracer(p, [mateRay.at(d, new THREE.Vector3())]); sound.shotAt(p, g.id); return; }
    case 'skill': { const h = String(m.h) as HeroId; if (Object.hasOwn(SKILLS, h)) { if (h === 'auntie') mate?.toss(); perform(h, new THREE.Vector3(...(m.p as number[])), num('yaw'), from); } return; }
    case 'wbig': { const z = byId.get(num('id')); if (z && isBig(z.kind) && living(z)) bosses.play(z, m); return; } case 'wrock': bosses.thrown(m); return;
    case 'wreck': case 'smash': for (const b of (Array.isArray(m.l) ? m.l : []).slice(0, 300) as Blow[]) if (b && Array.isArray(b.p) && Array.isArray(b.n)) wreck.apply(b, (m.l as unknown[]).length > 8); return;
    case 'breach': breach.told(num('k'), m.c as number[]); return; case 'gas': gasAt(new THREE.Vector3(...(m.p as number[])), from); return;
    case 'slash': mate?.slash(); return; case 'throw': mate?.toss(); caught(from, m.k === 'molotov' ? 'molotov' : 'frag', m.p as number[], m.v as number[]); return; case 'shell': launch(new THREE.Vector3(...(m.p as number[])), new THREE.Vector3(...(m.d as number[])), from); return; case 'barrel': { const b = world.barrels[num('i')]; if (b) explode(b, true); return; }
    // what the others ask of the leader
    case 'hits': if (net.leads && mate) { striker = from; for (const h of (m.l as unknown[][]).slice(0, 60)) { const z = zs.find((q) => q.id === h[0]); if (!z || !living(z) || Math.hypot(z.x - mate.pos.x, z.z - mate.pos.z) > 130) continue; const part = h[1] as Part, dir = new THREE.Vector3(+(h[3] as number), +(h[4] as number), +(h[5] as number)); if (!isFinite(dir.lengthSq())) continue; force = Math.min(12, +(h[6] as number) || 3); damage(z, part, Math.min(320, Math.max(0, +(h[2] as number) || 0)), dir, model.joint(part === 'head' || part === 'core' ? part : 'body', z.row, z.m, new THREE.Vector3(), z.skin)); force = null; } striker = 0; } return;
    case 'burn': if (net.leads) { striker = from; for (const id of (m.l as number[]).slice(0, 60)) { const z = zs.find((q) => q.id === id); if (z) { ignite(z, 4); z.hp -= 9; } } striker = 0; } return;
    case 'rouse': if (net.leads && mate) rouse(Math.min(32, num('r')), mate.pos); return; case 'shock': if (net.leads && world.switches[num('i')]) shockWater(num('i'), from); return; case 'clear': if (net.leads) for (let i = zs.length - 1; i >= 0; i--) if (living(zs[i]) && !zs[i].elite && zs[i].kind !== 'hunter' && Math.hypot(zs[i].x - num('x'), zs[i].z - num('z')) < 14) zs.splice(i, 1); return;
    case 'do': if (net.leads && mate) { const q = world.spots, at = { fuse: q.fuse[num('i')], panel: q.panel, train: q.train }[m.what as string]; if (at && Math.hypot(at.x - mate.pos.x, at.z - mate.pos.z) < 5) act(m.what as string, num('i'), from); } return;
    // what the leader tells everyone
    case 'wborn': for (const q of m.l as ReturnType<typeof bornNote>[]) born(q); return; case 'wspots': placeSpots(m.l as number[][]); return; case 'wzone': setZone(new THREE.Vector3(...(m.p as number[]))); return; case 'wcrate': putCrate(num('id'), new THREE.Vector3(...(m.p as number[]))); return; case 'wtake': dropCrate(num('id'), num('by')); return; case 'wpay': dead3 = byId.get(num('z')) ?? null; award(num('n')); dead3 = null; return; case 'wloot': arsenal.drop(m.k as Loot, num('x'), num('y'), num('z')); return;
    case 'wbite': P.hits.unshift({ a: Math.atan2(-num('ux'), num('uz')), t: time }); P.hits.length = Math.min(3, P.hits.length); hero.flinch(P.yaw, Math.atan2(-num('ux'), -num('uz')), m.throws ? 1.8 : 1); hurt(num('n')); if (m.throws) { P.vel.x += num('ux') * 16; P.vel.z += num('uz') * 16; } return;
    case 'wveil': { const a = v1.fromArray(m.p as number[]).clone(); sound.wail(a); fx.murk(a, 34); break; }
    case 'wlone': phaseLone(String(m.ph) as typeof lone.phase, new THREE.Vector3(...(m.p as number[]))); return;
    case 'wspit': spew(new THREE.Vector3(...(m.p as number[])), new THREE.Vector3(...(m.v as number[]))); return; case 'wacid': puddle(new THREE.Vector3(...(m.p as number[])), num('r')); return;
    case 'wgas': { const p = new THREE.Vector3(...(m.p as number[])); clouds.push({ p, t: num('s') }); fx.burstGas(p); sound.pop(p); return; } case 'wshock': shockWater(num('i'), from); return; case 'wstir': { const c = world.ruin.dead.find((q) => Math.hypot(q.x - num('x'), q.z - num('z')) < 0.5); if (c) c.gone = true; return; }
    case 'wdrop': { const g = guns.find((q) => q.id === m.gun); if (g && drop_.state === 'none') { drop_.start(g, num('x'), num('y'), num('z'), !!m.sky); sound.chopper(); say(both('A weapon drop! Follow the red smoke', 'มีคนทิ้งอาวุธลงมา! ตามควันแดงไป'), 3.4); } return; }
    case 'talk': if (mate && typeof m.c === 'string' && talk.has(mate.who, m.c, num('i'))) talk.cue(mate.who, m.c, { at: mate.pos, key: 'm' + from, only: num('i') }); return; case 'wpa': if (typeof m.c === 'string' && talk.has('station', m.c, 0)) talk.cue('station', m.c, { force: true }); return;
    case 'wtell': { if ((m.text as Both)?.en) say(m.text as Both, num('s')); if (m.snd === 'roar') setTimeout(() => speak('boss'), 900 + Math.random() * 900); if (m.snd === 'scream') setTimeout(() => speak('run'), 350 + Math.random() * 700); const near = zs.filter(living).sort((a, b) => a.far - b.far).slice(0, 7).map((z) => new THREE.Vector3(z.x, z.y + 1.5, z.z)); if (m.snd === 'chime') sound.chime(); else if (m.snd === 'alarm') sound.alarm(); else if (m.snd === 'hum') sound.chorus(near, false); else if (m.snd === 'scream') { sound.chorus(near, true); shake = Math.max(shake, 0.6); } else if (m.snd === 'roar' && boss) sound.roar(v1.set(boss.x, boss.y + 2, boss.z), boss.kind); return; }
  }
};
const spotList = () => { const q = world.spots; return [...q.fuse, q.panel, q.train].map((p) => p.toArray()); };
/** The leader's city decides where things are, down to the last metre. */
function placeSpots(l: number[][]) { const q = world.spots; [...q.fuse, q.panel, q.train].forEach((p, i) => l[i] && p.fromArray(l[i])); mission.sync(); mission.place(); }
/** Everybody in at once, side by side. */
function begin() { if (started) return; ledBefore = net.leads; seats(); enter(); $('#party').hidden = true; const k = net.room!.seats.findIndex((q) => q.id === net.me), a = k * 0.8; if (k > 0) { P.pos.x += Math.cos(a * 2.6) * (0.7 + k * 0.16); P.pos.z += Math.sin(a * 2.6) * (0.7 + k * 0.16); world.collide(P.pos, 0.34); } if (net.leads) net.send({ t: 'wspots', l: spotList() }); race(); if (naka && !navigator.userActivation?.hasBeenActive) { pause(); put($('#lead'), () => L('The match is on. Press to join the fight', 'เกมเริ่มแล้ว กดเพื่อเข้าไปสู้')); put(go, () => L('Enter', 'เข้าเกม')); } }
/** Your place, your points and the time left, as the server counts them. */
function race() { const q = net.score, e = $('#race'); if (!q || !started) return; const id = meId(), me = q.l.find((p) => p[0] === id), clock = `${Math.floor(q.left / 60)}:${String(q.left % 60).padStart(2, '0')}`; if (!me) return; e.innerHTML = '<b></b><span></span>'; e.children[0].textContent = clock; e.children[1].textContent = net.live ? `${L(nth(me[1]), `ที่ ${me[1]}`)}  ${me[2].toLocaleString()} ${L('pts', 'แต้ม')}` : `${me[2].toLocaleString()} ${L('pts', 'แต้ม')}`; e.classList.toggle('late', q.left <= 60); }
let drawn = 0; // a hidden or covered window stops drawing, but the leader's night must go on for the others: a worker keeps the clock
if (asked || naka) { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); let was = 0; w.onmessage = () => { const now = performance.now(); if (now - drawn > 180 && started && !won) for (let left = Math.min(0.3, (now - (was || now - 40)) / 1000); left > 0.001; left -= 0.05) tick(Math.min(0.05, left)); was = now; }; }

// ---------- input ----------
const keys = new Set<string>(); const stick = { x: 0, y: 0 }; let trigger = false, tapPending = false, ads = false, running = false, useKey = false;
addEventListener('keydown', (e) => { if (!running || frozen || e.repeat) return; keys.add(e.code); if (e.code === 'KeyN') coach.skip(); if (e.code === 'KeyV') P.third = !P.third; if (e.code === 'KeyR') reload(); if (e.code === 'KeyC') duck(); if (charms.offer.length && /^Digit[123]$/.test(e.code)) { take(+e.code[5] - 1); return; } if (/^Digit[0-9]$/.test(e.code)) { const i = (+e.code[5] + 9) % 10; const g = guns.filter((q) => q.owned)[i]; if (g) { arm(false); swap(guns.indexOf(g)); } } if (e.code === 'KeyQ') arm(!wield); if (e.code === 'KeyZ') skill(); if (e.code === 'KeyF') strike(); if (e.code === 'KeyG') toss(); if (e.code === 'KeyT') { arsenal.throwing = arsenal.throwing === 'frag' ? 'molotov' : 'frag'; say(LABEL[arsenal.throwing], 1); } if (e.code === 'KeyH') patch(); if (e.code === 'KeyX' && arsenal.next()) { say(MELEE[arsenal.melee].label, 1); sound.foley('cloth', 0.6); } if (e.code === 'KeyE') useKey = true; if (e.code === 'Tab') e.preventDefault(); if (e.code === 'Space') { jump(); e.preventDefault(); } });
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE') useKey = false; });
addEventListener('blur', () => { keys.clear(); trigger = tapPending = ads = useKey = false; });
function look(dx: number, dy: number, k: number) { k *= 1 - P.aim * (gun.scope ? 0.78 : 0.4); P.yaw -= dx * k; P.lookX -= dx * k; P.lookY -= dy * k; if (dy > 0) climb = Math.max(0, climb - dy * k); P.pitch = Math.min(1.35, Math.max(-1.35, P.pitch - dy * k)); }
function jump() { if (out) { watch++; sayT = 0; return; } if (P.crouch) { P.crouch = false; return; } if (P.pos.y <= world.ground(P.pos.x, P.pos.z, P.pos.y) + 0.05 && !P.dead) { P.vy = 4.3; P.slide = 0; sound.jump(); } }
/** Crouch; from a sprint it becomes a slide. */
function duck() { if (P.running && P.sprint > 0.5 && !P.air) { P.slide = 0.72; P.crouch = true; const l = Math.max(0.1, P.speed); P.vel.x *= 7.6 / l; P.vel.z *= 7.6 / l; sound.foley('cloth', 0.9); sound.splash(null, world.wet(P.pos.x, P.pos.z) ? 0.5 : 0); } else P.crouch = !P.crouch; }
if (!touch) {
  addEventListener('mousemove', (e) => { if (running && !frozen) look(e.movementX, e.movementY, 0.0021); });
  addEventListener('mousedown', (e) => { if (!running || frozen) return; if (net.live && !document.pointerLockElement) { if (out) { watch++; sayT = 0; } renderer.domElement.requestPointerLock()?.catch?.(() => {}); return; } if (out) { watch += e.button === 2 ? -1 : 1; sayT = 0; return; } if (e.button === 0) trigger = true; if (e.button === 2) ads = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) trigger = false; if (e.button === 2) ads = false; });
  addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { if (running) cycle(e.deltaY > 0 ? 1 : -1); });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && running && !frozen) pause(); });
} else {
  const pad = $('#pad'), ring = $('#stick'), nub = $('#stick i'); let id = -1, ox = 0, oy = 0; const looks = new Map<number, [number, number]>();
  pad.addEventListener('pointerdown', (e) => { id = e.pointerId; ox = e.clientX; oy = e.clientY; ring.style.cssText = `display:block;left:${ox}px;top:${oy}px`; pad.setPointerCapture(id); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const dx = e.clientX - ox, dy = e.clientY - oy, l = Math.max(1, Math.hypot(dx, dy) / 50); stick.x = dx / 50 / l; stick.y = dy / 50 / l; nub.style.transform = `translate(${stick.x * 45}px,${stick.y * 45}px)`; });
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; stick.x = stick.y = 0; ring.style.display = 'none'; nub.style.transform = ''; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const drag = (el: HTMLElement) => { el.addEventListener('pointerdown', (e) => { looks.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { const l = looks.get(e.pointerId); if (l) { look(e.clientX - l[0], e.clientY - l[1], 0.0062); l[0] = e.clientX; l[1] = e.clientY; } }); for (const k of ['pointerup', 'pointercancel'] as const) el.addEventListener(k, (e) => looks.delete(e.pointerId)); };
  const fireButton = $('#bf');
  drag(renderer.domElement); drag(fireButton);
  fireButton.onpointerdown = () => { if (running && !frozen && !P.dead) trigger = tapPending = true; };
  fireButton.onpointerup = () => { trigger = false; };
  fireButton.onpointercancel = () => { trigger = tapPending = false; };
  $('#bj').onpointerdown = jump; $('#bp').onclick = () => { if (running) pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && running) pause(); }); $('#br').onpointerdown = reload; $('#bw').onpointerdown = () => cycle(1); $('#bm').onpointerdown = strike; $('#bg').onpointerdown = toss; $('#bh').onpointerdown = patch; $('#bz').onpointerdown = skill; $('#bv').onpointerdown = () => (P.third = !P.third); $('#bc').onpointerdown = duck; $('#ba').onpointerdown = () => (ads = !ads); $('#be').onpointerdown = () => (useKey = true); $('#be').onpointerup = $('#be').onpointercancel = () => (useKey = false);
}

// ---------- menu ----------
const menu = $('#menu'), go = $<HTMLButtonElement>('#go'), capEl = $<HTMLInputElement>('#cap');
const choice = (id: string, value: string, on: (v: string) => void) => { for (const r of document.querySelectorAll<HTMLInputElement>(`#${id} input`)) { r.checked = r.value === value; r.onchange = () => on(r.value); } };
{ const box = $('#gx'), res = $<HTMLInputElement>('#res'), note = $('#q-note'), tell = () => { for (const r of document.querySelectorAll<HTMLInputElement>('#q input')) r.checked = r.value === level; res.value = String(gfx.res); $('#resv').textContent = gfx.res + '%'; showGfx(box, gfx); }, own = () => { if (!high) { keep.setItem('kd.res', String(gfx.res)); applyGfx(); tell(); return; } level = 'own'; keep.setItem('kd.q', 'own'); keep.setItem('kd.gfx', JSON.stringify(gfx)); note.hidden = true; applyGfx(); tell(); };
  rows(box, (k, v) => { gfx[k] = v; own(); }); res.oninput = () => { gfx.res = +res.value; own(); }; if (!high) $('#fine').hidden = true;
  choice('q', level, (v) => { keep.setItem('kd.q', v); if (!isLevel(v)) return; if ((v === 'low') !== (level === 'low')) { keep.removeItem('kd.n'); if (started) { note.hidden = false; return; } if (naka) location.reload(); else location.search = ''; return; } note.hidden = true; if (v === 'own') keep.setItem('kd.gfx', JSON.stringify(gfx)); level = v; gfx = v === 'own' ? gfx : { ...READY[v] }; applyGfx(); tell(); }); tell();
  choice('fps', String(limit), (v) => { limit = +v; frames.length = 0; keep.setItem('kd.fps', v); }); const a = $<HTMLInputElement>('#auto'); a.checked = auto; a.onchange = () => { auto = a.checked; keep.setItem('kd.auto', auto ? '1' : '0'); if (!auto) applyGfx(); }; const f = $<HTMLInputElement>('#showfps'); f.checked = !rate.hidden; f.onchange = () => { rate.hidden = !f.checked; keep.setItem('kd.showfps', f.checked ? '1' : '0'); }; applyGfx(); }
capEl.value = String(cap); $('#capv').textContent = String(cap); capEl.oninput = () => { cap = +capEl.value; $('#capv').textContent = capEl.value; keep.setItem('kd.n', capEl.value); };
{ const e = $<HTMLInputElement>('#sweep'); e.checked = store('sweep', '1') === '1'; lens.sweep = e.checked; e.onchange = () => { lens.sweep = e.checked; keep.setItem('kd.sweep', e.checked ? '1' : '0'); }; if (!high) e.parentElement!.hidden = true; } /* the light picture has no lens to blur with */
const lum = $<HTMLInputElement>('#lum'), glare = () => { renderer.toneMappingExposure = 1.4 * (+lum.value / 100); $('#lumv').textContent = lum.value + '%'; }; lum.value = store('lum', '100'); glare(); lum.oninput = () => { glare(); keep.setItem('kd.lum', lum.value); };
const tabs = [...document.querySelectorAll<HTMLButtonElement>('nav [data-p]')], openPanel = (id: string | null) => { for (const b of tabs) { const on = b.dataset.p === id && b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(on)); $<HTMLElement>('#' + b.dataset.p).hidden = !on; } document.body.classList.toggle('reading', tabs.some((b) => b.getAttribute('aria-expanded') === 'true')); }; for (const b of tabs) b.onclick = () => openPanel(b.dataset.p!);
function pick(id: HeroId) { heroId = id; hero = stage.cast[id]; if (started) stage.show(false, id); keep.setItem('kd.hero', id); void handsOf(id); if (net.room) tellMe(); if (!started) drawModes(); }
const picker = new Choose(() => guns.map((g, i) => ({ g, i })).filter(({ g }) => KITS[g.id]).map(({ g, i }) => ({ id: g.id, label: g.label, note: KITS[g.id]!.note, url: pictures[i].url, w: pictures[i].w })));
let voted = false; picker.onBots = (n) => { botsWanted = n; keep.setItem('kd.bots', String(n)); drawModes(); }; picker.onHero = (h) => pick(h); picker.onGun = (id) => { if (started) return; gun = guns.find((g) => g.id === id)!; for (const q of guns) q.model.visible = q === gun; keep.setItem('kd.gun', id); tellMe(); drawModes(); }; picker.onMode = (m) => { if (started) return; if (net.room) { vote = m; voted = true; tellMe(); } else { game = m; keep.setItem('kd.game', m); } drawModes(); };
const tune = $<HTMLInputElement>('#mus'), setTune = () => { sound.tuneVolume = +tune.value / 100; $('#musv').textContent = tune.value + '%'; }; tune.value = store('mus', '80'); setTune(); tune.oninput = () => { setTune(); keep.setItem('kd.mus', tune.value); };
const guide = $<HTMLInputElement>('#guide'); guide.checked = keep.getItem('kd.guide') !== '0'; guide.onchange = () => { keep.setItem('kd.guide', guide.checked ? '1' : '0'); coach.on = guide.checked; if (guide.checked) coach.forget(); };
const swear = $<HTMLInputElement>('#strong'); swear.checked = talk.strong; swear.onchange = () => { talk.strong = swear.checked; keep.setItem('kd.strong', swear.checked ? '1' : '0'); };
const turn = (d: number) => pick(IDS[(IDS.indexOf(heroId) + d + IDS.length) % IDS.length]);
menu.addEventListener('pointerdown', (e) => { if (started || e.target !== menu) return; openPanel(null); const id = net.room ? null : stage.under(e.clientX, camera); if (id) pick(id); });
addEventListener('keydown', (e) => { if (started || (e.target as HTMLElement).tagName === 'INPUT') return; if (e.code === 'ArrowLeft') turn(-1); if (e.code === 'ArrowRight') turn(1); });

/** Leave the menu; the others stay behind. */
function enter() { running = started = true; world.weather.start(net.room ? net.room.seed : Math.floor(Math.random() * 1e9)); if (mode !== 'stress') { const k = KITS[gun.id]!; for (const g of guns) g.owned = g === gun || g.id === 'pistol'; /* the pistol at the hip is always there */ Object.assign(arsenal.bag, k.bag); arsenal.count.medkit = k.medkit; arsenal.count.frag = k.frag; setUp(net.room ? (isMode(net.room.mode) ? net.room.mode : 'escape') : game || pickOne(MODE_IDS)); mission.step(0.3, 0, P.pos); const a = mission.ahead(P.pos); if (mission.goal) P.yaw = Math.atan2(-(a.x - P.pos.x), -(a.z - P.pos.z)); } sound.music('calm'); told60 = false; void talk.ready(heroId); void talk.ready('station'); for (const q of ['lure_woman', 'lure_whisper', 'lure_old', 'lure_girl'] as Who[]) void talk.ready(q); setTimeout(() => speak('start', true), 5200); setTimeout(() => running && heal(), 2600); setTimeout(() => running && talk.cue('station', 'open', { force: true }), 13000); if (mode === 'stress') { arsenal.endless = true; for (const g of guns) g.owned = true; (Object.keys(MELEE) as MeleeId[]).forEach((k) => arsenal.owned.add(k)); } openPanel(null); picker.close(); stage.show(false, heroId); document.body.classList.remove('pick', 'held'); menu.style.display = 'none'; told = false; if (mode !== 'stress') setTimeout(tellTask, 60); }
// ---------- charms, merit and rank ----------
const charms = new Charms(), rank = new Rank(); charms.rank = rank.s.rank; let hits3 = 0, awe = 0, heelT = 0, echo = 0; const bangs: { p: THREE.Vector3; t: number; fire: boolean }[] = [], fresh3: number[] = []; let heads3 = 0; /** what the last thing was that touched each of them */ const how3 = new WeakMap<Z, 'head' | 'hand' | ''>();
const BASE_MAG = new Map(guns.map((g) => [g, g.mag])), nimble = () => 1 / (1 - 0.18 * charms.n('quick')), mend = (n: number) => { if (!P.dead) P.hp = Math.min(100, P.hp + n); };
function fitMags() { for (const g of guns) if (!ONCE.includes(g.id) && g.id !== 'launcher') g.mag = Math.round(BASE_MAG.get(g)! * (1 + 0.25 * charms.n('round'))); screen.again(); }
/** Your own rounds, with whatever you carry added to them. `lead`: one pellet of a shot stands for all of them. */
function mineHit(lead: boolean, z: Z, part: Part, n: number, d: THREE.Vector3, at: THREE.Vector3) {
  const sweet = part === 'head' || part === 'core'; how3.set(z, part === 'head' ? 'head' : ''); n *= (1 + 0.13 * charms.n('iron')) * (sweet ? 1 + 0.22 * charms.n('eye') : 1) * (z.elite || z.kind === 'charger' || z.kind === 'bloater' || z.kind === 'riot' || weeper(z) ? 1 + 0.25 * charms.n('slayer') : 1); damage(z, part, n, d, at); if (!lead) return;
  if (charms.n('fire') && living(z) && z.kind !== 'imp' && !weeper(z) && Math.random() < 0.09 * charms.n('fire')) ignite(z, 4); if (!charms.n('spark')) return; hits3++; if (hits3 % (10 - charms.n('spark') * 2) && !(sweet && part === 'head' && charms.pair('spark'))) return;
  const seen = new Set<Z>([z]); let from = at.clone(); for (let i = 0; i < 1 + charms.n('spark'); i++) { let b: Z | null = null, r = 5.5; for (const o of zs) { if (seen.has(o) || !living(o) || Math.abs(o.y - z.y) > 2.5 || o.y < -20) continue; const q = Math.hypot(o.x - from.x, o.z - from.z); if (q < r) { r = q; b = o; } } if (!b) break; seen.add(b); const to = new THREE.Vector3(b.x, b.y + 1.15 * b.scale, b.z); fx.zap([from, to]); damage(b, 'body', 46, v2.copy(to).sub(from).normalize().clone(), to); from = to; } sound.shock3(at);
}
/** One of them is yours. */
function reap(base: number, z: Z | null) {
  const how = z ? how3.get(z) ?? '' : '', byHand = how === 'hand', headLast = how === 'head'; rank.now.kills++; if (headLast) { rank.now.heads++; if (++heads3 % 5 === 0) feat(FEATS.head(), 60); } else if (!byHand) heads3 = 0; if (byHand) { rank.now.melee++; if (charms.pair('blood')) mend(8); } if (P.hp < 16 && !P.dead) feat(FEATS.brink(), 80);
  mend(1.5 * charms.n('blood')); if (charms.pair('quick') && gun.ammo < gun.mag && !ONCE.includes(gun.id)) gun.ammo = Math.min(gun.mag, gun.ammo + 3);
  if (z && charms.n('burst') && bangs.length < 14 && echo < 22 && Math.random() < 0.14 * charms.n('burst') && z.kind !== 'imp' && !weeper(z)) bangs.push({ p: new THREE.Vector3(z.x, z.y + 0.9, z.z), t: 0.09 + Math.random() * 0.07, fire: charms.pair('fire') });
  fresh3.push(time); while (fresh3.length && time - fresh3[0] > 1.6) fresh3.shift(); const n = fresh3.length; if (n === 3) feat(FEATS.m3(), 40); else if (n === 4) { rank.now.multi++; feat(FEATS.m4(), 70); } else if (n === 6) feat(FEATS.m6(), 120); else if (n === 10) feat(FEATS.m10(), 250); const c = combo + 1; if (c === 25) feat(FEATS.s25(), 120); else if (c === 50) feat(FEATS.s50(), 250); else if (c === 100) feat(FEATS.s100(), 500);
  earn(base === GOLD ? charms.need : Math.min(700, base));
}
function earn(n: number) { if (mode === 'stress' || ending) return; if (charms.earn(n)) sound.foley('pickup', 0.3); }
let featT = 0; function feat(s: string, n: number) { const e = $('#feat'); e.textContent = s; featT = 1.9; e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); earn(n); sound.feat(n); }
/** Down from a jump, with weight. */
function heel() { const k = charms.n('quake'); if (!k || time < heelT || P.dead) return; heelT = time + 1.1; const p = P.pos.clone(), r = 2 + k; shake = Math.max(shake, 0.45); sound.thud(p); fx.dust(p, tpUp, 0.7); bosses.shove(p, r); loose.blast(p, r, 3); for (const z of zs) if (living(z) && Math.abs(z.y - p.y) < 1.4 && Math.hypot(z.x - p.x, z.z - p.z) < r) damage(z, 'body', 26 * k, v2.set(z.x - p.x, 0.3, z.z - p.z).normalize().clone(), v1.set(z.x, z.y + 0.8, z.z).clone()); }
function stepCharms(dt: number) {
  charms.rank = rank.s.rank; echo = Math.max(0, echo - dt * 9); if ((featT -= dt) < 0) $('#feat').classList.remove('hit'); if (mission.inside && mission.mode === 'zone') earn(dt * 16);
  for (let i = bangs.length - 1; i >= 0; i--) { const b = bangs[i]; if ((b.t -= dt) > 0) continue; bangs.splice(i, 1); echo++; fx.core(b.p); sound.pop(b.p); gibs.burst(b.p, gibD.set(0, 1.8, 0), 6, 0.9, 2.6, [0, 0, 1, 1]); const l = zs.filter((z) => living(z) && z.y > -20 && Math.hypot(z.x - b.p.x, z.z - b.p.z) < 2.7 && Math.abs(z.y + 0.9 - b.p.y) < 1.6).slice(0, 7); for (const z of l) { damage(z, 'body', 62, v2.set(z.x - b.p.x, 0.4, z.z - b.p.z).normalize().clone(), v1.set(z.x, z.y + 1, z.z).clone()); if (b.fire && living(z) && z.kind !== 'imp' && !weeper(z)) ignite(z, 3.5); } }
  stepOmen(dt); for (const z of zs) if (z.dye[0] === 1.5 && living(z) && z.far < 45 && Math.random() < dt * 40) fx.particle(v1.set(z.x + (Math.random() - 0.5) * 0.5, z.y + 0.4 + Math.random() * 1.2, z.z + (Math.random() - 0.5) * 0.5), 0, -0.3, 0, 2.6, 1.7, 0.4, 1, 0.022, 0.9, 1.5);
  if (P.dead) return; if (charms.step(dt)) { drawOffer(); sound.offer(); } const c = $('#cup i'); c.style.transform = `scaleX(${charms.full ? 1 : Math.min(1, charms.merit / charms.need).toFixed(3)})`;
}
function drawOffer() { const o = $('#offer'); o.textContent = ''; o.classList.toggle('on', charms.offer.length > 0); document.body.classList.toggle('choosing', charms.offer.length > 0); document.body.classList.toggle('many', net.live); charms.offer.forEach((k, i) => { const c = CHARMS[k], n = charms.n(k) + 1, b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--hue', c.hue); b.style.setProperty('--i', String(i)); const pair = PAIRS.find((p) => (p.a === k && charms.n(p.b)) || (p.b === k && charms.n(p.a))); b.innerHTML = `<kbd>${i + 1}</kbd>${c.svg}<b></b><u>${'<s></s>'.repeat(c.max)}</u><span></span><em></em>`; b.querySelector('b')!.textContent = c.name; b.querySelector('span')!.textContent = c.say(n); b.querySelector('em')!.textContent = pair ? L(`Goes with ${CHARMS[pair.a === k ? pair.b : pair.a].name}`, `คู่กับ${CHARMS[pair.a === k ? pair.b : pair.a].name}`) : ''; b.querySelectorAll('s').forEach((s, j) => s.classList.toggle('on', j < n)); b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); take(i); }; o.append(b); }); }
function drawCharms() { const h = $('#held'); h.textContent = ''; for (const k of CHARM_IDS) { const n = charms.n(k); if (!n) continue; const e = document.createElement('div'); e.style.setProperty('--hue', CHARMS[k].hue); e.classList.toggle('gone', k === 'life' && charms.spent); e.innerHTML = CHARMS[k].svg + '<s></s>'.repeat(n); e.title = CHARMS[k].name; h.append(e); } }
function take(i: number) { const k: CharmId | null = charms.take(i); if (!k) return; if (k === 'round') { fitMags(); if (!ONCE.includes(gun.id)) gun.ammo = gun.mag; } drawOffer(); drawCharms(); sound.taken(); say(CHARMS[k].name, 1.4); }
charms.onPair = (p) => { rank.now.pairs++; setTimeout(() => { say(`${p.name}: ${p.say}`, 4); sound.bell(true); }, 700); };
drawRank();
/** A spirit house where the offerings have gone black. Take what is on it, and the dead come for you; still standing when they are done, and you are owed two charms. */
const omen = { at: null as THREE.Vector3 | null, wait: 34, left: 0, sec: 0, house: new THREE.Group(), lamp: null as (typeof world.lamps)[number] | null };
const shrine3 = loadGlb('things/shrine.glb').then((g) => { omen.house.add(g.scene); g.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) { m.color.setRGB(0.13, 0.055, 0.045); m.roughness = 0.55; o.castShadow = high; } }); /* black with soot and old blood */ omen.house.visible = false; scene.add(omen.house); }).catch(() => {});
function clearOmen(wait: number) { if (omen.lamp) { const i = world.lamps.indexOf(omen.lamp); if (i >= 0) world.lamps.splice(i, 1); omen.lamp = null; } omen.at = null; omen.house.visible = false; omen.wait = wait; }
function stepOmen(dt: number) {
  if (mode === 'stress') return; if (omen.left > 0) { if (P.dead) { omen.left = 0; say(L('The curse has had its due', 'คำสาปได้ตัวคุณไปแล้ว'), 2.4); return; } omen.left -= dt; const n = Math.ceil(omen.left); if (n !== omen.sec) { omen.sec = n; if (n > 0) say(L(`Cursed. Hold on: ${n}`, `ต้องคำสาป ทนไว้ ${n}`), 1.4); if (n > 2 && n % 4 === 0) summon(3); } if (omen.left <= 0) { omen.left = 0; charms.due += 2; sound.bell(true); say(L('The curse is lifted. Two charms are yours', 'พ้นคำสาปแล้ว ได้ของขลัง 2 ชิ้น'), 3); } return; }
  if (omen.at) { if (Math.random() < dt * 14) fx.particle(v1.set(omen.at.x + (Math.random() - 0.5) * 0.7, omen.at.y + 0.9 + Math.random() * 0.5, omen.at.z + (Math.random() - 0.5) * 0.7), 0, 0.5, 0, 1.6, 0.12, 0.05, 0.8, 0.02, 1.2, -0.2); if ((omen.wait -= dt) < 0 && omen.at.distanceTo(P.pos) > 14) clearOmen(22); return; }
  if (P.dead || charms.full || (omen.wait -= dt) > 0) return; omen.wait = 3; for (let i = 0; i < 20; i++) { const q = world.space.spot(9, 26, v1); if (!q || q.y < WATER || Math.abs(q.y - P.pos.y) > 0.6 || !world.space.reachable(q.x, q.z, q.y)) continue; const p = q.clone(); world.collide(p, 0.9); if (p.distanceTo(q) > 0.05) continue; omen.at = p; omen.house.position.copy(p); omen.house.rotation.y = Math.atan2(P.pos.x - p.x, P.pos.z - p.z); omen.house.visible = true; omen.wait = 75; world.lamps.push((omen.lamp = { x: p.x, y: p.y + 1.5, z: p.z + 0.2, c: 0xff2a14, k: 26, r: 10, bad: 2 } as (typeof world.lamps)[number])); say(L('A cursed spirit house is near. It has a red light', 'มีศาลต้องคำสาปอยู่ใกล้ๆ มีแสงสีแดง'), 3); sound.weep(p, 0.7); return; }
}
function summon(n: number) { if (net.guest) { net.send({ t: 'rouse', r: 32 }); return; } for (let i = 0; i < n; i++) { const z = spawn(true, Math.random() < 0.7 ? 'runner' : 'drowned'); if (z) { z.state = 'chase'; z.speed = Math.max(z.speed, 3.6); z.run = true; } } }
function curse() { if (!omen.at) return; const p = omen.at.clone(); clearOmen(55); omen.left = 24; omen.sec = 0; shake = Math.max(shake, 0.6); sound.shriek(p.setY(p.y + 1)); fx.murk(p, 50); darkT = Math.max(darkT, 40); summon(6); rouse(32, P.pos); }
function newNight() { clearOmen(30 + Math.random() * 14); omen.left = 0; charms.reset(); bangs.length = fresh3.length = 0; hits3 = heads3 = echo = 0; awe = 0; fitMags(); drawOffer(); drawCharms(); $('#cup').style.display = mode === 'stress' ? 'none' : ''; }
/** What the night was worth, under the picture at the end. */
function drawGain(g: Gain) {
  const box = $('#end-rank'), up = g.to.rank > g.from.rank; box.textContent = ''; const head3 = document.createElement('p'), bar = document.createElement('div'), fill = document.createElement('i'), ul = document.createElement('ul'); put(head3, () => L(`Rank ${g.to.rank}, `, `ระดับ ${g.to.rank} `) + t(rank.title)); const plus = document.createElement('b'); plus.textContent = `+${g.xp.toLocaleString()}`; head3.after(); bar.append(fill); box.append(head3, plus, bar, ul); box.classList.toggle('up', up); fill.style.transform = `scaleX(${up ? 0 : g.from.xp / rank.cost})`; setTimeout(() => (fill.style.transform = `scaleX(${Math.min(1, g.to.xp / rank.cost)})`), 3600);
  const news = up ? CHARM_IDS.filter((k) => CHARMS[k].rank > g.from.rank && CHARMS[k].rank <= g.to.rank) : []; for (const k of news) { const i = document.createElement('li'); i.className = 'done'; put(i, () => L('New charm: ', 'ของขลังใหม่: ') + CHARMS[k].name); ul.append(i); }
  for (const a of g.aims) { const i = document.createElement('li'); i.className = a.done ? 'done' : ''; put(i, () => `${t(a.text)}  ${Math.floor(a.now)}/${a.n}`); ul.append(i); } drawRank();
}
function drawRank() { const e = $('#rank'); e.textContent = ''; const h = document.createElement('b'), bar = document.createElement('div'), f = document.createElement('i'), ul = document.createElement('ul'); put(h, () => L(`Rank ${rank.s.rank}, `, `ระดับ ${rank.s.rank} `) + t(rank.title)); f.style.transform = `scaleX(${rank.s.xp / rank.cost})`; bar.append(f); for (const a of rank.aims()) { const i = document.createElement('li'); put(i, () => `${t(a.text)}  ${Math.floor(a.now)}/${a.n}`); ul.append(i); } e.append(h, bar, ul); }
/** Once more, at once: the same city on another night, without loading anything again. */
function encore() {
  won = false; net.end = null; ending = null; cast3 = null; toSeat = []; front = 0; out = false; watch = 0; for (const c of ['done', 'lived', 'lost', 'shown', 'held', 'watching']) document.body.classList.remove(c); $('#end').hidden = true; $('#end-names').textContent = ''; $('#veil').classList.remove('shut'); lives = RULES.lives;
  P.hp = 100; P.dead = 0; P.stamina = 100; P.pitch = 0; P.vy = 0; P.hits.length = 0; kills = money = combo = bestCombo = pops = 0; reloading = cool = heat = daze = lensRed = 0; zs.length = 0; boss = null; byId.clear(); burning.clear(); clouds.length = 0; calmT = time + 3; dark = trance = frenzy = 0; for (const q of arsenal.items) q.gone = true; arsenal.owned.clear(); arsenal.owned.add('knife'); arsenal.melee = 'knife'; for (const k of Object.keys(arsenal.bag) as Ammo[]) arsenal.bag[k] = 0; arsenal.count.molotov = 0; gun = guns.find((g) => g.id === store('gun', 'rifle') && KITS[g.id]) ?? guns[2]; for (const g of guns) g.ammo = BASE_MAG.get(g)!; wield = false; world.weather.hold(null); world.wake(); world.dawn = 0.2; world.gloom = 0; torch.color.setHex(0xf1efdf); if (!high) torch.intensity = 58; enter(); sound.unlock(); sound.mute(false); if (!touch) renderer.domElement.requestPointerLock()?.catch?.(() => {});
}
/** The first words of a match, once the player is really there to read them. */
let told = false; function tellTask() { if (told || frozen || !started) return; told = true; const m = MODES[mission.mode]; herald(PIC[mission.mode], m.name, both(`${m.about.en}. You have ${RULES.lives} lives`, `${m.about.th} มี ${RULES.lives} ชีวิต`), 6.5); drawLives(); coach.begin(); }
// ---------- the room, before the match ----------
const nameEl = $<HTMLInputElement>('#name'), codeEl = $<HTMLInputElement>('#code'); nameEl.value = keep.getItem('kd.name') ?? ''; const goRoom = (r: string) => { keep.setItem('kd.name', nameEl.value.trim()); const q = new URLSearchParams(location.search); q.delete('auto'); q.set('room', r); location.search = q.toString(); };
const multiplayer = $<HTMLDialogElement>('#p-party'), refresh = $<HTMLButtonElement>('#refresh');
async function browseRooms() {
  if (refresh.disabled) return;
  refresh.disabled = true;
  const list = $('#rooms');
  list.textContent = L('Finding lobbies…', 'กำลังค้นหาห้อง…');
  try {
    const rooms = await publicRooms();
    list.textContent = rooms.length ? '' : L('No public lobbies yet', 'ยังไม่มีห้องสาธารณะ');
    for (const room of rooms) {
      const row = document.createElement('button'), host = document.createElement('b'), join = document.createElement('span');
      host.textContent = room.host;
      join.textContent = room.players + '/' + room.capacity + L('  ·  Join →', '  ·  เข้าห้อง →');
      row.onclick = () => goRoom(room.code);
      row.append(host, join);
      list.append(row);
    }
  } catch { list.textContent = L('Could not load lobbies. Try refreshing.', 'โหลดรายชื่อห้องไม่ได้ ลองรีเฟรชอีกครั้ง'); }
  finally { refresh.disabled = false; }
}
$('#multi').onclick = () => { openPanel(null); multiplayer.showModal(); void browseRooms(); };
$('#close-party').onclick = () => multiplayer.close();
refresh.onclick = browseRooms;
$('#mk-public').onclick = () => goRoom('public');
$('#mk').onclick = () => goRoom('new'); $('#qk').onclick = () => goRoom('quick'); $('#jn').onclick = () => { const c = codeEl.value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) goRoom(c); else { put($('#party-note'), () => L('A room code has 4 letters', 'รหัสห้องมีตัวอักษร 4 ตัว')); codeEl.focus(); } }; codeEl.onkeydown = (e) => { if (e.key === 'Enter') $('#jn').click(); }; nameEl.onchange = () => { keep.setItem('kd.name', nameEl.value.trim()); tellMe(); };
/** The ways to play, as words on the front page. In a room they are votes, with how many want each. */
let vote: ModeId | '' = '';
function drawModes() { picker.draw({ room: net.room, me: net.me, mode: net.room ? vote : game, picked: voted, hero: heroId, gun: gun.id, ready, bots: botsWanted }); }
let ready = false; const tellMe = () => { if (net.room && !net.live) net.send({ t: 'me', hero: heroId, gun: gun.id, picked: voted, name: nameEl.value.trim(), ready, vote, loaded: !go.disabled }); };
function drawParty() {
  drawModes(); const q = net.room, box = $('#party'); if (!q || started) { if (!started) box.hidden = true; return; } if (naka) { if (go.disabled) drawWait(q, net.me); else { box.hidden = true; put(go, () => ready ? L('You are ready', 'พร้อมแล้ว') : L('Ready', 'กดพร้อม')); } put($('#lead'), () => ''); go.classList.toggle('set', ready); return; } box.hidden = false; stage.title = false; $('#party-code').textContent = q.code; const l = $('#party-list'); l.textContent = ''; go.classList.toggle('set', ready && !net.leads);
  put($('#access'), () => (q.open ? L('Public lobby', 'ห้องสาธารณะ') : L('Private lobby', 'ห้องส่วนตัว')) + ' · ' + q.seats.length + '/8');
  for (const seat of q.seats) {
    const row = document.createElement('li'), player = document.createElement('b'), state = document.createElement('span');
    player.textContent = seat.name + (seat.id === net.me ? L(' (you)', ' (คุณ)') : '');
    state.textContent = seat.away ? L('Offline', 'หลุด') : !seat.loaded ? L('Loading', 'กำลังโหลด') : seat.id === q.leader ? L('Host', 'เจ้าห้อง') : seat.ready ? L('Ready', 'พร้อม') : L('Choosing', 'กำลังเลือก');
    row.append(player, state);
    l.append(row);
  }
  const n = q.seats.length; put($('#party-hard'), () => n < 2 ? L('Send friends the code or the link. Up to 8 can play', 'ส่งรหัสหรือลิงก์ให้เพื่อน เล่นได้สูงสุด 8 คน') : L(`${n} players: the dead come ${25 * (n - 1)}% faster, events ${28 * (n - 1)}% more often`, `${n} คน ซอมบี้แห่มาเร็วขึ้น ${25 * (n - 1)}% อีเวนต์ถี่ขึ้น ${28 * (n - 1)}%`)); put(go, () => net.live ? L('Rejoin', 'กลับเข้าเกม') : net.leads ? L('Start', 'เริ่มเกม') : ready ? L('You are ready', 'พร้อมแล้ว') : L('Ready', 'กดพร้อม')); put($('#lead'), () => '');
}
$('#copy').onclick = () => { void navigator.clipboard?.writeText(`${location.origin}${location.pathname}?room=${net.room?.code ?? ''}`).then(() => { const c = $('#copy'); put(c, () => L('Copied', 'คัดลอกแล้ว')); setTimeout(() => put(c, () => L('Copy link', 'คัดลอกลิงก์')), 1500); }); }; let sure = 0; $('#quit').onclick = $('#out').onclick = () => { if (net.live && !won && performance.now() - sure > 4000) { sure = performance.now(); put($('#lead'), () => L('Leave now and you finish last. Press again to confirm', 'ออกตอนนี้จะได้อันดับท้ายสุด กดออกอีกครั้งเพื่อยืนยัน')); return; } net.leave(); if (naka) { running = false; sound.mute(true); goBack(); } else location.href = location.pathname; };
if (net.lost) { const q = net.lost; put($('#lead'), () => t(q) + L(' You can play alone or join another room', ' เล่นคนเดียวหรือเข้าห้องอื่นได้')); } else if (net.room?.started) put($('#lead'), () => L('The match is still on. Press to go back in', 'เกมกำลังเล่นอยู่ กดเพื่อกลับเข้าไป'));
go.onclick = () => {
  if (won) { if (naka) { goBack(); return; } if (net.room) { net.leave(); location.href = location.pathname; } else encore(); return; } sound.unlock(); sound.mute(false);
  if (started) {
    frozen = false; running = true; openPanel(null);
    document.body.classList.remove('held'); menu.style.display = 'none'; tellTask();
    if (!touch) renderer.domElement.requestPointerLock()?.catch?.(() => {});
    return;
  }
  startFullscreen();
  if (net.room) {
    if (net.live) { begin(); return; }
    if (net.leads && !naka) net.send({ t: 'start' });
    else { ready = !ready; if (ready) picker.go(3); tellMe(); drawParty(); }
    return;
  }
  enter();
  if (!touch) renderer.domElement.requestPointerLock()?.catch?.(() => {});
};
function pause() { tapPending = false; if (!net.live) talk.hush(); if (net.live && !won) { frozen = true; trigger = ads = false; keys.clear(); stick.x = stick.y = 0; document.body.classList.add('held'); menu.style.display = ''; put($('#lead'), () => L('The match goes on without you: ', 'เกมยังเดินอยู่ เพื่อนรออยู่ ') + t(MODES[mission.mode].name)); put(go, () => L('Back in', 'กลับเข้าเกม')); return; } running = false; trigger = false; keys.clear(); sound.mute(true); document.body.classList.add('held'); menu.style.display = ''; put($('#lead'), () => L(`Paused in ${MODES[mission.mode].name.en}. ${kills} killed so far`, `หยุดอยู่ที่โหมด${MODES[mission.mode].name.th} ฆ่าไป ${kills} ตัว`)); put(go, () => L('Resume', 'เล่นต่อ')); }
/** The server's table, best first. */
function scores(l: Line[]) { const e = $('#party-list'); e.textContent = ''; $('#party').hidden = false; $('#party').classList.add('over'); for (const q of l) { const i = document.createElement('li'), k = document.createElement('i'), b = document.createElement('b'), s = document.createElement('span'); i.className = q.id === net.me ? 'me' : q.left ? 'away' : ''; k.textContent = String(q.rank); b.textContent = q.name; put(s, () => L(`${q.points.toLocaleString()} points  ${q.kills} killed${q.left ? '  left early' : ''}`, `${q.points.toLocaleString()} แต้ม  ฆ่า ${q.kills}${q.left ? '  ออกก่อนจบ' : ''}`)); i.append(k, b, s); e.append(i); } }
const ENDS: Record<string, Both> = { escaped: both('You caught the train.', 'ขึ้นรถไฟทันแล้ว'), cleared: both('Every boss is down.', 'ล้มบอสครบแล้ว'), empty: both('The match is over.', 'จบแมตช์แล้ว'), wiped: both('Nobody is left standing.', 'ไม่เหลือใครรอดแล้ว') }, LATE: Record<ModeId, Both> = { escape: both('Time is up. The train has left.', 'หมดเวลา รถไฟออกไปแล้ว'), stand: both('You held out through all 6 waves.', 'ยืนหยัดได้ครบ 6 คลื่น'), zone: both('Time is up.', 'หมดเวลา'), hunt: both('Time is up, with bosses still standing.', 'หมดเวลา บอสยังเหลืออยู่'), loot: both('Time is up.', 'หมดเวลา') };
const WORDS: Record<string, Both> = { escaped: both('You made it', 'รอดแล้ว'), cleared: both('You won', 'ชนะแล้ว'), wiped: both('Nobody made it', 'ไม่มีใครรอด'), empty: both('It is over', 'จบแล้ว'), stand: both('You saw the dawn', 'รอดถึงเช้า'), zone: both('It is over', 'จบแล้ว'), loot: both('It is over', 'จบแล้ว'), escape: both('You missed the train', 'ตกรถไฟ'), hunt: both('They are still out there', 'ล่าไม่สำเร็จ') };
let front = 0, ending: Finale | null = null, cast3: Z | null = null, toSeat: { id: number; hero: HeroId; gun: Gun; here: boolean }[] = [];
/** The road at the end of the night. On a lost night the dead stand round, and she comes up behind. */
function stepEnding(dt: number) {
  const E = ending!, won_ = E.sum.won, y = (x: number, z: number) => world.ground(x, z, 1); hand.visible = spare.visible = swing.group.visible = hero.root.visible = false;
  if (E.t < 1.7 && zs.length === 0 && !won_ && !cast3) { let id = 64000; const put3 = (kind: Kind, skin: Skin, x: number, z: number) => { if (model.has(skin)) born({ id: id++, kind, skin, x, y: y(x, z), z, yaw: -Math.PI / 2 + (Math.random() - 0.5) * 0.3, state: 'posed', scale: 1, girth: 1, tint: kind === 'siren' ? 0.62 : 0.8, blood: 0.5, high: 1, gait: 'w_zombie', stand: Math.random() < 0.5 ? 'i_zombie' : 'i_drunk', dye: dyeFor(skin), speed: 1, hp: 100, mask: 0 } as unknown as Parameters<typeof born>[0]); }; const l = CROWD.filter((s) => model.has(s)); for (let i = 0; i < 9; i++) { const s = pickOne(l); put3('drowned', s, -150 + 8.4 + Math.random() * 6 + (i % 3), 2 + (i - 4) * 1.15 + (Math.random() - 0.5) * 0.5); } put3('siren', 'siren', -150 + 9, 2.2); cast3 = zs.find((z) => z.kind === 'siren') ?? zs[0] ?? null; }
  const at = stage.last(dt, camera, torch, toSeat, front, y, E.t - 1.15, won_); camPos.copy(camera.position); fwd.set(1, 0, 0); P.pos.set(-151, 0.02, 2); lens.cut();
  world.dawn += ((won_ ? 1 : 0) - world.dawn) * Math.min(1, dt * (E.t < 1.3 ? 9 : 0.5)); if (won_ && E.t < 1.3) world.dawn = 0.45; world.gloom += ((won_ ? 0 : 0.25) - world.gloom) * Math.min(1, dt * 2); torch.color.setHex(won_ ? 0xffd9b0 : 0xdfe8f2); if (Math.random() < dt * 0.8) fx.ripple(at + Math.random() * 2 - 1, 2 + Math.random() * 3 - 1.5, 1);
  for (const z of zs) { z.t += dt * 0.35; z.far = Math.hypot(z.x - camPos.x, z.z - camPos.z); if (z === cast3) { const to = at + 0.62, was = z.x; z.x += (to - z.x) * Math.min(1, dt * (E.t > 3 ? 0.42 : 0)); z.z += (2.42 - z.z) * Math.min(1, dt * 0.4); if (was - z.x > dt * 0.05 && Math.random() < dt * 4) fx.ripple(z.x, z.z, 0.8); z.glow = 0.5; if ((z.groan -= dt) < 0) { z.groan = 5.2; if (E.t > 2.4) sound.weep(v1.set(z.x, 1.5, z.z), 0.8); } } z.clip = z.stand; eul.set(0, z.yaw, 0); z.m.compose(v1.set(z.x, z.y, z.z), quat.setFromEuler(eul), v2.set(z.scale * z.girth, z.scale, z.scale * z.girth)); z.row = model.frame(z.clip, z.t, model.loops(z.clip)); }
  E.names(camera, stage.crew);
}
/** The match gives up its place: everything that was in it goes. */
function clearRoad() {
  stage.show(false); for (const b of squad.splice(0)) { mates.delete(b.id); b.go(scene); } for (const m of mates.values()) m.gone(); mates.clear(); zs.length = 0; byId.clear(); burning.clear(); clouds.length = 0; lone.phase = ''; lone.k = 0; cone.visible = false; ghost.on = false; for (const q of arsenal.items) q.gone = true; dark = 0; trance = frenzy = 0; P.hp = 100; P.dead = 0; shake = 0; muzzleLight.intensity = 0; camera.position.set(-150, 1.3, 2); world.weather.hold(ending!.sum.won ? 'dry' : 'mist'); sound.music(ending!.sum.won ? 'calm' : 'tense');
}
/** The referee ends it, on the server or in this page, and its table is the one that counts. */
function finish() {
  const r = net.end; won = true; running = frozen = false; trigger = tapPending = false; document.exitPointerLock?.(); document.body.classList.remove('watching'); document.body.classList.add('held', 'done'); menu.style.display = ''; openPanel(null); if (!r) return; const me = r.l.find((p) => p.id === meId()), g = isMode(r.mode) ? r.mode : mission.mode, how = r.why === 'time' ? LATE[g] : ENDS[r.why] ?? ENDS.empty;
  if (!ending) { // from here on it is a picture, not a game
    const all = r.l.map((p): Stood => ({ id: p.id, name: net.live ? p.name : HEROES[heroId].name, points: p.points, kills: p.kills, rank: p.rank, left: !!p.left, me: p.id === meId() })), k0 = 'kd.best.' + g, was = +(keep.getItem(k0) ?? 0), pts = me?.points ?? 0; if (!net.live) squad.forEach((b, i) => all.push({ id: b.id, name: HEROES[b.who].name, points: -1, kills: b.kills, rank: i + 2, left: false, me: false }));
    const lost = r.why === 'wiped' || (r.why === 'time' && (g === 'escape' || g === 'hunt')); if (r.why !== 'wiped' || net.live) cast3 = null; const N = rank.now; if (!lost) { N.won++; N[g]++; if (lives >= RULES.lives) N.clean++; } N.charms = charms.taken; N.best = bestCombo; N.points = pts; drawGain(rank.close(pts)); ending = new Finale({ word: r.why === 'time' ? WORDS[g] : r.why === 'wiped' && !net.live ? both('You died', 'คุณไม่รอด') : WORDS[r.why] ?? WORDS.empty, how: r.why === 'wiped' ? (net.live ? both('Bangkok kept every one of you', 'กรุงเทพฯ ไม่ยอมปล่อยใครไป') : both('Bangkok kept you too', 'กรุงเทพฯ ไม่ยอมปล่อยคุณไป')) : how, won: !lost, who: all, secs: r.secs || soloT, best: net.live ? undefined : { was, fresh: pts > was }, team: net.live && all.length > 1 });
    toSeat = all.filter((w) => !w.left).map((w) => { const s = net.room?.seats.find((q) => q.id === w.id), b = squad.find((q) => q.id === w.id); return { id: w.id, hero: (w.me ? heroId : b ? b.who : s?.hero ?? 'rescue') as HeroId, gun: w.me ? gun : b ? b.gun : guns.find((q) => q.id === s?.gun) ?? guns[2], here: true }; }); { const row: typeof toSeat = []; front = toSeat[0]?.id ?? 0; toSeat.forEach((s, i) => (i % 2 ? row.unshift(s) : row.push(s))); toSeat = row; world.settle(); } /* the best in the middle, the next to the left, the third to the right */ sound.mute(false); sound.music('off'); sound.bell(!lost); setTimeout(() => sound.bell(!lost), 2300);
  }
  if (net.live) { scores(r.l); put($('#lead'), () => t(how) + (me ? L(` You came ${nth(me.rank)} of ${r.l.length}`, ` คุณได้ที่ ${me.rank} จาก ${r.l.length}`) : '')); put(go, () => naka ? L('Back to lobby', 'กลับห้อง') : L('Main menu', 'กลับหน้าแรก')); toPlatform({ type: 'ended', won: me?.rank === 1 }); return; }
  const n = me?.points ?? 0, k = 'kd.best.' + g, best = +(keep.getItem(k) ?? 0); if (n > best) keep.setItem(k, String(n)); put($('#lead'), () => L(`${how.en} ${n.toLocaleString()} points, ${me?.kills ?? 0} killed. ${n > best ? 'A new best!' : `Best so far: ${best.toLocaleString()}`}`, `${how.th} ได้ ${n.toLocaleString()} แต้ม ฆ่า ${me?.kills ?? 0} ตัว ${n > best ? 'สถิติใหม่!' : `สถิติเดิม ${best.toLocaleString()}`}`)); put(go, () => L('Play again', 'เล่นอีกครั้ง'));
}

// ---------- loop ----------
if (touch) {
  const task = $('#task');
  task.setAttribute('role', 'button');
  task.onclick = () => { screen.peek = screen.peek > 0 ? 0 : 5; };
}
const el = { hurt: $('#hurt'), prompt: $('#prompt'), hit: $('#hitm') }, screen = new Hud(world, mission, guns, pictures);
const cross = $('#cross'); const ticks = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y]) => { const i = document.createElement('i'); i.style.width = x ? '8px' : '1.5px'; i.style.height = y ? '8px' : '1.5px'; cross.append(i); return { i, x, y }; });
let time = 0, last = 0, perfT = 0; const frames: number[] = []; let cpu = 0, info = { calls: 0, tris: 0 };
const fwd = new THREE.Vector3(), eye = new THREE.Vector3(), camPos = new THREE.Vector3(), head = new THREE.Vector3();

/** Come back somewhere else every time: on the way to the goal, away from the dead, never where you fell. */
function reborn() {
  const fell = P.pos.clone(), ring = mission.defending ? world.spots.panel : null; let best: THREE.Vector3 | null = null, top = -1; const goal = mission.target(P.pos), l = PLACES.filter((p) => Math.hypot(p[0] - goal.x, p[2] - goal.z) < 55); for (let i = 0; i < 60; i++) { let q = world.space.spot(ring ? 4 : 12, ring ? 24 : 36, v1); if (!ring && l.length && i % 2) { const p = pickOne(l as (readonly [number, number, number])[]); q = v1.set(p[0], p[1], p[2]); world.collide(q, 0.4); } if (!q || q.y < WATER || !world.space.reachable(q.x, q.z, q.y) || (ring && Math.hypot(q.x - ring.x, q.z - ring.z) > 28)) continue; const far = Math.min(40, q.distanceTo(fell)), foe = zs.reduce((m, z) => (living(z) && Math.abs(z.y - q.y) < 3 ? Math.min(m, Math.hypot(z.x - q.x, z.z - q.z)) : m), 20), s = far + foe * 2 + Math.random() * 14; if (s > top) { top = s; best = q.clone(); } }
  P.pos.copy(best ?? P.safe); P.vel.set(0, 0, 0); P.vy = 0; world.collide(P.pos, 0.34); mission.sync(); mission.step(0.3, time, P.pos); const a = mission.ahead(P.pos); P.yaw = Math.atan2(-(a.x - P.pos.x), -(a.z - P.pos.z)); P.pitch = 0; if (!net.live) frenzy = 0;
}
function stepPlayer(dt: number) {
  if (out) stepWatch();
  if (P.dead) { P.dead = Math.max(0, P.dead - dt); if (!P.dead) { P.hp = 100; P.stamina = 100; refit(); reborn(); calmT = time + 3; mercy = 12; if (net.guest) net.send({ t: 'clear', x: P.pos.x, z: P.pos.z }); else for (let i = zs.length - 1; i >= 0; i--) if (living(zs[i]) && Math.hypot(zs[i].x - P.pos.x, zs[i].z - P.pos.z) < 14) zs.splice(i, 1); } }
  const ix = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick.x, iz = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) + stick.y, l = Math.max(1, Math.hypot(ix, iz));
  const wet = world.wet(P.pos.x, P.pos.z) && P.pos.y < WATER, run = (keys.has('ShiftLeft') || Math.hypot(stick.x, stick.y) > 0.97) && iz < 0 && !ads && !trigger && P.slide <= 0 && (P.running ? P.stamina > 1 : P.stamina > 14); if (run && P.crouch) P.crouch = false; P.running = run && P.speed > 2; P.stamina = Math.min(100, Math.max(0, P.stamina + dt * (P.running ? -11 * (1 - 0.18 * charms.n('wind')) : P.speed < 0.5 ? 26 : 17))); const sp = P.dead ? 0 : (run ? 5.8 : P.crouch ? 1.6 : 3) * (run || !(ix || iz) ? 1 : iz > 0.3 ? 0.76 : iz > -0.3 ? 0.88 : 1) /* nobody walks backwards as fast as forwards */ * (wet ? 0.8 : 1) * (ads ? 0.6 : 1) * gun.speed * (1 + 0.08 * charms.n('wind')) * (perk().speed ?? 1) * (heroId === 'rider' && knack.t > 0 ? 1.55 : 1);
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = ((ix * c + iz * s) / l) * sp, tz = ((iz * c - ix * s) / l) * sp, k = P.slide > 0 ? dt * 1.6 : P.air ? dt * 3 : Math.min(1, dt * (ix || iz ? 7.5 : 9.5)); P.slide = Math.max(0, P.slide - dt); if (P.slide > 0 && wet && Math.random() < dt * 40) fx.splash(v1.set(P.pos.x + P.vel.x * 0.08, WATER, P.pos.z + P.vel.z * 0.08), 3); P.sprint += ((P.running && reloading <= 0 && !P.air ? 1 : 0) - P.sprint) * Math.min(1, dt * (P.running ? 7 : 13)); P.low += ((P.crouch ? 1 : 0) - P.low) * Math.min(1, dt * 9); P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k;
  const y = P.pos.y; for (let q = Math.max(1, Math.ceil((Math.hypot(P.vel.x, P.vel.z) * dt) / 0.12)), i = 0; i < q; i++) { P.pos.x += (P.vel.x * dt) / q; P.pos.z += (P.vel.z * dt) / q; world.collide(P.pos, 0.32); } /* short steps, so no wall is ever jumped over on a slow frame */
  const g = world.ground(P.pos.x, P.pos.z, P.pos.y), fell = P.vy, was = P.air; P.vy -= 12 * dt; P.pos.y = y + P.vy * dt; if (P.pos.y <= g) { if (P.vy < -3 && wet) { fx.splash(v1.set(P.pos.x, WATER, P.pos.z), 10); sound.splash(null, 0.3); } P.pos.y = P.vy > 0 ? P.pos.y : Math.min(g, P.pos.y + dt * (5 + P.speed)); P.vy = Math.max(0, P.vy); if (g - P.pos.y > 0.3) P.pos.y = g - 0.3; }
  if (!was && P.vy <= 0 && P.pos.y > g && P.pos.y - g < 0.5) { P.pos.y = g; P.vy = 0; } P.air = P.pos.y > g + 0.06; // hold to the steps going down
  if (was && !P.air && fell < -2.4) heel(); if (was && !P.air) { const drop = fell < 0 ? (fell * fell) / 24 : 0; if (drop > 2.4) { /* a storey hurts badly, from the station to the street kills */ sound.bodyfall(P.pos, wet, 6); daze = Math.max(daze, Math.min(1, drop / 6)); hurt((drop - 2.4) * (wet ? 27 : 31), true); if (P.dead) say(L('A long fall. Back in 5 seconds', 'ตกจากที่สูง กลับมาใน 5 วินาที'), 4.5); else say(L('That was a long fall', 'ตกจากที่สูง'), 1.6); } view.land(-fell); shake = Math.max(shake, Math.min(0.35, -fell * 0.05)); sound.land(wet); }
  P.speed = Math.hypot(P.vel.x, P.vel.z); if (!P.air && P.slide <= 0) { const stride = P.running ? 2.05 : P.crouch ? 1.1 : 1.45; P.bob += (P.speed * dt * Math.PI) / stride; if ((P.step += P.speed * dt) > stride) { P.step = 0; sound.step(wet, P.running ? 1 : P.crouch ? 0 : 0.45); if (wet) { fx.ripple(P.pos.x, P.pos.z, 1); if (P.running) fx.splash(v1.set(P.pos.x, WATER, P.pos.z), 3); } } }
  { const top = 60; if (P.hp > 0 && P.hp < top && time - P.hurtAt > 4) P.hp = Math.min(top, P.hp + dt * 12 * (perk().heal ?? 1)); } // breath comes back on its own, blood does not: that takes a medkit
  // Weapon timers
  if (brassLater && (brassLater.t -= dt) < 0) { brassLater.go(); brassLater = null; }
  heat = Math.max(0, heat - dt * 0.16); if (heat > 0.4 && !trigger && !P.third && Math.random() < dt * 26 * heat) fx.wisp(gun.muzzle.getWorldPosition(v1), heat); daze = Math.max(0, daze - dt * 0.42); stepLitter(dt);
  cool -= dt; if (reloading > 0) reloading -= dt * nimble(); bloomSpread = Math.max(0, bloomSpread - dt * (trigger && gun.auto ? 0.008 : 0.075)); if (!P.dead && running && !wield) { /* nobody holds a gun still: breath, tired arms, and a harder time standing than kneeling */ const q = (P.aim > 0.3 ? 0.00105 : 0.0005) * (gun.scope && P.aim > 0.6 ? 0.8 : 1) * (P.crouch ? 0.5 : 1) * (1 + (1 - Math.min(1, P.stamina / 70)) * 2.2) * (1 + heat * 1.4), nx = (Math.sin(time * 1.13) + 0.55 * Math.sin(time * 2.71 + 1.3) + 0.3 * Math.sin(time * 5.3)) * q, ny = (Math.sin(time * 1.57 + 0.7) + 0.5 * Math.sin(time * 3.37)) * q; P.yaw += nx - swayX; P.pitch += ny - swayY; swayX = nx; swayY = ny; }
  const kp = Math.min(kickPitch, kickPitch * dt * 32 + 0.0001); P.pitch = Math.min(1.35, P.pitch + kp); kickPitch -= kp; { const ky = kickYaw * Math.min(1, dt * 24); P.yaw += ky; kickYaw -= ky; if ((burstT -= dt) < 0 && burstN) { burstN = 0; burstS = Math.random() * 6; } } if (burstT < 0 || (!gun.auto && cool < 0.05)) { /* only when the firing stops does the barrel come back down, and not all the way */ const f = 1 - Math.exp(-dt * (gun.scope ? 3.6 : 5)), d = climb * f, e = climbYaw * f; P.pitch -= d; climb -= d; P.yaw -= e; climbYaw -= e; } { const to = ads && !P.dead && !wield && !swing.busy && healT <= 0 ? 1 : 0, v = view.aimSpeed(gun) * 0.42; P.aim = to ? Math.min(1, P.aim + dt * v) : Math.max(0, P.aim - dt * v * 1.15); }
  { const m = !wield && !P.dead && running, spin = m && gun.id === 'minigun' && trigger && gun.ammo > 0; spool += ((spin ? 1 : 0) - spool) * Math.min(1, dt * (spin ? 4.5 : 1.8)); const g = guns[8]; if (spool > 0.01) g.pump_!.rotation.z += dt * 38 * spool; if (m && gun.id === 'saw' && gun.ammo > 0) { sound.motor('saw', trigger ? 1 : 0.06); view.rumble(trigger ? 0.75 : 0.16); if (trigger && Math.random() < dt * 14) fx.particle(gun.grip.getWorldPosition(v1), 0, 0.5, 0, 0.2, 0.2, 0.22, 0.16, 0.08, 0.9, -0.2, 1, 4, 1.5); } else sound.motor(m && gun.id === 'minigun' && spool > 0.03 ? 'spin' : null, spool); }
  if (trigger || tapPending) {
    if (wield) strike();
    else if (trigger || gun.id !== 'minigun') fire();
    tapPending = false;
    if (!gun.auto && !touch && !wield) trigger = false;
  }
  if (touch && running && !frozen && !trigger && !wield && cool <= 0 && reloading <= 0) { camera.getWorldDirection(aimDir); const h = cast(camera.position.clone(), aimDir.clone()); if (h.z && h.dist < Math.min(24, gun.range)) fire(); }
}


/** Before the match: the survivors in the flooded road. */
function stepMenu(dt: number) { hand.visible = false; const q = net.room; if (q && !q.started) { stage.squad(dt, camera, torch, q.seats.map((s) => ({ id: s.id, hero: (s.id === net.me ? heroId : s.hero) as HeroId, gun: s.id === net.me ? gun : guns.find((g) => g.id === s.gun) ?? guns[2], here: s.came && !s.away })), net.me, (x, z) => world.ground(x, z, 1)); picker.names(q, net.me, camera, stage.crew); camPos.copy(camera.position); return; } stage.frame(dt, time, camera, torch, heroId, (x, z) => world.ground(x, z, 1), gun); camPos.copy(camera.position); if (Math.random() < dt * 0.7) { const p = stage.cast[IDS[Math.floor(Math.random() * 4)]].root.position; fx.ripple(p.x, p.z, 1); } }
const airTone = new THREE.Color(), /** what the mist is made of when the sun comes through it */ MORNING = new THREE.Color(0.128, 0.056, 0.024); let boom = 1.6, cover = 0, inTp = false, /** the weapon at the eye, 0 to 1, and for how much longer */ raised = 0, upFor = 0; const belt = new THREE.Vector3(), aimAt = new THREE.Vector3(), tpUp = new THREE.Vector3(0, 1, 0), tpM = new THREE.Matrix4();
function stepCamera(dt: number) {
  P.view += ((P.third ? 1 : 0) - P.view) * Math.min(1, dt * 9); if (Math.abs(P.view - +P.third) < 0.004) P.view = +P.third;
  shake = Math.max(0, shake - dt * 1.7); const sh = shake * shake * 0.075, n1 = Math.sin(time * 61) + Math.sin(time * 37.7 + 1), n2 = Math.sin(time * 53 + 2) + Math.sin(time * 41.3), lying = P.dead > 0 && !(out && standing().length), drop = lying ? 1.15 * (1 - P.view) : 0;
  const gait = Math.min(1, P.speed / 4) * (P.air ? 0 : 1) * (1 - P.aim * 0.7), /** Your eyes are where everybody else's are: people at the ready stand with theirs at 1.53, and somebody small looks up a little. */ own = 1.53 * (1 + (hero.size - 1) * 0.6), tall = own + (1.66 - own) * P.view - P.low * (0.5 + 0.06 * P.view) - (P.slide > 0 ? 0.13 + 0.03 * P.view : 0);
  camera.rotation.set((lying && P.view > 0.5 ? Math.min(P.pitch, -0.3) : P.pitch) + view.cam.pitch + n1 * sh * 0.5 + Math.sin(P.bob * 2) * 0.0016 * gait * (1 + P.sprint * 1.6), P.yaw + view.cam.yaw + n2 * sh * 0.5 + Math.sin(P.bob) * 0.0016 * gait * (1 + P.sprint), lying ? 0.5 * (1 - P.view) : view.cam.roll + Math.sin(P.bob) * (0.0028 + 0.0065 * P.sprint) * gait + n2 * sh * 0.25);
  eye.set(P.pos.x, P.pos.y + tall - drop + (Math.abs(Math.sin(P.bob)) - 0.5) * (0.026 + 0.03 * P.sprint) * gait * (1 - P.view) - Math.max(0, view.back.x) * 0.004, P.pos.z);
  camera.getWorldDirection(fwd); right.set(1, 0, 0).applyQuaternion(camera.quaternion); camPos.copy(eye);
  if (P.view > 0) { // over the right shoulder, wide; pulled in at once by a wall, let out slowly, and never through a corner
    const az = P.aim * P.aim * (3 - 2 * P.aim), back = 0.9 + P.sprint * 0.2 - az * 0.26 + (out ? 1.3 : lying ? 2.1 : 0), side = 0.43 - az * 0.13; v2.copy(right).multiplyScalar(side).addScaledVector(fwd, -back); v2.y += -0.13 - az * 0.03 + P.low * 0.13 + (hero.size - 1) * 1.45 + (lying ? 0.35 : 0); const len = v2.length(); v2.divideScalar(len); let free = len; up.crossVectors(right, v2).normalize();
    for (const [a, b] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.18], [0, -0.18]]) { ray.origin.copy(eye).addScaledVector(right, a * 0.4).addScaledVector(up, b * 0.4); ray.direction.copy(v2).multiplyScalar(len).addScaledVector(right, a * 0.6).addScaledVector(up, b * 0.6).normalize(); free = Math.min(free, world.trace(ray, len + 0.3) - 0.24); }
    free = Math.max(0.3, free); boom = free < boom ? free : boom + (free - boom) * Math.min(1, dt * 3.5); camPos.addScaledVector(v2, boom * P.view); camPos.y = Math.max(camPos.y, WATER + 0.25, world.ground(camPos.x, camPos.z, P.pos.y + 0.3) + 0.2);
  } else boom = 1.6;
  camera.position.copy(camPos); const zoomed = P.aim * P.aim * (3 - 2 * P.aim), fov = 66 - zoomed * gun.zoom * (0.92 + 0.08 * P.view) + P.sprint * 5 + (P.slide > 0 ? 4 : 0) + Math.max(0, view.back.x) * 9 * gun.kick * 10; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(true);

  // Gun: on the camera in first person, in the hands in third person.
  const tp = P.view > 0.5; if (!P.dead) grave.t = -1; else grave.t += dt; hero.root.visible = tp && !scoped; hand.visible = !P.dead && !scoped;
  const s0 = Math.sin(P.yaw), c0 = Math.cos(P.yaw), strafe = Math.max(-1, Math.min(1, (P.vel.x * c0 - P.vel.z * s0) / 4)); view.update(reloading > 0 ? dt * nimble() : dt, tp ? spare : hand, gun, guns, { dyaw: P.lookX, dpitch: P.lookY, aim: P.aim, stamina: P.stamina, speed: P.air ? 0 : P.speed, strafe, bob: P.bob, sprint: P.sprint, slide: P.slide > 0 ? 1 : 0, crouch: P.low, air: P.air, cool, time }, FP); P.lookX = P.lookY = 0; recoil = Math.min(1.6, view.back.x * 14); { const on = !!gun.scope && P.aim > 0.9 && reloading <= 0 && !wield && running && !P.dead; if (on !== scoped) { scoped = on; document.body.classList.toggle('scoped', on); } } const r = reloading > 0 && view.rel ? Math.min(1, view.rel.t / 0.22, (view.rel.len - view.rel.t) / 0.25) : 0;
  const blow = swing.update(dt, wield ? arsenal.melee : null, { x: view.lag.x, y: view.lag.y, bob: P.bob, speed: P.speed }); if (blow) { if (swing.lob) release(); else land(); }
  cover += ((swing.busy || wield || healT > 0 ? 1 : 0) - cover) * Math.min(1, dt * 13); if (tp !== inTp) { inTp = tp; swing.group.removeFromParent(); (tp ? scene : held).add(swing.group); onLayer(swing.group, tp ? 0 : 1); swing.fist.visible = !tp; swing.group.scale.setScalar(tp ? 1 : FP); gunFill.intensity = tp ? 1.1 : 0.8; gunFill.distance = tp ? 5 : 3.4; /* just enough on the back to read the silhouette */ }
  if (!tp) {
    held.scale.z = THREE.MathUtils.lerp(Math.tan(HELD_LENS * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360), 1, P.aim * P.aim * (3 - 2 * P.aim)); if (hand.parent !== held) { held.add(hand); onLayer(hand, 1); hand.scale.setScalar(FP); for (const g of guns) g.hands[1].visible = true; }
    if (swing.group.visible) { swing.group.position.y += 0.085; swing.group.position.z -= 0.07; } hand.position.y -= cover * 0.34; hand.rotation.x -= cover * 0.5; hand.visible = !P.dead && cover < 0.97 && !scoped;
  } else {
    if (hand.parent !== scene) { scene.add(hand); onLayer(hand, 0); hand.scale.setScalar(1); } const grabbed = gun.grab.visible; for (const h of [...gun.hands, gun.grab]) h.visible = false;
    const down = P.dead > 0; hero.root.visible = down ? grave.t < 30 : boom > 0.45; const run = P.sprint; upFor = P.aim > 0.05 || ads || trigger || cool > 0 || r > 0 ? 0.9 : upFor - dt; const lift = upFor > 0 && !wield && !swing.busy ? 1 : 0; raised += (lift - raised) * Math.min(1, dt * (lift ? 15 : 5)); const pistol = gun.id === 'pistol', heavy = swing.second > 0;
    hero.pose(dt, down ? grave.p : P.pos, down ? grave.yaw : P.yaw, P.pitch, P.vel, P.speed, P.low * (P.slide > 0 ? 0.6 : 1), P.air ? 1 : 0, { gun: gun.id, aim: P.aim, up: wield ? 0.4 : raised, sprint: P.sprint * (healT > 0 ? 0.3 : 1), slide: P.slide > 0 ? 1 : 0, one: wield || swing.busy ? !heavy : pistol, kick: Math.min(1.4, recoil), blow: swing.busy ? { n: swing.lob ? 'h_throw' : BLOWS[swing.which], u: swing.t / swing.len, hit: swing.lob ? 0.44 : 0.38 } : null, fallen: down ? grave.t : undefined }); hero.bone('neck').getWorldPosition(v1);
    // the stock sits in the shoulder and the barrel points at what the crosshair covers
    const s1 = Math.sin(P.bob) * Math.min(1, P.speed / 4); hero.mount(hand, gun.id, fwd, right, { aim: P.aim, back: Math.min(1.4, recoil), run, busy: r * 0.5, up: raised }); hand.position.y -= s1 * 0.008 + cover * 0.32;
    ray.origin.copy(camera.position).addScaledVector(fwd, boom + 0.4); ray.direction.copy(fwd); aimAt.copy(ray.origin).addScaledVector(fwd, Math.max(3, Math.min(40, world.trace(ray, 40)))); tpM.lookAt(hand.position, aimAt, tpUp); hand.quaternion.setFromRotationMatrix(tpM); { const w = view.work; if (w) { hand.position.addScaledVector(right, w[0] * 0.8).addScaledVector(up.set(0, 1, 0), w[1] * 0.7); hand.rotateX(w[3]); hand.rotateY(w[4] * 0.8); hand.rotateZ(w[5]); } } /* the same loading the eye sees in first person */ hand.rotateX(recoil * 0.07 - cover * 0.8 + view.sway.x); hand.rotateY(view.sway.y); hero.hang(hand, gun.id, raised, run); hero.swing(hand, run); hand.rotateZ(view.sway.z); hand.updateMatrixWorld(true); hero.tote(hand, gun.grip, down ? 1 : 0); hand.updateMatrixWorld(true); hand.visible = (cover < 0.6 || down) && hero.root.visible && !scoped;
    if (swing.group.visible) { const g = swing.group, lp = g.position.clone(), lq = g.quaternion.clone(); quat.setFromEuler(eul.set(P.pitch * 0.5, P.yaw, 0)); g.position.set(lp.x * 1.25 + 0.03, lp.y + 0.1, lp.z * 0.86).applyQuaternion(quat).add(v1); g.quaternion.copy(quat).multiply(lq); g.updateMatrixWorld(true); hero.brandish(g); hero.wield(g, swing.second, v2.copy(v1).addScaledVector(right, -0.17).addScaledVector(fwd, 0.3).setY(v1.y - 0.2).clone()); g.visible = hero.root.visible; }
    else if (!down) { let free: THREE.Vector3 | null = null; if (view.rel) { const h = grabbed ? gun.grab : gun.left, d = v2.copy(h.position).sub(gun.home), low = Math.min(1, Math.max(0, -d.y / 0.3)) ** 2; free = d.applyQuaternion(hand.getWorldQuaternion(quat)).add(gun.fore.getWorldPosition(belt)).addScaledVector(up.set(0, 1, 0), -0.03).clone(); hero.pouch(belt); free.lerp(belt, low); } hero.grasp(hand, gun.id, gun.grip, gun.fore, free); } // magazines come from the belt
  }
  reflectLight(dt); if (!tp) arms.bend(held, swing.busy ? swing.group.position.x : 0);
  torch.position.copy(eye).addScaledVector(right, 0.18).addScaledVector(fwd, P.view > 0.5 ? 1.25 : 1.05); torch.position.y -= 0.05;
  ray.origin.copy(eye); ray.direction.copy(fwd); let close = 0.9 + world.trace(ray, 9) * 0.75; for (const z of zs) if (living(z)) { const dx = z.x - eye.x, dz = z.z - eye.z, d = Math.hypot(dx, dz); if (dx * fwd.x + dz * fwd.z > 0.86 * d) close = Math.min(close, d); } for (const m of mates.values()) { const dx = m.pos.x - eye.x, dz = m.pos.z - eye.z, d = Math.hypot(dx, dz); if (dx * fwd.x + dz * fwd.z > 0.9 * d) close = Math.min(close, 3 + d * 0.8); }
  torch.intensity += (64 * lone.torch * Math.min(1, Math.max(0.24, (close - 0.4) / 7)) - torch.intensity) * Math.min(1, dt * 3.5); // eyes adapt when something fills the beam
  torch.target.position.copy(eye).addScaledVector(fwd, 12); world.beam(torch.position, fwd, torch.intensity / 40);
  star.quaternion.copy(camera.quaternion); flashAge += dt; flame.age.value = Math.min(1, flashAge / 0.05); if (flashAge > 0.052) flame.k.value = 0; else if (flashAge > 0.018) flame.k.value *= 0.5; flashTex.visible = flame.k.value > 0; if (blaze > 0.2) { muzzleLight.intensity += (blaze - muzzleLight.intensity) * (1 - Math.exp(-dt * 16)); blaze *= Math.exp(-dt * 3.2); } else { blaze = 0; muzzleLight.intensity *= Math.exp(-dt * 38); }
}

// Soft contact shadow under everyone nearby, so nobody floats.
const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, vertexShader: 'varying vec2 u; varying float k; void main(){ u=uv*2.-1.; k=instanceMatrix[1].y; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; varying float k; void main(){ float a; if(k>0.){ float r=dot(u,u); a=.62*k*pow(max(0.,1.-r),1.6); }
  else { float t=u.y*.5+.5, w=mix(.2,.62,t), legs=smoothstep(.0,.5,t), gap=mix(smoothstep(.02,.13,abs(u.x)),1.,legs), body=mix(.24,.34,smoothstep(.35,.62,t))*(1.-.45*smoothstep(.82,.97,t)); a=-k*(1.-smoothstep(body*(1.-w),body*(1.+w*1.3),abs(u.x)))*mix(.55,1.,gap)*pow(1.-t,.7)*smoothstep(0.,.05,t); } gl_FragColor=vec4(0.,0.,0.,min(a,.8)); }` }), 128); blobs.frustumCulled = false; blobs.layers.set(1); blobs.count = 0; scene.add(blobs);
/** The lamp overhead lays a long soft shadow on the floor behind everyone. Drawn, not computed: it costs next to nothing. */
const lampAt = { x: 0, y: 0, z: 0, k: 0 }, blobQ = new THREE.Quaternion(), blobS = new THREE.Vector3(), blobP = new THREE.Vector3();
/** Light that comes back from whatever the torch hits, so a lit wall lights the room. */
const bounce = new THREE.PointLight(0xffe9cf, 0, 11, 1.2); if (high) scene.add(bounce); let bounceN = 0, bounceTo = 0; const bounceP = new THREE.Vector3();
function reflectLight(dt: number) {
  if (!high) return; if (bounceN++ % 4 === 0) { ray.origin.copy(torch.position); ray.direction.copy(torch.target.position).sub(torch.position).normalize(); const d = world.trace(ray, 16); bounceTo = d > 15.5 ? 0 : (torch.intensity * 0.17) / (1 + d * 0.22); bounceP.copy(ray.origin).addScaledVector(ray.direction, Math.max(0.2, d - 0.5)); bounceP.y += 0.25; bounce.color.setHex(world.hitKind === 'water' ? 0xb8d4e8 : 0xffe6c8); }
  const k = Math.min(1, dt * 4); bounce.intensity += (bounceTo - bounce.intensity) * k; bounce.position.lerp(bounceP, Math.min(1, dt * 6));
}
const blobM = new THREE.Matrix4();
function drawHorde(dt: number) {
  let nb = 0; const blob = (x: number, y: number, z: number, s: number) => { const g = world.ground(x, z, y + 0.3); if (nb > 125 || g <= WATER || y - g > 0.8) return; blobs.setMatrixAt(nb++, blobM.makeScale(s, 1, s).setPosition(x, g + 0.015, z)); if (Math.abs(x - camPos.x) + Math.abs(z - camPos.z) > 26) return;
    const L = world.lampOver(x, g, z, lampAt); if (L.k < 0.12) return; const dx = x - L.x, dz = z - L.z, far = Math.hypot(dx, dz), up = L.y - g, long = Math.min(3.4, (1.7 * far) / Math.max(0.5, up - 1.7)); if (long < 0.35) return; const l = long + 0.15, a = Math.atan2(dx, dz); blobQ.setFromAxisAngle(tpUp, a + Math.PI); blobs.setMatrixAt(nb++, blobM.compose(blobP.set(x + (dx / far) * l * 0.5, g + 0.017, z + (dz / far) * l * 0.5), blobQ, blobS.set((s * 1.15) / 1.15, -Math.min(0.62, L.k * 0.42), l / 1.15))); }; if (P.third) blob(hero.root.position.x, hero.root.position.y, hero.root.position.z, 1); for (const m of mates.values()) blob(m.pos.x, m.pos.y, m.pos.z, 1); if (ally.on) blob(ally.pos.x, ally.pos.y, ally.pos.z, 1);
  model.begin(); gibs.begin(); const fine = high ? gfx.crowd : 0, near = [0, 3, 6, 10][fine], mid = [7, 10, 16, 26][fine] * Math.min(1, 0.45 + 0.55 * world.reach / BASE()); let l0 = [14, 6, 14, 24][fine], l1 = [16, 26, 60, 90][fine]; camera.getWorldDirection(fwd);
  for (const z of zs) z.far = Math.hypot(z.x - camPos.x, z.z - camPos.z);
  for (const z of [...zs].sort((a, b) => a.far - b.far)) {
    if (z.far < 26 && !z.rag && z.state !== 'wire' && z.state !== 'swim') blob(z.x, z.y, z.z, z.scale * z.girth);
    if (z.state === 'swim') { z.vis = false; continue; } const dx = z.x - camPos.x, dz = z.z - camPos.z, d = z.far; z.vis = d < 3 || dx * fwd.x + dz * fwd.z > -1.5; if (!z.vis || d > 62) continue; if (P.view > 0.5 && (d < 0.9 || (dx * fwd.x + dz * fwd.z < boom - 0.3 && Math.abs(dx * fwd.z - dz * fwd.x) < 0.8))) continue; // nobody stands between the lens and the survivor
    if (!z.rag && d < (high ? 20 : 9) && z.state !== 'wire') { const sees = z.state === 'chase' || z.state === 'attack' || z.state === 'rise', at = sees ? wrap(Math.atan2(P.pos.x - z.x, P.pos.z - z.z) - z.yaw) : 0; z.row = bodies.live(z.pose, z.row, z.clip, dt, at, sees ? z.spin : 0, time, !sees || z.clip === 'crawl', z.state === 'chase' && !crawling(z) && !isBig(z.kind) && d < 11 ? Math.min(1, (11 - d) / 4) : 0); }
    const lvl = d < near && l0-- > 0 ? 0 : d < mid && l1-- > 0 ? 1 : 2; model.add(z.skin, lvl, z.m, z.row, z.mask, z.tint, z.glow, z.blood, z.dye); if (d < 20 && z.mask & 31 && !(z.mask & GONE)) gibs.wounds(z);
  }
  for (const c of world.ruin.dead) { if (c.gone) continue; const dx = c.x - camPos.x, dz = c.z - camPos.z, d = Math.hypot(dx, dz); if (d > (high ? 48 : 26) || Math.abs(c.y - camPos.y) > 9 || (d > 3 && dx * fwd.x + dz * fwd.z < -1.5) || !model.has(c.skin)) continue; model.add(c.skin, high && d < 5 ? 0 : d < (high ? 16 : 5) ? 1 : 2, c.m, c.row, c.mask, c.tint, -1, c.blood, c.dye); }
  if (ghost.on && model.has('student')) model.add('student', high ? 0 : 1, ghost.m, model.frame('i_zombie', time * 0.35, true), 32, 0.55, -1, 0.75, [0.42, 0.4, 0.36, 0.9]);
  gibs.draw(camPos, (d) => (high && d < 5 ? 0 : d < (high ? 14 : 5) ? 1 : 2)); model.end(); blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
}

let useWas = -1;
/** What the guide watches: counts that only go up, and how things stand. */
const did = { moved: 0, turned: 0, shots: 0, thrown: 0, healed: 0, reloads: 0, swings: 0, views: 0, ran: 0, tabs: 0 }, coach = new Coach(touch); let sawView = false, sawTab = false, sawYaw = 0, sawSpare = 0;
function stepCoach(dt: number) {
  if (!running || frozen || !told || mode === 'stress' || P.dead || won || (params.has('auto') && !params.has('guide'))) return; did.moved += P.speed * dt; did.turned += Math.abs(wrap(P.yaw - sawYaw)); sawYaw = P.yaw; if (P.running) did.ran += dt; if (P.third !== sawView) { sawView = P.third; did.views++; } const tab = keys.has('Tab') || screen.peek > 0; if (tab && !sawTab) did.tabs++; sawTab = tab;
  let near = 0, close = 0; for (const z of zs) if ((z.state === 'chase' || z.state === 'attack') && Math.abs(z.y - P.pos.y) < 3) { if (z.far < 17) near++; if (z.far < 2.4) close++; } sawSpare = arsenal.spare(gun);
  coach.step(dt, { ...did, mode: mission.mode, stage: mission.mode === 'escape' ? mission.stage : 0, hp: P.hp, ammo: gun.ammo, mag: gun.mag, spare: sawSpare, medkits: arsenal.count.medkit, frags: arsenal.count.frag, near, close, wield, quiet: near < 3 && !close, crates: mission.mine, inside: mission.inside });
}
function hud(dt: number) {
  const it = running && !P.dead ? interact() : null; el.prompt.style.display = it ? 'flex' : 'none'; document.body.classList.toggle('can', !!it); if (it && el.prompt.dataset.k !== it.text) { el.prompt.dataset.k = it.text; el.prompt.innerHTML = (touch ? '' : '<kbd>E</kbd>') + it.text; }
  if (it && useKey) { if (it.hold) { use += dt / 1.6; if (use >= 1) { use = 0; useKey = false; it.run(); } } else { useKey = false; it.run(); } } else use = 0; if (use !== useWas) document.body.style.setProperty('--use', String((useWas = use)));
  if ((comboT -= dt) < 0) combo = 0; el.hurt.style.opacity = String(Math.max(0, 0.9 - (time - P.hurtAt) * 1.4) * 0.8 + (P.hp < 35 ? 0.3 : 0));
  const tags: [string, string][] = []; if (out) tags.push([L('No lives left', 'หมดชีวิตแล้ว'), 'bad']); else if (P.dead) tags.push([L(`Back in ${Math.ceil(P.dead)}`, `กลับมาใน ${Math.ceil(P.dead)}`), 'bad']); else { if (P.hp < 35) tags.push([L('Badly hurt', 'บาดเจ็บหนัก'), '']); else if (P.hp < 100 && time - P.hurtAt > 4.5) tags.push([L('Recovering', 'กำลังฟื้นตัว'), 'good']); if (clouds.some((c) => c.p.distanceTo(P.pos) < 3.2)) tags.push([L('Poison gas', 'โดนแก๊สพิษ'), 'bad']); if (world.wet(P.pos.x, P.pos.z) && P.pos.y < WATER) tags.push([L('Wading, 20% slower', 'ลุยน้ำ ช้าลง 20%'), '']); if (P.slide > 0) tags.push([L('Sliding', 'สไลด์'), '']); else if (P.crouch) tags.push([L('Crouching', 'ย่อตัว'), '']); if (P.stamina < 14) tags.push([L('Out of breath', 'เหนื่อย วิ่งไม่ได้'), '']); if (heat > 0.55) tags.push([L('Barrel is hot', 'ลำกล้องร้อน'), '']); if (daze > 0.2) tags.push([L('Ears ringing', 'หูอื้อ'), '']); }
  let perf = ''; if ((mode === 'stress' || params.has('fps')) && (perfT += dt) > 0.5 && frames.length > 5) { perfT = 0; const s = stats(); perf = L(`${s.fps} fps, lowest ${s.low}`, `${s.fps} เฟรม/วินาที ต่ำสุด ${s.low}`); }
  screen.update({ dt, time, p: P.pos, yaw: P.yaw, camera, hp: P.hp, stamina: P.stamina, gun, guns, loading: reloading, money, kills, combo, zs: zs.map((z) => ({ x: z.x, y: z.y, z: z.z, alive: living(z) || z.state === 'swim', boss: z.kind === 'hunter' || !!z.elite })), tags, boss: boss && living(boss) ? (net.guest ? bossShare : boss.hp / (boss.elite?.max ?? TYPE.hunter.hp)) : -1, bossName: t(BOSS[boss?.elite?.name ?? 'hunter'] ?? ''), loot: arsenal.near(P.pos.x, P.pos.z, 34).map((q) => ({ x: q.x, y: q.y, z: q.z, css: MARK_CSS[markOf(q.kind)] })).concat([...mates.values()].map((m) => ({ x: m.pos.x, y: m.pos.y, z: m.pos.z, css: '#7dffa8' }))), drop: drop_.state === 'none' ? null : drop_.state === 'fall' ? drop_.group.position : drop_.at, hits: P.hits.filter((h) => time - h.t < 1.2), stress: mode === 'stress' ? cap : 0 , perf, list: keys.has('Tab'), spare: arsenal.endless || gun.id === 'pistol' ? -1 : arsenal.spare(gun), wield: wield ? MELEE[arsenal.melee].label : '', kit: { melee: MELEE[arsenal.melee].label, ...arsenal.count, throwing: arsenal.throwing }, healing: healT > 0 ? 1 - healT / 1.7 : 0 });
  const gap = 5 + (gun.spread + bloomSpread) * 420 * (1 - P.aim * 0.6) + P.speed * 0.8; cross.style.opacity = P.aim > 0.6 && !P.third ? '0' : '1'; for (const t of ticks) t.i.style.transform = `translate(${t.x * gap - (t.x ? 4 : 0.75)}px,${t.y * gap - (t.y ? 4 : 0.75)}px)`;
  hitT = Math.max(0, hitT - dt * 6); el.hit.style.opacity = String(hitT); el.hit.style.color = hitHot ? '#ffb03a' : '#fff'; if ((sayT -= dt) < 0) sayEl.style.opacity = '0';
}
function stats() {
  const f = frames.slice(-180).sort((a, b) => a - b), avg = f.reduce((a, b) => a + b, 0) / (f.length || 1);
  return { fps: Math.round(1000 / avg), low: Math.round(1000 / (f[Math.floor(f.length * 0.99)] || 1)), cpuMs: +cpu.toFixed(2), alive: zs.filter(living).length, total: zs.length, levels: [...model.levels], ...info };
}
/** Fires, mist, far-off voices: the city going on without anyone. */
let farT = 6, darkT = 38, dark = 0, stirT = 0; const ghost = { x: 0, y: 0, z: 0, on: false, m: new THREE.Matrix4(), seen: 0 };
/** The lights fail now and then; whatever stands there in the dark is gone when they come back. */
const mains = (to: number, dt: number) => { world.power += (to - world.power) * Math.min(1, dt * 3); if (Math.abs(world.power - to) < 0.01) world.power = to; }; // never at once and never on and off: that hurts to look at
function haunt(dt: number) {
  if (!running || mode === 'stress' || won || P.dead) { world.power = 1; ghost.on = false; return; }
  if (lone.phase) { darkT = Math.max(darkT, 30); mains(lone.phase === 'after' ? 1 : 0, dt); return; }
  if (dark > 0) { dark -= dt; mains(dark > 0 ? 0 : 1, dt); if (dark <= 0) { ghost.on = false; sound.powerUp(); darkT = 40 + Math.random() * 45; } }
  else if (!mission.defending && (darkT -= dt) < 0) { dark = 3.4 + Math.random() * 2.2; sound.powerDown(); ghost.on = false; for (let i = 0; i < 24 && !ghost.on; i++) { const q = world.space.spot(6, 15, v1); if (!q) break; const dx = q.x - P.pos.x, dz = q.z - P.pos.z, d = Math.hypot(dx, dz); if (Math.abs(q.y - P.pos.y) > 1 || d < 6 || (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / d < 0.8) continue; ray.origin.set(P.pos.x, P.pos.y + 1.5, P.pos.z); ray.direction.set(dx / d, 0, dz / d); if (world.trace(ray, d) < d - 0.3) continue; Object.assign(ghost, { x: q.x, y: q.y, z: q.z, on: true, seen: 0 }); sound.apparition(q); } setTimeout(() => dark > 0 && sound.breath(v1.set(P.pos.x + Math.sin(P.yaw) * 1.6, P.pos.y + 1.5, P.pos.z + Math.cos(P.yaw) * 1.6)), 1500); }
  else mains(darkT < 2.2 ? 0.55 : 1, dt); // sags before it goes
  if (ghost.on) { ghost.m.compose(v1.set(ghost.x, ghost.y, ghost.z), quat.setFromEuler(eul.set(0, Math.atan2(P.pos.x - ghost.x, P.pos.z - ghost.z), 0)), v2.set(1, 1, 1)); if (Math.hypot(P.pos.x - ghost.x, P.pos.z - ghost.z) < 3.5) { ghost.on = false; dark = Math.min(dark, 0.4); } }
  // some of the bodies are only waiting
  if ((stirT -= dt) < 0) { stirT = 0.4; for (const c of world.ruin.dead) { if (c.gone || c.still || Math.abs(c.y - P.pos.y) > 1) continue; const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d > 3.4 || d < 1 || !model.has(c.skin) || Math.random() > 0.3) continue; stir(c); stirT = 9 + Math.random() * 8; break; } }
}
function stir(c: Dead) {
  const z = spawn(true, 'drowned'); if (!z) return; c.gone = true; if (net.live) net.send({ t: 'wstir', x: c.x, z: c.z }); Object.assign(z, { skin: c.skin, x: c.x, z: c.z, y: c.y, yaw: c.yaw, state: 'wake', clip: 'i_zombie', t: 0, mask: c.mask & 2, tint: c.tint, blood: c.blood, dye: c.dye, scale: 1, girth: 1, core: 45, hp: 100, glow: 1.4, rag: 0, wake: 0, age: 0 }); waken(z, null, { row: c.row, m: c.m }); sound.scream(v1.set(c.x, c.y + 0.3, c.z), z.kind); sound.breath(v1);
}
function air(dt: number) {
  haunt(dt);
  const d = world.ruin.update(dt, time, camPos, started ? P.pos.y : 0, world.inside ? 0 : 1, fx); if (running && Math.random() < dt * 9) sound.crackle(d); if (running) sound.odd(dt, world.inside);
  if (running && (farT -= dt) < 0) { farT = 5 + Math.random() * 9; const a = Math.random() * 6.28, r = 26 + Math.random() * 16; sound.cry(v1.set(P.pos.x + Math.cos(a) * r, P.pos.y, P.pos.z + Math.sin(a) * r), Math.random() < 0.8 ? 'groan' : 'rage', 0.7 + Math.random() * 0.4); }
}
if (world.pond) { const w = world.pond; fx.wave = (x, z, s) => w.drop(x, z, 0.2 + s * 0.14, 0.012 + s * 0.02); }
/** Everybody whose feet can meet something on the ground. */
const treads: Walker[] = [];
/** A gas bottle goes: small fire, real push. Only the one who did it, or the leader, decides who it hurts. */
function gasAt(p: THREE.Vector3, by = net.me) { fx.fire(p); sound.boom(p); striker = by; blast(p, 3.8, 190, 2); striker = 0; }
let hissT = 0; loose.onLeak = (p, d, start) => { if (start) { sound.hiss(p); return; } fx.torchJet(p, d); if ((hissT -= 1) < 0) { hissT = 50; sound.hiss(p); } };
loose.onBreak = (p, q, k, tint, v) => { if (k.gas) { if (net.live) net.send({ t: 'gas', p: p.toArray() }); gasAt(p.clone()); } else sound.break(p, k.how as 'wood'); for (const [b, n, size, c] of k.bits) shards.burst(b, p, v, n, size, c ?? tint, k.half, q, k.gas ? 6 : 1.8); if (k.water) { for (let i = 0; i < 10; i++) fx.particle(p, v.x * 0.5 + (Math.random() - 0.5) * 2.6, 0.6 + Math.random() * 2, v.z * 0.5 + (Math.random() - 0.5) * 2.6, 0.5, 0.58, 0.62, 0.5, 0.02 + Math.random() * 0.03, 0.5 + Math.random() * 0.3, 9.8); } };
loose.onHit = (p, how, v) => sound.knock(p, how, v); loose.onSplash = (p, v) => { fx.splash(v1.set(p.x, WATER, p.z), 4 + v * 8); sound.splash(p, 0.12 + v * 0.3); }; loose.onRipple = (x, z) => fx.ripple(x, z, 0.4);
/** Where those moved from elsewhere were a frame ago: friends, and the dead in somebody else's match. */
const trail = new WeakMap<object, { x: number; z: number; vx: number; vz: number }>(); function drift2(o: object, x: number, z: number, dt: number) { const q = trail.get(o); if (!q) { const n = { x, z, vx: 0, vz: 0 }; trail.set(o, n); return n; } const k = Math.min(1, dt * 12), d = Math.max(dt, 0.004), vx = (x - q.x) / d, vz = (z - q.z) / d; if (Math.hypot(vx, vz) < 12) { q.vx += (vx - q.vx) * k; q.vz += (vz - q.vz) * k; } else q.vx = q.vz = 0; q.x = x; q.z = z; return q; }
function stepLoose(dt: number) {
  let k = 0; const add = (x: number, y: number, z: number, vx: number, vz: number, r: number, heavy: number) => { const w = (treads[k] ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 0, heavy: 1 }); w.x = x; w.y = y; w.z = z; w.vx = vx; w.vz = vz; w.r = r; w.heavy = heavy; k++; };
  if (!P.dead) add(P.pos.x, P.pos.y, P.pos.z, P.vel.x, P.vel.z, 0.3, 1.2); for (const z of zs) if (z.far < 24 && living(z) && z.state !== 'wire' && k < 60) { if (net.guest) { const q = drift2(z, z.x, z.z, dt); z.vx = q.vx; z.vz = q.vz; } add(z.x, z.y, z.z, (z.vx ?? 0) + (z.kx ?? 0), (z.vz ?? 0) + (z.kz ?? 0), z.elite || z.kind === 'hunter' ? 0.5 : 0.27, z.elite || z.kind === 'hunter' ? 5 : 1); } for (const m of mates.values()) if (!m.dead && !m.away) { const q = drift2(m, m.pos.x, m.pos.z, dt); add(m.pos.x, m.pos.y, m.pos.z, q.vx, q.vz, 0.3, 1); }
  treads.length = k; stepGibs(dt); bodies.tread(treads); bodies.movers((x, y, z, vx, vy, vz, owner) => { if (k < 80) add(x, y - 0.5, z, vx, vz, 0.24, 0.8); const s = Math.hypot(vx, vz); if (s > 2.6 && !net.guest) for (const o of zs) if (o !== owner && living(o) && !o.rag && Math.abs(o.x - x) < 0.6 && Math.abs(o.z - z) < 0.6 && Math.abs(o.y + 0.9 - y) < 1.1) { o.kx = (o.kx ?? 0) + vx * 0.12; o.kz = (o.kz ?? 0) + vz * 0.12; if (s > 3.8 && Math.random() < 0.25) fell(o); } }); treads.length = k; /* a body thrown into a crowd takes others with it */ if (world.pond) for (const w of treads) { const sp = Math.hypot(w.vx, w.vz); if (sp > 0.25 && w.y < WATER - 0.1 && world.wet(w.x, w.z)) world.pond.drop(w.x + w.vx * 0.05, w.z + w.vz * 0.05, 0.26, Math.min(0.02, sp * 0.0048) * dt * 60); } loose.update(dt, time, P.pos, treads, world.weather.wet);
}
function tick(dt: number) {
  const real = dt; if (running && !ending) { stepCharms(real); { /* the night has a beginning and an end: the last of the dusk, the black middle, and grey over the roofs for those who hold on */ const p = mission.past, r = mission.rest, to = mode === 'stress' ? 0 : 0.05 + 0.17 * Math.max(0, 1 - p / 42) + 0.3 * Math.max(0, 1 - r / 55) ** 1.3; world.dawn += (to * (1 - Math.min(1, dark > 0 ? 1 : dread)) - world.dawn) * Math.min(1, real * 0.6); } if (!net.live) { if (charms.offer.length && charms.open < 3.6) dt *= 0.2; else if (awe > 0) dt *= 0.3; } awe = Math.max(0, awe - real); }
  if (ending) { if (!ending.on && ending.t < 1.15) dt *= 0.3; if (ending.step(dt / (!ending.on && ending.t < 1.15 ? 0.3 : 1))) clearRoad(); }
  time += dt; for (const m of mates.values()) m.step(dt, time, camera, m.wield ? matBlade(m) : null, started); if (running) { stepPlayer(dt); direct(dt); bosses.update(dt, zs); stepShells(dt); stepAcid(dt); stepBolts(dt); shards.step(dt); breach.update(P.pos, high ? 46 : 32); wreck.show(camPos); stepSkill(dt); stepSquad(dt); stepLone(dt); stepGas(dt); stepThrown(dt); stepBurning(dt); stepLoot(dt); stepLoose(dt); stepCoach(dt); city.sway(dt, time); stepEvents(dt); stepMatch(dt); if (mode !== 'stress') mission.step(dt, time, P.pos); if (net.guest) for (let i = zs.length - 1; i >= 0; i--) stepPuppet(zs[i], i, dt); else { for (let i = zs.length - 1; i >= 0; i--) if (zs[i]) stepZombie(zs[i], i, dt); world.space.use(0); } if (net.live) stepNet(dt); for (const s of world.switches) { s.ready = Math.max(0, s.ready - dt); s.lamp.emissiveIntensity = s.ready ? 0.1 : 3 + Math.sin(time * 5) * 1.5; } }
  if (ending?.on) stepEnding(dt); else if (started) stepCamera(dt); else stepMenu(dt); sound.listen(camPos, P.yaw); world.update(dt, time, camPos, camera); air(dt); gore.update(dt, camPos); arsenal.update(camPos, high ? 36 : 26, time); if (started && !ending) mood(dt); else if (ending) sound.music(ending.on ? (ending.sum.won ? 'calm' : 'tense') : 'off'); fx.update(dt, renderer.domElement.height, camera.fov); alive.clear(); for (const z of zs) alive.add(z); bodies.step(dt, alive); bodies.begin(); drawHorde(dt); bodies.flush(); if (composer) lens.update(camera, torch, muzzleLight, time, P.view > 0.5 ? 0 : P.aim, started ? Math.max(0, 1 - P.hp / 45) : 0, daze, 1 - world.power, world.inside ? 0.25 : world.weather.wet, { dread: fear(dt), floor: Math.max(WATER, started ? P.pos.y : WATER), dt, own: P.view > 0.5 ? boom + 0.75 : 0.9, red: started ? lensRed : 0, haze: (world.inside ? 0.5 : 0.92) * (1 - 0.45 * world.gloom) * (0.55 + 0.45 * world.weather.haze), low: world.inside && P.pos.y > 4 ? 0.25 : 1, drops: started && !world.inside ? Math.min(1, world.weather.rain * 1.2) : 0, sky: airTone.setRGB(0.015, 0.027, 0.033).multiplyScalar(world.inside ? 0.8 : 1.25 + Math.sin(Math.PI * Math.sqrt(world.flashing)) * 0.45).lerp(MORNING, world.dawn * 0.92), lamps: world.glows }); sound.rain(world.weather.rain, world.inside); hud(dt);
}
/** Every other frame redraws the torch's shadow, the ones between redraw the mirror in the flood: never both at once. */
let beat2 = 0;
function render() { renderer.info.reset(); beat2 = (beat2 + 1) % (relief > 1 ? 3 : 2); world.turn = beat2; world.mirror = relief < 2 && world.mirrorOn; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; cull.eye.setFromMatrixPosition(camera.matrixWorld); cull.small = [0.03, 0.03, 0.018, 0.01][gfx.water] * (1 + relief * 0.7); world.glance(renderer, camera); cull.small = high ? [0, 0.012, 0.0045, 0.003][gfx.crowd] * (1 + relief) : 0.009; const sh = gfx.shadow > 0; renderer.shadowMap.needsUpdate = sh && beat2 < 2; torch.shadow.needsUpdate = sh && beat2 === 0; if (world.key) world.key.shadow.needsUpdate = sh && beat2 === 1; /* the two take turns */ if (composer) composer.render(); else renderer.render(scene, camera); scene.matrixWorldAutoUpdate = true; info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }
// Keep it smooth on slower machines: draw fewer pixels when frames run long, and give them back when there is room.
let slowT = 0; /** the smallest picture there may be: only the plain level goes far down, for machines that could not play at all otherwise */ const LEAST = high ? 0.6 : 0.42;
function setReach() { world.reach = BASE() * (1 - 0.22 * relief); if (bloom) bloom.enabled = relief < 1 && gfx.glow > 0 && healed < 2; }
/** Lighten the picture once it is clearly late. Draw less far first, which costs nothing to change; then fewer pixels, in one step of the right size, because every change of size is itself a late picture. It never creeps up again in the middle of a match, and gives up when nothing helps: then something else sets the pace, such as a laptop saving its battery. */
function pace60(ms: number) {
  if (ms > 150 || !running || !auto || paced.done) return; slowT += ms; if (slowT < 2500 || frames.length < 60) return; slowT = 0; const l = frames.slice(-90).sort((a, b) => a - b), mid = l[l.length >> 1], due = limit > 0 ? 1000 / limit : 0, slow = Math.max(20.5, due * 1.25), now = renderer.getPixelRatio();
  if (paced.by && mid > paced.was * 0.94) { /* that was no use: give it back, and try the other thing, or stop */ if (paced.by === 'size') { renderer.setPixelRatio(Math.min(FULL, now / 0.8)); resize(); paced.done = true; return; } relief--; setReach(); paced.vain = 1; } paced.by = ''; if (mid <= slow) return;
  paced.was = mid; frames.length = 0; if (relief < 2 && !paced.vain) { relief++; paced.by = 'reach'; setReach(); return; } const next = Math.max(FULL * LEAST, Math.min(now * 0.8, now * Math.sqrt(16.5 / mid))); if (next < now - 0.01) { paced.by = 'size'; renderer.setPixelRatio(next); resize(); } else paced.done = true;
}
/** How long one picture really takes this machine, in milliseconds. A very slow one is not asked nine times. */
/** How long one picture takes, in milliseconds. A card that was resting runs slowly for its first quarter of a second and then wakes up (22 ms became 7), so a slow answer is only believed after a full second of drawing. A quick answer is believed at once. */ function pictureTime() { const gl = renderer.getContext(), px = new Uint8Array(4), T: number[] = [], wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); wait(); /* let it finish what it was given before, or that is counted too */ const from = performance.now(); let mid = 0; do { const a = performance.now(); render(); wait(); T.push(performance.now() - a); mid = T.slice(-5).sort((x, y) => x - y)[2]; } while (T.length < 7 || (mid >= 12 && performance.now() - from < 1000)); return mid; }
/** Before the first match, while the menu stands: see how long one picture really takes here, and begin with what this machine can keep up. */
function fitting() {
  if (heal()) document.body.classList.add('up');
  if (started || !auto) return; const t = took = pictureTime();
  if (t < 13) return; relief = t > 19 ? 2 : 1; setReach(); if (t > 24) { renderer.setPixelRatio(Math.max(FULL * LEAST, FULL * Math.sqrt(19 / t))); resize(); }
}
let took = 0; setReach();
const beat = new Beat();
function loop(now: number) {
  requestAnimationFrame(loop); if (!beat.draws(now, limit, !running && !(ending && !ending.on)) && last) return; drawn = performance.now(); const ms = last ? now - last : 16; last = now; if (running && time > 1) { frames.push(ms); if (frames.length > 400) frames.splice(0, 200); } pace60(ms);
  if (!rate.hidden && (rateT += ms) > 500 && frames.length) { rateT = 0; const l = frames.slice(-60); rate.textContent = String(Math.round(1000 * l.length / l.reduce((s, v) => s + v, 0))); }
  const t0 = performance.now(); tick(Math.min(0.05, ms / 1000)); render(); cpu += (performance.now() - t0 - cpu) * 0.05;
}
onLayer(hand, 1); hand.scale.setScalar(FP);
/** Draw everything once, hidden or not, so its shapes, pictures and shaders are on the graphics card before play. */
function warm(root: THREE.Object3D[]) {
  const was: [THREE.Object3D, boolean, boolean][] = [], seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent)), lights: [THREE.Object3D, boolean][] = [];
  scene.traverse((o) => { if ((o as THREE.Light).isLight) lights.push([o, seen(o)]); });
  const none: THREE.InstancedMesh[] = []; for (const r of root) r.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m.count === 0) { m.count = 1; none.push(m); } }); /* what is drawn no times at all is not made ready either */ for (const [o] of was) { o.visible = true; o.frustumCulled = false; }
  const lit = lights.map(([o, on]) => { const v = o.visible; o.visible = on; return [o, v] as const; }); 
  const mine = new Set(was.map(([o]) => o)), rest: [THREE.Object3D, number][] = []; if (root[0] !== scene) scene.traverse((o) => { if (!mine.has(o) && !(o as THREE.Light).isLight && o.layers.mask) { rest.push([o, o.layers.mask]); o.layers.mask = 0; } }); /* only the new things: the rest was made ready before, and a slow machine would draw the whole town again for each kind of dead */
  const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio(); /* a corner of the picture is enough to build a shader */ if (composer) for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.scissor.set(0, 0, 16, 16); t.scissorTest = true; } else { renderer.setScissor(0, 0, 16, 16); renderer.setScissorTest(true); }
  for (let i = 0; i < (high ? 3 : 1); i++) render(); /* three: shadows and mirror take turns */
  if (composer) for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.scissor.set(0, 0, w, h); t.scissorTest = false; } else renderer.setScissorTest(false); for (const [o, k] of rest) o.layers.mask = k; // the same lights as in play, or the shaders would be built for the wrong count
  for (const m of none) m.count = 0; for (const [o, v] of lit) o.visible = v; for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
}
{ const steps: [THREE.Material, boolean][] = []; if (composer && bloom) { const B = bloom as unknown as Record<string, unknown>; for (const m of [lens.air.material, B.materialHighPassFilter, ...((B.separableBlurMaterials as unknown[]) ?? []), B.compositeMaterial, B.blendMaterial]) if (m) steps.push([m as THREE.Material, true]); steps.push([lens.film.material, false]); } await build(renderer, scene, camera, composer ? composer.renderTarget1 : null, steps); }
// Compile every shader now, so the first fight does not stutter: draw one zombie per detail level, both views and all effects.
{
  const m = new THREE.Matrix4().setPosition(-14, 12.6, 0); const pose3 = () => { model.begin(); [0, 1, 2].forEach((l) => model.add('drowned', l, m, 0, 0, 1, 1, 0)); model.end(); render(); };
  fx.electric(new THREE.Vector3(-14, 12.6, 0), 5, 0.05); fx.tracer(P.pos.clone(), []); fx.core(new THREE.Vector3(-14, 13.6, 0)); flashTex.visible = true;
  for (const third of [true, false]) { P.view = +third; P.third = third; stepCamera(0.016); flashTex.visible = true; fx.update(0.001, 800, 70); pose3(); }
  warm([scene]);
}
function loadingStep(en: string, th: string) {
  put(go, () => L(en, th));
  return new Promise<void>((done) => setTimeout(done, 20));
}
if (high) {
  progress.on = () => {};
  await loadingStep('Preparing enemies', 'กำลังเตรียมศัตรู');
}
const coming: Promise<unknown>[] = [shrine3.then(() => warm([omen.house]))];
for (const k of [...CROWD, ...BIGS, ...SKINS.filter((q) => !CROWD.includes(q) && !isBig(q))]) if (!model.has(k)) coming.push(model.loadKind(k).then((l) => { l.forEach((m) => scene.add(m)); warm(l); }).catch(() => {}));
coming.push(bosses.samples().then((l) => { for (const o of l) { o.position.set(-14, 12.6, 0); scene.add(o); } warm(l); for (const o of l) scene.remove(o); }).catch(() => {}));
const loaded = Promise.allSettled(coming);
function releaseTextures() { letGo(renderer); setInterval(() => letGo(renderer), 9000); }
if (high) {
  await loaded;
  await loadingStep('Preparing sound', 'กำลังเตรียมเสียง');
  try { sound.preload(); } catch (err) { console.warn('Sound preload failed', err); }
  await loadingStep('Preparing graphics', 'กำลังเตรียมภาพ');
  if (healed > 3) { composer = null; bloom = null; resize(); }
  tick(0.016);
  fitting();
  /* The level was only guessed from the name of the card. If one picture takes that long, the plain way of drawing is the right one: begin again with it, still behind the cover. */ if (!isLevel(store('q', '')) && auto && took > 85) { keep.setItem('kd.q', 'low'); let kept = false; try { kept = localStorage.getItem('kd.q') === 'low'; } catch { /* nothing is remembered here, so beginning again would never end */ } if (kept) location.reload(); }
  releaseTextures();
  render();
  if (!document.hidden) await new Promise(requestAnimationFrame);
} else {
  document.body.classList.add('up');
  void loaded.then(() => setTimeout(() => { fitting(); releaseTextures(); }, 400));
}
guess(); if (bare.on && !net.room) put($('#lead'), () => L('This browser is not using your graphics card. Turn on hardware acceleration in its settings', 'เบราว์เซอร์นี้ไม่ได้ใช้การ์ดจอ เกมจะช้ามาก ให้เปิด “การเร่งด้วยฮาร์ดแวร์” ในการตั้งค่าเบราว์เซอร์'));
$('#multi').hidden = naka || !!net.room;
go.disabled = false; put(go, () => net.room?.started ? L('Rejoin', 'กลับเข้าเกม') : L('Single Player', 'เล่นคนเดียว')); onLang(() => { if (!started) { drawParty(); drawModes(); } screen.again(); race(); }); pick(heroId); drawModes(); seats(); tellMe();
if (naka) { addEventListener('resize', () => !started && drawParty()); net.changed = () => { if (net.lost && !won) { if (started) { running = false; sound.mute(true); } stop(net.lost); return; } seats(); }; if (net.end) { started = true; stage.show(false, heroId); document.body.classList.remove('pick'); finish(); } else if (net.live) begin(); }
else void fetch('healthz').then((r) => r.json()).then((h) => { if (h.platform === 'naka') $('#multi').hidden = true; }).catch(() => {}); // on a platform server rooms come from the platform only
// Test hooks: drive the simulation without a visible window.
if (!naka || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) Object.assign(window, { kd: { heal, black, get healed() { return healed; }, get finished3() { return !!composer; }, beat, letGo: () => letGo(renderer), omen, curse, get omenAt() { return omen.at; }, get paced() { return { ...paced, relief, reach: world.reach, ratio: renderer.getPixelRatio(), took, level }; }, pace60, fitting, frames, mineHit, charms, rank, take, encore, stepCharms, bosses, jump, wreck, wrecked, city, squad, lone, startLone, finish, get ending() { return ending; }, setBots(n: number) { botsWanted = n; }, skill, breach, shards, sound_: () => sound, gibs, lose, rend, explodeAt: (p: THREE.Vector3) => { fx.fire(p); blast(p, 5, 260, 2); }, arms, hurt, get lives() { return lives; }, get out() { return out; }, PLACES, coach, picker, loose, talk, speak, P, zs, world, model, renderer, scene, camera, torch, composer, bloom, stats, tick, render, spawn, fire, swap: (i: number) => { guns[(i + guns.length) % guns.length].owned = true; if (wield) arm(false); swap(i); }, strike, toss, patch, arm, wielding: () => wield, grab, arsenal, swing, thrown, pyres, burning, ignite, guns, shells, fx, sound, view, bodies, lens, duck, reload, shockWater, explode, cast, damage, get reloading() { return reloading; }, aim(v: boolean) { ads = v; }, trigger(v: boolean) { trigger = v; }, keys, mission, setUp, find, get solo() { return solo; }, /** tests run longer than a match */ rewind() { soloT = 0; }, get stage() { return mission.stage; }, stir, ghost, event, lit: () => flashTex.visible, ally, drop: drop_, moved, net, mates, foes, crowd, act, begin, get frozen() { return frozen; }, get won() { return won; }, get frenzy() { return frenzy; }, get trance() { return trance; }, set evT(v: number) { evT = v; }, reborn, handsOf, pick, get dark() { return dark; }, set darkT(v: number) { darkT = v; }, set stage(v) { mission.stage = v; mission.sync(); }, get money() { return money; }, get kills() { return kills; }, get pops() { return pops; }, get hold() { return mission.hold; }, set hold(v) { mission.hold = v; }, interact, stageSet: stage, get hero() { return hero; }, get boss() { return boss; }, set boss(z: Z | null) { boss = z; }, clouds, play: enter, pause, god(v = true) { god = v; }, setCap(n: number, m = mode) { cap = n; mode = m; } } });
if (params.has('auto') && !net.room) enter();
requestAnimationFrame(loop);
