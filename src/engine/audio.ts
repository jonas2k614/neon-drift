export type OscType = OscillatorType;

/**
 * Reusable zero-asset Web Audio API synthesizer for arcade SFX.
 * Automatically unlocks AudioContext on the first user gesture on mobile browsers.
 */
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscType = 'sine',
    volume = 0.14,
    delay = 0,
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(): void {
    this.playTone(540, 760, 0.06, 'triangle', 0.1);
  }

  playNearMiss(combo: number): void {
    const pitchBoost = Math.min(combo, 12) * 55;
    this.playTone(420 + pitchBoost, 860 + pitchBoost * 1.15, 0.14, 'triangle', 0.15);
    this.playTone(840 + pitchBoost, 1280 + pitchBoost, 0.09, 'sine', 0.08, 0.04);
  }

  playPickup(kind: 'shield' | 'slowmo' | 'orb'): void {
    if (kind === 'shield') {
      this.playTone(360, 720, 0.16, 'sine', 0.15);
      this.playTone(540, 1080, 0.18, 'triangle', 0.12, 0.07);
    } else if (kind === 'slowmo') {
      this.playTone(880, 260, 0.28, 'sine', 0.16);
      this.playTone(440, 220, 0.26, 'triangle', 0.1, 0.05);
    } else {
      this.playTone(620, 980, 0.1, 'sine', 0.12);
    }
  }

  playFeverStart(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.12, 0.18, 'sawtooth', 0.1, idx * 0.055);
    });
  }

  playShieldBreak(): void {
    this.playTone(480, 120, 0.24, 'sawtooth', 0.18);
    this.playTone(220, 90, 0.22, 'square', 0.1, 0.04);
  }

  playGameOver(): void {
    this.playTone(300, 95, 0.35, 'sawtooth', 0.18);
    this.playTone(180, 55, 0.42, 'triangle', 0.16, 0.12);
  }

  playAttack(): void {
    this.playTone(320, 170, 0.07, 'triangle', 0.08);
  }

  playHit(): void {
    this.playTone(190, 95, 0.12, 'sawtooth', 0.12);
  }

  playLevelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.04, 0.16, 'triangle', 0.12, i * 0.055);
    });
  }

  playSkill(): void {
    this.playTone(280, 640, 0.18, 'sine', 0.15);
    this.playTone(420, 880, 0.14, 'triangle', 0.1, 0.04);
  }

  playBossSpawn(): void {
    this.playTone(140, 72, 0.45, 'sawtooth', 0.18);
    this.playTone(110, 58, 0.5, 'triangle', 0.16, 0.18);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.14, i * 0.08);
    });
  }
}
