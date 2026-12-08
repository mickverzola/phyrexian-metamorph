export const MAX_LOOP = 30;

export const MIN_LOOP = 1;

export interface LoopRange {
  start: number;
  end: number;
}

export function defaultLoop(duration: number): LoopRange {
  return { start: 0, end: Math.min(Math.max(duration, 0), MAX_LOOP) };
}

export function clampLoop(range: LoopRange, duration: number, moved: 'start' | 'end' = 'end'): LoopRange {
  const minLen = Math.min(MIN_LOOP, duration);
  let start = Math.max(0, Math.min(range.start, duration));
  let end = Math.max(0, Math.min(range.end, duration));
  if (moved === 'start') {
    start = Math.min(start, end - minLen);
    start = Math.max(start, end - MAX_LOOP, 0);
    if (end - start < minLen) end = Math.min(duration, start + minLen);
  } else {
    end = Math.max(end, start + minLen);
    end = Math.min(end, start + MAX_LOOP, duration);
    if (end - start < minLen) start = Math.max(0, end - minLen);
  }
  return { start, end };
}

export function effectiveFade(range: LoopRange, fade: number): number {
  return Math.max(0, Math.min(fade, (range.end - range.start) / 2));
}

export function loopLength(range: LoopRange, fade: number): number {
  return range.end - range.start - effectiveFade(range, fade);
}

export interface FramePlan {

  t: number;

  a: number;

  b?: number;

  alpha: number;
}

export function planFrames(range: LoopRange, fade: number, fps: number): FramePlan[] {
  const F0 = effectiveFade(range, fade);
  const count = Math.round((range.end - range.start - F0) * fps);

  const L = count / fps;

  const F = Math.min(F0, L);
  const fadeStart = L - F;
  const frames: FramePlan[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / fps;
    const frame: FramePlan = { t, a: range.start + F + t, alpha: 0 };
    if (F > 0 && t >= fadeStart - 1e-9) {
      frame.b = range.start + (t - fadeStart);
      frame.alpha = Math.min(1, Math.max(0, (t - fadeStart) / F));
    }
    frames.push(frame);
  }
  return frames;
}
