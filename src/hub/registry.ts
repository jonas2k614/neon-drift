import { SafeStorage } from '../engine';
import type { HubLocale, MiniGameEntry } from './types';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function readCrabSummary(locale: HubLocale): string {
  const data = new SafeStorage<{
    bestTime: number;
    clears: number;
    unlockedSpecies?: string[];
    unlockedTitles?: string[];
  }>('crab-evo-save', 1, { bestTime: 0, clears: 0 }).load();
  const speciesCount = Array.isArray(data.unlockedSpecies) ? data.unlockedSpecies.length : 0;
  const titleCount = Array.isArray(data.unlockedTitles) ? data.unlockedTitles.length : 0;
  const codexSuffix =
    speciesCount > 0 || titleCount > 0
      ? locale === 'zh-TW'
        ? ` · 圖鑑 ${speciesCount}/8`
        : ` · Codex ${speciesCount}/8`
      : '';
  return locale === 'zh-TW'
    ? `通關 ${data.clears} 次 · 最長 ${formatTime(data.bestTime)}${codexSuffix}`
    : `${data.clears} Clears · Best ${formatTime(data.bestTime)}${codexSuffix}`;
}

function readNeonSummary(locale: HubLocale): string {
  const data = new SafeStorage<{ bestScore: number; bestCombo: number }>(
    'neon-drift-save',
    1,
    { bestScore: 0, bestCombo: 0 },
  ).load();
  return locale === 'zh-TW'
    ? `最高分 ${data.bestScore.toLocaleString()} · 連擊 ${data.bestCombo}x`
    : `Best ${data.bestScore.toLocaleString()} · ${data.bestCombo}x Combo`;
}

/**
 * Central registry of all mini-games available in the Pocket Arcade Hub.
 * Each game is dynamically imported on launch so adding new games keeps the Hub bundle lightweight.
 */
export const MINI_GAMES: MiniGameEntry[] = [
  {
    id: 'crab-evo',
    accentColor: '#ea5a47',
    secondaryColor: '#60b84b',
    iconSvg: `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="27" rx="14" ry="11" fill="#ea5a47" stroke="#1e2b1f" stroke-width="2.5"/><ellipse cx="19" cy="22" rx="4" ry="2.2" fill="rgba(255,255,255,0.35)"/><circle cx="12" cy="33" r="5" fill="#f97316" stroke="#1e2b1f" stroke-width="2.2"/><circle cx="36" cy="33" r="5" fill="#f97316" stroke="#1e2b1f" stroke-width="2.2"/><ellipse cx="19" cy="14" rx="4.5" ry="2.4" transform="rotate(-25 19 14)" fill="#84cc16" stroke="#1e2b1f" stroke-width="1.8"/><ellipse cx="29" cy="14" rx="4.5" ry="2.4" transform="rotate(25 29 14)" fill="#84cc16" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="19" cy="25" r="3.4" fill="#fff" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="29" cy="25" r="3.4" fill="#fff" stroke="#1e2b1f" stroke-width="1.8"/><circle cx="19.5" cy="25" r="1.7" fill="#1e2b1f"/><circle cx="29.5" cy="25" r="1.7" fill="#1e2b1f"/></svg>`,
    badge: { 'zh-TW': 'Q版演化', en: 'FOREST KING' },
    title: { 'zh-TW': '森林之王', en: 'Forest King' },
    subtitle: {
      'zh-TW': '12項數值Q版怪物演化・4段通關難度・飛空與首領戰',
      en: 'Q-style 12-stat monster evolution · 4 difficulties · flight & bosses',
    },
    getRecordSummary: readCrabSummary,
    mount: async (ctx) => {
      const mod = await import('../games/crab-evo/CrabEvoModule');
      return mod.crabEvoEntry.mount(ctx);
    },
  },
  {
    id: 'neon-drift',
    accentColor: '#00f5ff',
    secondaryColor: '#ff2bd6',
    iconSvg: `<svg viewBox="0 0 48 48" fill="none"><polygon points="24,6 38,38 24,31 10,38" fill="url(#ndg)" stroke="#fff" stroke-width="2"/><defs><linearGradient id="ndg" x1="0" y1="0" x2="48" y2="48"><stop stop-color="#00f5ff"/><stop offset="1" stop-color="#ff2bd6"/></linearGradient></defs></svg>`,
    badge: { 'zh-TW': '單指閃避', en: 'ARCADE DODGE' },
    title: { 'zh-TW': '霓虹疾馳', en: 'Neon Drift' },
    subtitle: {
      'zh-TW': '單指拖曳閃避、擦身連擊與狂熱無敵模式',
      en: 'One-finger drag dodge, near-miss combos & fever mode',
    },
    getRecordSummary: readNeonSummary,
    mount: async (ctx) => {
      const mod = await import('../games/neon-drift/NeonDriftModule');
      return mod.neonDriftEntry.mount(ctx);
    },
  },
];
