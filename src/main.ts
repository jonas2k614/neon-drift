import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { I18n, SafeStorage, SynthAudio } from './engine';
import { NeonDriftGame } from './game/NeonDriftGame';
import { LOCALE_DICTS } from './game/locales';
import type { TextKey } from './game/locales';
import { SKINS, evaluateSkinUnlocks } from './game/skins';
import type { GamePhase, Locale, PlayerState, RunStats, SaveData } from './game/types';

registerSW({ immediate: true });

function detectInitialLocale(): Locale {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) {
    return 'zh-TW';
  }
  return 'en';
}

const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestCombo: 0,
  totalNearMisses: 0,
  totalRuns: 0,
  selectedSkinId: 'cyan-pulse',
  unlockedSkinIds: ['cyan-pulse'],
  settings: {
    controlMode: 'relative',
    muted: false,
    locale: detectInitialLocale(),
    debugEnabled: false,
  },
};

const storage = new SafeStorage<SaveData>('neon-drift-save', 1, DEFAULT_SAVE);
const saveData: SaveData = storage.load();
const i18n = new I18n<Locale, TextKey>(saveData.settings.locale, LOCALE_DICTS);
const audio = new SynthAudio(saveData.settings.muted);

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud') as HTMLDivElement;
const overlayEl = document.getElementById('overlay') as HTMLDivElement;
const debugEl = document.getElementById('debug-panel') as HTMLDivElement;

type ModalKind = 'none' | 'skins' | 'settings';
let activeModal: ModalKind = 'none';
let currentFps = 60;
let lastStats: RunStats | null = null;

const game = new NeonDriftGame(
  canvas,
  audio,
  saveData.settings.controlMode,
  saveData.selectedSkinId,
  {
    onPhaseChange: (phase, stats) => {
      lastStats = stats;
      if (phase === 'playing') {
        activeModal = 'none';
      }
      renderUI(phase);
    },
    onHudUpdate: (stats, player, fps) => {
      currentFps = fps;
      renderHud(stats, player);
      renderDebugPanel();
    },
    onRunFinished: (stats) => {
      saveData.totalRuns += 1;
      saveData.totalNearMisses += stats.nearMisses;
      if (stats.score > saveData.bestScore) {
        saveData.bestScore = stats.score;
        stats.isNewBest = true;
      }
      if (stats.maxCombo > saveData.bestCombo) {
        saveData.bestCombo = stats.maxCombo;
      }
      stats.newlyUnlockedSkins = evaluateSkinUnlocks(saveData);
      storage.save(saveData);
    },
  },
);

function persistSettings(): void {
  storage.save(saveData);
  audio.setMuted(saveData.settings.muted);
  i18n.setLocale(saveData.settings.locale);
  game.setControlMode(saveData.settings.controlMode);
  renderDebugPanel();
}

function renderHud(stats: RunStats, player: PlayerState): void {
  const isFever = stats.feverTimer > 0;
  hudEl.innerHTML = `
    <div class="hud-row">
      <div class="hud-score-box">
        <div class="hud-score">${Math.floor(stats.score).toLocaleString()}</div>
        <div class="hud-sub">${i18n.t('best')}: ${Math.max(saveData.bestScore, Math.floor(stats.score)).toLocaleString()}</div>
      </div>
      <div class="hud-badges">
        ${stats.combo > 0 ? `<span class="badge badge-combo">${stats.combo}x</span>` : ''}
        ${player.hasShield ? `<span class="badge badge-shield">${i18n.t('shield')}</span>` : ''}
        ${stats.slowMoTimer > 0 ? `<span class="badge badge-slowmo">${i18n.t('slowMo')}</span>` : ''}
        <button class="hud-pause-btn" id="btn-pause" aria-label="Pause">II</button>
      </div>
    </div>
    <div class="fever-track" aria-label="Fever Gauge">
      <div class="fever-fill ${isFever ? 'active' : ''}" style="width: ${Math.min(100, Math.round(stats.feverGauge))}%"></div>
    </div>
  `;

  document.getElementById('btn-pause')?.addEventListener('click', () => {
    game.pause();
  });
}

function renderDebugPanel(): void {
  if (!saveData.settings.debugEnabled) {
    debugEl.classList.add('hidden');
    return;
  }
  const dbg = game.getDebugOptions();
  debugEl.classList.remove('hidden');
  debugEl.innerHTML = `
    <span>FPS:${currentFps} · #${__APP_COMMIT__} · ${saveData.settings.controlMode === 'relative' ? 'REL' : 'ABS'}</span>
    <div class="debug-actions">
      <button class="debug-chip ${dbg.showHitboxes ? 'on' : ''}" id="dbg-hit">BOX</button>
      <button class="debug-chip ${dbg.godMode ? 'on' : ''}" id="dbg-god">GOD</button>
    </div>
  `;

  document.getElementById('dbg-hit')?.addEventListener('click', () => {
    game.setDebugOptions({ showHitboxes: !dbg.showHitboxes });
    renderDebugPanel();
  });
  document.getElementById('dbg-god')?.addEventListener('click', () => {
    game.setDebugOptions({ godMode: !dbg.godMode });
    renderDebugPanel();
  });
}

function renderSkinsModal(): string {
  const items = SKINS.map((skin) => {
    const unlocked = saveData.unlockedSkinIds.includes(skin.id);
    const equipped = saveData.selectedSkinId === skin.id;
    const nameKey = `skin_${skin.id}` as TextKey;
    const reqKey = `unlock_${skin.unlockType}` as TextKey;
    const reqText = i18n.t(reqKey, { n: skin.unlockTarget });

    return `
      <div class="skin-item ${equipped ? 'equipped' : ''}">
        <div class="skin-meta">
          <div class="skin-swatch" style="background: linear-gradient(135deg, ${skin.primary}, ${skin.secondary});"></div>
          <div>
            <div class="skin-name">${i18n.t(nameKey)}</div>
            <div class="skin-req">${reqText}</div>
          </div>
        </div>
        <button
          class="btn-mini"
          data-skin-id="${skin.id}"
          ${!unlocked || equipped ? 'disabled' : ''}
        >
          ${equipped ? i18n.t('equipped') : unlocked ? i18n.t('select') : i18n.t('locked')}
        </button>
      </div>
    `;
  }).join('');

  return `
    <div class="card">
      <div class="title-block">
        <h2 style="margin:0;font-size:22px;letter-spacing:0.06em;">${i18n.t('skins')}</h2>
      </div>
      <div class="skin-list">${items}</div>
      <button class="btn btn-secondary" id="btn-close-modal">${i18n.t('close')}</button>
    </div>
  `;
}

function renderSettingsModal(): string {
  const isRel = saveData.settings.controlMode === 'relative';
  return `
    <div class="card">
      <div class="title-block">
        <h2 style="margin:0;font-size:22px;letter-spacing:0.06em;">${i18n.t('settings')}</h2>
      </div>

      <div class="setting-row">
        <div class="setting-header">
          <span class="setting-title">${i18n.t('controlMode')}</span>
          <button class="btn-mini" id="toggle-control">
            ${isRel ? i18n.t('controlRelative') : i18n.t('controlAbsolute')}
          </button>
        </div>
        <span class="setting-desc">${isRel ? i18n.t('controlHintRelative') : i18n.t('controlHintAbsolute')}</span>
      </div>

      <div class="setting-row">
        <div class="setting-header">
          <span class="setting-title">${i18n.t('sound')}</span>
          <button class="btn-mini" id="toggle-sound">
            ${saveData.settings.muted ? i18n.t('soundOff') : i18n.t('soundOn')}
          </button>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-header">
          <span class="setting-title">${i18n.t('language')}</span>
          <button class="btn-mini" id="toggle-lang">
            ${saveData.settings.locale === 'zh-TW' ? '繁體中文' : 'English'}
          </button>
        </div>
      </div>

      <div class="setting-row" style="border-bottom:none;padding-bottom:0;">
        <div class="setting-header">
          <span class="setting-title">${i18n.t('debugMode')}</span>
          <button class="btn-mini" id="toggle-debug">
            ${saveData.settings.debugEnabled ? i18n.t('debugOn') : i18n.t('debugOff')}
          </button>
        </div>
      </div>

      <button class="btn btn-secondary" id="btn-close-modal">${i18n.t('close')}</button>
    </div>
  `;
}

function renderUI(phase: GamePhase): void {
  renderDebugPanel();

  if (phase === 'playing') {
    hudEl.classList.remove('hidden');
    overlayEl.classList.add('hidden');
    return;
  }

  overlayEl.classList.remove('hidden');
  if (phase === 'menu') {
    hudEl.classList.add('hidden');
  } else {
    hudEl.classList.remove('hidden');
  }

  if (activeModal === 'skins') {
    overlayEl.innerHTML = renderSkinsModal();
    overlayEl.querySelectorAll<HTMLButtonElement>('[data-skin-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.skinId;
        if (!id) return;
        audio.playClick();
        saveData.selectedSkinId = id;
        storage.save(saveData);
        game.setSkin(id);
        renderUI(phase);
      });
    });
    document.getElementById('btn-close-modal')?.addEventListener('click', () => {
      audio.playClick();
      activeModal = 'none';
      renderUI(phase);
    });
    return;
  }

  if (activeModal === 'settings') {
    overlayEl.innerHTML = renderSettingsModal();
    document.getElementById('toggle-control')?.addEventListener('click', () => {
      audio.playClick();
      saveData.settings.controlMode =
        saveData.settings.controlMode === 'relative' ? 'absolute' : 'relative';
      persistSettings();
      renderUI(phase);
    });
    document.getElementById('toggle-sound')?.addEventListener('click', () => {
      saveData.settings.muted = !saveData.settings.muted;
      persistSettings();
      if (!saveData.settings.muted) audio.playClick();
      renderUI(phase);
    });
    document.getElementById('toggle-lang')?.addEventListener('click', () => {
      audio.playClick();
      saveData.settings.locale = saveData.settings.locale === 'zh-TW' ? 'en' : 'zh-TW';
      persistSettings();
      renderUI(phase);
    });
    document.getElementById('toggle-debug')?.addEventListener('click', () => {
      audio.playClick();
      saveData.settings.debugEnabled = !saveData.settings.debugEnabled;
      persistSettings();
      renderUI(phase);
    });
    document.getElementById('btn-close-modal')?.addEventListener('click', () => {
      audio.playClick();
      activeModal = 'none';
      renderUI(phase);
    });
    return;
  }

  if (phase === 'menu') {
    overlayEl.innerHTML = `
      <div class="card">
        <div class="title-block">
          <h1 class="game-title">${i18n.t('title')}</h1>
          <p class="game-subtitle">${i18n.t('subtitle')}</p>
        </div>

        <div class="stat-strip">
          <div class="stat-box">
            <div class="stat-label">${i18n.t('best')}</div>
            <div class="stat-val" style="color: var(--cyan);">${saveData.bestScore.toLocaleString()}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${i18n.t('maxCombo')}</div>
            <div class="stat-val" style="color: var(--gold);">${saveData.bestCombo}x</div>
          </div>
        </div>

        <button class="btn btn-primary" id="btn-play">${i18n.t('play')}</button>

        <div class="btn-row">
          <button class="btn btn-secondary" id="btn-skins">${i18n.t('skins')}</button>
          <button class="btn btn-secondary" id="btn-settings">${i18n.t('settings')}</button>
        </div>

        <p class="hint-text">${i18n.t('dragHint')}</p>
      </div>
    `;

    document.getElementById('btn-play')?.addEventListener('click', () => game.startRun());
    document.getElementById('btn-skins')?.addEventListener('click', () => {
      audio.playClick();
      activeModal = 'skins';
      renderUI(phase);
    });
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      audio.playClick();
      activeModal = 'settings';
      renderUI(phase);
    });
    return;
  }

  if (phase === 'paused') {
    overlayEl.innerHTML = `
      <div class="card">
        <div class="title-block">
          <h2 class="game-title" style="font-size:28px;">${i18n.t('paused')}</h2>
        </div>
        <button class="btn btn-primary" id="btn-resume">${i18n.t('resume')}</button>
        <div class="btn-row">
          <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
          <button class="btn btn-secondary" id="btn-settings">${i18n.t('settings')}</button>
        </div>
        <button class="btn btn-secondary" id="btn-home">${i18n.t('home')}</button>
      </div>
    `;

    document.getElementById('btn-resume')?.addEventListener('click', () => game.resume());
    document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
    document.getElementById('btn-settings')?.addEventListener('click', () => {
      audio.playClick();
      activeModal = 'settings';
      renderUI(phase);
    });
    document.getElementById('btn-home')?.addEventListener('click', () => game.returnToMenu());
    return;
  }

  // Game Over
  const s = lastStats ?? game.getStats();
  const unlockNames = s.newlyUnlockedSkins
    .map((id) => i18n.t(`skin_${id}` as TextKey))
    .join(' / ');

  overlayEl.innerHTML = `
    <div class="card">
      <div class="title-block">
        <h2 class="game-title" style="font-size:28px;">${i18n.t('gameOver')}</h2>
      </div>

      ${s.isNewBest ? `<div class="highlight-banner">${i18n.t('newBest')}</div>` : ''}
      ${unlockNames ? `<div class="highlight-banner">${i18n.t('unlockedSkin')}: ${unlockNames}</div>` : ''}

      <div class="stat-strip">
        <div class="stat-box">
          <div class="stat-label">${i18n.t('score')}</div>
          <div class="stat-val" style="color: var(--cyan);">${Math.floor(s.score).toLocaleString()}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${i18n.t('best')}</div>
          <div class="stat-val">${saveData.bestScore.toLocaleString()}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${i18n.t('maxCombo')}</div>
          <div class="stat-val" style="color: var(--gold);">${s.maxCombo}x</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${i18n.t('survival')}</div>
          <div class="stat-val">${s.survivalTime.toFixed(1)}s</div>
        </div>
      </div>

      <button class="btn btn-primary" id="btn-restart">${i18n.t('restart')}</button>
      <div class="btn-row">
        <button class="btn btn-secondary" id="btn-skins">${i18n.t('skins')}</button>
        <button class="btn btn-secondary" id="btn-home">${i18n.t('home')}</button>
      </div>
    </div>
  `;

  document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
  document.getElementById('btn-skins')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'skins';
    renderUI(phase);
  });
  document.getElementById('btn-home')?.addEventListener('click', () => game.returnToMenu());
}

renderUI('menu');
