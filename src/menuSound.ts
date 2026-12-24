// The menu is usable before the game audio context starts and while gameplay is paused.
export function menuSound(menu: HTMLElement) {
  const click = new Audio('sfx/menu.mp3');
  const confirm = new Audio('sfx/confirm.mp3');
  click.volume = 0.35;
  confirm.volume = 0.45;
  const play = (clip: HTMLAudioElement) => {
    clip.currentTime = 0;
    void clip.play().catch(() => { /* A missing clip must not block navigation. */ });
  };
  menu.addEventListener('click', event => {
    const button = event.target instanceof Element && event.target.closest('button:enabled');
    if (button) play(button.id === 'go' ? confirm : click);
  }, true);
  menu.addEventListener('change', event => {
    if (event.target instanceof HTMLInputElement && event.target.matches('[type=radio], [type=checkbox], [type=range]')) play(click);
  });
}
