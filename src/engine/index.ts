export { GameLoop } from './loop';
export type { LoopCallbacks } from './loop';

export { TouchDragController } from './input';
export type { ControlMode, TouchInputOptions } from './input';

export { SynthAudio } from './audio';
export type { OscType } from './audio';

export { ParticleSystem } from './particles';
export type { Particle, ParticleShape, TrailPoint } from './particles';

export { SafeStorage } from './storage';
export type { StorageLike } from './storage';

export { I18n } from './i18n';

export { VirtualJoystick, computeJoystickVector } from './joystick';
export type {
  JoystickVector,
  JoystickVisualState,
  VirtualJoystickOptions,
} from './joystick';

export { HapticFeedback } from './haptics';
export type { HapticPattern } from './haptics';
