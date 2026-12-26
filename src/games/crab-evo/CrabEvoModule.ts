import { I18n, SafeStorage } from '../../engine';
import type { HubLocale, HubMountContext, MiniGameEntry, MiniGameHandle } from '../../hub/types';
import { CrabEvoGame } from './CrabEvoGame';
import { PATH_COLORS } from './evolution';
import { CRAB_LOCALES } from './locales';
import type { CrabTextKey } from './locales';
import type { CrabPhase, CrabRunSummary, CrabSaveData, EvoCard } from './types';

const DEFAULT_SAVE: CrabSaveData = {
  bestTime: 0,
  bestKills: 0,
  clears: 0,
  totalRuns: 0,
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function loadCrabSave(): CrabSaveData {
  return new SafeStorage<CrabSaveData>('crab-evo-save', 1, DEFAULT_SAVE).load();
}

function mountCrabEvo(ctx: HubMountContext): MiniGameHandle {
  const storage = new SafeStorage<CrabSaveData>('crab-evo-save', 1, DEFAULT_SAVE);
  const saveData = storage.load();
  const i18n = new I18n<HubLocale, CrabTextKey>(ctx.getSharedSettings().locale, CRAB_LOCALES);

  let currentFps = 60;
  let lastSummary: CrabRunSummary | null = null;
  let activeChoices: EvoCard[] = [];
  let destroyed = false;

  const game = new CrabEvoGame(ctx.canvas, ctx.audio, {
    onPhaseChange: (phase, summary, choices) => {
      if (destroyed) return;
      lastSummary = summary;
      activeChoices = choices ?? [];
      renderUI(phase);
    },
    onHudUpdate: (summary, fps) => {
      if (destroyed) return;
      currentFps = fps;
      lastSummary = summary;
      renderHud(summary);
      renderDebugPanel();
    },
    onRunFinished: (summary) => {
      saveData.totalRuns += 1;
      if (summary.survivalTime > saveData.bestTime) {
        saveData.bestTime = Math.floor(summary.survivalTime);
      }
      if (summary.kills > saveData.bestKills) {
        saveData.bestKills = summary.kills;
      }
      if (summary.bossDefeated) {
        saveData.clears += 1;
      }
      storage.save(saveData);
    },
  });

  const renderHud = (s: CrabRunSummary) => {
    const xpPct = Math.min(100, Math.round((s.xp / Math.max(1, s.xpNeeded)) * 100));
    const hpPct = Math.min(100, Math.round((s.hp / Math.max(1, s.maxHp)) * 100));
    const skillReady = s.skillCooldown <= 0.05;
    const skillName = i18n.t(`skill_${s.dominantPath}` as CrabTextKey);
    const pathColor = PATH_COLORS[s.dominantPath];

    ctx.hudEl.innerHTML = `
      <div class="hud-row">
        <div class="hud-score-box">
          <div class="crab-timer">${formatTime(s.survivalTime)}${s.endlessMode ? ' ∞' : ' / 3:00'}</div>
          <div class="hud-sub">${i18n.t('level')} ${s.level} · ${i18n.t('kills')} ${s.kills}</div>
        </div>
        <div class="hud-badges">
          <span class="badge" style="color:${pathColor};border-color:${pathColor};">${i18n.t(`path_${s.dominantPath}` as CrabTextKey)}</span>
          <button class="hud-pause-btn" id="btn-pause" aria-label="Pause">II</button>
        </div>
      </div>

      <div class="crab-bars">
        <div class="bar-track"><div class="bar-fill-hp" style="width:${hpPct}%"></div></div>
        <div class="bar-track bar-track-sm"><div class="bar-fill-xp" style="width:${xpPct}%"></div></div>
      </div>

      ${
        s.bossHpRatio !== null
          ? `<div class="boss-banner">
              <div class="boss-label">${i18n.t('bossName')}</div>
              <div class="bar-track"><div class="bar-fill-boss" style="width:${Math.round(s.bossHpRatio * 100)}%"></div></div>
            </div>`
          : ''
      }

      <button
        class="skill-fab ${skillReady ? 'ready' : 'cooling'}"
        id="btn-active-skill"
        style="--skill-color: ${pathColor};"
      >
        <span class="skill-fab-label">${skillName}</span>
        <span class="skill-fab-cd">${skillReady ? 'READY' : `${s.skillCooldown.toFixed(1)}s`}</span>
      </button>
    `;

    document.getElementById('btn-pause')?.addEventListener('click', () => game.pause());
    document.getElementById('btn-active-skill')?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      game.triggerActiveSkill();
    });
  };

  const renderDebugPanel = () => {
    if (!ctx.getSharedSettings().debugEnabled) {
      ctx.debugEl.classList.add('hidden');
      return;
    }
    const dbg = game.getDebugOptions();
    ctx.debugEl.classList.remove('hidden');
    ctx.debugEl.innerHTML = `
      <span>FPS:${currentFps} · #${__APP_COMMIT__}</span>
      <div class="debug-actions">
        <button class="debug-chip ${dbg.showHitboxes ? 'on' : ''}" id="dbg-hit">BOX</button>
        <button class="debug-chip ${dbg.godMode ? 'on' : ''}" id="dbg-god">GOD</button>
        <button class="debug-chip" id="dbg-lvl">LVL+</button>
        <button class="debug-chip" id="dbg-boss">BOSS</button>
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
    document.getElementById('dbg-lvl')?.addEventListener('click', () => game.debugForceLevelUp());
    document.getElementById('dbg-boss')?.addEventListener('click', () => game.debugSpawnBossNow());
  };

  const renderUI = (phase: CrabPhase) => {
    renderDebugPanel();

    if (phase === 'playing') {
      ctx.hudEl.classList.remove('hidden');
      ctx.overlayEl.classList.add('hidden');
      return;
    }

    ctx.overlayEl.classList.remove('hidden');
    if (phase === 'menu') ctx.hudEl.classList.add('hidden');
    else ctx.hudEl.classList.remove('hidden');

    if (phase === 'menu') {
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block">
            <h1 class="crab-title">${i18n.t('title')}</h1>
            <p class="game-subtitle">${i18n.t('subtitle')}</p>
          </div>

          <div class="stat-strip">
            <div class="stat-box">
              <div class="stat-label">${i18n.t('bestTime')}</div>
              <div class="stat-val" style="color:#fde047;">${formatTime(saveData.bestTime)}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">${i18n.t('clears')}</div>
              <div class="stat-val" style="color:#86efac;">${saveData.clears}</div>
            </div>
          </div>

          <div class="path-pills">
            <span class="path-pill" style="border-color:${PATH_COLORS.offense};color:${PATH_COLORS.offense};">${i18n.t('path_offense')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.defense};color:${PATH_COLORS.defense};">${i18n.t('path_defense')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.agility};color:${PATH_COLORS.agility};">${i18n.t('path_agility')}</span>
            <span class="path-pill" style="border-color:${PATH_COLORS.forest};color:${PATH_COLORS.forest};">${i18n.t('path_forest')}</span>
          </div>

          <button class="btn btn-nature" id="btn-play">${i18n.t('play')}</button>
          <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
          <p class="hint-text">${i18n.t('hintControls')}</p>
        </div>
      `;
      document.getElementById('btn-play')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    if (phase === 'levelup') {
      const cardsHtml = activeChoices
        .map((card) => {
          const color = PATH_COLORS[card.path];
          const pathLabel = i18n.t(`path_${card.path}` as CrabTextKey);
          const name = i18n.t(`card_${card.id}_name` as CrabTextKey);
          const desc = i18n.t(`card_${card.id}_desc` as CrabTextKey);
          return `
            <button class="evo-card" data-card-id="${card.id}" style="--path-color:${color};">
              <div class="evo-card-icon">${card.icon}</div>
              <div class="evo-card-body">
                <div class="evo-card-head">
                  <span class="evo-card-name">${name}</span>
                  <span class="evo-card-path" style="color:${color};">${pathLabel}</span>
                </div>
                <div class="evo-card-desc">${desc}</div>
              </div>
            </button>
          `;
        })
        .join('');

      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block">
            <h2 class="crab-title" style="font-size:24px;">${i18n.t('levelUpTitle')}</h2>
            <p class="game-subtitle" style="margin-top:4px;">${i18n.t('levelUpHint')}</p>
          </div>
          <div class="evo-card-list">${cardsHtml}</div>
        </div>
      `;
      ctx.overlayEl.querySelectorAll<HTMLButtonElement>('[data-card-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.cardId;
          if (id) game.pickEvolution(id);
        });
      });
      return;
    }

    if (phase === 'paused') {
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block"><h2 class="crab-title" style="font-size:26px;">${i18n.t('paused')}</h2></div>
          <button class="btn btn-nature" id="btn-resume">${i18n.t('resume')}</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
            <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
          </div>
        </div>
      `;
      document.getElementById('btn-resume')?.addEventListener('click', () => game.resume());
      document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    const s = lastSummary ?? game.getSummary();
    if (phase === 'victory') {
      ctx.overlayEl.innerHTML = `
        <div class="card card-nature">
          <div class="title-block">
            <h2 class="crab-title" style="font-size:26px;">${i18n.t('victoryTitle')}</h2>
            <p class="game-subtitle">${i18n.t('victoryDesc')}</p>
          </div>
          <div class="stat-strip">
            <div class="stat-box">
              <div class="stat-label">${i18n.t('kills')}</div>
              <div class="stat-val" style="color:#fde047;">${s.kills}</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">${i18n.t('level')}</div>
              <div class="stat-val" style="color:#86efac;">Lv.${s.level}</div>
            </div>
          </div>
          <button class="btn btn-nature" id="btn-endless">${i18n.t('enterEndless')}</button>
          <div class="btn-row">
            <button class="btn btn-secondary" id="btn-restart">${i18n.t('restart')}</button>
            <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
          </div>
        </div>
      `;
      document.getElementById('btn-endless')?.addEventListener('click', () => game.continueEndless());
      document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
      document.getElementById('btn-hub')?.addEventListener('click', () => ctx.exitToHub());
      return;
    }

    // Game Over
    ctx.overlayEl.innerHTML = `
      <div class="card card-nature">
        <div class="title-block"><h2 class="crab-title" style="font-size:26px;">${i18n.t('gameOver')}</h2></div>
        <div class="stat-strip">
          <div class="stat-box">
            <div class="stat-label">${i18n.t('bestTime')}</div>
            <div class="stat-val" style="color:#fde047;">${formatTime(s.survivalTime)}</div>
          </div>
          <div class="stat-box">
            <div class="stat-label">${i18n.t('kills')}</div>
            <div class="stat-val" style="color:#86efac;">${s.kills}</div>
          </div>
        </div>
        <button class="btn btn-nature" id="btn-restart">${i18n.t('restart')}</button>
        <button class="btn btn-ghost" id="btn-hub">${i18n.t('hub')}</button>
      </div>
    `;
    document.getElementById('btn-restart')?.addEventListener('click', () => game.startRun());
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
    },
    onSharedSettingsChanged: () => {
      i18n.setLocale(ctx.getSharedSettings().locale);
      renderUI(game.getPhase());
    },
  };
}

export const crabEvoEntry: MiniGameEntry = {
  id: 'crab-evo',
  accentColor: '#e05a47',
  secondaryColor: '#5da649',
  iconSvg: `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="26" rx="14" ry="10" fill="#e05a47" stroke="#fef3c7" stroke-width="2"/><circle cx="14" cy="14" r="5" fill="#dc2626"/><circle cx="34" cy="14" r="5" fill="#dc2626"/><circle cx="19" cy="20" r="2.5" fill="#fff"/><circle cx="29" cy="20" r="2.5" fill="#fff"/></svg>`,
  badge: { 'zh-TW': '演化生存', en: 'SURVIVOR EVO' },
  title: { 'zh-TW': '萬物皆可蟹', en: 'Crab Evolution' },
  subtitle: {
    'zh-TW': '森海自動割草・攻防敏森四大突變・3分鐘首領通關',
    en: 'Wild auto-battler · 4 evolution paths · 3-min boss & endless',
  },
  getRecordSummary: (locale: HubLocale) => {
    const data = loadCrabSave();
    return locale === 'zh-TW'
      ? `通關 ${data.clears} 次 · 最長 ${formatTime(data.bestTime)}`
      : `${data.clears} Clears · Best ${formatTime(data.bestTime)}`;
  },
  mount: mountCrabEvo,
};
