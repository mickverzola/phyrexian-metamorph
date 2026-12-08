import { back, go, type ScreenView } from '../app.ts';
import { secondsLabel } from '../core/format.ts';
import { canShareFile, saveToPhotos, share } from '../save.ts';
import { state } from '../state.ts';
import { backButton, banner, h, header, icon } from './dom.ts';

export function saveScreen(): ScreenView {
  const r = state.result!;
  const errorBox = h('div');
  const fail = () => errorBox.replaceChildren(banner("Couldn't open sharing. Try Save to Photos instead."));

  const video = h('video', { class: 'result', attrs: { autoplay: true, loop: true, muted: true, playsinline: true, 'aria-label': 'Your finished loop' } });
  video.muted = true;
  video.src = r.url;

  const saveBtn = h('button', { class: 'btn-primary', attrs: { type: 'button' } }, icon('download', 19, '#06201A', { width: 2.2 }), h('span', { text: 'Save to Photos' }));
  saveBtn.addEventListener('click', () => {
    errorBox.replaceChildren();
    saveToPhotos(r.blob, r.url, r.name).catch(fail);
  });

  const again = h('button', { class: 'btn', attrs: { type: 'button' }, on: { click: () => { state.query = ''; go('search'); } } },
    icon('plus', 17), h('span', { text: 'Take an extra turn' }));
  const row = h('div', { class: 'btn-row below' });
  if (canShareFile(r.blob, r.name)) {
    row.append(h('button', { class: 'btn', attrs: { type: 'button' }, on: { click: () => { errorBox.replaceChildren(); share(r.blob, r.name).catch(fail); } } },
      icon('share', 17), 'Share'));
  } else {
    row.style.gridTemplateColumns = '1fr';
  }
  row.append(again);

  const el = h('div', { class: 'app' },
    header(4, backButton('Edit', () => back('video'))),
    h('h1', { class: 'title small', text: 'Move to end step?' }),
    h('div', { class: 'stage-wrap' },
      h('div', { class: 'stage' }, video,
        h('div', { class: 'badge' }, icon('loop', 13, '#06201A', { width: 2.4 }), `Looping · ${secondsLabel(r.seconds)}`))),
    errorBox,
    h('div', { class: 'spacer' }),
    saveBtn,
    row,
  );

  return {
    el,
    shown: () => void video.play().catch(() => undefined),
    leave: () => video.pause(),
  };
}
