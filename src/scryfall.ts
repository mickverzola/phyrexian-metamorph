import type { ScryfallCard } from './core/fit.ts';

const API = 'https://api.scryfall.com';
const GAP_MS = 100;
const MAX_PRINTINGS = 300;

export class ScryfallError extends Error {}

let lastRequest = 0;
let queue: Promise<void> = Promise.resolve();

function turn(): Promise<void> {
  const mine = queue.then(async () => {
    const wait = lastRequest + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => window.setTimeout(r, wait));
    lastRequest = Date.now();
  });
  queue = mine.catch(() => undefined);
  return mine;
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  await turn();
  signal?.throwIfAborted();
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ScryfallError("Scryfall isn't answering. Check your connection and try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 404) throw new ScryfallError('No card by that name.');
    if (res.status === 429) throw new ScryfallError('Scryfall says slow down. Wait a moment and try again.');
    throw new ScryfallError(body?.details ?? `Scryfall had a problem (${res.status}). Try again in a moment.`);
  }
  return body as T;
}

export async function autocomplete(query: string, signal?: AbortSignal): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const r = await get<{ data: string[] }>(`${API}/cards/autocomplete?q=${encodeURIComponent(q)}`, signal);
  return r.data;
}

export async function printings(name: string, signal?: AbortSignal): Promise<ScryfallCard[]> {
  const card = await get<ScryfallCard>(`${API}/cards/named?exact=${encodeURIComponent(name)}`, signal);
  if (!card.prints_search_uri) return card.digital ? [] : [card];
  const url = new URL(card.prints_search_uri);
  url.searchParams.set('order', 'released');
  url.searchParams.set('dir', 'desc');
  let page = await get<{ data: ScryfallCard[]; has_more: boolean; next_page?: string }>(url.toString(), signal);
  const all = [...page.data];
  while (page.has_more && page.next_page && all.length < MAX_PRINTINGS) {
    page = await get(page.next_page, signal);
    all.push(...page.data);
  }
  return all.filter((c) => !c.digital);
}
