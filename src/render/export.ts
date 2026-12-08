import {
  ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, CanvasSource, getFirstEncodableVideoCodec, Input,
  Mp4OutputFormat, Output, QUALITY_HIGH, type WrappedCanvas,
} from 'mediabunny';
import { outputSize, type Rect } from '../core/frame.ts';
import { planFrames, type LoopRange } from '../core/loop.ts';
import { drawnSize, type Placement, type Size } from '../core/placement.ts';
import { compose } from './compose.ts';

export class ExportError extends Error {}

export interface ExportJob {
  file: File;
  clip: Size;
  range: LoopRange;
  fade: number;
  fps: number;
  scale: 1 | 2;
  background: string;
  frame: HTMLCanvasElement;
  win: Rect;
  placement: Placement;
  signal: AbortSignal;
  onProgress: (fraction: number, secondsLeft: number | null) => void;
}

export interface ExportResult {
  blob: Blob;
  width: number;
  height: number;
  seconds: number;
}

export async function exportLoop(job: ExportJob): Promise<ExportResult> {
  const plan = planFrames(job.range, job.fade, job.fps);
  if (!plan.length) throw new ExportError('That loop is too short.');
  const { w, h } = outputSize(job.scale);

  const codec = await getFirstEncodableVideoCodec(['avc'], { width: w, height: h });
  if (!codec) {
    throw new ExportError(job.scale === 2
      ? "This browser can't make HD video here. Pick Standard quality in Options and try again."
      : "This browser can't make H.264 video.");
  }

  const input = new Input({ source: new BlobSource(job.file), formats: ALL_FORMATS });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  let finished = false;
  const onAbort = () => { void output.cancel().catch(() => undefined); input.dispose(); };
  job.signal.addEventListener('abort', onAbort, { once: true });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new ExportError("This browser can't read that clip's frames.");
    const first = Math.max(0, await track.getFirstTimestamp());

    const drawn = drawnSize(job.clip, job.win, job.placement.zoom);
    const targetW = Math.ceil(drawn.w * job.scale);
    const sinkOpts = targetW < job.clip.w ? { width: Math.max(2, targetW), poolSize: 2 } : { poolSize: 2 };

    const source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH });
    output.addVideoTrack(source, { frameRate: job.fps });
    await output.start();

    const timesA = plan.map((f) => first + f.a);
    const timesB = plan.filter((f) => f.b !== undefined).map((f) => first + f.b!);
    const itA = new CanvasSink(track, sinkOpts).canvasesAtTimestamps(timesA);
    const itB = timesB.length ? new CanvasSink(track, sinkOpts).canvasesAtTimestamps(timesB) : null;
    const startedAt = performance.now();
    try {
      for (let i = 0; i < plan.length; i++) {
        if (job.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        const f = plan[i]!;
        const a: WrappedCanvas | null = (await itA.next()).value ?? null;
        const b: WrappedCanvas | null = f.b !== undefined && itB ? (await itB.next()).value ?? null : null;
        const layers = [];
        if (a) layers.push({ src: a.canvas, alpha: 1 });
        if (b) layers.push({ src: b.canvas, alpha: f.alpha });
        compose(ctx, {
          scale: job.scale, background: job.background, frame: job.frame, win: job.win,
          clip: job.clip, placement: job.placement, layers,
        });
        await source.add(f.t, 1 / job.fps);
        const done = (i + 1) / plan.length;
        const elapsed = (performance.now() - startedAt) / 1000;
        job.onProgress(done, i >= 10 && elapsed > 0.5 ? (elapsed / done) * (1 - done) : null);
      }
    } finally {
      await itA.return(undefined);
      if (itB) await itB.return(undefined);
    }
    await output.finalize();
    finished = true;
    const buffer = (output.target as BufferTarget).buffer;
    if (!buffer) throw new ExportError('The video came out empty.');
    return { blob: new Blob([buffer], { type: 'video/mp4' }), width: w, height: h, seconds: plan.length / job.fps };
  } catch (e) {
    if (job.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (e instanceof ExportError || (e as Error).name === 'AbortError') throw e;
    console.error(e);
    throw new ExportError(`Making the loop failed: ${(e as Error).message || 'unknown error'}. Try Standard quality in Options, or a shorter loop.`);
  } finally {
    job.signal.removeEventListener('abort', onAbort);
    if (!finished) await output.cancel().catch(() => undefined);
    input.dispose();
  }
}
