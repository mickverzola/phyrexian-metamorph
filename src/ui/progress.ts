import { back, go, type ScreenView } from '../app.ts';
import { outputSize } from '../core/frame.ts';
import { secondsLabel, slug, timeLeft } from '../core/format.ts';
import { loopLength } from '../core/loop.ts';
import { ExportError, exportLoop } from '../render/export.ts';
import { buildFrame } from '../render/compose.ts';
import { getPreview, state, win } from '../state.ts';
import { brand, h, header } from './dom.ts';
import { stopFilmstrip } from './video.ts';

export function progressScreen(): ScreenView {
  const o = state.options;
  const clip = state.clip!;
  const { w, h: height } = outputSize(o.scale);

  const still = document.createElement('canvas');
  still.width = getPreview().canvas.width;
  still.height = getPreview().canvas.height;
  still.getContext('2d')!.drawImage(getPreview().canvas, 0, 0);

  const pctEl = h('div', { class: 'pct', text: '0%' });
  const fill = h('div');
  const pbar = h('div', { class: 'pbar', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': 'Loop progress' } }, fill);
  const eta = h('div', { class: 'eta', text: timeLeft(null) });

  const ctl = new AbortController();
  let wake: WakeLockSentinel | null = null;
  let finished = false;

  const cancel = h('button', { class: 'btn tall', text: 'Cancel', attrs: { type: 'button' }, on: { click: () => { ctl.abort(); back('video'); } } });

  const el = h('div', { class: 'app' },
    header(3, brand()),
    h('h1', { class: 'title small', text: 'Combat math between 1/1s' }),
    h('div', { class: 'stage-wrap' },
      h('div', { class: 'stage dim' }, still,
        h('div', { class: 'progress-over', attrs: { 'aria-live': 'polite' } }, pctEl, pbar, eta,
          h('div', { class: 'priority', text: 'Holding priority...' })))),
    h('div', { class: 'chips' },
      h('div', { class: 'chip', text: `${secondsLabel(loopLength(state.range, o.fade))} loop` }),
      h('div', { class: 'chip', text: `${o.scale === 2 ? 'HD' : 'Standard'} ${w} × ${height}` }),
      h('div', { class: 'chip', text: `${o.fps} fps` })),
    h('p', { class: 'note center', text: 'You no render on my host. You render on your device.' }),
    h('div', { class: 'spacer' }),
    cancel,
  );

  async function run(): Promise<void> {
    stopFilmstrip();
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
    try {
      const winRect = win();
      const result = await exportLoop({
        file: clip.file, clip: clip.size, range: state.range, fade: o.fade, fps: o.fps, scale: o.scale,
        background: o.background, frame: buildFrame(state.scan!, winRect), win: winRect, placement: state.placement,
        signal: ctl.signal,
        onProgress: (f, left) => {
          const p = Math.floor(f * 100);
          pctEl.textContent = `${p}%`;
          fill.style.width = `${f * 100}%`;
          pbar.setAttribute('aria-valuenow', String(p));
          eta.textContent = timeLeft(left);
        },
      });
      if (ctl.signal.aborted) return;
      finished = true;
      if (state.result) URL.revokeObjectURL(state.result.url);
      state.result = {
        blob: result.blob, url: URL.createObjectURL(result.blob), name: `${slug(state.cardName)}-loop.mp4`,
        seconds: result.seconds, width: result.width, height: result.height,
      };
      if (state.screen === 'progress') go('save', 'replace');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      state.error = e instanceof ExportError ? e.message : "Making the loop failed. Try Standard quality in Options, or a shorter loop.";
      if (state.screen === 'progress') back('video');
    } finally {
      await wake?.release().catch(() => undefined);
    }
  }

  return {
    el,
    shown: () => void run(),
    leave: () => {
      if (!finished) ctl.abort();
      void wake?.release().catch(() => undefined);
    },
  };
}
