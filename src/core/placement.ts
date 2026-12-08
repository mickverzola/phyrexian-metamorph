import type { Rect } from './frame.ts';

export interface Placement {

  zoom: number;

  offX: number;
  offY: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const CENTERED: Placement = { zoom: 1, offX: 0, offY: 0 };

export interface Size {
  w: number;
  h: number;
}

export function drawnSize(clip: Size, win: Rect, zoom: number): Size {
  const cover = Math.max(win.w / clip.w, win.h / clip.h);
  return { w: clip.w * cover * zoom, h: clip.h * cover * zoom };
}

export function clampPlacement(p: Placement, clip: Size, win: Rect): Placement {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, p.zoom));
  const d = drawnSize(clip, win, zoom);
  const maxX = Math.max(0, (d.w - win.w) / 2);
  const maxY = Math.max(0, (d.h - win.h) / 2);
  return {
    zoom,
    offX: Math.min(maxX, Math.max(-maxX, p.offX)),
    offY: Math.min(maxY, Math.max(-maxY, p.offY)),
  };
}

export function drawRect(p: Placement, clip: Size, win: Rect): Rect {
  const d = drawnSize(clip, win, p.zoom);
  const cx = win.x + win.w / 2 + p.offX;
  const cy = win.y + win.h / 2 + p.offY;
  return { x: cx - d.w / 2, y: cy - d.h / 2, w: d.w, h: d.h };
}

export function drag(p: Placement, dx: number, dy: number, clip: Size, win: Rect): Placement {
  return clampPlacement({ ...p, offX: p.offX + dx, offY: p.offY + dy }, clip, win);
}

export function zoomAt(p: Placement, factor: number, anchorX: number, anchorY: number, clip: Size, win: Rect): Placement {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, p.zoom * factor));
  const f = zoom / p.zoom;
  const wcx = win.x + win.w / 2;
  const wcy = win.y + win.h / 2;
  const cx = wcx + p.offX;
  const cy = wcy + p.offY;

  const ncx = anchorX - (anchorX - cx) * f;
  const ncy = anchorY - (anchorY - cy) * f;
  return clampPlacement({ zoom, offX: ncx - wcx, offY: ncy - wcy }, clip, win);
}

export function pinch(
  p: Placement,
  prev: { x: number; y: number; dist: number },
  next: { x: number; y: number; dist: number },
  clip: Size,
  win: Rect,
): Placement {
  if (prev.dist <= 0 || next.dist <= 0) return p;

  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, p.zoom * (next.dist / prev.dist)));
  const f = zoom / p.zoom;
  const wcx = win.x + win.w / 2;
  const wcy = win.y + win.h / 2;
  const ncx = prev.x - (prev.x - (wcx + p.offX)) * f + (next.x - prev.x);
  const ncy = prev.y - (prev.y - (wcy + p.offY)) * f + (next.y - prev.y);
  return clampPlacement({ zoom, offX: ncx - wcx, offY: ncy - wcy }, clip, win);
}
