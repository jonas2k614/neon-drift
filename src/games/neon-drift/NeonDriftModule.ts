import { I18n, SafeStorage } from '../../engine';
import { NeonDriftGame } from '../../game/NeonDriftGame';
import { LOCALE_DICTS } from '../../game/locales';
import type { TextKey } from '../../game/locales';
import { SKINS, evaluateSkinUnlocks } from '../../game/skins';
import type { GamePhase, Locale, PlayerState, RunStats, SaveData } from '../../game/types';
import type { HubLocale, HubMountContext, MiniGameEntry, MiniGameHandle } from '../../hub/types';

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
    locale: 'zh-TW',
    debugEnabled: false,
  },
};

function loadNeonDriftSave(): SaveData {
  const storage = new SafeStorage<SaveData>('neon-drift-save', 1, DEFAULT_SAVE);
  return storage.load();
}

function mountNeonDrift(ctx: HubMountContext): MiniGameHandle {
  const storage = new SafeStorage<SaveData>('neon-drift-save', 1, DEFAULT_SAVE);
  const saveData = storage.load();

  // Sync shared settings from Hub
  const syncFromHub = () => {
    const shared = ctx.getSharedSettings();
    saveData.settings.locale = shared.locale;
    saveData.settings.muted = shared.muted;
    saveData.settings.debugEnabled = shared.debugEnabled;
  };
  syncFromHub();

  const i18n = new I18n<Locale, TextKey>(saveData.settings.locale, LOCALE_DICTS);

  type ModalKind = 'none' | 'skins' | 'settings';
  let activeModal: ModalKind = 'none';
  let currentFps = 60;
  let lastStats: RunStats | null = null;
  let destroyed = false;

  const game = new NeonDriftGame(
    ctx.canvas,
    ctx.audio,
    saveData.settings.controlMode,
    saveData.selectedSkinId,
    {
      onPhaseChange: (phase, stats) => {
        if (destroyed) return;
        lastStats = stats;
        if (phase === 'playing') activeModal = 'none';
        renderUI(phase);
      },
      onHudUpdate: (stats, player, fps) => {
        if (destroyed) return;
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

  const persistSettings = () => {
    storage.save(saveData);
    i18n.setLocale(saveData.settings.locale);
    game.setControlMode(saveData.settings.controlMode);
    ctx.updateSharedSettings({
      locale: saveData.settings.locale,
      muted: saveData.settings.muted,
      debugEnabled: saveData.settings.debugEnabled,
    });
    renderDebugPanel();
  };

  const renderHud = (stats: RunStats, player: PlayerState) => {
    const isFever = stats.feverTimer > 0;
    ctx.hudEl.innerHTML = `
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
    document.getElementById('btn-pause')?.addEventListener('click', () => game.pause());
    syncDebugPanelPosition();
  };

  const syncDebugPanelPosition = () => {
    if (ctx.debugEl.classList.contains('hidden')) return;
    if (!ctx.hudEl.classList.contains('hidden') && ctx.hudEl.offsetHeight > 0) {
      ctx.debugEl.style.top = `${ctx.hudEl.offsetHeight + 4}px`;
    } else {
      ctx.debugEl.style.top = '';
    }
  };

  const renderDebugPanel = () => {
    if (!saveData.settings.debugEnabled) {
      ctx.debugEl.classList.add('hidden');
      ctx.debugEl.style.top = '';
      return;
    }
    const dbg = game.getDebugOptions();
    ctx.debugEl.classList.remove('hidden');

    if (!ctx.debugEl.querySelector('#nd-dbg-fps')) {
      ctx.debugEl.innerHTML = `
        <span id="nd-dbg-fps"></span>
        <div class="debug-actions">
          <button class="debug-chip" id="dbg-hit">BOX</button>
          <button class="debug-chip" id="dbg-god">GOD</button>
        </div>
      `;
      ctx.debugEl.querySelector('#dbg-hit')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = game.getDebugOptions();
        game.setDebugOptions({ showHitboxes: !cur.showHitboxes });
        renderDebugPanel();
      });
      ctx.debugEl.querySelector('#dbg-god')?.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = game.getDebugOptions();
        game.setDebugOptions({ godMode: !cur.godMode });
        renderDebugPanel();
      });
    }

    const fpsEl = ctx.debugEl.querySelector('#nd-dbg-fps');
    if (fpsEl) {
      fpsEl.textContent = `FPS:${currentFps} · #${__APP_COMMIT__} · ${saveData.settings.controlMode === 'relative' ? 'REL' : 'ABS'}`;
    }
    ctx.debugEl.querySelector('#dbg-hit')?.classList.toggle('on', dbg.showHitboxes);
    ctx.debugEl.querySelector('#dbg-god')?.classList.toggle('on', dbg.godMode);
    syncDebugPanelPosition();
  };

  const hubLabel = () => (saveData.settings.locale === 'zh-TW' ? '← 返回大廳' : '← Arcade Hub');

  const renderSkinsModal = () => {
    const items = SKINS.map((skin) => {
      const unlocked = saveData.unlockedSkinIds.includes(skin.id);
      const equipped = saveData.selectedSkinId === skin.id;
      const nameKey = `skin_${skin.id}` as TextKey;
      const reqKey = `unlock_${skin.unlockType}` as TextKey;
      return `
        <div class="skin-item ${equipped ? 'equipped' : ''}">
          <div class="skin-meta">
            <div class="skin-swatch" style="background: linear-gradient(135deg, ${skin.primary}, ${skin.secondary});"></div>
            <div>
              <div class="skin-name">${i18n.t(nameKey)}</div>
              <div class="skin-req">${i18n.t(reqKey, { n: skin.unlockTarget })}</div>
            </div>
          </div>
          <button class="btn-mini" data-skin-id="${skin.id}" ${!unlocked || equipped ? 'disabled' : ''}>
            ${equipped ? i18n.t('equipped') : unlocked ? i18n.t('select') : i18n.t('locked')}
          </button>
        </div>
      `;
    }).join('');
    return `
      <div class="card">
        <div class="title-block"><h2 style="margin:0;font-size:22px;">${i18n.t('skins')}</h2></div>
        <div class="skin-list">${items}</div>
        <button class="btn btn-secondary" id="btn-close-modal">${i18n.t('close')}</button>
      </div>
    `;
  };

  const renderSettingsModal = () => {
    const isRel = saveData.settings.controlMode === 'relative';
    return `
      <div class="card">
        <div class="title-block"><h2 style="margin:0;font-size:22px;">${i18n.t('settings')}</h2></div>
        <div class="setting-row">
          <div class="setting-header">
            <span class="setting-title">${i18n.t('controlMode')}</span>
            <button class="btn-mini" id="toggle-control">${isRel ? i18n.t('controlRelative') : i18n.t('controlAbsolute')}</button>
          </div>
          <span class="setting-desc">${isRel ? i18n.t('controlHintRelative') : i18n.t('controlHintAbsolute')}</span>
        </div>
        <div class="setting-row">
          <div class="setting-header">
            <span class="setting-title">${i18n.t('sound')}</span>
            <button class="btn-mini" id="toggle-sound">${saveData.settings.muted ? i18n.t('soundOff') : i18n.t('soundOn')}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-header">
            <span class="setting-title">${i18n.t('language')}</span>
            <button class="btn-mini" id="toggle-lang">${saveData.settings.locale === 'zh-TW' ? '繁體中文' : 'English'}</button>
          </div>
        </div>
        <div class="setting-row" style="border-bottom:none;padding-bottom:0;">
          <div class="setting-header">
            <span class="setting-title">${i18n.t('debugMode')}</span>
            <button class="btn-mini" id="toggle-debug">${saveData.settings.debugEnabled ? i18n.t('debugOn') : i18n.t('debugOff')}</button>
          </div>
        </div>
        <button class="btn btn-secondary" id="btn-close-modal">${i18n.t('close')}</button>
      </div>
    `;
  };

  const renderUI = (phase: GamePhase) => {
    renderDebugPanel();
    if (phase === 'playing') {
      ctx.hudEl.classList.remove('hidden');
      ctx.overlayEl.classList.add('hidden');
      return;
    }

    ctx.overlayEl.classList.remove('hidden');
    if (phase === 'menu') ctx.hudEl.classList.add('hidden');
    else ctx.hudEl.classList.remove('hidden');

    if (activeModal === 'skins') {
      ctx.overlayEl.innerHTML = renderSkinsModal();
      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-skin-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.skinId;
          if (!id) return;
          ctx.audio.playClick();
          saveData.selectedSkinId = id;
          storage.save(saveData);
          game.setSkin(id);
          renderUI(phase);
        });
      });
      document.getElementById('btn-close-modal')?.addEventListener('click', () => {
        ctx.audio.playClick();
        activeModal = 'none';
        renderUI(phase);
      });
      return;
    }

    if (activeModal === 'settings') {
      ctx.overlayEl.innerHTML = renderSettingsModal();
      document.getElementById('toggle-control')?.addEventListener('click', () => {
        ctx.audio.playClick();
        saveData.settings.controlMode =
          saveData.settings.controlMode === 'relative' ? 'absolute' : 'relative';
        persistSettings();
        renderUI(phase);
      });
      document.getElementById('toggle-sound')?.addEventListener('click', () => {
        saveData.settings.muted = !saveData.settings.muted;
        persistSettings();
        if (!saveData.settings.muted) ctx.audio.playClick();
        renderUI(phase);
      });
      document.getElementById('toggle-lang')?.addEventListener('click', () => {
        ctx.audio.playClick();
        saveData.settings.locale = saveData.settings.locale === 'zh-TW' ? 'en' : 'zh-TW';
        persistSettings();
        renderUI(phase);
      });
      document.getElementById('toggle-debug')?.addEventListener('click', () => {
        ctx.audio.playClick();
        saveData.settings.debugEnabled = !saveData.settings.debugEnabled;
        persistSettings();
        renderUI(phase);
      });
      document.getElementById('btn-close-modal')?.addEventListener('click', () => {
        ctx.audio.playClick();
        activeModal = 'none';
        renderUI(phase);
      });
      return;
    }

    if (phase === 'menu') {
      ctx.overlayEl.innerHTML = `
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
          <button class="btn btn-ghost" id="btn-hub">${hubLabel()}</button>
          <p class="hint-text">${i18n.t('dragHint')}</p>
        </div>
      `;
      document.getElementById('btn-play')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-skins')?.addEventListener('click', () => {
        ctx.audio.playClick();
        activeModal = 'skins';
        renderUI(phase);
      });
      document.getElementById('btn-settings')?.addEventListener('click', () => {
        ctx.audio.playClick();
        activeModal = 'settings';
        renderUI(phase);
      });
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    if (phase === 'paused') {
      ctx.overlayEl.innerHTML = `
        <div class="card">
          <div class="title-block"><h2 class="game-title" style="font-size:28px;">${i18n.t('paused')}</h2></div>
          <button class="btn btn-primary" id="btn-resume">${i18n.t('resume')}</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
            <button class="btn btn-secondary" id="btn-settings">${i18n.t('settings')}</button>
          </div>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-home">${i18n.t('home')}</button>
            <button class="btn btn-ghost" id="btn-hub">${hubLabel()}</button>
          </div>
        </div>
      `;
      document.getElementById('btn-resume')?.addEventListener('click', () => game.resume());
      document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-settings')?.addEventListener('click', () => {
        ctx.audio.playClick();
        activeModal = 'settings';
        renderUI(phase);
      });
      document.getElementById('btn-home')?.addEventListener('click', () => game.returnToMenu());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    const s = lastStats ?? game.getStats();
    const unlockNames = s.newlyUnlockedSkins
      .map((id) => i18n.t(`skin_${id}` as TextKey))
      .join(' / ');

    ctx.overlayEl.innerHTML = `
      <div class="card">
        <div class="title-block"><h2 class="game-title" style="font-size:28px;">${i18n.t('gameOver')}</h2></div>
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
          <button class="btn btn-ghost" id="btn-hub">${hubLabel()}</button>
        </div>
      </div>
    `;
    document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
    document.getElementById('btn-skins')?.addEventListener('click', () => {
      ctx.audio.playClick();
      activeModal = 'skins';
      renderUI(phase);
    });
    document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
  };

  renderUI('menu');

  return {
    destroy: () => {
      destroyed = true;
      game.destroy();
      ctx.hudEl.innerHTML = '';
      ctx.overlayEl.innerHTML = '';
      ctx.debugEl.innerHTML = '';
      ctx.debugEl.style.top = '';
    },
    onSharedSettingsChanged: () => {
      syncFromHub();
      i18n.setLocale(saveData.settings.locale);
      renderUI(game.getPhase());
    },
  };
}

export const neonDriftEntry: MiniGameEntry = {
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
  getRecordSummary: (locale: HubLocale) => {
    const data = loadNeonDriftSave();
    return locale === 'zh-TW'
      ? `最高分 ${data.bestScore.toLocaleString()} · 連擊 ${data.bestCombo}x`
      : `Best ${data.bestScore.toLocaleString()} · ${data.bestCombo}x Combo`;
  },
  mount: mountNeonDrift,
};
