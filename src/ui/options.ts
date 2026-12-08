import { MAX_NUDGE, type Nudges } from '../core/frame.ts';
import { refreshScene, state, type Options } from '../state.ts';
import { h } from './dom.ts';

function segmented<T extends string | number>(label: string, choices: [T, string][], get: () => T, set: (v: T) => void): HTMLElement {
  const row = h('div', { class: 'seg', attrs: { role: 'group', 'aria-label': label } });
  const paint = () => row.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(choices[i]![0] === get())));
  for (const [value, text] of choices) {
    row.append(h('button', { text, attrs: { type: 'button' }, on: { click: () => { set(value); paint(); } } }));
  }
  paint();
  return h('div', { class: 'group' }, h('div', { class: 'k', text: label }), row);
}

function nudge(label: string, key: keyof Nudges, onChange: () => void): HTMLElement {
  const value = h('span', { text: String(state.options.nudges[key]) });
  const step = (d: number) => {
    const n = Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, state.options.nudges[key] + d));
    state.options.nudges = { ...state.options.nudges, [key]: n };
    value.textContent = String(n);
    onChange();
  };
  return h('div', { class: 'nudge' },
    h('span', { text: label }),
    h('div', { class: 'ctl' },
      h('button', { text: '−', attrs: { type: 'button', 'aria-label': `${label} edge in` }, on: { click: () => step(-1) } }),
      value,
      h('button', { text: '+', attrs: { type: 'button', 'aria-label': `${label} edge out` }, on: { click: () => step(1) } })));
}

export function openOptions(closed: () => void): void {
  const o = state.options;
  const set = <K extends keyof Options>(k: K) => (v: Options[K]) => { state.options = { ...state.options, [k]: v }; };

  const boxToggle = h('input', { attrs: { type: 'checkbox', id: 'opt-box' } });
  boxToggle.checked = o.showBox;
  boxToggle.addEventListener('change', () => { state.options = { ...state.options, showBox: boxToggle.checked }; refreshScene(); });

  const dialog = h('dialog', { class: 'sheet', attrs: { 'aria-labelledby': 'opt-title' } },
    h('h2', { text: 'Options', attrs: { id: 'opt-title' } }),
    segmented('Quality', [[2, 'HD 1490 × 2080'], [1, 'Standard 746 × 1040']], () => state.options.scale, set('scale')),
    segmented('Frame rate', [[24, '24 fps'], [30, '30 fps'], [60, '60 fps']], () => state.options.fps, set('fps')),
    segmented('Smooth loop (crossfade)', [[0, 'Off'], [0.5, '0.5 s'], [1, '1 s']], () => state.options.fade, set('fade')),
    segmented('Corners', [['#000000', 'Black'], ['#FFFFFF', 'White']], () => state.options.background,
      (v) => { set('background')(v); refreshScene(); }),
    h('div', { class: 'group' },
      h('div', { class: 'k', text: 'Art box' }),
      h('label', { class: 'toggle', attrs: { for: 'opt-box' } }, 'Show the art box outline', boxToggle),
      h('div', { class: 'nudges' },
        nudge('Left', 'l', refreshScene), nudge('Top', 't', refreshScene),
        nudge('Right', 'r', refreshScene), nudge('Bottom', 'b', refreshScene))),
    h('button', { class: 'btn-primary done', text: 'Done', attrs: { type: 'button' }, on: { click: () => dialog.close() } }),
  );
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { dialog.remove(); closed(); });
  document.body.append(dialog);
  dialog.showModal();
}
