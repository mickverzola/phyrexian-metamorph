import { back, go, redraw, type ScreenView } from '../app.ts';
import { CARD_H, CARD_W } from '../core/frame.ts';
import { clampLoop, defaultLoop, loopLength, type LoopRange } from '../core/loop.ts';
import { clock, secondsLabel } from '../core/format.ts';
import { CENTERED, clampPlacement, drag, pinch, zoomAt } from '../core/placement.ts';
import { ClipError, filmstrip, openClip, releaseVideo, videoFor } from '../render/clip.ts';
import { getPreview, optionsSummary, state, win } from '../state.ts';
import { backButton, banner, h, header, icon, spinner } from './dom.ts';
import { openOptions } from './options.ts';

const FILM_FRAMES = 8;
const FILM_WIDTH = 96;

let currentFilm: HTMLElement | null = null;
let latestPick = 0;
let opening = false;
let filmAbort: AbortController | null = null;

export function stopFilmstrip(): void {
  filmAbort?.abort();
  filmAbort = null;
}

function fillFilm(target: HTMLElement): void {
  target.replaceChildren(...(state.film ?? []).map((c) => {
    const copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    copy.getContext('2d')!.drawImage(c, 0, 0);
    return copy;
  }));
}

export function videoScreen(): ScreenView {
  const preview = getPreview();
  const w = win();
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  const winBox = { left: pct(w.x, CARD_W), top: pct(w.y, CARD_H), width: pct(w.w, CARD_W), height: pct(w.h, CARD_H) };
  const clip = state.clip;
  const touch = matchMedia('(pointer: coarse)').matches;

  const errorBox = h('div');
  if (state.error) { errorBox.append(banner(state.error)); state.error = ''; }

  const fileInput = h('input', { class: 'sr-only', attrs: { type: 'file', accept: 'video/*', tabindex: '-1', 'aria-hidden': 'true' } });
  const chooseVideo = () => { if (!opening) fileInput.click(); };
  const busy = h('div', { class: 'overlay-win', style: { ...winBox, alignItems: 'center', paddingBottom: '0' } });
  busy.hidden = true;
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file || opening) return;
    const pick = ++latestPick;
    opening = true;
    setPickers(false);
    errorBox.replaceChildren();
    busy.replaceChildren(h('div', { class: 'chip-hint' }, spinner(), 'Opening clip…'));
    busy.hidden = false;
    let opened: Awaited<ReturnType<typeof openClip>> | null = null;
    try {
      opened = await openClip(file);
      const videos = await Promise.all([videoFor(opened.url), videoFor(opened.url)]) as [HTMLVideoElement, HTMLVideoElement];
      if (pick !== latestPick) { videos.forEach(releaseVideo); URL.revokeObjectURL(opened.url); return; }
      stopFilmstrip();
      state.videos?.forEach(releaseVideo);
      if (state.clip) URL.revokeObjectURL(state.clip.url);
      state.clip = opened;
      state.videos = videos;
      state.range = defaultLoop(opened.duration);
      state.placement = CENTERED;
      state.film = null;
      preview.setClip(videos, opened.size);
      opening = false;
      if (state.screen === 'video') redraw();
      const ctl = new AbortController();
      filmAbort = ctl;
      const film = await filmstrip(opened.file, FILM_FRAMES, FILM_WIDTH, ctl.signal).catch(() => null);
      if (film?.length && !ctl.signal.aborted && state.clip === opened) {
        state.film = film;
        if (currentFilm?.isConnected) fillFilm(currentFilm);
      }
    } catch (e) {
      if (opened && state.clip !== opened) URL.revokeObjectURL(opened.url);
      busy.hidden = true;
      setPickers(true);
      errorBox.replaceChildren(banner(e instanceof ClipError ? e.message : "Couldn't open that video. Try another clip."));
    } finally {
      if (pick === latestPick) opening = false;
    }
  });

  function setPickers(enabled: boolean): void {
    stage.parentElement?.parentElement?.querySelectorAll<HTMLButtonElement>('[data-picker]').forEach((b) => { b.disabled = !enabled; });
    go3.disabled = !enabled || !state.clip;
  }

  const canvas = preview.canvas;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', clip ? 'Your clip in the card. Pinch or scroll to zoom, drag to move.' : 'The card, waiting for a video');
  const hint = h('div', { class: 'chip-hint' }, icon('hand', 14), touch ? 'Pinch to zoom · drag to move' : 'Drag to move · scroll to zoom');
  const stageChildren: Node[] = [canvas];
  if (clip) {
    stageChildren.push(h('div', { class: 'overlay-win', style: winBox }, hint));
  } else {
    stageChildren.push(h('button', { class: 'pick-video', style: winBox, attrs: { type: 'button', 'data-picker': true }, on: { click: chooseVideo } },
      icon('video', 28, '#C9D6DE'), 'Choose a video'));
  }
  stageChildren.push(busy);
  const stage = h('div', { class: 'stage' }, ...stageChildren);

  const pointers = new Map<number, { x: number; y: number }>();
  const toCard = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect();
    const k = CARD_W / r.width;
    return { x: (x - r.left) * k, y: (y - r.top) * k };
  };
  const apply = (p: typeof state.placement) => { state.placement = p; preview.setPlacement(p); };
  const hideHint = () => hint.classList.add('gone');
  const onDown = (e: PointerEvent) => {
    if (!state.clip) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {  }
    pointers.set(e.pointerId, toCard(e.clientX, e.clientY));
    hideHint();
  };
  const onMove = (e: PointerEvent) => {
    const c = state.clip;
    if (!c || !pointers.has(e.pointerId)) return;
    const before = [...pointers.values()];
    pointers.set(e.pointerId, toCard(e.clientX, e.clientY));
    const after = [...pointers.values()];
    if (after.length === 1) {
      apply(drag(state.placement, after[0]!.x - before[0]!.x, after[0]!.y - before[0]!.y, c.size, w));
    } else if (after.length >= 2) {
      const span = (pts: { x: number; y: number }[]) => ({
        x: (pts[0]!.x + pts[1]!.x) / 2, y: (pts[0]!.y + pts[1]!.y) / 2,
        dist: Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y),
      });
      apply(pinch(state.placement, span(before), span(after), c.size, w));
    }
  };
  const onUp = (e: PointerEvent) => { pointers.delete(e.pointerId); };
  canvas.onpointerdown = onDown;
  canvas.onpointermove = onMove;
  canvas.onpointerup = onUp;
  canvas.onpointercancel = onUp;
  canvas.onwheel = (e: WheelEvent) => {
    if (!state.clip) return;
    e.preventDefault();
    hideHint();
    const a = toCard(e.clientX, e.clientY);
    apply(zoomAt(state.placement, Math.exp(-e.deltaY * 0.0015), a.x, a.y, state.clip.size, w));
  };

  const reset = h('button', { class: 'btn', attrs: { type: 'button', disabled: !clip }, on: { click: () => apply(CENTERED) } },
    icon('reset', 17), 'Reset position');
  const change = h('button', { class: 'btn', attrs: { type: 'button', 'data-picker': true }, on: { click: chooseVideo } },
    icon('video', 17), clip ? 'Change video' : 'Choose video');

  const loopLabel = h('div', { class: 'v' });
  const film = h('div', { class: 'film' });
  currentFilm = film;
  fillFilm(film);
  const dimL = h('div', { class: 'dim', style: { left: '0' } });
  const dimR = h('div', { class: 'dim', style: { right: '0' } });
  const sel = h('div', { class: 'sel' });
  const handleStart = h('button', { class: 'handle start', attrs: { type: 'button', disabled: !clip } });
  const handleEnd = h('button', { class: 'handle end', attrs: { type: 'button', disabled: !clip } });
  const bar = h('div', { class: 'loopbar', attrs: { role: 'group', 'aria-label': 'Part of the clip to loop' } }, film, dimL, dimR, sel, handleStart, handleEnd);

  const layoutBar = () => {
    if (!clip) { loopLabel.textContent = '—'; dimL.style.width = '0'; dimR.style.width = '0'; sel.hidden = true; handleStart.hidden = true; handleEnd.hidden = true; return; }
    const d = clip.duration;
    const { start, end } = state.range;
    const l = (start / d) * 100;
    const r = (end / d) * 100;
    dimL.style.width = `${l}%`;
    dimR.style.width = `${100 - r}%`;
    sel.style.left = `${l}%`;
    sel.style.width = `${r - l}%`;
    handleStart.style.left = `calc(${l}% - 16px)`;
    handleEnd.style.left = `calc(${r}% - 28px)`;
    handleStart.setAttribute('aria-label', `Loop start, ${clock(start)}`);
    handleEnd.setAttribute('aria-label', `Loop end, ${clock(end)}`);
    loopLabel.textContent = `${clock(start)} – ${clock(end)} · ${secondsLabel(loopLength(state.range, state.options.fade))} loop`;
  };
  const setRange = (r: LoopRange) => {
    state.range = r;
    preview.setLoop(r, state.options.fade);
    layoutBar();
  };
  let dragging: 'start' | 'end' | null = null;
  const timeAt = (clientX: number) => {
    const rect = bar.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * (clip?.duration ?? 0);
  };
  bar.addEventListener('pointerdown', (e) => {
    if (!clip) return;
    const t = timeAt(e.clientX);
    const { start, end } = state.range;
    dragging = t <= start ? 'start' : t >= end ? 'end' : t - start <= end - t ? 'start' : 'end';
    try { bar.setPointerCapture(e.pointerId); } catch {  }
    e.preventDefault();
  });
  bar.addEventListener('pointermove', (e) => {
    if (!clip || !dragging) return;
    const which = dragging;
    const r = clampLoop({ ...state.range, [which]: timeAt(e.clientX) }, clip.duration, which);
    state.range = r;
    layoutBar();
    preview.scrub(r[which]);
  });
  const endDrag = () => { if (dragging) { dragging = null; setRange(state.range); } };
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', endDrag);
  for (const [handle, which] of [[handleStart, 'start'], [handleEnd, 'end']] as const) {
    handle.addEventListener('keydown', (e) => {
      if (!clip || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const step = (e.shiftKey ? 1 : 0.1) * (e.key === 'ArrowLeft' ? -1 : 1);
      setRange(clampLoop({ ...state.range, [which]: state.range[which] + step }, clip.duration, which));
      e.preventDefault();
    });
  }
  layoutBar();

  const go3 = h('button', { class: 'btn-primary', attrs: { type: 'button', disabled: !clip }, on: { click: () => go('progress') } },
    h('span', { text: 'Begin Combat' }), icon('loop', 18, '#06201A', { width: 2.2 }));
  const summary = h('span', { text: optionsSummary() });

  const el = h('div', { class: 'app' },
    header(2, backButton('Card', () => back('printing'))),
    h('h1', { class: 'title small', text: 'Move to combat?' }),
    h('div', { class: 'stage-wrap' }, stage),
    h('div', { class: 'btn-row' }, change, reset),
    h('div', { class: 'loop-head' }, h('div', { class: 'k', text: 'Loop' }), loopLabel),
    bar,
    errorBox,
    fileInput,
    h('div', { class: 'spacer' }),
    go3,
    h('div', { class: 'options-line' }, summary,
      h('button', { class: 'linklike', text: 'Options', attrs: { type: 'button' }, on: { click: () => openOptions(() => {
        if (state.clip) state.placement = clampPlacement(state.placement, state.clip.size, win());
        redraw();
      }) } })),
  );

  return {
    el,
    shown: () => {
      preview.setPlacement(state.placement);
      preview.setLoop(state.range, state.options.fade);
      preview.start();
    },
    leave: () => {
      preview.stop();
      if (dragging) { dragging = null; state.range = clampLoop(state.range, clip?.duration ?? 0); }
      currentFilm = null;
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = canvas.onpointercancel = null;
      canvas.onwheel = null;
    },
  };
}
