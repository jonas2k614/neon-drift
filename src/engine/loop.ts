export interface LoopCallbacks {
  update: (dt: number, rawDt: number) => void;
  render: (fps: number) => void;
}

/**
 * Reusable requestAnimationFrame game loop with delta clamping,
 * pause/resume, timeScale (slow-motion), and smoothed FPS telemetry.
 */
export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private running = false;
  private paused = false;
  private timeScale = 1;
  private maxDelta: number;
  private fps = 60;
  private callbacks: LoopCallbacks;

  constructor(callbacks: LoopCallbacks, maxDelta = 0.05) {
    this.callbacks = callbacks;
    this.maxDelta = maxDelta;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.05, Math.min(2, scale));
  }

  getTimeScale(): number {
    return this.timeScale;
  }

  getFps(): number {
    return Math.round(this.fps);
  }

  private tick = (now: number): void => {
    if (!this.running) return;

    const rawDt = Math.min(this.maxDelta, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (rawDt > 0) {
      const instantFps = 1 / rawDt;
      this.fps = this.fps * 0.9 + instantFps * 0.1;
    }

    if (!this.paused) {
      this.callbacks.update(rawDt * this.timeScale, rawDt);
    }
    this.callbacks.render(this.fps);

    this.rafId = requestAnimationFrame(this.tick);
  };
}
