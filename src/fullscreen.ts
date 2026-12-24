import { L, onLang } from './lang';

type WebKitDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type WebKitRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

export function setupFullscreen(touch: boolean) {
  const doc = document as WebKitDocument, root = doc.documentElement as WebKitRoot;
  const button = doc.querySelector<HTMLButtonElement>('#fullscreen')!;
  const note = doc.querySelector<HTMLElement>('#fullscreen-note')!;
  const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  let pending = false, tried = false, timer = 0;
  function sync() {
    const on = active();
    const label = on ? L('Exit fullscreen', 'ออกจากเต็มจอ') : L('Fullscreen', 'เต็มจอ');
    button.title = label + (touch ? '' : ' (Alt + Enter)');
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(on));
    button.querySelector('span')!.textContent = label;
    note.hidden = true;
  }
  async function toggle(automatic = false) {
    if (pending || (automatic && (tried || active()))) return;
    tried = pending = true;
    try {
      if (active()) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else doc.webkitExitFullscreen?.();
      } else {
        if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        else throw new Error('Fullscreen unavailable');
        if (touch && active()) {
          const orientation = window.screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
          try { await orientation?.lock?.('landscape'); } catch {}
        }
      }
      sync();
    } catch {
      if (!automatic) {
        note.textContent = /iPhone|iPad|iPod/.test(navigator.userAgent) && !root.requestFullscreen
          ? L('In Safari, tap Share → Add to Home Screen, then open the game from there.', 'ใน Safari แตะแชร์ → เพิ่มไปยังหน้าจอโฮม แล้วเปิดเกมจากไอคอน')
          : L('Fullscreen unavailable here. Try opening the game directly in your browser.', 'เปิดเต็มจอไม่ได้ ลองเปิดเกมโดยตรงในเบราว์เซอร์');
        note.hidden = false;
        clearTimeout(timer);
        timer = window.setTimeout(() => note.hidden = true, 5500);
      }
    } finally { pending = false; }
  }
  button.onclick = () => void toggle();
  addEventListener('keydown', e => {
    if (!e.altKey || e.key !== 'Enter' || e.repeat || doc.querySelector('dialog[open]') || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    void toggle();
  });
  doc.addEventListener('fullscreenchange', sync);
  doc.addEventListener('webkitfullscreenchange', sync);
  onLang(sync);
  sync();
  return () => { if (touch) void toggle(true); };
}
