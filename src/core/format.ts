export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds + 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function secondsLabel(seconds: number): string {
  return `${Math.max(0, seconds).toFixed(1)} s`;
}

export function slug(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'card';
}

export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return [{ text, match: false }];
  const parts = [
    { text: text.slice(0, i), match: false },
    { text: text.slice(i, i + q.length), match: true },
    { text: text.slice(i + q.length), match: false },
  ];
  return parts.filter((p) => p.text.length > 0);
}

export function timeLeft(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'Estimating time…';
  const s = Math.max(1, Math.round(seconds));
  if (s < 60) return `About ${s} second${s === 1 ? '' : 's'} left`;
  const m = Math.round(s / 60);
  return `About ${m} minute${m === 1 ? '' : 's'} left`;
}
