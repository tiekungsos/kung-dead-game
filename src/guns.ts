// Weapons: models come from art/tools/make_guns.py. Each GLB carries markers (aim, muzzle, grip, fore).
import * as THREE from 'three';
import { loadGlb } from './load';
import { Arms, prepare } from './arms';
import { L } from './lang';

export type GunId = 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'lmg' | 'launcher' | 'flamer' | 'arc' | 'minigun' | 'saw' | 'ak' | 'revolver' | 'sniper' | 'double' | 'crossbow';
/** Held in two hands out in front, with nothing against the shoulder. */
export const short = (id?: GunId) => id === 'pistol' || id === 'revolver';
export interface GunSpec {
  id: GunId; label: string; mag: number; rate: number; damage: number; pellets: number; spread: number; kick: number; reload: number; auto: boolean;
  /** distance from the eye when aiming */ eye: number; zoom: number; speed: number; range: number; flash: number; pitch: number; dot?: boolean; foreGrip?: boolean; pump?: boolean; /** worked by hand after every shot */ boltAction?: boolean; /** looked through, not over */ scope?: boolean; /** how many bodies one round goes through */ pierce?: number; quiet?: boolean;
  /** Where it drags a long burst: how far to the right, how much it wanders, and how much of the climb the arms bring back by themselves. */ drag: [number, number, number];
}
export interface Gun extends GunSpec { ammo: number; /** carried */ owned: boolean; /** rounds left in the bag for it */ spare: number; model: THREE.Object3D; muzzle: THREE.Object3D; grip: THREE.Object3D; fore: THREE.Object3D; aim: THREE.Vector3; left: THREE.Object3D; home: THREE.Vector3; /** where the right hand belongs */ rest: THREE.Vector3; hands: THREE.Object3D[];
  /** closed left hand, used while handling a magazine */ grab: THREE.Object3D; bolt: THREE.Object3D | null; mag_: THREE.Object3D | null; pump_: THREE.Object3D | null; cover: THREE.Object3D | null }

export const SPECS: GunSpec[] = [
  { id: 'pistol', get label() { return L('Pistol', 'ปืนพก'); }, mag: 14, rate: 0.15, damage: 46, pellets: 1, spread: 0.007, kick: 0.017, reload: 1.35, auto: false, eye: 0.36, zoom: 12, speed: 1.08, range: 60, flash: 0.7, pitch: 1.25, foreGrip: true, drag: [0.08, 0.5, 0.9] },
  { id: 'smg', get label() { return L('Submachine gun', 'ปืนกลมือ'); }, mag: 34, rate: 0.062, damage: 23, pellets: 1, spread: 0.018, kick: 0.007, reload: 1.65, auto: true, eye: 0.2, zoom: 15, speed: 1.05, range: 45, flash: 0.75, pitch: 1.4, dot: true, foreGrip: true, drag: [0.12, 0.95, 0.62] },
  { id: 'rifle', get label() { return L('Assault rifle', 'ไรเฟิลจู่โจม'); }, mag: 30, rate: 0.092, damage: 38, pellets: 1, spread: 0.01, kick: 0.011, reload: 1.85, auto: true, eye: 0.17, zoom: 22, speed: 1, range: 70, flash: 1, pitch: 1, dot: true, drag: [0.16, 0.42, 0.62] },
  { id: 'shotgun', get label() { return L('Shotgun', 'ลูกซอง'); }, mag: 7, rate: 0.78, damage: 27, pellets: 10, spread: 0.052, kick: 0.046, reload: 2.1, auto: false, eye: 0.3, zoom: 10, speed: 0.98, range: 22, flash: 1.7, pitch: 0.62, pump: true, drag: [0.1, 0.3, 0.85] },
  { id: 'lmg', get label() { return L('Machine gun', 'ปืนกลหนัก'); }, mag: 100, rate: 0.078, damage: 40, pellets: 1, spread: 0.02, kick: 0.0095, reload: 3.9, auto: true, eye: 0.27, zoom: 15, speed: 0.8, range: 70, flash: 1.35, pitch: 0.78, drag: [0.3, 0.6, 0.45] },
  { id: 'flamer', get label() { return L('Flamethrower', 'เครื่องพ่นไฟ'); }, mag: 80, rate: 0.05, damage: 9, pellets: 1, spread: 0.03, kick: 0.0012, reload: 2.4, auto: true, eye: 0.36, zoom: 6, speed: 0.92, range: 8, flash: 0.2, pitch: 1, drag: [0, 0.4, 1] },
  { id: 'arc', get label() { return L('Shock gun', 'ปืนช็อตไฟฟ้า'); }, mag: 8, rate: 0.62, damage: 190, pellets: 1, spread: 0.004, kick: 0.02, reload: 2.2, auto: false, eye: 0.36, zoom: 12, speed: 0.95, range: 30, flash: 0.3, pitch: 1, drag: [0, 0.3, 1] },
  { id: 'launcher', get label() { return L('Grenade launcher', 'เครื่องยิงระเบิด'); }, mag: 6, rate: 0.6, damage: 260, pellets: 1, spread: 0.006, kick: 0.05, reload: 3, auto: false, eye: 0.2, zoom: 10, speed: 0.92, range: 60, flash: 1.1, pitch: 0.4, foreGrip: true, drag: [0.1, 0.2, 0.9] },
  { id: 'minigun', get label() { return L('Minigun', 'ปืนกลหมุน'); }, mag: 300, rate: 0.038, damage: 34, pellets: 1, spread: 0.03, kick: 0.0055, reload: 1, auto: true, eye: 0.3, zoom: 8, speed: 0.72, range: 70, flash: 1.5, pitch: 0.9, foreGrip: true, drag: [0.35, 0.9, 0.4] },
  { id: 'saw', get label() { return L('Chainsaw', 'เลื่อยยนต์'); }, mag: 160, rate: 0.085, damage: 42, pellets: 1, spread: 0.02, kick: 0.001, reload: 1, auto: true, eye: 0.34, zoom: 4, speed: 1.02, range: 2.5, flash: 0.1, pitch: 1, foreGrip: true, drag: [0, 0.3, 1] },
  { id: 'ak', get label() { return L('Battle rifle', 'อาก้า'); }, mag: 30, rate: 0.1, damage: 47, pellets: 1, spread: 0.014, kick: 0.0165, reload: 2.05, auto: true, eye: 0.25, zoom: 18, speed: 0.98, range: 75, flash: 1.15, pitch: 0.92, drag: [0.42, 0.5, 0.5] },
  { id: 'revolver', get label() { return L('Magnum revolver', 'ลูกโม่แม็กนั่ม'); }, mag: 6, rate: 0.36, damage: 98, pellets: 1, spread: 0.005, kick: 0.05, reload: 2.4, auto: false, eye: 0.38, zoom: 14, speed: 1.07, range: 75, flash: 1.15, pitch: 0.86, foreGrip: true, pierce: 2, drag: [0.12, 0.35, 0.85] },
  { id: 'sniper', get label() { return L('Hunting rifle', 'ไรเฟิลซุ่มยิง'); }, mag: 5, rate: 1.3, damage: 260, pellets: 1, spread: 0.0012, kick: 0.062, reload: 2.5, auto: false, eye: 0.1, zoom: 48, speed: 0.94, range: 240, flash: 1.3, pitch: 0.8, boltAction: true, scope: true, pierce: 4, drag: [0.1, 0.2, 0.9] },
  { id: 'double', get label() { return L('Sawn-off', 'ลูกซองแฝดสั้น'); }, mag: 2, rate: 0.2, damage: 32, pellets: 13, spread: 0.082, kick: 0.078, reload: 1.6, auto: false, eye: 0.36, zoom: 6, speed: 1.06, range: 15, flash: 2, pitch: 0.55, drag: [0.15, 0.4, 0.8] },
  { id: 'crossbow', get label() { return L('Crossbow', 'หน้าไม้'); }, mag: 1, rate: 0.35, damage: 230, pellets: 1, spread: 0.003, kick: 0.007, reload: 1.7, auto: false, eye: 0.2, zoom: 22, speed: 1, range: 70, flash: 0, pitch: 1, dot: true, pierce: 2, quiet: true, drag: [0, 0.2, 1] },
];
/** Dropped from the sky: no spare ammunition, thrown away when empty. */
export const ONCE: GunId[] = ['minigun', 'saw'];
/** A weapon to put into somebody else's hands: no first-person arms on it. */
export function copyOf(g: Gun) { const o = g.model.clone(true), hide = new Set([...g.hands, g.grab].map((h) => g.model.children.indexOf(h))); o.visible = true; o.children.forEach((c, i) => { if (hide.has(i)) c.visible = false; }); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.traverse((q) => q.layers.set(0)); return { o, id: g.id, grip: o.getObjectByName('grip')!, fore: o.getObjectByName('fore')! }; }
type Grip = 'grip' | 'stock' | 'fore' | 'support' | 'fist';
export type Hands = Record<Grip, THREE.Object3D>;
/** Everyone has their own hands: gloves, skin, jewellery and sleeves (art/tools/make_hands.py). */
export async function loadHands(who: string): Promise<Hands> { const l = await Promise.all((['grip', 'stock', 'fore', 'support', 'fist'] as Grip[]).map(async (k) => { const g = (await loadGlb(`guns/hand_${k}_${who}.glb`)).scene; g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) { m.envMapIntensity = 2.2; o.frustumCulled = false; } }); return [k, prepare(g, k)] as const; })); return Object.fromEntries(l) as unknown as Hands; }
/** Put a pair of hands into every place that waits for one. */
export const arms = new Arms();
export function dress(root: THREE.Object3D, h: Hands) { arms.drop(root); const slots: THREE.Object3D[] = []; root.traverse((o) => { if (o.userData.hand) slots.push(o); }); for (const s of slots) { for (const c of [...s.children]) if (c.userData.skin) s.remove(c); const c = h[s.userData.hand as Grip].clone(); c.userData.skin = true; c.userData.joint = h[s.userData.hand as Grip].userData.joint; arms.add(c, s.userData.hand === 'fore' || s.userData.hand === 'support' || s.scale.x < 0); const mask = s.layers.mask; c.traverse((o) => (o.layers.mask = mask)); s.add(c); } }
export const handSlot = (k: Grip) => { const g = new THREE.Group(); g.userData.hand = k; return g; };

/** Where the short double breaks open (up, back), and where the hand takes the hunting rifle's bolt (right, up, back) and the height it turns about. */
const HINGE = [0.025, -0.06]; export const KNOB = [0.0465, 0.0295, 0.0915, 0.056];
export async function loadGuns(): Promise<Gun[]> {
  const get = async (n: string) => {
    const g = (await loadGlb(`guns/${n}.glb`)).scene;
    g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) { m.envMapIntensity = 2.6; o.frustumCulled = false; } }); return g;
  };
  const models = await Promise.all(SPECS.map((s) => get(s.id)));
  return SPECS.map((spec, i) => {
    const model = models[i], mark = (n: string) => model.getObjectByName(n)!, aim = mark('aim').position.clone(); if (spec.id === 'shotgun') aim.y += 0.05; if (spec.id === 'double') aim.y += 0.04; const stocked = spec.id === 'shotgun' || spec.id === 'sniper' || spec.id === 'double'; /* over the hand on the stock */ if (spec.id === 'saw') mark('fore').position.x -= 0.074;
    const right = handSlot(stocked ? 'stock' : 'grip'); right.position.copy(mark('grip').position); model.add(right);
    // A vertical fore-grip (or a two-handed pistol) is held by the same closed hand, mirrored.
    const pair = short(spec.id), left = handSlot(pair ? 'support' : spec.foreGrip ? 'grip' : 'fore'); left.position.copy(mark('fore').position);
    if (spec.foreGrip && !pair) left.scale.x = -1;
    if (pair) left.position.copy(mark('grip').position); // the free hand wraps the firing hand
    model.add(left);
    const grab = handSlot('grip'); grab.scale.x = -1; grab.visible = false; model.add(grab);
    if (spec.id === 'shotgun' || spec.id === 'launcher' || spec.id === 'double' || spec.id === 'revolver') { const big = spec.id === 'launcher', slim = spec.id === 'revolver', r = big ? 0.0135 : slim ? 0.0048 : 0.0092, L = big ? 0.075 : slim ? 0.03 : 0.05, tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 14), new THREE.MeshStandardMaterial({ color: big ? 0x3c4630 : slim ? 0xa8622a : 0x8e1713, roughness: 0.5, envMapIntensity: 2 })), base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, L * 0.28, 14), new THREE.MeshStandardMaterial({ color: 0xc09038, metalness: 0.9, roughness: 0.3, envMapIntensity: 2.6 })); base.position.y = -L * 0.5; const round = new THREE.Group(); round.add(tube, base); round.rotation.x = -Math.PI / 2; round.position.set(-0.012, 0.052, -0.035); grab.add(round); }
    const piece = (n: string) => model.getObjectByName(n) ?? null; let cover = piece('cover');
    if (cover) { const hinge = new THREE.Group(); hinge.position.set(0, 0.099, -0.132); model.add(hinge); cover.position.sub(hinge.position); hinge.add(cover); cover = hinge; }
    let drum = piece('mag'); if (drum && spec.id === 'launcher') { const axle = new THREE.Group(); axle.position.set(0, 0.036, 0); model.add(axle); drum.position.sub(axle.position); axle.add(drum); drum = axle; }
    let spin = piece('pump'); if (spin && spec.id === 'minigun') { const axle = new THREE.Group(); axle.position.set(0, 0.03, 0); model.add(axle); spin.position.sub(axle.position); axle.add(spin); spin = axle; }
    if (drum && spec.id === 'revolver') { const b = new THREE.Box3().setFromObject(drum), axle = new THREE.Group(); b.getCenter(axle.position); axle.position.x = 0; axle.position.z = 0; model.add(axle); drum.position.sub(axle.position); axle.add(drum); drum = axle; }
    if (spin && spec.id === 'double') { const axle = new THREE.Group(); axle.position.set(0, HINGE[0], HINGE[1]); model.add(axle); spin.position.sub(axle.position); axle.add(spin); mark('muzzle').position.sub(axle.position); axle.add(mark('muzzle')); spin = axle; }
    let bolt = piece('bolt'); if (bolt && spec.boltAction) { const axle = new THREE.Group(); axle.position.set(0, KNOB[3], 0); model.add(axle); bolt.position.sub(axle.position); axle.add(bolt); bolt = axle; }
    if (spec.dot) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.0011, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.5, 0.3) })); d.position.copy(aim); d.position.z -= 0.012; model.add(d); }
    return { ...spec, get label() { return spec.label; }, ammo: spec.mag, owned: false, spare: 0, model, muzzle: mark('muzzle'), grip: mark('grip'), fore: mark('fore'), aim, left, home: left.position.clone(), hands: [left, right], grab, bolt, rest: right.position.clone(), mag_: drum, pump_: spin, cover };
  });
}
