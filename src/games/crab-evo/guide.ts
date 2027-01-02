import type { HubLocale } from '../../hub/types';
import {
  CREATURE_MORPH_THRESHOLD,
  FUSION_COMBINED_THRESHOLD,
  PATH_COLORS,
  PATH_STATS,
  PURE_MASTERY_SHARE_THRESHOLD,
  arePathsMutuallyExclusive,
  computePrimaryPathShare,
} from './evolution';
import type { SkillPreviewSpec } from './skillPreview';
import {
  ENV_ORGAN_VISUALS,
  HYBRID_SPECIES_CATALOG,
  SPECIES_CATALOG,
  getSpeciesStage,
} from './species';
import { getCardArtUrl, isFullSceneCardArt } from './cardArt';
import { SPRITE_MANIFEST, type SpriteKey } from './renderer/SpriteBank';
import type { CoreStatId, CrabRunSummary, EvoPath } from './types';

interface StatMeta {
  zh: string;
  en: string;
  t15Zh: string;
  t30Zh: string;
  t15En: string;
  t30En: string;
}

const STAT_META: Record<CoreStatId, StatMeta> = {
  attack: { zh: '強壯肌肉', en: 'Brawny Muscles', t15Zh: '破甲追擊', t30Zh: '震波劍氣', t15En: 'Rending', t30En: 'Shockwave' },
  lifesteal: { zh: '嗜血尖牙', en: 'Vampiric Fangs', t15Zh: '溢流血盾', t30Zh: '高上限血盾', t15En: 'Blood Shield', t30En: 'Apex Shield' },
  crit: { zh: '利爪', en: 'Razor Claws', t15Zh: '210%裂甲', t30Zh: '250%處決', t15En: '210% Crit', t30En: '250% Exec' },
  hp: { zh: '厚實體格', en: 'Stout Physique', t15Zh: '厚重背甲', t30Zh: '不滅岩甲', t15En: 'Heavy Shell', t30En: 'Immortal Shell' },
  defense: { zh: '硬質鱗甲', en: 'Hardened Scales', t15Zh: '皮甲反傷', t30Zh: '金刺震退', t15En: 'Leather Thorns', t30En: 'Gold Spikes' },
  shieldRate: { zh: '琥珀分泌', en: 'Amber Secretion', t15Zh: '自動琥珀盾', t30Zh: '破盾回血', t15En: 'Amber Shield', t30En: 'Shatter Heal' },
  attackSpeed: { zh: '疾速反射', en: 'Quick Reflexes', t15Zh: '疾風連擊', t30Zh: '狂嵐雙擊', t15En: 'Gale Cadence', t30En: 'Double Strike' },
  moveSpeed: { zh: '迅捷奔躍', en: 'Swift Stride', t15Zh: '翼膜飛空4s', t30Zh: '長尾滑翔6s', t15En: 'Glider 4s', t30En: 'Gale Wings 6s' },
  attackRange: { zh: '彈射棘刺', en: 'Launching Quills', t15Zh: '自動毒針', t30Zh: '貫穿分裂刺', t15En: 'Auto Spines', t30En: 'Split Spines' },
  stealth: { zh: '保護色', en: 'Camouflage', t15Zh: '0.3s伏擊', t30Zh: '破隱誘餌', t15En: '0.3s Ambush', t30En: 'Moss Decoy' },
  friendship: { zh: '親和氣息', en: 'Soothing Scent', t15Zh: '雙甲蟲護衛', t30Zh: '四菁英+免死', t15En: '2 Beetles', t30En: '4 Elites+Save' },
  regen: { zh: '細胞再生', en: 'Rapid Healing', t15Zh: '花冠葉簇', t30Zh: '6s生機脈衝', t15En: 'Blossom Crown', t30En: '6s Heal Pulse' },
};

const PATH_META: Record<EvoPath, { zh: string; en: string; formZh: string; formEn: string; affinityZh: string; affinityEn: string }> = {
  offense: {
    zh: '攻・劍齒山貓',
    en: 'Offense · Saber-Lynx',
    formZh: SPECIES_CATALOG['stag-crab'].speciesZh,
    formEn: SPECIES_CATALOG['stag-crab'].speciesEn,
    affinityZh: '🔥 狩獵傾向',
    affinityEn: '🔥 Hunt Affinity',
  },
  defense: {
    zh: '防・岩甲穿山甲',
    en: 'Defense · Crag Pangolin',
    formZh: SPECIES_CATALOG['armored-beetle'].speciesZh,
    formEn: SPECIES_CATALOG['armored-beetle'].speciesEn,
    affinityZh: '🛡️ 鍛甲傾向',
    affinityEn: '🛡️ Temper Affinity',
  },
  agility: {
    zh: '敏・風翼飛鼯',
    en: 'Agility · Wind Glider',
    formZh: SPECIES_CATALOG['swift-mantis'].speciesZh,
    formEn: SPECIES_CATALOG['swift-mantis'].speciesEn,
    affinityZh: '⚡ 疾行傾向',
    affinityEn: '⚡ Kinetic Affinity',
  },
  forest: {
    zh: '森・林間角鹿',
    en: 'Forest · Woodland Stag',
    formZh: SPECIES_CATALOG['forest-spirit'].speciesZh,
    formEn: SPECIES_CATALOG['forest-spirit'].speciesEn,
    affinityZh: '🌿 覓食傾向',
    affinityEn: '🌿 Forage Affinity',
  },
};

export function renderPauseEvolutionPanelHtml(s: CrabRunSummary, locale: HubLocale): string {
  const isZh = locale === 'zh-TW';
  const primary = s.dominantPath;
  const primaryPts = s.pathPoints[primary];
  const secondary = s.secondaryPath;
  const secondaryPts = secondary ? s.pathPoints[secondary] : 0;
  const combinedPts = secondary ? primaryPts + secondaryPts : primaryPts;
  const totalPts =
    s.pathPoints.offense + s.pathPoints.defense + s.pathPoints.agility + s.pathPoints.forest;
  const share =
    s.primaryPathShare ?? computePrimaryPathShare(primaryPts > 0 ? primary : null, s.pathPoints);
  const sharePct = Math.round(share * 100);
  const pureThresholdPct = Math.round(PURE_MASTERY_SHARE_THRESHOLD * 100);
  const isPureMastery = Boolean(s.pureMasteryPath);
  const isMutuallyExclusive = secondary ? arePathsMutuallyExclusive(primary, secondary) : false;
  const stage = getSpeciesStage(s.creatureForm, primaryPts, isPureMastery);

  const formLine =
    s.creatureForm === 'proto'
      ? isZh
        ? `${SPECIES_CATALOG.proto.speciesZh}（任一路線達 ${CREATURE_MORPH_THRESHOLD} 點進化，目前最高 ${primaryPts}/${CREATURE_MORPH_THRESHOLD}）`
        : `${SPECIES_CATALOG.proto.speciesEn} (Evolves at ${CREATURE_MORPH_THRESHOLD} pts, best ${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
      : isZh
        ? `已進化：${stage.nameZh}（主線 ${primaryPts} 點 · 佔比 ${sharePct}% · 成熟 ${Math.min(primaryPts, 30)}/30）`
        : `Evolved: ${stage.nameEn} (Primary ${primaryPts} pts · Share ${sharePct}% · Tier ${Math.min(primaryPts, 30)}/30)`;

  let resonanceLine: string;
  if (s.pureMasteryPath) {
    resonanceLine = isZh
      ? `✨ 純血專精「${stage.nameZh}」已啟動！（總點數 ${totalPts} ≥ ${FUSION_COMBINED_THRESHOLD}，主線佔比 ${sharePct}% ≥ ${pureThresholdPct}%，不轉融合版）`
      : `✨ Pure Mastery "${stage.nameEn}" ACTIVE! (${totalPts} pts, ${sharePct}% ≥ ${pureThresholdPct}% share)`;
  } else if (s.fusionSkill) {
    const hyb = HYBRID_SPECIES_CATALOG[s.fusionSkill as keyof typeof HYBRID_SPECIES_CATALOG];
    const hybName = hyb ? (isZh ? hyb.speciesZh : hyb.speciesEn) : s.fusionSkill;
    resonanceLine = isZh
      ? `✦ 融合亞種「${hybName}」已啟動！（主+副 = ${combinedPts} ≥ ${FUSION_COMBINED_THRESHOLD}，主線佔比 ${sharePct}% < ${pureThresholdPct}%）`
      : `✦ Hybrid "${hybName}" Fusion ACTIVE! (${combinedPts} ≥ ${FUSION_COMBINED_THRESHOLD}, share ${sharePct}% < ${pureThresholdPct}%)`;
  } else if (isMutuallyExclusive) {
    resonanceLine = isZh
      ? `⚠ 主副互斥（攻✕森、防✕敏無法融合；主線達 40pt 或佔比 ≥ ${pureThresholdPct}% 改進純血專精）`
      : `⚠ Mutually exclusive pair (Off✕For, Def✕Agi); reach 40pt Pure Mastery instead`;
  } else if (s.activeSynergy) {
    resonanceLine = isZh
      ? `★ 共鳴啟動中｜40pt 分支：主線佔比 ≥ ${pureThresholdPct}% → 純血專精；< ${pureThresholdPct}% → 雙線融合（目前 ${totalPts}/40，佔比 ${sharePct}%）`
      : `★ Synergy Active | 40pt Branch: ≥ ${pureThresholdPct}% → Pure Mastery; < ${pureThresholdPct}% → Hybrid (${totalPts}/40, ${sharePct}%)`;
  } else {
    resonanceLine = isZh
      ? `40pt 分支：純血佔比 ≥ ${pureThresholdPct}% 走專精進化；主≥15且副≥10（<${pureThresholdPct}%）走雙線融合`
      : `40pt Branch: ≥ ${pureThresholdPct}% primary share → Pure Mastery; Primary ≥15 & Secondary ≥10 (<${pureThresholdPct}%) → Hybrid`;
  }

  const affinityText = s.dominantAffinity
    ? isZh
      ? `行為傾向：${PATH_META[s.dominantAffinity].affinityZh}（主線卡加權）`
      : `Behavior Affinity: ${PATH_META[s.dominantAffinity].affinityEn} (Weighted Slot 1)`
    : isZh
      ? '行為傾向：未分化（攻擊／承傷／疾行閃避／覓食將導向對應物種）'
      : 'Behavior Affinity: Neutral (Fight / Tank / Run & Graze / Forage to steer)';

  const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  const branchesHtml = paths
    .map((path) => {
      const pts = s.pathPoints[path];
      const color = PATH_COLORS[path];
      const isPrimary = primaryPts > 0 && path === primary;
      const isSecondary = secondaryPts > 0 && path === secondary;
      const isExcluded = primaryPts > 0 && arePathsMutuallyExclusive(primary, path);
      const roleTag = isPrimary
        ? isZh
          ? '主路線'
          : 'PRIMARY'
        : isSecondary
          ? isZh
            ? '副路線'
            : 'SECONDARY'
          : isExcluded
            ? isZh
              ? '互斥'
              : 'EXCLUDED'
            : '';

      const statsHtml = PATH_STATS[path]
        .map((statId) => {
          const val = s.statPoints[statId];
          const meta = STAT_META[statId];
          const label = isZh ? meta.zh : meta.en;
          const cardId = `stat-${statId}`;
          const artUrl = getCardArtUrl(cardId);
          const artThumb = artUrl
            ? `<img class="evo-mini-thumb ${isFullSceneCardArt(cardId) ? 'full-scene' : ''}" src="${artUrl}" alt="" />`
            : '';
          let thresholdHtml: string;
          if (val >= 30) {
            thresholdHtml = `<span class="evo-threshold-pill tier2">${isZh ? `★ 30 ${meta.t30Zh}` : `★ 30 ${meta.t30En}`}</span>`;
          } else if (val >= 15) {
            thresholdHtml = `<span class="evo-threshold-pill tier1">${isZh ? `✓ 15 ${meta.t15Zh} · 差${30 - val}→30 ${meta.t30Zh}` : `✓ 15 ${meta.t15En} · ${30 - val}→30`}</span>`;
          } else {
            thresholdHtml = `<span class="evo-threshold-pill tier0">${isZh ? `15 ${meta.t15Zh} (差${15 - val})` : `15 ${meta.t15En} (-${15 - val})`}</span>`;
          }
          return `
            <div class="evo-stat-row">
              <span class="evo-stat-name">${artThumb}${label} <strong>${val}</strong></span>
              ${thresholdHtml}
            </div>
          `;
        })
        .join('');

      return `
        <div class="evo-branch-box" style="border-color:${color}55;">
          <div class="evo-branch-head">
            <span style="color:${color};font-weight:900;">${isZh ? PATH_META[path].zh : PATH_META[path].en}</span>
            <span class="evo-branch-pts">
              ${roleTag ? `<em class="evo-role-tag ${isExcluded ? 'excl' : ''}">${roleTag}</em>` : ''}
              <strong>${pts}</strong> ${isZh ? '點' : 'pts'}
            </span>
          </div>
          ${statsHtml}
        </div>
      `;
    })
    .join('');

  const weatherText =
    s.weather === 'extreme-cold'
      ? isZh
        ? `🥶 極寒${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
        : `🥶 Extreme Cold${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
      : s.weather === 'cold'
        ? isZh
          ? `❄️ 寒流 (${Math.ceil(s.weatherTimer)}s)`
          : `❄️ Cold (${Math.ceil(s.weatherTimer)}s)`
        : s.weather === 'extreme-heat'
          ? isZh
            ? `🔥 酷熱${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
            : `🔥 Extreme Heat${s.weatherTimer > 0 ? ` (${Math.ceil(s.weatherTimer)}s)` : ''}`
          : s.weather === 'heat'
            ? isZh
              ? `☀️ 熱浪 (${Math.ceil(s.weatherTimer)}s)`
              : `☀️ Heat (${Math.ceil(s.weatherTimer)}s)`
            : isZh
              ? '🌤️ 平穩'
              : '🌤️ Mild';

  const capLine = isZh
    ? `等級上限：Lv.${s.level}/${s.endlessMode ? '∞' : s.levelCap}（物種躍進基因 ${s.speciesLeapGenes}）`
    : `Level Cap: Lv.${s.level}/${s.endlessMode ? '∞' : s.levelCap} (Species Leap Genes: ${s.speciesLeapGenes})`;

  const envLine = isZh
    ? `氣候：${weatherText}｜毛皮 ${s.coldAdapt} · 汗腺 ${s.heatAdapt} · 夜視雙眼 ${s.vision} · 靈敏鼻子 ${s.perception}`
    : `Weather: ${weatherText} | Fur ${s.coldAdapt} · Sweat ${s.heatAdapt} · Keen Eyes ${s.vision} · Keen Nose ${s.perception}`;

  return `
    <div class="pause-status-panel">
      <div class="evo-summary-bar">
        <div class="evo-summary-line">${formLine}</div>
        <div class="evo-summary-sub">${resonanceLine}</div>
        <div class="evo-summary-sub" style="color:#fde68a;">${affinityText}</div>
        <div class="evo-summary-sub" style="color:#f9a8d4;">${capLine}</div>
        <div class="evo-summary-sub" style="color:#a5f3fc;">${envLine}</div>
      </div>
      <div class="pause-status-scroll">
        ${branchesHtml}
      </div>
    </div>
  `;
}

const SKILL_LABEL: Record<
  CoreStatId,
  { zh: string; en: string; descZh: string; descEn: string }
> = {
  attack: {
    zh: '巨鉗裂地',
    en: 'Pincer Slam',
    descZh: '前方扇形裂地重擊，扇面半徑與張角隨等級擴大',
    descEn: 'Forward fan-cone cleave that widens & extends with level',
  },
  lifesteal: {
    zh: '血顎噬咬',
    en: 'Crimson Maw',
    descZh: '衝刺向最近敵方突咬，期間大幅提升吸血加成並可溢流轉盾',
    descEn: 'Lunges to nearest foe to bite & boosts lifesteal for 4-5s',
  },
  crit: {
    zh: '狂爪連斬',
    en: 'Claw Flurry',
    descZh: '原地站定，朝直線方向連發穿透新月斬擊波並附加破甲',
    descEn: 'Stands still to fire linear piercing crescent slash waves',
  },
  hp: {
    zh: '岩甲震地',
    en: 'Crag Stomp',
    descZh: '大範圍震地衝擊並回復最大生命值',
    descEn: 'Wide shockwave stomp that restores max HP',
  },
  defense: {
    zh: '棘甲堡壘',
    en: 'Thorn Fort',
    descZh: '張開荊棘反傷堡壘並震退周遭敵人',
    descEn: 'Raises thorny reflect bastion & knocks back foes',
  },
  shieldRate: {
    zh: '琥珀晶盾',
    en: 'Amber Nova',
    descZh: '瞬間充能高額護盾並引爆周遭琥珀衝擊波',
    descEn: 'Grants heavy barrier shield with shockwave nova',
  },
  attackSpeed: {
    zh: '疾影閃襲',
    en: 'Mirage Rush',
    descZh: '向前高速突進並斬擊沿途敵人，附帶無敵幀',
    descEn: 'High-speed dash slash through foes with i-frames',
  },
  moveSpeed: {
    zh: '風翼升空',
    en: 'Wing Updraft',
    descZh: '振翼升空無視地形與捕獸夾，同時吹飛敵人',
    descEn: 'Takes flight over hazards & gusts enemies back',
  },
  attackRange: {
    zh: '萬針齊射',
    en: 'Spine Storm',
    descZh: '朝周圍放射多道穿透棘針並標記目標',
    descEn: 'Fires radial piercing spines that mark targets',
  },
  stealth: {
    zh: '幽影幻分',
    en: 'Moss Decoy',
    descZh: '潛行脫戰並製造 2-3 個假分身吸引野獸＋吸取周圍經驗，同時催眠近身敵人並小幅回血',
    descEn: 'Enters stealth, spawns 2-3 XP-pulling decoys, lulls close foes, sweeps XP & heals slightly',
  },
  friendship: {
    zh: '森靈呼喚',
    en: 'Swarm Call',
    descZh: '優先馴服催眠野獸並大範圍催眠其餘敵人，同時席捲周圍經驗；召喚精靈與馴服野獸皆會自動採集經驗',
    descEn: 'Tames sleeping beasts first, lulls foes & sweeps XP; spirits & tamed beasts auto-gather XP',
  },
  regen: {
    zh: '古木綻放',
    en: 'Elder Bloom',
    descZh: '大幅恢復生命（溢流轉盾）＋持續回血光環，釋放花粉催眠安撫野獸並席捲周圍經驗',
    descEn: 'Major heal (overheal shield) + regen HoT, soothing sleep pollen & sweeps nearby XP gems',
  },
};

const FUSION_LABEL: Record<string, { zh: string; en: string }> = {
  'heavy-beetle': { zh: '鱗甲裂地衝', en: 'Scale-Shell Slam' },
  'mantis-raid': { zh: '翼爪疾風斬', en: 'Wing-Claw Gust' },
  'thorn-symbiosis': { zh: '荊花苔甲陣', en: 'Thorn-Moss Bastion' },
  'phantom-swarm': { zh: '葉翼花粉潮', en: 'Leaf-Wing Pollen Gale' },
};

/**
 * Renders the live Playtest Mode inspector strip so players can immediately see
 * their evolved Forest Beast stage, dominant behavior affinity, live behavior XP breakdown,
 * active skills (Normal / APEX / Pure Mastery / Fusion / Resonance), awakened organs (15/30),
 * latest upgrade diff, and quick playtest controls.
 */
export function renderPlaytestHudHtml(
  s: CrabRunSummary,
  locale: HubLocale,
  toolsExpanded: boolean,
  godMode: boolean,
): string {
  const isZh = locale === 'zh-TW';
  const primary = s.dominantPath;
  const primaryPts = s.pathPoints[primary];
  const isPureMastery = Boolean(s.pureMasteryPath);
  const stage = getSpeciesStage(s.creatureForm, primaryPts, isPureMastery);
  const hyb = s.fusionSkill
    ? HYBRID_SPECIES_CATALOG[s.fusionSkill as keyof typeof HYBRID_SPECIES_CATALOG]
    : null;
  const formText = hyb
    ? `✦ ${isZh ? hyb.speciesZh : hyb.speciesEn}`
    : s.creatureForm === 'proto'
      ? isZh
        ? `${SPECIES_CATALOG.proto.speciesZh} (${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
        : `${SPECIES_CATALOG.proto.speciesEn} (${primaryPts}/${CREATURE_MORPH_THRESHOLD})`
      : isPureMastery
        ? `✨ ${isZh ? stage.nameZh : stage.nameEn}`
        : isZh
          ? `${PATH_META[primary].formZh}・${stage.nameZh}`
          : `${PATH_META[primary].formEn} · ${stage.nameEn}`;

  const primarySkillName = s.fusionSkill
    ? `✦ ${isZh ? FUSION_LABEL[s.fusionSkill]?.zh : FUSION_LABEL[s.fusionSkill]?.en}`
    : `${isPureMastery ? '✨ ' : s.isApexSkill ? '★ ' : ''}${isZh ? SKILL_LABEL[s.primarySkillStat].zh : SKILL_LABEL[s.primarySkillStat].en}`;

  const secondarySkillName = s.secondarySkillStat
    ? isZh
      ? SKILL_LABEL[s.secondarySkillStat].zh
      : SKILL_LABEL[s.secondarySkillStat].en
    : isZh
      ? '未解鎖'
      : 'Locked';

  // Awakened organs (15pt / 30pt)
  const organChips: string[] = [];
  for (const statId of Object.keys(s.statPoints) as CoreStatId[]) {
    const pts = s.statPoints[statId];
    if (pts >= 30) {
      const m = STAT_META[statId];
      organChips.push(
        `<span class="pt-chip tier2">★${isZh ? m.t30Zh : m.t30En}</span>`,
      );
    } else if (pts >= 15) {
      const m = STAT_META[statId];
      organChips.push(
        `<span class="pt-chip tier1">✓${isZh ? m.t15Zh : m.t15En}</span>`,
      );
    }
  }

  // Latest upgrade diff highlight
  let diffHtml = '';
  if (s.lastUpgrade) {
    const u = s.lastUpgrade;
    const parts: string[] = [];
    if (u.formChanged) {
      parts.push(isZh ? `型態→${formText}` : `Form→${formText}`);
    }
    if (u.unlockedPureMastery) {
      parts.push(isZh ? `✨純血專精→${stage.nameZh}` : `✨Pure Mastery→${stage.nameEn}`);
    } else if (u.unlockedFusion) {
      parts.push(
        isZh
          ? `融合技→${FUSION_LABEL[u.unlockedFusion]?.zh ?? u.unlockedFusion}`
          : `Fusion→${FUSION_LABEL[u.unlockedFusion]?.en ?? u.unlockedFusion}`,
      );
    } else if (u.unlockedApex) {
      parts.push(isZh ? 'APEX強化！' : 'APEX Unlocked!');
    } else if (u.primarySkillChanged) {
      parts.push(
        isZh
          ? `主招→${SKILL_LABEL[u.primarySkillStat].zh}`
          : `Skill→${SKILL_LABEL[u.primarySkillStat].en}`,
      );
    }
    for (const id of u.unlockedTier2) {
      parts.push(isZh ? `蛻變30:${STAT_META[id].t30Zh}` : `Apex30:${STAT_META[id].t30En}`);
    }
    for (const id of u.unlockedTier1) {
      parts.push(isZh ? `覺醒15:${STAT_META[id].t15Zh}` : `Tier15:${STAT_META[id].t15En}`);
    }
    if (parts.length > 0) {
      diffHtml = `<div class="pt-diff">🆕 ${parts.join(' · ')}</div>`;
    }
  }

  const ptsSummary = isZh
    ? `攻${s.pathPoints.offense} 防${s.pathPoints.defense} 敏${s.pathPoints.agility} 森${s.pathPoints.forest}`
    : `O${s.pathPoints.offense} D${s.pathPoints.defense} A${s.pathPoints.agility} F${s.pathPoints.forest}`;

  const affinityBadge = s.dominantAffinity
    ? `<span style="color:${PATH_COLORS[s.dominantAffinity]};font-weight:800;">${isZh ? PATH_META[s.dominantAffinity].affinityZh : PATH_META[s.dominantAffinity].affinityEn}</span>`
    : `<span style="opacity:0.7;">${isZh ? '未分化' : 'Neutral'}</span>`;

  const bx = s.behaviorXpBreakdown;
  const behaviorXpRow = bx
    ? `<div class="pt-row pt-skills" style="font-size:10px;opacity:0.92;">
        <span>${affinityBadge}</span>
        <span>${
          isZh
            ? `行為XP 攻${Math.round(bx.offense)}/防${Math.round(bx.defense)}/敏${Math.round(bx.agility)}/森${Math.round(bx.forest)}`
            : `ActXP O${Math.round(bx.offense)}/D${Math.round(bx.defense)}/A${Math.round(bx.agility)}/F${Math.round(bx.forest)}`
        }</span>
      </div>`
    : '';

  const masteryBits: string[] = [];
  if ((s.huntCombo ?? 0) > 0) masteryBits.push(isZh ? `🔥連擊×${s.huntCombo}` : `🔥Combo×${s.huntCombo}`);
  if ((s.temperCharge ?? 0) > 0) masteryBits.push(isZh ? `🛡️鍛甲${s.temperCharge}%` : `🛡️Temper ${s.temperCharge}%`);
  if ((s.kineticCharge ?? 0) > 0) masteryBits.push(isZh ? `⚡動能${s.kineticCharge}%` : `⚡Kinetic ${s.kineticCharge}%`);
  const masteryRow =
    masteryBits.length > 0
      ? `<div class="pt-row pt-skills" style="font-size:10px;color:#fde68a;"><span>${masteryBits.join(' · ')}</span></div>`
      : '';

  const toolsHtml = toolsExpanded
    ? `
      <div class="pt-tools">
        <button class="pt-btn" id="pt-lab">${isZh ? '📚技能總覽' : '📚Skill Lab'}</button>
        <button class="pt-btn" id="pt-lvl">LVL+</button>
        <button class="pt-btn" id="pt-gene">${isZh ? '基因+1' : 'Gene+1'}</button>
        <button class="pt-btn" id="pt-ice">${isZh ? '❄️冰原' : '❄️Ice'}</button>
        <button class="pt-btn" id="pt-fire">${isZh ? '🌋火山' : '🌋Volc'}</button>
        <button class="pt-btn" id="pt-forest">${isZh ? '🌲森林' : '🌲Home'}</button>
        <button class="pt-btn" id="pt-wth">${isZh ? '🌤️氣候' : '🌤️Wth'}</button>
        <button class="pt-btn" id="pt-night">${isZh ? '🌙日夜' : '🌙Day'}</button>
        <button class="pt-btn" id="pt-hunter">${isZh ? '🎯獵人' : '🎯Hunt'}</button>
        <button class="pt-btn" id="pt-lightning">${isZh ? '⚡雷擊' : '⚡Bolt'}</button>
        <button class="pt-btn ${godMode ? 'on' : ''}" id="pt-god">${isZh ? '🛡️無敵' : '🛡️God'}</button>
      </div>
    `
    : '';

  return `
    <div class="playtest-panel">
      <div class="pt-row">
        <span class="pt-form">🧪 ${isZh ? '型態' : 'Form'}：<strong>${formText}</strong></span>
        <span class="pt-pts">${ptsSummary}</span>
        <button class="pt-toggle-tools" id="pt-toggle-tools" type="button">${toolsExpanded ? (isZh ? '▴收合' : '▴Hide') : (isZh ? '▾工具' : '▾Tools')}</button>
      </div>
      <div class="pt-row pt-skills">
        <span>${isZh ? '主招' : 'Main'}：<strong>${primarySkillName}</strong></span>
        <span>${isZh ? '共鳴副招' : 'Sub'}：<strong>${secondarySkillName}</strong></span>
      </div>
      ${behaviorXpRow}
      ${masteryRow}
      ${diffHtml}
      ${organChips.length > 0 ? `<div class="pt-organs">${organChips.join('')}</div>` : ''}
      ${toolsHtml}
    </div>
  `;
}

export type SkillLabTab = 'forms' | 'stats' | 'env';

/**
 * Renders the embedded in-page Skill Preview viewport (live Canvas animation + exact
 * range geometry + live computed numeric parameters + replay/prev/next/Apex controls).
 */
export function renderSkillPreviewPanelHtml(
  spec: SkillPreviewSpec,
  locale: HubLocale,
  expanded: boolean,
): string {
  const isZh = locale === 'zh-TW';
  if (!expanded) {
    return `
      <div class="skill-preview-panel collapsed" style="--preview-color:${spec.accentColor};">
        <div class="skill-preview-head">
          <div class="skill-preview-titles">
            <strong style="color:${spec.accentColor};">👁 ${spec.title}</strong>
            <span class="skill-preview-sub">${spec.rangeSummary}</span>
          </div>
          <button class="lab-btn lab-btn-preview" id="preview-btn-toggle" type="button">${isZh ? '▼ 展開預覽' : '▼ Preview'}</button>
        </div>
      </div>
    `;
  }

  const metricsHtml = spec.metrics
    .map(
      (m) => `
        <div class="preview-metric ${m.accent ? 'accent' : ''}">
          <span class="preview-metric-label">${m.label}</span>
          <span class="preview-metric-val">${m.value}</span>
        </div>
      `,
    )
    .join('');

  const apexToggleHtml = spec.isFusion
    ? ''
    : `<button class="lab-btn ${spec.isApexSimulated ? 'lab-btn-apex' : ''}" id="preview-btn-apex" type="button">${
        isZh
          ? spec.isApexSimulated
            ? '★ 終極30pt：開'
            : '☆ 模擬30pt終極'
          : spec.isApexSimulated
            ? '★ 30pt Apex: ON'
            : '☆ Sim 30pt Apex'
      }</button>`;

  return `
    <div class="skill-preview-panel" style="--preview-color:${spec.accentColor};">
      <div class="skill-preview-head">
        <div class="skill-preview-titles">
          <strong style="color:${spec.accentColor};">👁 ${spec.title}</strong>
          <span class="skill-preview-sub">${spec.subtitle}</span>
        </div>
        <button class="lab-btn" id="preview-btn-toggle" type="button">${isZh ? '▲ 收合' : '▲ Hide'}</button>
      </div>

      <div class="skill-preview-stage">
        <canvas id="skill-preview-canvas" class="skill-preview-canvas" width="320" height="148"></canvas>
        <span class="skill-preview-pill-top">${spec.cooldownSummary}</span>
      </div>

      <div class="skill-preview-range-bar">
        <span class="preview-range-tag">${isZh ? '施放範圍' : 'Range'}</span>
        <strong class="preview-range-text">${spec.rangeSummary}</strong>
      </div>

      <div class="skill-preview-metrics">
        ${metricsHtml}
      </div>

      <div class="skill-preview-note">${spec.detailNote}</div>

      <div class="skill-preview-controls">
        <button class="lab-btn" id="preview-btn-prev" type="button">◀</button>
        <button class="lab-btn lab-btn-preview" id="preview-btn-replay" type="button">${isZh ? '▶ 重播' : '▶ Replay'}</button>
        ${apexToggleHtml}
        <button class="lab-btn lab-btn-cast" id="preview-btn-live-cast" type="button">${isZh ? '⚡ 實戰試放' : '⚡ Cast Live'}</button>
        <button class="lab-btn" id="preview-btn-next" type="button">▶</button>
      </div>
    </div>
  `;
}

/**
 * In-Game Skill Overview & Live Testing Lab modal.
 * Lets players inspect and preview all 4 species + 4 hybrid forms,
 * all 12 core stats & organ active skills (with in-page visual preview & exact numeric specs),
 * and all 4 stackable environmental organs during gameplay.
 */
export function renderSkillLabHtml(
  s: CrabRunSummary,
  locale: HubLocale,
  activeTab: SkillLabTab,
  godMode: boolean,
  previewSpec?: SkillPreviewSpec | null,
  previewExpanded = true,
): string {
  const isZh = locale === 'zh-TW';
  const primary = s.dominantPath;
  const primaryPts = s.pathPoints[primary];
  const isPureMastery = Boolean(s.pureMasteryPath);
  const sp = SPECIES_CATALOG[s.creatureForm];
  const stage = getSpeciesStage(s.creatureForm, primaryPts, isPureMastery);
  const hyb = s.fusionSkill
    ? HYBRID_SPECIES_CATALOG[s.fusionSkill as keyof typeof HYBRID_SPECIES_CATALOG]
    : null;

  const currentFormLabel = hyb
    ? `✦ ${isZh ? hyb.speciesZh : hyb.speciesEn}`
    : s.creatureForm === 'proto'
      ? isZh
        ? sp.speciesZh
        : sp.speciesEn
      : isPureMastery
        ? `✨ ${isZh ? stage.nameZh : stage.nameEn}`
        : isZh
          ? `${sp.speciesZh}・${stage.nameZh}`
          : `${sp.speciesEn} · ${stage.nameEn}`;

  const primarySkillLabel = s.fusionSkill
    ? `✦ ${isZh ? FUSION_LABEL[s.fusionSkill]?.zh : FUSION_LABEL[s.fusionSkill]?.en}`
    : `${isPureMastery ? '✨ ' : s.isApexSkill ? '★ ' : ''}${isZh ? SKILL_LABEL[s.primarySkillStat].zh : SKILL_LABEL[s.primarySkillStat].en}`;

  const secondarySkillLabel = s.secondarySkillStat
    ? isZh
      ? SKILL_LABEL[s.secondarySkillStat].zh
      : SKILL_LABEL[s.secondarySkillStat].en
    : isZh
      ? '尚未解鎖'
      : 'Locked';

  const currentPrimaryPreviewId =
    s.fusionSkill === 'heavy-beetle' ||
    s.fusionSkill === 'mantis-raid' ||
    s.fusionSkill === 'thorn-symbiosis' ||
    s.fusionSkill === 'phantom-swarm'
      ? s.fusionSkill
      : s.primarySkillStat;

  let tabContentHtml = '';

  if (activeTab === 'forms') {
    const speciesCards = (
      [
        { path: 'offense', form: 'stag-crab' },
        { path: 'defense', form: 'armored-beetle' },
        { path: 'agility', form: 'swift-mantis' },
        { path: 'forest', form: 'forest-spirit' },
      ] as const
    )
      .map(({ path, form }) => {
        const spec = SPECIES_CATALOG[form];
        const color = PATH_COLORS[path];
        const st0 = spec.stages[0];
        const st1 = spec.stages[1];
        const st2 = spec.stages[2];
        const st3 = spec.stages[3];
        const isCurrent = s.creatureForm === form && !s.fusionSkill;
        return `
          <div class="lab-item ${isCurrent ? 'active' : ''}" style="border-color:${color}66;">
            <div class="lab-item-head">
              <span style="color:${color};font-weight:900;">${isZh ? spec.speciesZh : spec.speciesEn}</span>
              <span class="lab-item-meta">${isZh ? PATH_META[path].zh : PATH_META[path].en} (${s.pathPoints[path]}pt)</span>
            </div>
            <div class="lab-item-desc">${isZh ? spec.silhouetteZh : spec.silhouetteEn}</div>
            <div class="lab-actions">
              <button class="lab-btn" data-lab-preset="${path}-10">10pt ${isZh ? st0.nameZh : st0.nameEn}</button>
              <button class="lab-btn" data-lab-preset="${path}-15">15pt ${isZh ? st1.nameZh : st1.nameEn}</button>
              <button class="lab-btn" data-lab-preset="${path}-30">30pt ${isZh ? st2.nameZh : st2.nameEn}</button>
              ${
                st3
                  ? `<button class="lab-btn lab-btn-apex" data-lab-preset="${path}-40">✨40pt ${isZh ? st3.nameZh : st3.nameEn}</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    const fusionCards = (
      ['heavy-beetle', 'mantis-raid', 'thorn-symbiosis', 'phantom-swarm'] as const
    )
      .map((synId) => {
        const h = HYBRID_SPECIES_CATALOG[synId];
        const fl = FUSION_LABEL[synId];
        const isCurrent = s.fusionSkill === synId;
        const isPreviewed = previewSpec?.id === synId;
        return `
          <div class="lab-item ${isCurrent ? 'active' : ''}" style="border-color:${h.palette.primary}77;">
            <div class="lab-item-head">
              <span style="color:${h.palette.primary};font-weight:900;">✦ ${isZh ? h.speciesZh : h.speciesEn}</span>
              <span class="lab-item-meta">${isZh ? fl.zh : fl.en} (40pt)</span>
            </div>
            <div class="lab-item-desc">${isZh ? h.silhouetteZh : h.silhouetteEn}</div>
            <div class="lab-actions">
              <button class="lab-btn lab-btn-preview ${isPreviewed ? 'on' : ''}" data-lab-preview="${synId}">${isZh ? '👁 預覽專屬技' : '👁 Preview'}</button>
              <button class="lab-btn lab-btn-apex" data-lab-preset="fusion-${synId}">${isZh ? '✦ 變身(40pt)' : '✦ Morph 40pt'}</button>
              <button class="lab-btn lab-btn-cast" data-lab-preset-cast="fusion-${synId}">${isZh ? '⚡ 變身並試放' : '⚡ Morph & Cast'}</button>
            </div>
          </div>
        `;
      })
      .join('');

    tabContentHtml = `
      <div class="lab-section-title">${isZh ? '單路線專精演化（10 / 15 / 30 / 40pt 純血專精 ≥70%）' : 'Single-Path Evolution (10 / 15 / 30 / 40pt Pure Mastery ≥70%)'}</div>
      ${speciesCards}
      <div class="lab-section-title">${isZh ? '雙路線融合亞種（40pt 主線佔比 <70% 融合進化）' : 'Dual-Path Hybrid Subspecies (40pt <70% Primary Share)'}</div>
      ${fusionCards}
    `;
  } else if (activeTab === 'stats') {
    const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
    tabContentHtml = paths
      .map((path) => {
        const color = PATH_COLORS[path];
        const rows = PATH_STATS[path]
          .map((statId) => {
            const pts = s.statPoints[statId];
            const m = STAT_META[statId];
            const sk = SKILL_LABEL[statId];
            const cardId = `stat-${statId}`;
            const artUrl = getCardArtUrl(cardId);
            const artThumb = artUrl
              ? `<img class="lab-mini-thumb ${isFullSceneCardArt(cardId) ? 'full-scene' : ''}" src="${artUrl}" alt="" />`
              : '';
            const isPreviewed = previewSpec?.id === statId;
            const tierBadge =
              pts >= 30
                ? `<span class="evo-threshold-pill tier2">★30 ${isZh ? m.t30Zh : m.t30En}</span>`
                : pts >= 15
                  ? `<span class="evo-threshold-pill tier1">✓15 ${isZh ? m.t15Zh : m.t15En}</span>`
                  : `<span class="evo-threshold-pill tier0">${pts}/15</span>`;
            return `
              <div class="lab-stat-row">
                <div class="lab-stat-top">
                  <span class="lab-stat-title">${artThumb}<strong>${isZh ? m.zh : m.en}</strong> (${pts}pt) · <em style="color:#fde68a;font-style:normal;">${isZh ? sk.zh : sk.en}</em></span>
                  ${tierBadge}
                </div>
                <div class="lab-stat-sub" style="color:#e2e8f0;">${
                  isZh ? `主動：${sk.descZh}` : `Active: ${sk.descEn}`
                }</div>
                <div class="lab-stat-sub">${
                  isZh
                    ? `15覺醒：${m.t15Zh} ｜ 30蛻變：${m.t30Zh}`
                    : `15: ${m.t15En} | 30: ${m.t30En}`
                }</div>
                <div class="lab-actions">
                  <button class="lab-btn lab-btn-preview ${isPreviewed ? 'on' : ''}" data-lab-preview="${statId}">${isZh ? '👁預覽' : '👁Preview'}</button>
                  <button class="lab-btn" data-lab-stat="${statId}" data-lab-val="5" data-lab-mode="add">+5</button>
                  <button class="lab-btn" data-lab-stat="${statId}" data-lab-val="15" data-lab-mode="target">→15</button>
                  <button class="lab-btn lab-btn-apex" data-lab-stat="${statId}" data-lab-val="30" data-lab-mode="target">→30</button>
                  <button class="lab-btn lab-btn-cast" data-lab-cast="${statId}">${isZh ? '⚡試放' : '⚡Cast'}</button>
                </div>
              </div>
            `;
          })
          .join('');
        return `
          <div class="lab-item" style="border-color:${color}66;">
            <div class="lab-item-head">
              <span style="color:${color};font-weight:900;">${isZh ? PATH_META[path].zh : PATH_META[path].en}</span>
              <span class="lab-item-meta">${s.pathPoints[path]} pt</span>
            </div>
            ${rows}
          </div>
        `;
      })
      .join('');
  } else {
    const envItems = [
      { cardId: 'eco-fur', val: s.coldAdapt, org: ENV_ORGAN_VISUALS[0] },
      { cardId: 'eco-sweat', val: s.heatAdapt, org: ENV_ORGAN_VISUALS[1] },
      { cardId: 'eco-vision', val: s.vision, org: ENV_ORGAN_VISUALS[2] },
      { cardId: 'eco-perception', val: s.perception, org: ENV_ORGAN_VISUALS[3] },
    ]
      .map(({ cardId, val, org }) => {
        const artUrl = getCardArtUrl(cardId);
        const artThumb = artUrl
          ? `<img class="lab-mini-thumb" src="${artUrl}" alt="" />`
          : '';
        return `
          <div class="lab-item">
            <div class="lab-item-head">
              <span class="lab-stat-title" style="color:#a5f3fc;font-weight:900;">${artThumb}${isZh ? org.nameZh : org.nameEn}</span>
              <span class="lab-item-meta">${val} / 100</span>
            </div>
            <div class="lab-item-desc">${isZh ? org.visualCueZh : org.visualCueEn}</div>
            <div class="lab-actions">
              <button class="lab-btn" data-lab-env="${cardId}" data-lab-times="1">+25</button>
              <button class="lab-btn lab-btn-apex" data-lab-env="${cardId}" data-lab-times="3">${isZh ? '直達滿級 75+' : 'Max 75+'}</button>
            </div>
          </div>
        `;
      })
      .join('');

    tabContentHtml = `
      <div class="lab-section-title">${isZh ? '可疊加環境器官外觀（套用於任意物種）' : 'Stackable Environmental Organs'}</div>
      ${envItems}
      <div class="lab-section-title">${isZh ? '即時實戰測試工具' : 'Live Combat Sandbox Tools'}</div>
      <div class="lab-item">
        <div class="lab-actions">
          <button class="lab-btn lab-btn-cast" id="lab-act-wave">${isZh ? '👾 召喚野怪波' : '👾 Spawn Wave'}</button>
          <button class="lab-btn lab-btn-apex" id="lab-act-cd">${isZh ? '⚡ 重置冷卻' : '⚡ Reset CD'}</button>
          <button class="lab-btn" id="lab-act-hunter">${isZh ? '🎯 召喚獵人' : '🎯 Hunter'}</button>
          <button class="lab-btn" id="lab-act-lightning">${isZh ? '⚡ 觸發雷擊' : '⚡ Lightning'}</button>
          <button class="lab-btn" id="lab-act-boss">${isZh ? '👑 召喚首領' : '👑 Boss'}</button>
          <button class="lab-btn" id="lab-act-wth">${isZh ? '🌤️ 切換氣候' : '🌤️ Weather'}</button>
          <button class="lab-btn" id="lab-act-night">${isZh ? '🌙 切換日夜' : '🌙 Day/Night'}</button>
          <button class="lab-btn ${godMode ? 'lab-btn-apex' : ''}" id="lab-act-god">${isZh ? (godMode ? '🛡️ 無敵：開' : '🛡️ 無敵：關') : godMode ? '🛡️ God: ON' : '🛡️ God: OFF'}</button>
        </div>
      </div>
    `;
  }

  const previewHtml = previewSpec
    ? renderSkillPreviewPanelHtml(previewSpec, locale, previewExpanded)
    : '';

  return `
    <div class="card card-nature skill-lab-card">
      <div class="title-block">
        <h2 class="crab-title" style="font-size:20px;">📚 ${isZh ? '升級技能總覽＆即時實測' : 'Skill Overview & Live Lab'}</h2>
      </div>
      <div class="lab-current-bar">
        <div class="lab-current-line">
          <span>${isZh ? '目前形態' : 'Form'}：<strong>${currentFormLabel}</strong></span>
          <span>${isZh ? '主招' : 'Primary'}：<strong>${primarySkillLabel}</strong></span>
          <span>${isZh ? '副招' : 'Secondary'}：<strong>${secondarySkillLabel}</strong></span>
        </div>
        <div class="lab-actions" style="margin-top:5px;">
          <button class="lab-btn lab-btn-preview" data-lab-preview="${currentPrimaryPreviewId}">${isZh ? '👁 預覽主招' : '👁 Preview Primary'}</button>
          ${
            s.secondarySkillStat
              ? `<button class="lab-btn lab-btn-preview" data-lab-preview="${s.secondarySkillStat}">${isZh ? '👁 預覽副招' : '👁 Preview Secondary'}</button>`
              : ''
          }
          <button class="lab-btn lab-btn-cast" id="lab-cast-current">${isZh ? '⚡ 試放主招' : '⚡ Cast Primary'}</button>
          <button class="lab-btn" data-lab-preset="proto">${isZh ? '🔄 重置幼體' : '🔄 Reset'}</button>
        </div>
      </div>
      <div id="lab-preview-mount">${previewHtml}</div>
      <div class="lab-tabs">
        <button class="lab-tab ${activeTab === 'forms' ? 'on' : ''}" data-lab-tab="forms">${isZh ? '物種與融合' : 'Species'}</button>
        <button class="lab-tab ${activeTab === 'stats' ? 'on' : ''}" data-lab-tab="stats">${isZh ? '12項升級技' : '12 Skills'}</button>
        <button class="lab-tab ${activeTab === 'env' ? 'on' : ''}" data-lab-tab="env">${isZh ? '環境＆實戰' : 'Env & Test'}</button>
      </div>
      <div class="lab-scroll">
        ${tabContentHtml}
      </div>
      <button class="btn btn-nature" id="btn-close-lab">${isZh ? '▶ 返回遊戲繼續實測' : '▶ Back to Game'}</button>
    </div>
  `;
}

const PURE_MASTERY_GUIDE: Record<
  EvoPath,
  {
    nameZh: string;
    nameEn: string;
    speciesZh: string;
    speciesEn: string;
    passiveZh: string;
    passiveEn: string;
    activeZh: string;
    activeEn: string;
  }
> = {
  offense: {
    nameZh: '✨ 專精猛攻追擊',
    nameEn: '✨ Pure Predator Follow-Up',
    speciesZh: '長鬃劍齒豹',
    speciesEn: 'Long-Mane Saber Cat',
    passiveZh: '攻系主動技威力 +25%、冷卻縮短 12%',
    passiveEn: '+25% Offense active power & -12% cooldown',
    activeZh: '施放主招時額外觸發 5 秒狩獵亢奮，並對半徑 155px 敵人追加必暴猛攻追擊',
    activeEn: 'Adds 5s Hunt Buff + guaranteed-crit 155px predator follow-up blast on cast',
  },
  defense: {
    nameZh: '✨ 玄岩護盾震波',
    nameEn: '✨ Obsidian Shield Quake',
    speciesZh: '玄岩巨穿山甲',
    speciesEn: 'Obsidian Giant Pangolin',
    passiveZh: '防系主動技威力 +25%、冷卻縮短 12%',
    passiveEn: '+25% Defense active power & -12% cooldown',
    activeZh: '施放主招時額外獲得 25% 最大血量護盾，並釋放半徑 190px 巨額防禦震波擊退敵人',
    activeEn: 'Grants bonus 25% MaxHP shield + 190px defense-scaled shockwave knockback on cast',
  },
  agility: {
    nameZh: '✨ 四翼升空・追蹤風刃',
    nameEn: '✨ Four-Wing Lift & Homing Blades',
    speciesZh: '四翼冠飛鼯',
    speciesEn: 'Four-Wing Canopy Glider',
    passiveZh: '閃避率提升至 32%、敏系主動技威力 +25%、冷卻縮短 12%',
    passiveEn: '32% evasion, +25% Agility active power & -12% cooldown',
    activeZh: '施放主招時立即振翼升空 3 秒、觸發 4 秒動能狂潮，並朝前方齊射 4 道穿透追蹤風刃',
    activeEn: 'Launches 3s flight + 4s Kinetic Surge and fires 4 piercing homing wind-blades on cast',
  },
  forest: {
    nameZh: '✨ 古樹共生',
    nameEn: '✨ Living-Canopy Symbiosis',
    speciesZh: '共生古樹鹿',
    speciesEn: 'Living-Canopy Stag',
    passiveZh: '常駐森靈護衛上限 +1、森系主動技威力 +25%、冷卻縮短 12%',
    passiveEn: '+1 permanent Forest ally cap, +25% Forest active power & -12% cooldown',
    activeZh: '施放主招時額外回復 16% 血量、催眠半徑 190px 野怪 3.5 秒、喚出 2 隻菁英精靈並席捲經驗球',
    activeEn: 'Heals 16% MaxHP, lulls foes within 190px for 3.5s, summons 2 elite spirits & sweeps XP',
  },
};

const FUSION_GUIDE: Record<
  keyof typeof HYBRID_SPECIES_CATALOG,
  {
    pairZh: string;
    pairEn: string;
    spriteKey: SpriteKey;
    descZh: string;
    descEn: string;
  }
> = {
  'heavy-beetle': {
    pairZh: '攻 + 防',
    pairEn: 'Offense + Defense',
    spriteKey: 'scale_lynx',
    descZh: '張開 4.2 秒反傷堡壘與 45% 最大血量護盾，並釋放以攻擊力＋最大血量計算的超廣域震地裂甲衝擊與破甲',
    descEn: 'Grants 4.2s Thorn Fortress + 45% MaxHP shield and unleashes a massive ATK+HP seismic slam',
  },
  'mantis-raid': {
    pairZh: '攻 + 敏',
    pairEn: 'Offense + Agility',
    spriteKey: 'wing_lynx',
    descZh: '高速長距突進斬擊並進入 3.8 秒極速連擊狀態，附帶無敵幀與高移速加成的緋刃收割',
    descEn: 'Long high-speed invulnerable dash-slash entering 3.8s Mirage Frenzy scaled by move speed',
  },
  'thorn-symbiosis': {
    pairZh: '防 + 森',
    pairEn: 'Defense + Forest',
    spriteKey: 'moss_pangolin',
    descZh: '立即回復 35% 血量、獲 30% 護盾與 3.8 秒堡壘，將半徑 240px 內最多 4 隻野怪馴服為菁英精靈（保底 2 隻）並席捲經驗球',
    descEn: 'Heals 35% HP, grants 30% shield & 3.8s Fortress, tames up to 4 foes (min 2 elite spirits) & sweeps XP',
  },
  'phantom-swarm': {
    pairZh: '敏 + 森',
    pairEn: 'Agility + Forest',
    spriteKey: 'leaf_stag',
    descZh: '進入 3.5 秒潛行並留下假分身、放射 14 道穿透追蹤毒針，同時收編最多 3 隻野怪（保底 3 隻精靈）並席捲周圍經驗球',
    descEn: '3.5s stealth + decoy, fires 14 piercing homing needles, tames up to 3 foes (min 3 spirits) & sweeps XP',
  },
};

const LINEAGE_SPRITES: Record<
  'stag-crab' | 'armored-beetle' | 'swift-mantis' | 'forest-spirit',
  { young: SpriteKey; pure: SpriteKey }
> = {
  'stag-crab': { young: 'young_lynx', pure: 'pure_lynx' },
  'armored-beetle': { young: 'young_pangolin', pure: 'pure_pangolin' },
  'swift-mantis': { young: 'young_glider', pure: 'pure_glider' },
  'forest-spirit': { young: 'young_stag', pure: 'pure_stag' },
};

function renderGuidePathProgressionHtml(isZh: boolean): string {
  const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  const pathBlocks = paths
    .map((path) => {
      const color = PATH_COLORS[path];
      const meta = PATH_META[path];
      const pure = PURE_MASTERY_GUIDE[path];
      const statsHtml = PATH_STATS[path]
        .map((statId) => {
          const sm = STAT_META[statId];
          const cardId = `stat-${statId}`;
          const artUrl = getCardArtUrl(cardId);
          const thumb = artUrl
            ? `<img class="evo-mini-thumb ${isFullSceneCardArt(cardId) ? 'full-scene' : ''}" src="${artUrl}" alt="" />`
            : '';
          return `
            <div class="guide-stat-item">
              <span class="guide-stat-left">${thumb}${isZh ? sm.zh : sm.en}</span>
              <span class="guide-stat-tiers">
                <strong>15pt</strong> ${isZh ? sm.t15Zh : sm.t15En} · <strong>30pt</strong> ${isZh ? sm.t30Zh : sm.t30En}
              </span>
            </div>
          `;
        })
        .join('');

      return `
        <div class="guide-path-block" style="border-color:${color}66;">
          <div class="guide-path-head">
            <span style="color:${color};">${isZh ? meta.zh : meta.en}</span>
            <span class="guide-path-tag">${isZh ? meta.affinityZh : meta.affinityEn}</span>
          </div>
          <div class="guide-stat-list">${statsHtml}</div>
          <div class="guide-species-sub" style="margin-top:5px;color:#fef08a;">
            ${isZh ? `40pt 純血專精（≥70%）：${pure.passiveZh}` : `40pt Pure Mastery (≥70%): ${pure.passiveEn}`}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="guide-stage-flow">
      <span class="guide-stage-chip">${isZh ? '0pt 原初幼體' : '0pt Proto'}</span>
      <span class="guide-stage-chip">${isZh ? '10pt 路線定型' : '10pt Morph'}</span>
      <span class="guide-stage-chip">${isZh ? '15pt 器官覺醒' : '15pt Awaken'}</span>
      <span class="guide-stage-chip">${isZh ? '30pt APEX 成熟' : '30pt APEX'}</span>
      <span class="guide-stage-chip">${isZh ? '40pt 純血專精 / 雙系融合' : '40pt Pure / Hybrid'}</span>
    </div>
    <p>${
      isZh
        ? '每選 1 張核心卡 <strong>+5 點</strong>（1:30 基因躍遷箱 <strong>+10 點</strong>）。主線 ≥ 15 且相容副線 ≥ 10 開啟<strong>雙系共鳴</strong>（獲副主動技）；達 40 總點時，主線佔比 <strong>≥ 70% → 純血專精</strong>，<strong>&lt; 70% → 雙路線融合亞種</strong>（互斥：攻✕森、防✕敏；可融合：攻+防、攻+敏、防+森、敏+森）。'
        : 'Each core stat card grants <strong>+5 pts</strong> (1:30 Gene Leap Chest <strong>+10 pts</strong>). Primary ≥15 + compatible Secondary ≥10 unlocks <strong>Synergy</strong> (Secondary Active). At 40 total pts: <strong>≥70% primary share → Pure Mastery</strong>; <strong>&lt;70% → Dual-Path Hybrid</strong> (Mutually exclusive: Off✕For, Def✕Agi; Compatible: Off+Def, Off+Agi, Def+For, Agi+For).'
    }</p>
    <div class="guide-path-grid">${pathBlocks}</div>
  `;
}

function renderGuideSpeciesGalleryHtml(isZh: boolean): string {
  const protoSpec = SPECIES_CATALOG.proto;
  const protoCard = `
    <div class="guide-species-card" style="border-color:${protoSpec.palette.primary}66;">
      <div class="guide-species-top">
        <div class="guide-sprite-pair">
          <img class="guide-sprite-img" src="${SPRITE_MANIFEST.proto.url}" alt="${isZh ? protoSpec.speciesZh : protoSpec.speciesEn}" />
        </div>
        <div>
          <div class="guide-species-title" style="color:${protoSpec.palette.primary};">${isZh ? `${protoSpec.speciesZh}（0–9pt 開局形態）` : `${protoSpec.speciesEn} (0–9pt Starter)`}</div>
          <div class="guide-species-sub">${isZh ? protoSpec.silhouetteZh : protoSpec.silhouetteEn}</div>
        </div>
      </div>
    </div>
  `;

  const lineageCards = (['stag-crab', 'armored-beetle', 'swift-mantis', 'forest-spirit'] as const)
    .map((form) => {
      const sp = SPECIES_CATALOG[form];
      const sprites = LINEAGE_SPRITES[form];
      const stageItems = sp.stages
        .map((st) => {
          const badge = st.requiresPureMastery
            ? isZh
              ? '40pt 純血專精'
              : '40pt Pure'
            : `${st.minPoints}pt`;
          return `<li><strong>${badge} ${isZh ? st.nameZh : st.nameEn}</strong>：${isZh ? st.visualCueZh : st.visualCueEn}</li>`;
        })
        .join('');

      return `
        <div class="guide-species-card" style="border-color:${sp.palette.primary}66;">
          <div class="guide-species-top">
            <div class="guide-sprite-pair">
              <img class="guide-sprite-img" src="${SPRITE_MANIFEST[sprites.young].url}" alt="" />
              <span class="guide-sprite-arrow">→</span>
              <img class="guide-sprite-img" src="${SPRITE_MANIFEST[sprites.pure].url}" alt="" />
            </div>
            <div>
              <div class="guide-species-title" style="color:${sp.palette.primary};">${isZh ? `${sp.speciesZh}（${sp.archetypeZh}）` : `${sp.speciesEn} (${sp.archetypeEn})`}</div>
              <div class="guide-species-sub">${isZh ? sp.silhouetteZh : sp.silhouetteEn}</div>
            </div>
          </div>
          <ul class="guide-stage-list">${stageItems}</ul>
        </div>
      `;
    })
    .join('');

  const hybridCards = (
    ['heavy-beetle', 'mantis-raid', 'thorn-symbiosis', 'phantom-swarm'] as const
  )
    .map((synId) => {
      const hyb = HYBRID_SPECIES_CATALOG[synId];
      const fg = FUSION_GUIDE[synId];
      return `
        <div class="guide-species-card" style="border-color:${hyb.palette.primary}66;">
          <div class="guide-species-top">
            <div class="guide-sprite-pair">
              <img class="guide-sprite-img" src="${SPRITE_MANIFEST[fg.spriteKey].url}" alt="${isZh ? hyb.speciesZh : hyb.speciesEn}" />
            </div>
            <div>
              <div class="guide-species-title" style="color:${hyb.palette.primary};">✦ ${isZh ? hyb.speciesZh : hyb.speciesEn} <span class="guide-path-tag">${isZh ? fg.pairZh : fg.pairEn}</span></div>
              <div class="guide-species-sub">${isZh ? hyb.silhouetteZh : hyb.silhouetteEn}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  const envOrganHtml = ENV_ORGAN_VISUALS.map(
    (org) => `<li><strong>${isZh ? org.nameZh : org.nameEn}</strong>：${isZh ? org.visualCueZh : org.visualCueEn}</li>`,
  ).join('');

  return `
    <div class="guide-species-list">
      ${protoCard}
      ${lineageCards}
    </div>
    <p style="margin-top:8px;"><strong>${isZh ? '40 點雙路線融合亞種（主線佔比 &lt; 70%）' : '40pt Dual-Path Hybrid Subspecies (&lt;70% primary share)'}</strong>：</p>
    <div class="guide-species-list">${hybridCards}</div>
    <p style="margin-top:8px;"><strong>${isZh ? '可疊加環境器官外觀（全物種通用）' : 'Stackable Environmental Organs (All Species)'}</strong>：</p>
    <ul>${envOrganHtml}</ul>
  `;
}

function renderGuideSkillsCatalogHtml(isZh: boolean): string {
  const paths: EvoPath[] = ['offense', 'defense', 'agility', 'forest'];
  const coreSkillBlocks = paths
    .map((path) => {
      const color = PATH_COLORS[path];
      const meta = PATH_META[path];
      const pure = PURE_MASTERY_GUIDE[path];
      const rows = PATH_STATS[path]
        .map((statId) => {
          const sk = SKILL_LABEL[statId];
          const sm = STAT_META[statId];
          return `
            <div class="guide-skill-row" style="border-left-color:${color};">
              <div class="guide-skill-name">
                <span>${isZh ? sk.zh : sk.en}</span>
                <span class="guide-skill-stat">${isZh ? `對應：${sm.zh}` : `Stat: ${sm.en}`}</span>
              </div>
              <div class="guide-skill-desc">${isZh ? sk.descZh : sk.descEn}</div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="guide-path-block" style="border-color:${color}55;">
          <div class="guide-path-head">
            <span style="color:${color};">${isZh ? meta.zh : meta.en}</span>
            <span class="guide-path-tag">${isZh ? '3 種器官主動技' : '3 Organ Actives'}</span>
          </div>
          <div class="guide-skill-list">
            ${rows}
            <div class="guide-skill-row" style="border-left-color:#fde047;background:rgba(42,34,12,0.45);">
              <div class="guide-skill-name">
                <span>${isZh ? pure.nameZh : pure.nameEn}</span>
                <span class="guide-skill-stat">${isZh ? `40pt 純血專精·${pure.speciesZh}` : `40pt Pure · ${pure.speciesEn}`}</span>
              </div>
              <div class="guide-skill-desc">${isZh ? pure.activeZh : pure.activeEn}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  const fusionRows = (
    ['heavy-beetle', 'mantis-raid', 'thorn-symbiosis', 'phantom-swarm'] as const
  )
    .map((synId) => {
      const fl = FUSION_LABEL[synId];
      const hyb = HYBRID_SPECIES_CATALOG[synId];
      const fg = FUSION_GUIDE[synId];
      return `
        <div class="guide-skill-row" style="border-left-color:${hyb.palette.primary};">
          <div class="guide-skill-name">
            <span style="color:${hyb.palette.primary};">✦ ${isZh ? fl.zh : fl.en}</span>
            <span class="guide-skill-stat">${isZh ? `${fg.pairZh} · ${hyb.speciesZh}` : `${fg.pairEn} · ${hyb.speciesEn}`}</span>
          </div>
          <div class="guide-skill-desc">${isZh ? fg.descZh : fg.descEn}</div>
        </div>
      `;
    })
    .join('');

  return `
    <p>${
      isZh
        ? '<strong>招式裝備規則</strong>：主主動技由<strong>主路線中點數最高的單項屬性</strong>決定（該路線達 30 點自動升格為 <strong>★ APEX</strong>）；開啟雙系共鳴可獲副主動技；進化為 <strong>40pt 純血專精（≥70%）</strong>時，副招獨立解鎖<strong>本系專精奧義</strong>（雙本系主動技）；進化為 <strong>40pt 雙路線融合亞種（&lt;70%）</strong>時，主招改為融合專屬必殺技、副招保留數值較高路線的器官技！'
        : '<strong>Skill Slot Rules</strong>: Your Primary Active is determined by the <strong>highest-point stat in your primary path</strong> (upgrades to <strong>★ APEX</strong> at 30 path pts). Unlocking Synergy adds a Secondary Active; evolving into <strong>40pt Pure Mastery (≥70%)</strong> unlocks your path’s independent <strong>Pure Mastery Ultimate</strong> as Secondary; evolving into a <strong>40pt Dual-Path Hybrid (&lt;70%)</strong> replaces Primary with the Fusion Exclusive Skill while keeping the higher-point path’s organ skill as Secondary!'
    }</p>
    <div class="guide-path-grid">${coreSkillBlocks}</div>
    <p style="margin-top:8px;"><strong>${isZh ? '40pt 雙路線融合專屬必殺技（4 種）' : '40pt Dual-Path Fusion Exclusive Skills (4)'}</strong>：</p>
    <div class="guide-skill-list">${fusionRows}</div>
  `;
}

export function renderForestKingGuideHtml(locale: HubLocale): string {
  const isZh = locale === 'zh-TW';
  const pathProgressionHtml = renderGuidePathProgressionHtml(isZh);
  const speciesGalleryHtml = renderGuideSpeciesGalleryHtml(isZh);
  const skillsCatalogHtml = renderGuideSkillsCatalogHtml(isZh);

  if (locale === 'en') {
    return `
      <div class="card card-nature guide-card">
        <div class="title-block">
          <h2 class="crab-title" style="font-size:22px;">📖 Forest King — Game Guide</h2>
          <p class="game-subtitle">Path Upgrades · Species Appearances · Complete Skills · Survival</p>
        </div>

        <div class="guide-scroll">
          <section class="guide-sec">
            <h3>1. Behavior-Driven Evolution (Lamarckian Loop)</h3>
            <p>Start as a <strong>Proto-Sprout</strong>. Your actions directly grant XP and build <strong>Behavior Affinity</strong>, softly weighting Slot 1 stat cards toward your playstyle! Reach <strong>15 pts</strong> in any stat to awaken its organ, and <strong>30 pts</strong> for <strong>Apex Metamorphosis</strong>!</p>
            <ul>
              <li><strong style="color:#e05a47;">Offense — Fight to Grow</strong>: Dealing damage &amp; kills generate Predator XP and stack <em>Predator Momentum</em> (+ATK/+ASPD).</li>
              <li><strong style="color:#d99b26;">Defense — Absorb to Temper</strong>: Raw incoming hits (even blocked by armor/shields), thorns &amp; thorn/rock terrain grant Temper XP and release <em>Tempered Shockwaves</em>.</li>
              <li><strong style="color:#2aa198;">Agility — Run, Dodge &amp; Graze</strong>: Effective travel distance (boosted while flying), full dodges &amp; near-miss grazes grant Kinetic XP and fire homing <em>Kinetic Wind-Blades</em>.</li>
              <li><strong style="color:#5da649;">Forest — Forage, Bush-Evade, Sleep, Tame &amp; Gather</strong>: Foraging (Berries 0+ → Mushrooms 10+ → Fruits 20+ → Nuts 30+), <strong>hiding in bushes to evade nearby beasts</strong>, and peaceful taming all grant Forest XP! Forest actives sweep nearby XP gems, and <strong>summoned spirits, decoys &amp; tamed beasts automatically collect XP gems</strong> for you.</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>2. Complete Path Upgrades &amp; 12 Organ Milestones</h3>
            ${pathProgressionHtml}
          </section>

          <section class="guide-sec">
            <h3>3. Species Appearances &amp; Evolution Gallery</h3>
            ${speciesGalleryHtml}
          </section>

          <section class="guide-sec">
            <h3>4. Complete Skills Encyclopedia (12 Core · 4 Pure · 4 Fusion)</h3>
            ${skillsCatalogHtml}
          </section>

          <section class="guide-sec">
            <h3>5. Harsh Wilderness, Climate &amp; Biome Breakthroughs</h3>
            <ul>
              <li><strong>Intense Climate &amp; 100pt Mastery</strong>: Frequent Cold/Heat &amp; Extreme storms (0.8s heat stun, strong cold slow, % MaxHP drain until 75 Fur/Sweat) plus dense <strong>Thorn &amp; Rock</strong> patches (negated at 20 Def). Surviving a storm naturally builds <strong>+5 Cold/Heat Adapt</strong> (up to 75); reaching <strong>100 Fur</strong> grants +14% SPD &amp; +20% Shield in Cold, while <strong>100 Sweat</strong> grants +18% ASPD &amp; +50% Regen in Heat! <strong>Wild beasts also suffer Cold slow, Heat stun, Extreme drain, Hunter shots, Bear Traps &amp; Lightning — and drop XP gems when slain by nature!</strong></li>
              <li><strong>Forest Food Chain &amp; Pacifist Stance</strong>: Wild carnivores actively hunt both you and nearby <strong>Herbivores (Forest Rabbit &amp; Moss Tortoise)</strong> — leaving XP gems behind! Predators heal when hunting herbivores; Stealth/Bush concealment suppresses accidental auto-attacks, and Forest/High-Friendship builds automatically spare herbivores &amp; sleeping beasts (plus heal peacefully near herds).</li>
              <li><strong>Irregular Forest Landmarks (Bushes, Great Trees &amp; Caves)</strong>: <strong>Keen Nose (≥25)</strong> reveals low-stat hazard alerts (🐝/🦅/🐾) before you step in!
                <br/>• <em>Bushes (Forest)</em>: Concealing heals slightly &amp; scales hide duration with Forest; <strong>Forest ≥ 10</strong> unlocks 3s bush foraging (finds wild fruit), while low Forest (&lt;10) risks <strong>🐝 Bee Sting</strong> (12s Offense debuff).
                <br/>• <em>Great Trees (Agility)</em>: <strong>Agility ≥ 15</strong> launches flight (+vision &amp; ground immunity) with small XP on a <strong>30s per-tree cooldown</strong>; low Agility (&lt;10) risks <strong>🦅 Falcon Dive</strong> (12s Defense debuff).
                <br/>• <em>Mossy Caves (Defense)</em>: Shelters from extreme weather, lightning, and <strong>Human Hunter sight</strong> (though the Hunter may lay a Bear Trap at the cave mouth)! <strong>Defense ≥ 10</strong> triggers 3s <strong>Cave Dwelling</strong> (heal + Defense XP); low Defense (&lt;10) risks <strong>🐾 Cave Beast Attack</strong> (12s Agility debuff).</li>
              <li><strong>Wilderness Vitality Rhythm</strong>: Staying active (foraging, hunting, taming, dodging, dwelling) grants <strong>✨ Vitality</strong> (+10% SPD &amp; +15% Regen), while idling stationary inside one shelter for ≥18s causes mild Shelter Fatigue until you venture out.</li>
              <li><strong>Sky Lightning Strikes</strong>: Rarer, sudden sky bolts with a shorter warning telegraph (Perception extends reaction time) that directly strip <strong>50% Max HP</strong> and briefly shock anything caught inside — players and wild beasts alike!</li>
              <li><strong>Human Hunter &amp; Bear Traps (Pure Negative Hazard)</strong>: Patrols actively with faster aim, pre-seeded wilderness Bear Traps, and will even shoot wild beasts if you stay stealthed or lure them in front! <strong>Untargetable &amp; awards ZERO XP directly</strong> (wild beasts killed by Hunter/Traps still drop XP gems).</li>
              <li><strong>Icefield (NW) &amp; Volcano (SE) — 4 Breakthrough Paths</strong>: Earn a <strong>Species Leap Gene</strong> (+6 Level Cap, repeatable every 85s) by defeating the Guardian, peacefully recruiting it, <strong>snatching its glowing Gene Crystal</strong> (Agility ≥ 15 or Flight), or <strong>tempering outside caves for 10s</strong> (Defense ≥ 15) using the 2 rim relay caves!</li>
            </ul>
          </section>

          <section class="guide-sec">
            <h3>6. 1:30 Gene Chest &amp; Multi-Path 3/6/9-Min Bosses</h3>
            <ul>
              <li><strong>Great Trees &amp; Owl</strong>: Pass through fresh Great Trees to fly (Wings); catch Owls for Full-Map Magnet (Agility raises capture chance).</li>
              <li><strong>1:30 Elite Venom Beetle &amp; 3/6/9-Min Bosses</strong>: Defeat or peacefully soothe (Forest ≥ 10, 3s) the 1:30 Elite for the Gene Leap Chest (+10 pts). Clear each Boss (including the 9:00 Elder Canopy Tyrant) via <strong>Combat</strong>, <strong>Surviving 60s</strong> (Endurance / Sky-Ghost), or <strong>Forest Peaceful Calming</strong> (Forest ≥ 20 with allies, or pure Stealth/Regen Forest ≥ 25) to unlock Endless Overdrive &amp; your path-authentic Survival Title!</li>
            </ul>
          </section>
        </div>

        <button class="btn btn-nature" id="btn-close-guide">CLOSE GUIDE</button>
      </div>
    `;
  }

  return `
    <div class="card card-nature guide-card">
      <div class="title-block">
        <h2 class="crab-title" style="font-size:22px;">📖 森林之王・遊戲說明書</h2>
        <p class="game-subtitle">路線升級・物種外觀圖鑑・招式大全・荒野生存</p>
      </div>

      <div class="guide-scroll">
        <section class="guide-sec">
          <h3>一、四大行為驅動升級（用進廢退）與 40pt 雙分支</h3>
          <p>開局為<strong>林間原初幼體</strong>，你的日常行為會直接產生經驗並累積<strong>行為傾向</strong>，自動加權主線升級卡！單項達 15 點覺醒、30 點成熟；達 40 總點數時依專精比例分流：<strong>主路線佔比 ≥ 70%</strong> 將持續發展<strong>純血專精進化</strong>（保留並強化單系主招），<strong>佔比 &lt; 70%</strong> 且相容副線達標則演化為<strong>雙路線融合亞種</strong>（攻✕森、防✕敏互斥），<strong>主招式為融合亞種專屬技能、副招式保留數值較高路線的主動技能</strong>！</p>
          <ul>
            <li><strong style="color:#e05a47;">攻・以戰養戰</strong>：對敵人造成傷害與擊殺即可直接轉化經驗，並疊加「狩獵亢奮」連擊（提升攻傷與攻速）。</li>
            <li><strong style="color:#d99b26;">防・以傷鍛甲</strong>：承受攻擊（以減傷／護盾前的原始傷害計算）、棘刺反傷與接觸<strong>荊棘／岩石</strong>地形皆獲鍛甲經驗；承傷蓄滿自動釋放「重甲反震波」，防達 20 完全免疫地形傷害。</li>
            <li><strong style="color:#2aa198;">敏・疾行與閃避擦彈</strong>：有效移動里程（飛空滑翔再加成）、閃避成功、飛空閃避與高速擦過敵人／彈幕皆獲動能經驗；蓄滿自動發射追蹤「動能風刃」，高敏並大幅提升<strong>貓頭鷹捕獲率</strong>。</li>
            <li><strong style="color:#5da649;">森・覓食、樹叢避敵、催眠馴服與協助採集</strong>：採集四階食物（<strong>漿果 0+ → 香菇 10+ → 水果 20+ → 堅果 30+</strong>）、<strong>躲在樹叢中避開附近敵人</strong>、以及和平收編皆可獲森經驗！森路線主動招會席捲周圍經驗球，且<strong>假分身、召喚精靈與降伏的野獸都會主動協助採集經驗值</strong>（並以催眠與遮蔽視野干擾追兵）。</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>二、完整路線升級與 12 項器官覺醒門檻</h3>
          ${pathProgressionHtml}
        </section>

        <section class="guide-sec">
          <h3>三、完整物種外觀圖鑑（含各階段特徵）</h3>
          ${speciesGalleryHtml}
        </section>

        <section class="guide-sec">
          <h3>四、完整招式大全（12 核心主動＋4 純血專精＋4 融合必殺）</h3>
          ${skillsCatalogHtml}
        </section>

        <section class="guide-sec">
          <h3>五、高壓森林環境（氣候、生態鏈、雷擊、獵人）與多元突破</h3>
          <ul>
            <li><strong>酷寒酷熱、自然馴化與 100 點氣候大師</strong>：氣溫變化更頻繁（15 秒前預兆，感知可再提前），熱浪中暑昏迷 0.8s、寒流大幅緩速，<strong>酷熱／極寒</strong>每秒依最大血量比例扣血（毛皮／汗腺達 75 免疫）。撐過氣候風暴會<strong>自然馴化 +5 耐冷／耐熱（上限 75）</strong>；抽滿 <strong>100 毛皮</strong>（寒區 +14% 移速／+20% 護盾）或 <strong>100 汗腺</strong>（熱區 +18% 攻速／+50% 回復）將化天災為主場！<strong>野怪與角色同樣會受冷熱緩速、中暑與極端扣血影響，死亡後同樣掉落經驗值！</strong></li>
            <li><strong>真實食物鏈與和平／掠食姿態</strong>：野生肉食動物會主動捕獵周圍的<strong>草食動物（林間野兔、苔背小龜）</strong>並掉落自然經驗球！掠食流擊殺草食動物可回血；<strong>隱身或藏身樹叢時會自動收爪不誤擊</strong>，且高森／高親和路線將自動饒恕草食動物與沉睡野獸（靠近草食群還能獲得平靜回血）。</li>
            <li><strong>不規則森林三大地形（樹叢／大樹／洞穴）</strong>：<strong>靈敏鼻子 ≥ 25</strong> 可在踏入前預警低點數地形危機（🐝／🦅／🐾）！
              <br/>• <em>樹叢（森主場）</em>：成功隱蔽可少量回血，森點數愈高隱蔽時間愈長；<strong>森 ≥ 10</strong> 待滿 3 秒觸發「採集」獲得野果；森過低（&lt;10）有風險觸發<strong>🐝 蜂螫</strong>（限時 12s 降低攻系三項之一 22%）。
              <br/>• <em>大樹（敏主場）</em>：<strong>敏 ≥ 15</strong> 觸發飛空（拉遠視野、免疫地面攻擊與陷阱）並獲少量經驗，<strong>單棵大樹 30 秒內不重複給經驗</strong>；敏過低（&lt;10）有風險觸發<strong>🦅 獵鷹追擊</strong>（限時 12s 降低防系三項之一 22%）。
              <br/>• <em>苔岩洞穴（防主場）</em>：進洞可<strong>抵擋極端冷熱扣血、高空雷擊與獵人視線</strong>（但獵人發覺你可能在洞口埋下捕獸夾）！<strong>防 ≥ 10</strong> 待滿 3 秒觸發「穴居」（回血＋防經驗）；防過低（&lt;10）有風險觸發<strong>🐾 洞穴獸襲</strong>（限時 12s 降低敏系三項之一 22%）。</li>
            <li><strong>荒野活力節奏</strong>：持續移動覓食、狩獵、馴服、閃避或穴居可維持 <strong>✨ 精力充沛</strong>（+10% 移速、+15% 回復）；在單一洞穴／樹叢原地發呆 ≥ 18 秒則會漸感倦怠（降低自然回復，踏出探索即恢復）。</li>
            <li><strong>天降雷擊（高威脅無差別天災）</strong>：出現頻次較低但預警時間短促（感知力可延長預警），未躲開將直接<strong>扣除 50% 最大血量</strong>並短暫麻痺！玩家與野怪同受直擊，被雷劈死的野怪同樣掉落經驗值。</li>
            <li><strong>人類獵人與捕獸夾（純負面天敵）</strong>：開局林間即散落荒野捕獸夾，獵人會頻繁巡邏狙擊並補設陷阱（首領戰迴避）。<strong>玩家無法攻擊獵人且受擊零經驗</strong>，但你可躲洞、隱身或誘導野怪讓<strong>獵槍射擊野怪、或使野怪誤踩捕獸夾定身致死並掉落經驗值</strong>！</li>
            <li><strong>物種躍進基因（四路線皆可重複突破）</strong>：初始上限 <strong>Lv.12</strong>；在冰原（西北）與火山（東南）邊緣設有中繼洞穴，可透過<strong>擊敗霸主、和平收編、敏≥15／飛空偷取基因結晶、或防≥15 在洞外淬鍊 10 秒</strong>取得躍進基因（85 秒重生），或過關 3:00／6:00 首領，每次上限 <strong>+6 級</strong>！</li>
          </ul>
        </section>

        <section class="guide-sec">
          <h3>六、1:30 菁英寶箱與多元通關首領戰</h3>
          <ul>
            <li><strong>1:30 菁英毒甲蟲</strong>：擊敗或<strong>森路線（森 ≥ 10）貼近和平安撫 3 秒</strong>皆可獲得<strong>基因躍遷箱</strong>（+10 點），迅速拉高單項門檻。</li>
            <li><strong>多元過關 3/6/9 分鐘首領戰</strong>：面對 3:00 森海巨顎領主、6:00 毒霧棘皇蛛與 9:00 蒼穹古樹暴君，可自由選擇<strong>正面擊殺</strong>、<strong>極限存活撐過 60 秒（堅韌／天際脫逃）</strong>、或<strong>森路線和平安撫（親和＋護衛或純隱匿／再生森 ≥ 25）</strong>皆算成功通關，結算並將依主路線與生存方式頒發專屬<strong>王者與荒野生態稱號</strong>！</li>
          </ul>
        </section>
      </div>

      <button class="btn btn-nature" id="btn-close-guide">關閉說明書</button>
    </div>
  `;
}
