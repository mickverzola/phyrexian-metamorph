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

const OK_EFFECTS = new Set([
  'legendary', 'enchantment', 'snow', 'nyxtouched', 'miracle', 'tombstone',
  'sunmoondfc', 'compasslanddfc', 'originpwdfc', 'mooneldrazidfc', 'waxingandwaningmoondfc',
  'fandfc', 'convertdfc', 'upsidedowndfc',
]);

const OK_LAYOUTS = new Set(['normal', 'transform', 'modal_dfc', 'adventure']);

const OTHER_LAYOUT_TYPES = /\b(Planeswalker|Saga|Battle|Class|Case)\b/;

export function fitProblems(card: ScryfallCard): string[] {
  const why: string[] = [];
  if (card.frame !== '2015') why.push(`it uses the ${card.frame} frame`);
  if (!OK_LAYOUTS.has(card.layout)) {
    const kind = card.layout.replace(/_/g, ' ');
    why.push(`it's ${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} card`);
  }
  if (card.full_art) why.push("it's full-art");
  if (card.border_color === 'borderless') why.push("it's borderless");
  const fx = (card.frame_effects ?? []).filter((e) => !OK_EFFECTS.has(e));
  if (fx.length) why.push(`it has a special frame (${fx.join(', ')})`);
  const type = card.card_faces?.[0]?.type_line ?? card.type_line ?? '';
  const other = OTHER_LAYOUT_TYPES.exec(type);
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
