export type Platform = 'ios' | 'android' | 'other';

export function platform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

const asFile = (blob: Blob, name: string) => new File([blob], name, { type: 'video/mp4' });

export function canShareFile(blob: Blob, name: string): boolean {
  try {
    return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [asFile(blob, name)] });
  } catch {
    return false;
  }
}

export function download(url: string, name: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
}

export async function share(blob: Blob, name: string): Promise<'shared' | 'cancelled'> {
  try {
    await navigator.share({ files: [asFile(blob, name)] });
    return 'shared';
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelled';
    throw e;
  }
}

export async function saveToPhotos(blob: Blob, url: string, name: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (platform() === 'ios' && canShareFile(blob, name)) return share(blob, name);
  download(url, name);
  return 'downloaded';
}
