import { artWindow, NO_NUDGES, type Nudges, type Rect } from './core/frame.ts';
import { cardWindow, type ScryfallCard } from './core/fit.ts';
import type { LoopRange } from './core/loop.ts';
import { CENTERED, type Placement } from './core/placement.ts';
import type { Clip } from './render/clip.ts';
import { buildFrame } from './render/compose.ts';
import { LoopPreview } from './render/preview.ts';

import type { Screen } from './nav.ts';
export type { Screen };

export interface Options {
  scale: 1 | 2;
  fps: 24 | 30 | 60;
  fade: number;
  background: string;
  nudges: Nudges;
  showBox: boolean;
}

export interface Result {
  blob: Blob;
  url: string;
  name: string;
  seconds: number;
  width: number;
  height: number;
}

export const state = {
  screen: 'search' as Screen,
  query: '',
  cardName: '',
  printings: [] as ScryfallCard[],
  printingIndex: 0,
  scan: null as HTMLImageElement | null,
  scanCard: null as ScryfallCard | null,
  clip: null as Clip | null,
  videos: null as [HTMLVideoElement, HTMLVideoElement] | null,
  film: null as HTMLCanvasElement[] | null,
  placement: CENTERED as Placement,
  range: { start: 0, end: 0 } as LoopRange,
  options: { scale: 2, fps: 30, fade: 0.5, background: '#000000', nudges: { ...NO_NUDGES }, showBox: false } as Options,
  result: null as Result | null,
  error: '',
};

export const win = (): Rect => artWindow(state.options.nudges, cardWindow(state.scanCard));
export const currentPrinting = (): ScryfallCard | undefined => state.printings[state.printingIndex];

let preview: LoopPreview | null = null;

export function getPreview(): LoopPreview {
  if (!preview) {
    const blank = document.createElement('canvas');
    preview = new LoopPreview({ frame: blank, win: win(), background: state.options.background });
  }
  return preview;
}

export function refreshScene(): void {
  if (!state.scan) return;
  const w = win();
  const p = getPreview();
  p.setScene({ frame: buildFrame(state.scan, w), win: w, background: state.options.background });
  p.overlay = state.options.showBox
    ? (ctx) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.strokeStyle = '#3DD9B3';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x - 1, w.y - 1, w.w + 2, w.h + 2);
      }
    : null;
}

export function optionsSummary(): string {
  const o = state.options;
  return `${o.scale === 2 ? 'HD' : 'Standard'} · ${o.fps} fps · ${o.fade > 0 ? 'smooth loop' : 'hard cut'}`;
}
