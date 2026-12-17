import { go, type ScreenView } from '../app.ts';
import { fitProblems, frontImages } from '../core/fit.ts';
import { loadImage } from '../render/compose.ts';
import { currentPrinting, refreshScene, state, win } from '../state.ts';
import { NO_NUDGES } from '../core/frame.ts';
import { clampPlacement } from '../core/placement.ts';
import { banner, brand, h, header, icon, spinner, warnIcon } from './dom.ts';

export function printingScreen(): ScreenView {
  const big = h('img', { attrs: { alt: '' } });
  const where = h('div', { class: 'v' });
  const warn = h('p', { class: 'warnline' });
  const errorBox = h('div');
  const thumbs = h('div', { class: 'thumbs', attrs: { role: 'group', 'aria-label': 'Printings' } });

  function select(i: number): void {
    state.printingIndex = i;
    const c = currentPrinting()!;
    const img = frontImages(c);
    big.src = img?.normal ?? img?.large ?? img?.png ?? '';
    big.alt = `${c.name}, ${c.set_name} printing`;
    where.textContent = `${c.set_name} · #${c.collector_number}`;
    const problems = fitProblems(c);
    warn.textContent = problems.length ? `Probably won't line up: ${problems.join('; ')}.` : '';
    warn.hidden = !problems.length;
    thumbs.querySelectorAll('button').forEach((b, j) => {
      b.classList.toggle('sel', j === i);
      b.setAttribute('aria-pressed', String(j === i));
    });
  }

  state.printings.forEach((c, i) => {
    const img = frontImages(c);
    const bad = fitProblems(c).length > 0;
    thumbs.append(h('button', {
      class: `thumb${bad ? ' bad' : ''}`,
      attrs: { type: 'button', 'aria-label': `${c.set_name}, number ${c.collector_number}${bad ? ": probably won't fit" : ''}`, 'aria-pressed': 'false' },
      on: { click: () => select(i) },
    },
    h('img', { attrs: { src: img?.small ?? img?.normal ?? '', alt: '', loading: i > 6 ? 'lazy' : 'eager' } }),
    bad ? h('span', { class: 'warn' }, warnIcon()) : null));
  });

  const next = h('button', { class: 'btn-primary', attrs: { type: 'button' } });
  const setNext = (busy: boolean) => {
    next.disabled = busy;
    thumbs.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
    next.replaceChildren(...(busy ? [spinner(), 'Loading card…'] : [h('span', { text: 'Choose target whatever' }), icon('arrowRight', 18, '#06201A', { width: 2.2 })]));
  };
  setNext(false);
  next.addEventListener('click', async () => {
    const c = currentPrinting();
    const png = c && frontImages(c)?.png;
    if (!c || !png) return;
    if (state.scanCard?.id !== c.id) {
      setNext(true);
      try {
        const scan = await loadImage(png);
        if (!el.isConnected || currentPrinting()?.id !== c.id) return;
        state.scan = scan;
        state.scanCard = c;
        state.options = { ...state.options, nudges: { ...NO_NUDGES } };
        if (state.clip) state.placement = clampPlacement(state.placement, state.clip.size, win());
      } catch {
        setNext(false);
        errorBox.replaceChildren(banner("Couldn't load that card's scan from Scryfall. Check your connection and try again."));
        return;
      }
    }
    if (!el.isConnected) return;
    refreshScene();
    go('video');
  });

  const backToSearch = (clearIt: boolean) => { state.query = clearIt ? '' : state.cardName; go('search'); };
  const nameBox = h('input', { attrs: { id: 'card-name', type: 'search', readonly: true, 'aria-label': 'Card name, tap to search again' }, on: { click: () => backToSearch(false) } });
  nameBox.value = state.cardName;

  const el = h('div', { class: 'app' },
    header(1, brand()),
    h('div', { class: 'search compact' },
      icon('search', 20, '#A1A1AA'),
      nameBox,
      h('button', { class: 'clear', attrs: { type: 'button', 'aria-label': 'Search for another card' }, on: { click: () => backToSearch(true) } }, icon('close', 18, '#A1A1AA'))),
    h('div', { class: 'card-big' }, big),
    h('div', { class: 'row-between' }, h('div', { class: 'k', text: 'Printing' }), where),
    thumbs,
    warn,
    h('p', { class: 'note', text: 'Some are invalid targets. For now...' }),
    errorBox,
    h('div', { class: 'spacer' }),
    next,
  );
  el.querySelector('.search > svg')?.classList.add('icon');
  select(state.printingIndex);

  return {
    el,
    shown: () => thumbs.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
  };
}
