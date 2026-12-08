import { go, type ScreenView } from '../app.ts';
import { sortPrintings } from '../core/fit.ts';
import { highlight } from '../core/format.ts';
import { autocomplete, printings, ScryfallError } from '../scryfall.ts';
import { state } from '../state.ts';
import { banner, brand, h, header, icon, spinner } from './dom.ts';

const MAX_SUGGESTIONS = 8;
const DEBOUNCE_MS = 250;

export function searchScreen(): ScreenView {
  let suggestions: string[] = [];
  let suggestionsFor = '';
  let active = -1;
  let timer = 0;
  let inflight: AbortController | null = null;
  let picking: AbortController | null = null;

  const input = h('input', {
    attrs: {
      id: 'card-search', type: 'search', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false',
      enterkeyhint: 'search', placeholder: 'Ragavan, Lightning Bolt…', role: 'combobox',
      'aria-autocomplete': 'list', 'aria-controls': 'card-suggestions', 'aria-expanded': 'false',
    },
  });
  input.value = state.query;
  const list = h('ul', { class: 'suggest', attrs: { id: 'card-suggestions', role: 'listbox', 'aria-label': 'Matching cards' } });
  list.hidden = true;
  const status = h('div', { class: 'status', attrs: { 'aria-live': 'polite' } });
  const errorBox = h('div');
  if (state.error) { errorBox.append(banner(state.error)); state.error = ''; }

  const setStatus = (text: string, busy = false) => {
    status.replaceChildren(...(busy ? [spinner()] : []), text);
  };
  const showError = (msg: string) => errorBox.replaceChildren(banner(msg));

  function renderList(): void {
    list.replaceChildren(...suggestions.map((name, i) => {
      const parts = highlight(name, input.value).map((p) => (p.match ? h('span', { class: 'm', text: p.text }) : p.text));
      const btn = h('button', {
        class: i === active ? 'active' : '',
        attrs: { type: 'button', role: 'option', id: `sugg-${i}`, 'aria-label': name, 'aria-selected': i === active ? 'true' : 'false' },
        on: { click: () => void pick(name) },
      }, h('span', {}, ...parts), i === active ? icon('chevronRight', 18, '#A1A1AA') : null);
      return h('li', {}, btn);
    }));
    list.hidden = suggestions.length === 0;
    input.setAttribute('aria-expanded', String(!list.hidden));
    if (active >= 0) input.setAttribute('aria-activedescendant', `sugg-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }

  async function lookup(q: string): Promise<void> {
    inflight?.abort();
    if (q.trim().length < 2) { suggestions = []; active = -1; renderList(); setStatus(''); return; }
    const ctl = new AbortController();
    inflight = ctl;
    setStatus('Searching…', true);
    try {
      const names = await autocomplete(q, ctl.signal);
      if (ctl.signal.aborted) return;
      suggestions = names.slice(0, MAX_SUGGESTIONS);
      suggestionsFor = q;
      active = suggestions.length ? 0 : -1;
      renderList();
      setStatus(suggestions.length ? '' : 'No cards match that yet.');
      errorBox.replaceChildren();
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setStatus('');
      showError(e instanceof ScryfallError ? e.message : "Couldn't search right now. Try again.");
    }
  }

  async function pick(name: string): Promise<void> {
    if (picking) return;
    const ctl = new AbortController();
    picking = ctl;
    inflight?.abort();
    window.clearTimeout(timer);
    input.value = name;
    state.query = name;
    suggestions = [];
    renderList();
    setStatus('Finding printings…', true);
    input.blur();
    try {
      const cards = sortPrintings(await printings(name, ctl.signal));
      if (ctl.signal.aborted) return;
      if (!cards.length) { setStatus(''); showError('No printing of that card has a scan to use.'); return; }
      state.cardName = cards[0]!.name;
      state.printings = cards;
      state.printingIndex = 0;
      go('printing');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setStatus('');
      showError(e instanceof ScryfallError ? e.message : "Couldn't load that card. Try again.");
    } finally {
      if (picking === ctl) picking = null;
    }
  }

  input.addEventListener('input', () => {
    state.query = input.value;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void lookup(input.value), DEBOUNCE_MS);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && suggestions.length) { active = (active + 1) % suggestions.length; renderList(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && suggestions.length) { active = (active - 1 + suggestions.length) % suggestions.length; renderList(); e.preventDefault(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      void (async () => {
        if (suggestionsFor !== input.value) {
          window.clearTimeout(timer);
          await lookup(input.value);
          active = suggestions.length ? 0 : -1;
        }
        const name = suggestions[Math.max(active, 0)] ?? input.value.trim();
        if (name) void pick(name);
      })();
    } else if (e.key === 'Escape') { suggestions = []; renderList(); }
  });

  const clear = h('button', {
    class: 'clear', attrs: { type: 'button', 'aria-label': 'Clear search' },
    on: { click: () => { input.value = ''; state.query = ''; inflight?.abort(); suggestions = []; renderList(); setStatus(''); input.focus(); } },
  }, icon('close', 18, '#A1A1AA'));

  const el = h('div', { class: 'app' },
    header(1, brand()),
    h('h1', { class: 'title', text: 'Choose target creature' }),
    h('p', { class: 'sub', text: '.. or enchantment or instant or whatever.' }),
    h('label', { class: 'field-label', text: 'Card name', attrs: { for: 'card-search' } }),
    h('div', { class: 'search' }, icon('search', 20, '#A1A1AA'), input, clear),
    list,
    status,
    errorBox,
    h('p', { class: 'hint', text: 'Untap, upkeep, draw your meme.' }),
  );
  el.querySelector('.search > svg')?.classList.add('icon');

  return {
    el,
    shown: () => {
      if (matchMedia('(pointer: fine)').matches) input.focus();
      if (state.query) void lookup(state.query);
    },
    leave: () => { inflight?.abort(); picking?.abort(); window.clearTimeout(timer); },
  };
}
