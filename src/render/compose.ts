import { BLEED, CARD_H, CARD_W, type Rect } from '../core/frame.ts';
import { drawRect, type Placement, type Size } from '../core/placement.ts';

export function buildFrame(scan: CanvasImageSource, win: Rect): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(scan, 0, 0, CARD_W, CARD_H);
  ctx.clearRect(win.x, win.y, win.w, win.h);
  return c;
}

export interface Layer {
  src: CanvasImageSource;
  alpha: number;
}

export interface ComposeArgs {
  scale: number;
  background: string;
  frame: HTMLCanvasElement;
  win: Rect;
  clip: Size;
  placement: Placement;
  layers: Layer[];
}

export function compose(ctx: CanvasRenderingContext2D, a: ComposeArgs): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = a.background;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(a.scale, 0, 0, a.scale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const r = drawRect(a.placement, a.clip, a.win);
  ctx.save();
  ctx.beginPath();
  ctx.rect(a.win.x - BLEED, a.win.y - BLEED, a.win.w + 2 * BLEED, a.win.h + 2 * BLEED);
  ctx.clip();
  for (const layer of a.layers) {
    if (layer.alpha <= 0) continue;
    ctx.globalAlpha = Math.min(1, layer.alpha);
    ctx.drawImage(layer.src, r.x, r.y, r.w, r.h);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.drawImage(a.frame, 0, 0);
  const extra = ctx.canvas.width / a.scale - CARD_W;
  if (extra > 0) ctx.drawImage(a.frame, CARD_W - 1, 0, 1, CARD_H, CARD_W, 0, extra, CARD_H);
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.src = url;
  return img.decode().then(() => img);
}
