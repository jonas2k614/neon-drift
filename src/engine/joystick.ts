export interface JoystickVector {
  x: number; // -1..1
  y: number; // -1..1
  magnitude: number; // 0..1
  angle: number;
}

export interface JoystickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  maxRadius: number;
}

export interface VirtualJoystickOptions {
  maxRadius?: number;
  deadzone?: number;
  onStart?: () => void;
  onChange?: (vec: JoystickVector) => void;
  onEnd?: () => void;
}

/**
 * Pure math helper to convert pointer delta into a normalized joystick vector
 * with deadzone and radial clamping.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12,
): JoystickVector {
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.0001 || maxRadius <= 0) {
    return { x: 0, y: 0, magnitude: 0, angle: 0 };
  }
  const rawMag = Math.min(1, dist / maxRadius);
  if (rawMag < deadzone) {
    return { x: 0, y: 0, magnitude: 0, angle: Math.atan2(dy, dx) };
  }
  const scaledMag = (rawMag - deadzone) / (1 - deadzone);
  const nx = (dx / dist) * scaledMag;
  const ny = (dy / dist) * scaledMag;
  return {
    x: nx,
    y: ny,
    magnitude: scaledMag,
    angle: Math.atan2(dy, dx),
  };
}

/**
 * Reusable one-handed floating virtual joystick for 360-degree mobile movement.
 * Touch anywhere on the target element to spawn the joystick center; release to hide.
 */
export class VirtualJoystick {
  private element: HTMLElement;
  private maxRadius: number;
  private deadzone: number;
  private options: VirtualJoystickOptions;
  private activePointerId: number | null = null;
  private vector: JoystickVector = { x: 0, y: 0, magnitude: 0, angle: 0 };
  private visual: JoystickVisualState;

  constructor(element: HTMLElement, options: VirtualJoystickOptions = {}) {
    this.element = element;
    this.maxRadius = options.maxRadius ?? 54;
    this.deadzone = options.deadzone ?? 0.12;
    this.options = options;
    this.visual = {
      active: false,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
      maxRadius: this.maxRadius,
    };
    this.attach();
  }

  getVector(): JoystickVector {
    return { ...this.vector };
  }

  getVisualState(): JoystickVisualState {
    return { ...this.visual };
  }

  reset(): void {
    this.activePointerId = null;
    this.vector = { x: 0, y: 0, magnitude: 0, angle: 0 };
    this.visual.active = false;
  }

  destroy(): void {
    this.element.removeEventListener('pointerdown', this.handleDown);
    this.element.removeEventListener('pointermove', this.handleMove);
    this.element.removeEventListener('pointerup', this.handleUp);
    this.element.removeEventListener('pointercancel', this.handleUp);
  }

  private attach(): void {
    this.element.style.touchAction = 'none';
    this.element.addEventListener('pointerdown', this.handleDown, { passive: false });
    this.element.addEventListener('pointermove', this.handleMove, { passive: false });
    this.element.addEventListener('pointerup', this.handleUp);
    this.element.addEventListener('pointercancel', this.handleUp);
  }

  private getLocalCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.element.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private handleDown = (e: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    e.preventDefault();
    this.activePointerId = e.pointerId;
    try {
      this.element.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic event capture failures
    }
    const pos = this.getLocalCoords(e);
    this.visual = {
      active: true,
      originX: pos.x,
      originY: pos.y,
      knobX: pos.x,
      knobY: pos.y,
      maxRadius: this.maxRadius,
    };
    this.vector = { x: 0, y: 0, magnitude: 0, angle: 0 };
    this.options.onStart?.();
  };

  private handleMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    const pos = this.getLocalCoords(e);
    const dx = pos.x - this.visual.originX;
    const dy = pos.y - this.visual.originY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(this.maxRadius, dist);
    const ratio = dist > 0.0001 ? clampedDist / dist : 0;

    this.visual.knobX = this.visual.originX + dx * ratio;
    this.visual.knobY = this.visual.originY + dy * ratio;
    this.vector = computeJoystickVector(dx, dy, this.maxRadius, this.deadzone);
    this.options.onChange?.(this.vector);
  };

  private handleUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.reset();
    this.options.onEnd?.();
  };
}
