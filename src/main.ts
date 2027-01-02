import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { HapticFeedback, SafeStorage, SynthAudio } from './engine';
import { MINI_GAMES } from './hub/registry';
import type { HubLocale, HubSharedSettings, MiniGameEntry, MiniGameHandle } from './hub/types';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadedForUpdate) return;
    reloadedForUpdate = true;
    window.location.reload();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    const checkUpdate = () => {
      registration.update().catch(() => {});
    };
    checkUpdate();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
    }
  },
});

function detectInitialLocale(): HubLocale {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) {
    return 'zh-TW';
  }
  return 'en';
}

const DEFAULT_HUB_SETTINGS: HubSharedSettings = {
  locale: detectInitialLocale(),
  muted: false,
  debugEnabled: false,
  hapticsEnabled: true,
};

const hubStorage = new SafeStorage<HubSharedSettings>('pocket-arcade-settings', 1, DEFAULT_HUB_SETTINGS);
let sharedSettings: HubSharedSettings = {
  ...DEFAULT_HUB_SETTINGS,
  ...hubStorage.load(),
};
const audio = new SynthAudio(sharedSettings.muted);
const haptics = new HapticFeedback(sharedSettings.hapticsEnabled);

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud') as HTMLDivElement;
const overlayEl = document.getElementById('overlay') as HTMLDivElement;
const debugEl = document.getElementById('debug-panel') as HTMLDivElement;

let activeHandle: MiniGameHandle | null = null;
let launchSeq = 0;

function clearCanvas(): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function updateSharedSettings(patch: Partial<HubSharedSettings>): void {
  sharedSettings = { ...sharedSettings, ...patch };
  hubStorage.save(sharedSettings);
  audio.setMuted(sharedSettings.muted);
  haptics.setEnabled(sharedSettings.hapticsEnabled);
  if (activeHandle) {
    activeHandle.onSharedSettingsChanged();
  } else {
    renderHub();
  }
}

function exitToHub(): void {
  launchSeq += 1;
  audio.playClick();
  haptics.pulse('tap');
  if (activeHandle) {
    activeHandle.destroy();
    activeHandle = null;
  }
  clearCanvas();
  renderHub();
}

async function launchGame(entry: MiniGameEntry): Promise<void> {
  const seq = ++launchSeq;
  audio.unlock();
  audio.playClick();
  haptics.pulse('tap');
  if (activeHandle) {
    activeHandle.destroy();
    activeHandle = null;
  }
  const isZh = sharedSettings.locale === 'zh-TW';
  overlayEl.innerHTML = `
    <div class="hub-shell" style="text-align:center;padding:36px 20px;">
      <div style="font-size:16px;font-weight:900;color:#fde68a;">${isZh ? `正在載入 ${entry.title['zh-TW']}...` : `Loading ${entry.title.en}...`}</div>
    </div>
  `;
  try {
    const handle = await entry.mount({
      canvas,
      hudEl,
      overlayEl,
      debugEl,
      audio,
      haptics,
      getSharedSettings: () => ({ ...sharedSettings }),
      updateSharedSettings,
      exitToHub,
    });
    if (seq !== launchSeq) {
      handle.destroy();
      return;
    }
    activeHandle = handle;
  } catch (err) {
    console.error('Failed to launch mini-game:', err);
    if (seq === launchSeq) renderHub();
  }
}

function renderHub(): void {
  hudEl.classList.add('hidden');
  debugEl.classList.add('hidden');
  overlayEl.classList.remove('hidden');

  const isZh = sharedSettings.locale === 'zh-TW';
  const cardsHtml = MINI_GAMES.map(
    (g) => `
      <button
        class="hub-game-card"
        data-game-id="${g.id}"
        style="--card-accent:${g.accentColor};--card-secondary:${g.secondaryColor};"
      >
        <div class="hub-game-icon">${g.iconSvg}</div>
        <div class="hub-game-info">
          <div class="hub-game-top">
            <span class="hub-game-title">${g.title[sharedSettings.locale]}</span>
            <span class="hub-game-badge">${g.badge[sharedSettings.locale]}</span>
          </div>
          <div class="hub-game-sub">${g.subtitle[sharedSettings.locale]}</div>
          <div class="hub-game-rec">${g.getRecordSummary(sharedSettings.locale)}</div>
        </div>
      </button>
    `,
  ).join('');

  overlayEl.innerHTML = `
    <div class="hub-shell">
      <div class="hub-header">
        <div>
          <h1 class="hub-title">POCKET ARCADE</h1>
          <p class="hub-subtitle">${isZh ? '口袋單手小遊戲合集' : 'ONE-HANDED MOBILE GAME HUB'}</p>
        </div>
        <div class="hub-toggles">
          <button class="hub-pill" id="hub-lang">${isZh ? '繁中' : 'EN'}</button>
          <button class="hub-pill" id="hub-sound">${sharedSettings.muted ? '🔇' : '🔊'}</button>
          <button class="hub-pill ${sharedSettings.hapticsEnabled ? 'on' : ''}" id="hub-haptics" title="${isZh ? '震動回饋' : 'Haptics'}">${sharedSettings.hapticsEnabled ? '📳' : '📴'}</button>
          <button class="hub-pill ${sharedSettings.debugEnabled ? 'on' : ''}" id="hub-debug">DBG</button>
        </div>
      </div>

      <div class="hub-list">${cardsHtml}</div>

      <div class="hub-footer">
        <span>Build #${__APP_COMMIT__} · MIT Open Source</span>
        <button class="hub-pill" id="hub-refresh" style="margin-left:8px;padding:2px 8px;font-size:11px;">🔄 ${isZh ? '強制更新' : 'Refresh'}</button>
      </div>
    </div>
  `;

  overlayEl.querySelectorAll<HTMLButtonElement>('[data-game-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const entry = MINI_GAMES.find((g) => g.id === btn.dataset.gameId);
      if (entry) void launchGame(entry);
    });
  });

  document.getElementById('hub-refresh')?.addEventListener('click', async () => {
    audio.playClick();
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cache API failures in restricted contexts
    }
    window.location.reload();
  });
  document.getElementById('hub-lang')?.addEventListener('click', () => {
    audio.playClick();
    haptics.pulse('tap');
    updateSharedSettings({ locale: isZh ? 'en' : 'zh-TW' });
  });
  document.getElementById('hub-sound')?.addEventListener('click', () => {
    updateSharedSettings({ muted: !sharedSettings.muted });
    if (!sharedSettings.muted) audio.playClick();
  });
  document.getElementById('hub-haptics')?.addEventListener('click', () => {
    audio.playClick();
    const next = !sharedSettings.hapticsEnabled;
    updateSharedSettings({ hapticsEnabled: next });
    if (next) haptics.pulse('tap');
  });
  document.getElementById('hub-debug')?.addEventListener('click', () => {
    audio.playClick();
    haptics.pulse('tap');
    updateSharedSettings({ debugEnabled: !sharedSettings.debugEnabled });
  });
}

renderHub();
