import { allowedScreen, type Screen } from './nav.ts';
import { state } from './state.ts';
import { searchScreen } from './ui/search.ts';
import { printingScreen } from './ui/printing.ts';
import { videoScreen } from './ui/video.ts';
import { progressScreen } from './ui/progress.ts';
import { saveScreen } from './ui/save.ts';

let root: HTMLElement;
let leave: (() => void) | null = null;

export interface ScreenView {
  el: HTMLElement;
  shown?: () => void;
  leave?: () => void;
}

const screens: Record<Screen, () => ScreenView> = {
  search: searchScreen,
  printing: printingScreen,
  video: videoScreen,
  progress: progressScreen,
  save: saveScreen,
};

const allowed = (s: Screen): Screen => allowedScreen(s, {
  printings: state.printings.length > 0, scan: !!state.scan, clip: !!state.clip, result: !!state.result,
});

function show(s: Screen): void {
  leave?.();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  state.screen = s;
  const view = screens[s]();
  leave = view.leave ?? null;
  root.replaceChildren(view.el);
  window.scrollTo(0, 0);
  view.shown?.();
}

export function go(s: Screen, how: 'push' | 'replace' = 'push'): void {
  if (how === 'push') history.pushState({ screen: s }, '');
  else history.replaceState({ screen: s }, '');
  show(s);
}

export function back(fallback: Screen): void {
  if (history.state?.screen && history.length > 1) history.back();
  else go(fallback, 'replace');
}

export function redraw(): void {
  show(state.screen);
}

export function start(el: HTMLElement): void {
  root = el;
  window.addEventListener('popstate', (e) => {
    const wanted = (e.state?.screen as Screen | undefined) ?? 'search';
    const s = allowed(wanted);
    if (s !== wanted) history.replaceState({ screen: s }, '');
    show(s);
  });
  history.replaceState({ screen: 'search' }, '');
  show('search');
}
