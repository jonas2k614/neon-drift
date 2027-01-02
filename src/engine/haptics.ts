export type HapticPattern = 'tap' | 'skill' | 'hit' | 'levelup' | 'boss' | 'victory';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  skill: [14, 24, 18],
  hit: 24,
  levelup: [12, 30, 16, 30, 22],
  boss: [35, 45, 55],
  victory: [18, 35, 22, 35, 45],
};

/**
 * Safe, zero-dependency mobile haptic feedback helper using `navigator.vibrate`.
 * Silently no-ops on unsupported platforms (desktop, iOS Safari) or when disabled.
 */
export class HapticFeedback {
  private enabled: boolean;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  pulse(pattern: HapticPattern): void {
    if (!this.enabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(PATTERNS[pattern]);
    } catch {
      // Ignore vibration restrictions when page is backgrounded or blocked by browser policy
    }
  }
}
