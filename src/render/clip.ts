import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';
import type { Size } from '../core/placement.ts';

export class ClipError extends Error {}

export interface Clip {
  file: File;

  url: string;
  duration: number;

  size: Size;
}

const OPEN_TIMEOUT_MS = 15_000;

export function releaseVideo(v: HTMLVideoElement): void {
  v.pause();
  v.removeAttribute('src');
  v.load();
}

export function videoFor(url: string): Promise<HTMLVideoElement> {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      releaseVideo(v);
      reject(new ClipError("That clip is taking too long to open. Try again, or try a shorter clip."));
    }, OPEN_TIMEOUT_MS);
    v.addEventListener('loadedmetadata', () => { window.clearTimeout(timer); resolve(v); }, { once: true });
    v.addEventListener('error', () => {
      window.clearTimeout(timer);
      reject(new ClipError("This browser can't play that video. Try another clip, or an MP4."));
    }, { once: true });
    v.src = url;
    v.load();
  });
}

export async function openClip(file: File): Promise<Clip> {
  const url = URL.createObjectURL(file);
  try {
    const v = await videoFor(url);
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    try {

      const track = await input.getPrimaryVideoTrack().catch(() => null);
      if (!track) throw new ClipError("That file has no video this app can read. Try an MP4 or MOV clip.");
      if (!(await track.canDecode())) {
        const codec = (await track.getCodecParameterString()) ?? 'unknown';
        throw new ClipError(`This browser can play that clip but can't read its frames for the loop (${codec}). Try a different clip, or record in "Most Compatible" format.`);
      }
      const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : await input.computeDuration();
      const size = { w: v.videoWidth || (await track.getDisplayWidth()), h: v.videoHeight || (await track.getDisplayHeight()) };
      if (!duration || !size.w || !size.h) throw new ClipError("Couldn't read that clip's length or size.");
      return { file, url, duration, size };
    } finally {
      input.dispose();
      releaseVideo(v);
    }
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e instanceof ClipError ? e : new ClipError("Couldn't open that video. Try another clip.");
  }
}

export async function filmstrip(file: File, count: number, width: number, signal: AbortSignal): Promise<HTMLCanvasElement[]> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const onAbort = () => input.dispose();
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return [];
    const first = Math.max(0, await track.getFirstTimestamp());
    const duration = await track.computeDuration();
    const times = Array.from({ length: count }, (_, i) => first + ((i + 0.5) / count) * (duration - first));
    const sink = new CanvasSink(track, { width });
    const out: HTMLCanvasElement[] = [];
    for await (const wrapped of sink.canvasesAtTimestamps(times)) {
      if (signal.aborted) return [];
      const c = document.createElement('canvas');
      if (wrapped) {
        c.width = wrapped.canvas.width;
        c.height = wrapped.canvas.height;
        c.getContext('2d')!.drawImage(wrapped.canvas, 0, 0);
      }
      out.push(c);
    }
    return out;
  } catch (e) {
    if (signal.aborted) return [];
    throw e;
  } finally {
    signal.removeEventListener('abort', onAbort);
    input.dispose();
  }
}
