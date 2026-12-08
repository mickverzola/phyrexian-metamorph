export const CARD_W = 745;
export const CARD_H = 1040;

export const MODERN_WINDOW = { l: 55, t: 113, r: 689, b: 577 } as const;

export const BLEED = 2;

export interface Nudges {
  l: number;
  t: number;
  r: number;
  b: number;
}

export const NO_NUDGES: Nudges = { l: 0, t: 0, r: 0, b: 0 };

export const MAX_NUDGE = 20;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clampNudge = (n: number) => Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, Math.round(n) || 0));

export function artWindow(nudges: Nudges = NO_NUDGES): Rect {
  const l = MODERN_WINDOW.l - clampNudge(nudges.l);
  const t = MODERN_WINDOW.t - clampNudge(nudges.t);
  const r = MODERN_WINDOW.r + clampNudge(nudges.r);
  const b = MODERN_WINDOW.b + clampNudge(nudges.b);
  return { x: l, y: t, w: r - l, h: b - t };
}

export function outputSize(scale: number): { w: number; h: number } {
  const even = (n: number) => Math.ceil(n / 2) * 2;
  return { w: even(CARD_W * scale), h: even(CARD_H * scale) };
}
