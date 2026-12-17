import {
  CLASS_WINDOW, FLIP_2003_WINDOW, FLIP_2015_WINDOW, MODERN_2003_WINDOW, MODERN_WINDOW, RETRO_WINDOW, SAGA_WINDOW,
  type Edges,
} from './frame.ts';

export interface ScryfallCard {
  id: string;
  name: string;
  set: string;
  set_name: string;
  collector_number: string;
  released_at?: string;
  digital?: boolean;
  prints_search_uri?: string;
  frame: string;
  layout: string;
  full_art?: boolean;
  border_color?: string;
  frame_effects?: string[];
  type_line?: string;
  image_uris?: ImageUris;
  card_faces?: { name?: string; type_line?: string; image_uris?: ImageUris }[];
}

export interface ImageUris {
  small?: string;
  normal?: string;
  large?: string;
  png?: string;
}

const OK_FRAMES = new Set(['1993', '1997', '2003', '2015']);

const OK_EFFECTS = new Set([
  'legendary', 'enchantment', 'snow', 'nyxtouched', 'miracle', 'tombstone',
  'colorshifted', 'companion', 'lesson', 'spree', 'etched', 'inverted',
  'sunmoondfc', 'compasslanddfc', 'originpwdfc', 'mooneldrazidfc', 'waxingandwaningmoondfc',
  'fandfc', 'convertdfc', 'upsidedowndfc',
]);

const OK_LAYOUTS = new Set([
  'normal', 'transform', 'modal_dfc', 'adventure',
  'leveler', 'mutate', 'prototype',
  'saga', 'class', 'case', 'flip',
]);

const OTHER_LAYOUT_TYPES = /\b(Planeswalker|Battle)\b/;

function frontType(card: ScryfallCard): string {
  return card.card_faces?.[0]?.type_line ?? card.type_line ?? '';
}

export function cardWindow(card?: ScryfallCard | null): Edges {
  if (!card) return MODERN_WINDOW;
  const type = frontType(card);
  if (card.layout === 'saga' || /\bSaga\b/.test(type)) return SAGA_WINDOW;
  if (card.layout === 'class' || card.layout === 'case' || /\b(Class|Case)\b/.test(type)) return CLASS_WINDOW;
  if (card.layout === 'flip') return card.frame === '2003' ? FLIP_2003_WINDOW : FLIP_2015_WINDOW;
  if (card.frame === '2003') return MODERN_2003_WINDOW;
  if (card.frame === '1997' || card.frame === '1993') return RETRO_WINDOW;
  return MODERN_WINDOW;
}

export function fitProblems(card: ScryfallCard): string[] {
  const why: string[] = [];
  const type = frontType(card);
  const isVertical = card.layout === 'saga' || card.layout === 'class' || card.layout === 'case'
    || /\b(Saga|Class|Case)\b/.test(type);
  const isFlip = card.layout === 'flip';

  if (isVertical) {
    if (card.frame !== '2015') why.push(`it uses the ${card.frame} frame`);
  } else if (isFlip) {
    if (card.frame !== '2003' && card.frame !== '2015') why.push(`it uses the ${card.frame} frame`);
  } else if (!OK_FRAMES.has(card.frame)) {
    why.push(`it uses the ${card.frame} frame`);
  }

  if (!OK_LAYOUTS.has(card.layout)) {
    const kind = card.layout.replace(/_/g, ' ');
    why.push(`it's ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} card`);
  }
  if (card.full_art) why.push("it's full-art");
  if (card.border_color === 'borderless') why.push("it's borderless");
  const fx = (card.frame_effects ?? []).filter((e) => !OK_EFFECTS.has(e));
  if (fx.length) why.push(`it has a special frame (${fx.join(', ')})`);
  const other = card.layout === 'battle' ? null : OTHER_LAYOUT_TYPES.exec(type);
  if (other) why.push(`${other[1]!.toLowerCase()}s use a different layout`);
  return why;
}

export const fits = (card: ScryfallCard): boolean => fitProblems(card).length === 0;

export function frontImages(card: ScryfallCard): ImageUris | undefined {
  return card.image_uris ?? card.card_faces?.[0]?.image_uris;
}

export function sortPrintings(cards: ScryfallCard[]): ScryfallCard[] {
  const withImages = cards.filter((c) => frontImages(c)?.png);
  return [...withImages.filter(fits), ...withImages.filter((c) => !fits(c))];
}
