// What each survivor can do that the others cannot, drawn from what they did for a living. One key, one picture, one wait.
import type { HeroId } from './hero';
import { L } from './lang';

export interface Skill { name: string; note: string; cool: number; secs: number; svg: string }
const svg = (d: string) => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const SKILLS: Record<HeroId, Skill> = {
  /** Rescue volunteer: opens the trauma bag for everybody near. */
  rescue: { get name() { return L('Field dressing', 'ปฐมพยาบาล'); }, get note() { return L('Z heals you and friends nearby and dulls pain for 8 seconds', 'กด Z รักษาตัวเองและเพื่อนใกล้ๆ เจ็บน้อยลง 8 วินาที'); }, cool: 45, secs: 8, svg: svg('<path d="M9.5 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>') },
  /** Police captain: the whistle, and people drilled to stop when they hear it. */
  police: { get name() { return L('Riot whistle', 'เป่านกหวีด'); }, get note() { return L('Z freezes the dead around you for 3 seconds and steadies your aim', 'กด Z ซอมบี้รอบตัวชะงัก 3 วินาที และยิงนิ่งขึ้น'); }, cool: 40, secs: 7, svg: svg('<path d="M3 10h11.500a5 5 0 1 1-4.800 6.500H3zM15 5V2M19 6l2-2.500M11 6 9 3.5"/><circle cx="14.5" cy="15" r="1.5"/>') },
  /** Motorcycle-taxi rider: nobody knows better how to get through a crowd at speed. */
  rider: { get name() { return L('Full throttle', 'บิดเต็มสปีด'); }, get note() { return L('Z: run far faster for 6 seconds and knock down whatever is in the way', 'กด Z วิ่งเร็วมาก 6 วินาที ชนซอมบี้ล้มกระเด็น'); }, cool: 38, secs: 6, svg: svg('<path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l5-6M12 6.500V8M5.5 11l1.3.7"/><circle cx="12" cy="15" r="1.600"/>') },
  /** Street cook: forty litres of boiling oil a day for thirty years. */
  auntie: { get name() { return L('Boiling oil', 'น้ำมันเดือด'); }, get note() { return L('Z throws a wok of burning oil: everything in front catches fire', 'กด Z สาดน้ำมันเดือดทั้งกระทะ ข้างหน้าติดไฟหมด'); }, cool: 42, secs: 0.8, svg: svg('<path d="M2.5 13h16c0 4-3.5 6.5-8 6.500S2.5 17 2.5 13zM18.5 14l4-1.500M7.5 10c-1.5-2 1.5-3 0-5.500M12 10c-1.5-2 1.5-3 0-5.5"/>') },
};
