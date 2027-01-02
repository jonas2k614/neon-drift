import type { HapticFeedback, SynthAudio } from '../engine';

export type HubLocale = 'zh-TW' | 'en';

export interface HubSharedSettings extends Record<string, unknown> {
  locale: HubLocale;
  muted: boolean;
  debugEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface HubMountContext {
  canvas: HTMLCanvasElement;
  hudEl: HTMLDivElement;
  overlayEl: HTMLDivElement;
  debugEl: HTMLDivElement;
  audio: SynthAudio;
  haptics: HapticFeedback;
  getSharedSettings: () => HubSharedSettings;
  updateSharedSettings: (patch: Partial<HubSharedSettings>) => void;
  exitToHub: () => void;
}

export interface MiniGameHandle {
  destroy: () => void;
  onSharedSettingsChanged: () => void;
}

export interface MiniGameEntry {
  id: string;
  accentColor: string;
  secondaryColor: string;
  iconSvg: string;
  badge: Record<HubLocale, string>;
  title: Record<HubLocale, string>;
  subtitle: Record<HubLocale, string>;
  getRecordSummary: (locale: HubLocale) => string;
  mount: (ctx: HubMountContext) => MiniGameHandle | Promise<MiniGameHandle>;
}
