import { CARD_H, CARD_W, type Rect } from '../core/frame.ts';
import { effectiveFade, type LoopRange } from '../core/loop.ts';
import type { Placement, Size } from '../core/placement.ts';
import { compose, type Layer } from './compose.ts';

export interface Scene {
  frame: HTMLCanvasElement;
  win: Rect;
  background: string;
}

export class LoopPreview {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scene: Scene;
  private videos: HTMLVideoElement[] = [];
  private clipSize: Size | null = null;
  private active = 0;
  private range: LoopRange = { start: 0, end: 0 };
  private fade = 0;
  private placement: Placement = { zoom: 1, offX: 0, offY: 0 };
  private raf = 0;
  private scrubAt: number | null = null;
  overlay: ((ctx: CanvasRenderingContext2D) => void) | null = null;

  constructor(scene: Scene) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CARD_W;
    this.canvas.height = CARD_H;
    this.ctx = this.canvas.getContext('2d')!;
    this.scene = scene;
  }

  setScene(scene: Scene): void { this.scene = scene; }
  setPlacement(p: Placement): void { this.placement = p; }

  setClip(videos: [HTMLVideoElement, HTMLVideoElement], size: Size): void {
    this.stopVideos();
    this.videos = videos;
    this.clipSize = size;
    this.active = 0;
    this.restart();
  }

  setLoop(range: LoopRange, fade: number): void {
    const moved = range.start !== this.range.start || range.end !== this.range.end || this.scrubAt !== null;
    this.range = range;
    this.fade = effectiveFade(range, fade);
    this.scrubAt = null;
    if (moved) this.restart();
  }

  scrub(time: number): void {
    const v = this.videos[this.active];
    if (!v) return;
    for (const x of this.videos) x.pause();
    this.scrubAt = time;
    if (Math.abs(v.currentTime - time) > 0.03) v.currentTime = time;
  }

  start(): void {
    if (this.raf) return;
    this.restart();
    const tick = () => { this.draw(); this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stopVideos();
  }

  private stopVideos(): void {
    for (const v of this.videos) v.pause();
  }

  private restart(): void {
    const [a, b] = this.videos;
    if (!a || !b) return;
    this.active = 0;
    this.park(b);
    a.currentTime = this.range.start;
    void a.play().catch(() => undefined);
  }

  private park(v: HTMLVideoElement): void {
    v.pause();
    if (Math.abs(v.currentTime - this.range.start) > 0.01) v.currentTime = this.range.start;
  }

  private draw(): void {
    const { start, end } = this.range;
    const F = this.fade;
    const layers: Layer[] = [];
    const act = this.videos[this.active];
    const oth = this.videos[1 - this.active];
    if (act && this.clipSize && this.scrubAt !== null) {
      if (act.readyState >= 2) layers.push({ src: act, alpha: 1 });
    } else if (act && oth && this.clipSize) {
      const t = act.currentTime;
      if (t < start - 0.25 || t > end + 0.25) {
        act.currentTime = start;
      } else if (t >= end - 0.02 || act.ended) {
        if (oth.paused) void oth.play().catch(() => undefined);
        this.park(act);
        this.active = 1 - this.active;
      } else if (F > 0 && t >= end - F && oth.paused) {
        void oth.play().catch(() => undefined);
      }
      const a = this.videos[this.active]!;
      const b = this.videos[1 - this.active]!;
      if (a.readyState >= 2) layers.push({ src: a, alpha: 1 });
      if (F > 0 && !b.paused && b.readyState >= 2) {
        layers.push({ src: b, alpha: Math.min(1, Math.max(0, (a.currentTime - (end - F)) / F)) });
      }
    }
    compose(this.ctx, {
      scale: 1, background: this.scene.background, frame: this.scene.frame, win: this.scene.win,
      clip: this.clipSize ?? { w: 1, h: 1 }, placement: this.placement, layers,
    });
    this.overlay?.(this.ctx);
  }
}
