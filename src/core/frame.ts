export const CARD_W = 745;
export const CARD_H = 1040;

export interface Edges {
  l: number;
  t: number;
  r: number;
  b: number;
}

export const MODERN_WINDOW: Edges = { l: 55, t: 113, r: 689, b: 577 };
export const MODERN_2003_WINDOW: Edges = { l: 62, t: 121, r: 683, b: 577 };
export const RETRO_WINDOW: Edges = { l: 85, t: 102, r: 660, b: 564 };
export const SAGA_WINDOW: Edges = { l: 372, t: 115, r: 689, b: 872 };
export const CLASS_WINDOW: Edges = { l: 56, t: 115, r: 372, b: 872 };
export const FLIP_2003_WINDOW: Edges = { l: 62, t: 325, r: 682, b: 685 };
export const FLIP_2015_WINDOW: Edges = { l: 55, t: 308, r: 689, b: 649 };

export const BLEED = 2;

export type Nudges = Edges;

export const NO_NUDGES: Nudges = { l: 0, t: 0, r: 0, b: 0 };

export const MAX_NUDGE = 20;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clampNudge = (n: number) => Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, Math.round(n) || 0));

export function artWindow(nudges: Nudges = NO_NUDGES, base: Edges = MODERN_WINDOW): Rect {
  const l = base.l - clampNudge(nudges.l);
  const t = base.t - clampNudge(nudges.t);
  const r = base.r + clampNudge(nudges.r);
  const b = base.b + clampNudge(nudges.b);
  return { x: l, y: t, w: r - l, h: b - t };
}

export function outputSize(scale: number): { w: number; h: number } {
  const even = (n: number) => Math.ceil(n / 2) * 2;
  return { w: even(CARD_W * scale), h: even(CARD_H * scale) };
}
