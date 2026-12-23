// Two languages, English first. Every sentence is written in both where it is used, so neither can be forgotten.
// Signs in the city stay Thai: that is what Siam looks like.
import { keep } from './keep';
export type Lang = 'en' | 'th';
/** A sentence in both. What one player's game tells another travels like this, so each reads their own. */
export interface Both { en: string; th: string }
const root = document.documentElement, asked = new URLSearchParams(location.search).get('lang') ?? keep.getItem('kd.lang');
let now: Lang = asked === 'th' ? 'th' : 'en'; const told = new WeakMap<Element, () => string>(), after: (() => void)[] = [];

export const both = (en: string, th: string): Both => ({ en, th });
/** The one the player reads. */
export const L = (en: string, th: string) => (now === 'th' ? th : en);
export const t = (x: Both | string) => (typeof x === 'string' ? x : x[now] ?? x.en ?? '');
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
/** Write into the page, and again whenever the language changes. */
export function put(e: Element, say: () => string) { told.set(e, say); e.setAttribute('data-live', ''); const s = say(); if (e.textContent !== s) e.textContent = s; }
/** For what is drawn as a whole and has to be drawn again. */
export const onLang = (f: () => void) => void after.push(f);

/** Labels and hints that are not visible text: data-aria="English|ไทย", data-hint for an empty field. */
function dress() { root.lang = now; for (const [from, to] of [['data-aria', 'aria-label'], ['data-hint', 'placeholder']]) for (const e of document.querySelectorAll(`[${from}]`)) { const [en, th] = e.getAttribute(from)!.split('|'); e.setAttribute(to, L(en, th)); } }
export function speak(l: Lang) { if (l === now) return; now = l; keep.setItem('kd.lang', l); dress(); for (const e of document.querySelectorAll('[data-live]')) { const f = told.get(e); if (f) e.textContent = f(); } for (const f of after) f(); }
dress(); document.querySelector<HTMLElement>('#lang')!.onclick = () => speak(now === 'en' ? 'th' : 'en');

/** Something went wrong that the player should read about. */
export class Sorry extends Error { constructor(readonly both: Both) { super(both.en); } }
export const why = (e: unknown): Both => (e instanceof Sorry ? e.both : both((e as Error).message, (e as Error).message));
