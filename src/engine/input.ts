export type ControlMode = 'relative' | 'absolute';

export interface TouchInputOptions {
  mode?: ControlMode;
  sensitivity?: number;
  absoluteOffsetY?: number;
  onMoveDelta?: (dx: number, dy: number) => void;
  onMoveAbsolute?: (x: number, y: number) => void;
  onPointerStart?: (x: number, y: number) => void;
  onPointerEnd?: () => void;
}

/**
 * Reusable mobile-first one-handed pointer/touch controller.
 * Supports:
 * - 'relative': drag anywhere on screen so the thumb never obscures the player.
 * - 'absolute': player follows finger with an upward Y-offset.
 */
export class TouchDragController {
  private element: HTMLElement;
  private mode: ControlMode;
  private sensitivity: number;
  private absoluteOffsetY: number;
  private activePointerId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private options: TouchInputOptions;

  constructor(element: HTMLElement, options: TouchInputOptions = {}) {
    this.element = element;
    this.mode = options.mode ?? 'relative';
    this.sensitivity = options.sensitivity ?? 1.15;
    this.absoluteOffsetY = options.absoluteOffsetY ?? 76;
    this.options = options;
    this.attach();
  }

  setMode(mode: ControlMode): void {
    this.mode = mode;
  }

  getMode(): ControlMode {
    return this.mode;
  }

  setSensitivity(sensitivity: number): void {
    this.sensitivity = Math.max(0.5, Math.min(2.5, sensitivity));
  }

  isDragging(): boolean {
    return this.activePointerId !== null;
  }

  destroy(): void {
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerup', this.handlePointerUp);
    this.element.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private attach(): void {
    this.element.style.touchAction = 'none';
    this.element.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    this.element.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    this.element.addEventListener('pointerup', this.handlePointerUp);
    this.element.addEventListener('pointercancel', this.handlePointerUp);
  }

  private getLocalCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.element.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    e.preventDefault();
    this.activePointerId = e.pointerId;
    try {
      this.element.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }

    const pos = this.getLocalCoords(e);
    this.lastX = pos.x;
    this.lastY = pos.y;
    this.options.onPointerStart?.(pos.x, pos.y);

    if (this.mode === 'absolute') {
      this.options.onMoveAbsolute?.(pos.x, pos.y - this.absoluteOffsetY);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pos = this.getLocalCoords(e);

    if (this.mode === 'relative') {
      const dx = (pos.x - this.lastX) * this.sensitivity;
      const dy = (pos.y - this.lastY) * this.sensitivity;
      this.lastX = pos.x;
      this.lastY = pos.y;
      if (dx !== 0 || dy !== 0) {
        this.options.onMoveDelta?.(dx, dy);
      }
    } else {
      this.lastX = pos.x;
      this.lastY = pos.y;
      this.options.onMoveAbsolute?.(pos.x, pos.y - this.absoluteOffsetY);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    this.options.onPointerEnd?.();
  };
}
