import type { HubLocale } from '../../hub/types';
import {
  PATH_COLORS,
  computeActiveSkillCooldown,
  computeMantisMeleeBonus,
  computeOrganSkillPower,
  computePincerSlamCone,
} from './evolution';
import { drawFittedSprite, getLoadedSprite, type SpriteKey } from './renderer/SpriteBank';
import type { CoreStatId, CrabStats, EvoPath } from './types';

export type FusionPreviewId =
  | 'heavy-beetle'
  | 'mantis-raid'
  | 'thorn-symbiosis'
  | 'phantom-swarm';

export type SkillPreviewId = CoreStatId | FusionPreviewId;

export type PreviewVisualKind =
  | 'cone'
  | 'lunge'
  | 'wave'
  | 'quake'
  | 'fortress'
  | 'shield-nova'
  | 'dash-rush'
  | 'flight-gust'
  | 'homing-volley'
  | 'decoy-sleep'
  | 'tame-sleep'
  | 'bloom-heal'
  | 'fusion-heavy'
  | 'fusion-mantis'
  | 'fusion-thorn'
  | 'fusion-phantom';

export interface SkillPreviewMetric {
  label: string;
  value: string;
  accent?: boolean;
}

export interface SkillPreviewSpec {
  id: SkillPreviewId;
  isFusion: boolean;
  title: string;
  subtitle: string;
  accentColor: string;
  casterSprite: SpriteKey;
  isApexSimulated: boolean;
  powerMult: number;
  rangeSummary: string;
  cooldownSummary: string;
  metrics: SkillPreviewMetric[];
  detailNote: string;
  visual: {
    kind: PreviewVisualKind;
    primaryRadius: number;
    secondaryRadius?: number;
    coneHalfAngle?: number;
    dashDistance?: number;
    projectileCount?: number;
    decoyCount?: number;
    damageNumber?: number;
    healNumber?: number;
    shieldNumber?: number;
    statusTag?: string;
  };
}

export const ALL_PREVIEW_SKILL_IDS: SkillPreviewId[] = [
  'attack',
  'lifesteal',
  'crit',
  'hp',
  'defense',
  'shieldRate',
  'attackSpeed',
  'moveSpeed',
  'attackRange',
  'stealth',
  'friendship',
  'regen',
  'heavy-beetle',
  'mantis-raid',
  'thorn-symbiosis',
  'phantom-swarm',
];

export function isFusionPreviewId(id: string): id is FusionPreviewId {
  return (
    id === 'heavy-beetle' ||
    id === 'mantis-raid' ||
    id === 'thorn-symbiosis' ||
    id === 'phantom-swarm'
  );
}

const STAT_PATH_MAP: Record<CoreStatId, EvoPath> = {
  attack: 'offense',
  lifesteal: 'offense',
  crit: 'offense',
  hp: 'defense',
  defense: 'defense',
  shieldRate: 'defense',
  attackSpeed: 'agility',
  moveSpeed: 'agility',
  attackRange: 'agility',
  stealth: 'forest',
  friendship: 'forest',
  regen: 'forest',
};

const PATH_SPRITE_MAP: Record<EvoPath, SpriteKey> = {
  offense: 'pure_lynx',
  defense: 'pure_pangolin',
  agility: 'pure_glider',
  forest: 'pure_stag',
};

/**
 * Computes an exact, live-parameterized specification for any of the 16 active skills
 * (12 Organ Skills + 4 Dual-Path Fusion Exclusive Skills) directly from the engine's formulas.
 */
export function buildSkillPreviewSpec(
  skillId: SkillPreviewId,
  stats: CrabStats,
  level: number,
  locale: HubLocale,
  simulateApex?: boolean,
): SkillPreviewSpec {
  const isZh = locale === 'zh-TW';
  const primaryCd = computeActiveSkillCooldown(stats, 6.5);
  const secondaryCd = computeActiveSkillCooldown(stats, 8.0);
  const cdText = isZh
    ? `主招 ${primaryCd.toFixed(1)}s ／ 副招 ${secondaryCd.toFixed(1)}s`
    : `Primary ${primaryCd.toFixed(1)}s / Secondary ${secondaryCd.toFixed(1)}s`;
  const fusionCdText = isZh
    ? `融合主招 ${primaryCd.toFixed(1)}s`
    : `Fusion Primary ${primaryCd.toFixed(1)}s`;

  if (isFusionPreviewId(skillId)) {
    const refStat: CoreStatId =
      skillId === 'heavy-beetle'
        ? 'attack'
        : skillId === 'mantis-raid'
          ? 'attackSpeed'
          : skillId === 'thorn-symbiosis'
            ? 'defense'
            : 'attackRange';
    const power = computeOrganSkillPower(stats, refStat, true);

    if (skillId === 'heavy-beetle') {
      const radius = Math.round(stats.attackRange * 2.4 + 55);
      const dmg = Math.round((stats.attack * 2.7 + stats.maxHp * 0.35) * power);
      const shield = Math.round(stats.maxHp * 0.45);
      return {
        id: skillId,
        isFusion: true,
        title: isZh ? '✦ 鱗甲裂地衝' : '✦ Titan Juggernaut Slam',
        subtitle: isZh ? '40pt 融合專屬主招（攻＋防・鱗甲劍齒貓）' : '40pt Fusion Primary (ATK+DEF · Scale-Lynx)',
        accentColor: '#f59e0b',
        casterSprite: 'scale_lynx',
        isApexSimulated: true,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 圓形震裂・半徑 ${radius} px` : `360° Radial Slam · ${radius} px radius`,
        cooldownSummary: fusionCdText,
        metrics: [
          { label: isZh ? '施放範圍' : 'Range', value: `360° / R ${radius}px`, accent: true },
          { label: isZh ? '必暴傷害' : 'Crit Damage', value: `${dmg}`, accent: true },
          { label: isZh ? '立即護盾' : 'Barrier', value: `+${shield} (45%HP)` },
          { label: isZh ? '棘甲堡壘' : 'Fortress', value: '4.2s' },
          { label: isZh ? '擊退距離' : 'Knockback', value: '95px (Boss 24px)' },
          { label: isZh ? '技能倍率' : 'Power Mult', value: `×${power.toFixed(2)}` },
        ],
        detailNote: isZh
          ? `以自身為中心爆開半徑 ${radius}px 的全周重甲震裂（2.7×攻擊 + 35% 最大血量），全命中必暴並大幅擊退敵群，同時獲得 45% 最大血量護盾與 4.2 秒棘甲堡壘。`
          : `Unleashes a ${radius}px 360° armored quake dealing (2.7×ATK + 35% MaxHP) guaranteed crit damage with heavy knockback, plus a 45% MaxHP shield and 4.2s Thorn Fortress.`,
        visual: {
          kind: 'fusion-heavy',
          primaryRadius: radius,
          damageNumber: dmg,
          shieldNumber: shield,
          statusTag: isZh ? '堡壘 4.2s' : 'Fortress 4.2s',
        },
      };
    }

    if (skillId === 'mantis-raid') {
      const dashDist = Math.round(620 * 0.28);
      const slashRadius = Math.round(stats.attackRange * 1.9);
      const hitRadius = Math.round(stats.attackRange * 2.2);
      const dmg = Math.round(stats.attack * 2.35 * power * computeMantisMeleeBonus(stats));
      const bladeDmg = Math.round(stats.attack * 1.15 * power);
      const bladeRange = Math.round(440 * 1.6);
      return {
        id: skillId,
        isFusion: true,
        title: isZh ? '✦ 翼爪疾風斬' : '✦ Crimson Mantis Flash',
        subtitle: isZh ? '40pt 融合專屬主招（攻＋敏・翼膜飛貓）' : '40pt Fusion Primary (ATK+AGI · Wing-Lynx)',
        accentColor: '#fb7185',
        casterSprite: 'wing_lynx',
        isApexSimulated: true,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `突進 ${dashDist}px ＋ 三連斬 R ${hitRadius}px ＋ 6追蹤刃 ${bladeRange}px`
          : `Dash ${dashDist}px + 3-Arc R ${hitRadius}px + 6 Blades ${bladeRange}px`,
        cooldownSummary: fusionCdText,
        metrics: [
          { label: isZh ? '突進距離' : 'Dash', value: `${dashDist}px (0.28s)`, accent: true },
          { label: isZh ? '三連必暴傷' : 'Slash Crit', value: `${dmg}`, accent: true },
          { label: isZh ? '6追蹤風刃' : '6 Blades', value: `${bladeDmg}/枚 (穿2)` },
          { label: isZh ? '易傷標記' : 'Vulnerable', value: '3.5s' },
          { label: isZh ? '幻影攻速' : 'Frenzy', value: '3.8s (+45%)' },
          { label: isZh ? '斬擊半徑' : 'Slash Radius', value: `${slashRadius}~${hitRadius}px` },
        ],
        detailNote: isZh
          ? `高速突進 ${dashDist}px 並揮出三道弧形必暴斬擊，對半徑 ${hitRadius}px 敵人施加 3.5 秒易傷，同時散射 6 枚具穿透與追蹤能力的風刃並觸發 3.8 秒高攻速狀態。`
          : `Dashes ${dashDist}px with triple guaranteed-crit arcs (${hitRadius}px hit zone, 3.5s Vulnerable), fires 6 piercing homing blades (${bladeRange}px range), and grants 3.8s Frenzy.`,
        visual: {
          kind: 'fusion-mantis',
          primaryRadius: hitRadius,
          dashDistance: dashDist,
          projectileCount: 6,
          damageNumber: dmg,
          statusTag: isZh ? '易傷 3.5s' : 'Vuln 3.5s',
        },
      };
    }

    if (skillId === 'thorn-symbiosis') {
      const radius = 240;
      const heal = Math.round(stats.maxHp * 0.35);
      const shield = Math.round(stats.maxHp * 0.3);
      const dmg = Math.round(stats.attack * 1.85 * power);
      return {
        id: skillId,
        isFusion: true,
        title: isZh ? '✦ 荊花苔甲陣' : '✦ Thorn Grove Bastion',
        subtitle: isZh ? '40pt 融合專屬主招（防＋森・荊花苔甲獸）' : '40pt Fusion Primary (DEF+FOR · Moss Pangolin)',
        accentColor: '#a3e635',
        casterSprite: 'moss_pangolin',
        isApexSimulated: true,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 陣法 R ${radius}px（經驗掃描 260px）` : `360° Grove R ${radius}px (XP Sweep 260px)`,
        cooldownSummary: fusionCdText,
        metrics: [
          { label: isZh ? '陣法半徑' : 'Zone Radius', value: `${radius}px`, accent: true },
          { label: isZh ? '回血／護盾' : 'Heal / Shield', value: `+${heal} / +${shield}`, accent: true },
          { label: isZh ? '立即馴服' : 'Tame Cap', value: isZh ? '最多 4 隻 (16s)' : 'Up to 4 (16s)' },
          { label: isZh ? '範圍反傷' : 'Zone Damage', value: `${dmg}` },
          { label: isZh ? '棘甲堡壘' : 'Fortress', value: '3.8s' },
          { label: isZh ? '席捲經驗' : 'XP Sweep', value: 'R 260px' },
        ],
        detailNote: isZh
          ? `展開半徑 ${radius}px 荊棘苔甲陣：立即回復 35% 最大血量、獲 30% 護盾與 3.8 秒堡壘，將最多 4 隻一般野怪直接馴服為菁英精靈（保底召喚 2 隻）並席捲周圍經驗球。`
          : `Unfolds a ${radius}px Thorn Grove: restores 35% MaxHP, grants 30% shield + 3.8s Fortress, converts up to 4 mobs into elite allies (min 2 summoned), deals ${dmg} AOE damage, and sweeps XP gems.`,
        visual: {
          kind: 'fusion-thorn',
          primaryRadius: radius,
          secondaryRadius: 260,
          damageNumber: dmg,
          healNumber: heal,
          shieldNumber: shield,
          statusTag: isZh ? '馴服×4' : 'Tame ×4',
        },
      };
    }

    // phantom-swarm
    const needleDmg = Math.round(stats.attack * 1.3 * power);
    const needleRange = Math.round(430 * 1.9);
    return {
      id: skillId,
      isFusion: true,
      title: isZh ? '✦ 葉翼花粉潮' : '✦ Phantom Swarm Volley',
      subtitle: isZh ? '40pt 融合專屬主招（敏＋森・葉翼角鹿）' : '40pt Fusion Primary (AGI+FOR · Leaf-Wing Stag)',
      accentColor: '#2dd4bf',
      casterSprite: 'leaf_stag',
      isApexSimulated: true,
      powerMult: Number(power.toFixed(2)),
      rangeSummary: isZh
        ? `360° 14枚追蹤分裂針 ${needleRange}px ＋ 馴服 R 230px`
        : `360° 14 Homing Split Needles ${needleRange}px + Tame R 230px`,
      cooldownSummary: fusionCdText,
      metrics: [
        { label: isZh ? '毒針射程' : 'Needle Range', value: `360° / ${needleRange}px`, accent: true },
        { label: isZh ? '14追蹤分裂針' : '14 Needles', value: `${needleDmg}/枚 (穿2)`, accent: true },
        { label: isZh ? '隱身＆假分身' : 'Stealth+Decoy', value: '3.5s (1個)' },
        { label: isZh ? '馴服／精靈' : 'Tame/Allies', value: isZh ? '3隻 (R 230px)' : '3 Allies (R 230px)' },
        { label: isZh ? '花粉標記' : 'Pollen Mark', value: isZh ? '命中標記＋分裂' : 'Marks + Splits' },
        { label: isZh ? '席捲經驗' : 'XP Sweep', value: 'R 270px' },
      ],
      detailNote: isZh
        ? `進入 3.5 秒隱身並在原地留下翡翠假分身，向 360° 射出 14 枚具追蹤、穿透 2 次與分裂效果的花粉毒針，同時馴服半徑 230px 內最多 3 隻野怪並席捲 270px 經驗球。`
        : `Enters 3.5s Stealth leaving a Moss Decoy, fires 14 homing splitting needles (${needleRange}px range, 2 pierce), charms up to 3 mobs within 230px into elite allies, and sweeps XP gems within 270px.`,
      visual: {
        kind: 'fusion-phantom',
        primaryRadius: 230,
        secondaryRadius: 270,
        projectileCount: 14,
        decoyCount: 1,
        damageNumber: needleDmg,
        statusTag: isZh ? '隱身 3.5s' : 'Stealth 3.5s',
      },
    };
  }

  // === 12 ORGAN SKILLS ===
  const path = STAT_PATH_MAP[skillId];
  const color = PATH_COLORS[path];
  const casterSprite = PATH_SPRITE_MAP[path];
  const statPts = stats.statPoints[skillId];
  const isApex = simulateApex ?? stats.isApexSkill;
  const effectivePts = simulateApex ? Math.max(30, statPts) : statPts;
  const power = computeOrganSkillPower(stats, skillId, isApex);

  switch (skillId) {
    case 'attack': {
      const cone = computePincerSlamCone(level, stats.attackRange, effectivePts, isApex);
      const deg = Math.round(((cone.halfAngle * 2) * 180) / Math.PI);
      const dmg = Math.round(stats.attack * 2.55 * power * computeMantisMeleeBonus(stats));
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '巨鉗裂地' : 'Titan Pincer Slam',
        subtitle: isZh ? '攻系主動技（強壯肌肉）・前方扇形重擊' : 'Offense Active (Brawny Muscles) · Frontal Fan Cleave',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `前方扇形・半徑 ${cone.radius}px ・ 張角 ${deg}°`
          : `Frontal Fan · R ${cone.radius}px · ${deg}° Arc`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '扇形半徑' : 'Cone Radius', value: `${cone.radius}px (Lv.${level})`, accent: true },
          { label: isZh ? '扇形張角' : 'Cone Arc', value: `${deg}°`, accent: true },
          { label: isZh ? '必暴傷害' : 'Crit Damage', value: `${dmg}` },
          { label: isZh ? '擊退距離' : 'Knockback', value: '78px (Boss 20px)' },
          { label: isZh ? '自動鎖敵' : 'Auto-Aim', value: `R ${cone.radius + 90}px` },
          { label: isZh ? '技能倍率' : 'Power Mult', value: `×${power.toFixed(2)}` },
        ],
        detailNote: isZh
          ? `朝最近敵方方向揮出必暴扇形重擊，半徑與張角隨角色等級持續擴大（每升 1 級半徑 +4.5px、張角 +2.9°；30pt 終極再大幅加寬），命中大幅擊退敵人。`
          : `Sweeps a guaranteed-crit frontal fan cone toward the nearest foe. Radius and arc angle scale continuously with player level (+4.5px & +2.9° per level; extra wide at 30pt Apex) and knock targets back.`,
        visual: {
          kind: 'cone',
          primaryRadius: cone.radius,
          coneHalfAngle: cone.halfAngle,
          damageNumber: dmg,
          statusTag: isZh ? `扇角 ${deg}°` : `${deg}° Cone`,
        },
      };
    }

    case 'lifesteal': {
      const biteRadius = Math.round((isApex ? 96 : 78) + Math.min(26, effectivePts * 0.6));
      const dmg = Math.round(stats.attack * 2.35 * power);
      const buffDur = isApex ? 5.0 : 4.0;
      const bonusRate = Math.min(0.45, (isApex ? 0.26 : 0.18) + effectivePts * 0.004);
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '血顎噬咬' : 'Crimson Maw',
        subtitle: isZh ? '攻系主動技（嗜血尖牙）・鎖敵衝刺突咬' : 'Offense Active (Vampiric Fangs) · Homing Lunge Bite',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `偵測 380px → 衝刺最遠 240px ＋ 噬咬 R ${biteRadius}px`
          : `Detect 380px → Lunge ≤240px + Bite R ${biteRadius}px`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '衝刺距離' : 'Lunge Dist', value: '≤240px (0.16s)', accent: true },
          { label: isZh ? '噬咬半徑' : 'Bite Radius', value: `${biteRadius}px`, accent: true },
          { label: isZh ? '突咬必暴傷' : 'Bite Crit', value: `${dmg}` },
          { label: isZh ? '吸血加成' : 'Lifesteal Buff', value: `+${Math.round(bonusRate * 100)}% (${buffDur}s)` },
          { label: isZh ? '突進無敵' : 'I-Frames', value: '0.32s' },
          { label: isZh ? '索敵距離' : 'Seek Range', value: '380px' },
        ],
        detailNote: isZh
          ? `自動鎖定 380px 內最近敵人，於 0.16 秒內高速突進至目標身前（含 0.32s 無敵幀）發動半徑 ${biteRadius}px 必暴撕咬，並立即開啟 ${buffDur} 秒 +${Math.round(bonusRate * 100)}% 高額吸血狀態。`
          : `Locks onto the nearest foe within 380px, lunges up to 240px in 0.16s (with 0.32s invulnerability) for a ${biteRadius}px guaranteed-crit bite, and activates +${Math.round(bonusRate * 100)}% bonus Lifesteal for ${buffDur}s.`,
        visual: {
          kind: 'lunge',
          primaryRadius: biteRadius,
          dashDistance: 170,
          damageNumber: dmg,
          healNumber: Math.max(8, Math.round(dmg * (stats.lifesteal + bonusRate))),
          statusTag: isZh ? `吸血+${Math.round(bonusRate * 100)}%` : `Drain +${Math.round(bonusRate * 100)}%`,
        },
      };
    }

    case 'crit': {
      const waveCount = 3 + (effectivePts >= 15 ? 1 : 0) + (isApex ? 2 : 0);
      const spd = isApex ? 640 : 560;
      const waveRange = Math.round(spd * 0.85);
      const waveWidth = (isApex ? 17 : 14) * 2;
      const dmg = Math.round(stats.attack * 1.4 * power);
      const pierce = isApex ? 6 : 4;
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '狂爪連斬' : 'Feral Claw Flurry',
        subtitle: isZh ? '攻系主動技（利爪）・原地直線斬波連射' : 'Offense Active (Razor Claws) · Stationary Linear Waves',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `原地直線射程 ${waveRange}px × 波寬 ${waveWidth}px（連發 ×${waveCount}）`
          : `Stationary Line ${waveRange}px × ${waveWidth}px (×${waveCount} Waves)`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '直線射程' : 'Line Range', value: `${waveRange}px`, accent: true },
          { label: isZh ? '連射波數' : 'Waves', value: `×${waveCount} (間隔0.08s)`, accent: true },
          { label: isZh ? '單波必暴傷' : 'Wave Crit', value: `${dmg} (總${dmg * waveCount})` },
          { label: isZh ? '斬波寬度' : 'Wave Width', value: `${waveWidth}px` },
          { label: isZh ? '單波穿透' : 'Pierce', value: `${pierce} 隻` },
          { label: isZh ? '施放站位' : 'Stance', value: isZh ? '原地不動' : 'Stationary' },
        ],
        detailNote: isZh
          ? `角色停駐原地不位移，朝最近目標直線連射 ${waveCount} 道高速必暴月牙斬波（射程 ${waveRange}px、每道穿透 ${pierce} 隻敵人），適合精準走位與安全距離爆發輸出。`
          : `Holds position and fires ${waveCount} rapid guaranteed-crit crescent slash waves straight toward the nearest foe (${waveRange}px range, ${pierce} pierce each) for safe precision burst.`,
        visual: {
          kind: 'wave',
          primaryRadius: waveRange,
          projectileCount: waveCount,
          damageNumber: dmg,
          statusTag: isZh ? `原地×${waveCount}波` : `×${waveCount} Waves`,
        },
      };
    }

    case 'hp': {
      const radius = (isApex ? 200 : 160) + Math.min(45, effectivePts);
      const dmg = Math.round((stats.maxHp * 0.42 + stats.attack) * power);
      const heal = Math.round(stats.maxHp * Math.min(0.45, 0.2 + effectivePts * 0.004));
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '泰坦衝壓' : 'Titan Shell Quake',
        subtitle: isZh ? '防系主動技（厚實體格）・最大血量比例震波' : 'Defense Active (Stout Physique) · MaxHP Radial Quake',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 圓形震波・半徑 ${radius}px` : `360° Shockwave · R ${radius}px`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '震波半徑' : 'Radius', value: `360° / R ${radius}px`, accent: true },
          { label: isZh ? '震波傷害' : 'Damage', value: `${dmg} (42%HP+ATK)`, accent: true },
          { label: isZh ? '即時回血' : 'Instant Heal', value: `+${heal}` },
          { label: isZh ? '擊退距離' : 'Knockback', value: '75px (Boss 16px)' },
          { label: isZh ? '技能倍率' : 'Power Mult', value: `×${power.toFixed(2)}` },
        ],
        detailNote: isZh
          ? `以龐大體魄重壓地面，對半徑 ${radius}px 內所有敵人造成（42% 最大血量 + 攻擊）的範圍傷害並擊退，同時立即回復 ${heal} 點生命。`
          : `Slams the ground for a ${radius}px shockwave dealing (42% MaxHP + ATK) damage with knockback while immediately restoring ${heal} HP.`,
        visual: {
          kind: 'quake',
          primaryRadius: radius,
          damageNumber: dmg,
          healNumber: heal,
          statusTag: isZh ? `擊退 75px` : 'Push 75px',
        },
      };
    }

    case 'defense': {
      const radius = (isApex ? 175 : 135) + Math.min(40, effectivePts);
      const dmg = Math.round(stats.attack * 1.55 * power);
      const dur = Number(Math.min(7.0, (isApex ? 4.6 : 3.6) + effectivePts * 0.04).toFixed(1));
      const heal = Math.round(stats.maxHp * Math.min(0.32, 0.14 + effectivePts * 0.003));
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '棘甲堡壘' : 'Thorn Fortress',
        subtitle: isZh ? '防系主動技（硬質鱗甲）・減傷反傷堡壘' : 'Defense Active (Hardened Scales) · Reflect & Fortify',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 棘刺反震・半徑 ${radius}px` : `360° Thorn Pulse · R ${radius}px`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '反震半徑' : 'Pulse Radius', value: `360° / R ${radius}px`, accent: true },
          { label: isZh ? '堡壘持續' : 'Fortress Dur', value: `${dur}s`, accent: true },
          { label: isZh ? '反震傷害' : 'Pulse Damage', value: `${dmg}` },
          { label: isZh ? '即時回血' : 'Instant Heal', value: `+${heal}` },
          { label: isZh ? '堡壘效果' : 'Fortress Buff', value: isZh ? '高額減傷＋強化反傷' : 'Heavy DR + Thorns' },
        ],
        detailNote: isZh
          ? `立即張開 ${dur} 秒棘甲堡壘（大幅減免傷害並強化棘刺反傷），同時對半徑 ${radius}px 內敵群釋放反震傷害並回復 ${heal} 點血量。`
          : `Activates Thorn Fortress for ${dur}s (strong damage reduction + boosted reflect), blasts foes within ${radius}px for ${dmg} damage, and restores ${heal} HP.`,
        visual: {
          kind: 'fortress',
          primaryRadius: radius,
          damageNumber: dmg,
          healNumber: heal,
          statusTag: isZh ? `堡壘 ${dur}s` : `Fortress ${dur}s`,
        },
      };
    }

    case 'shieldRate': {
      const radius = 150;
      const shieldGain = Math.round(
        stats.maxHp * Math.min(0.65, 0.32 + effectivePts * 0.006 + (isApex ? 0.08 : 0)),
      );
      const dmg = Math.round(stats.attack * 1.35 * power);
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '琥珀晶盾' : 'Amber Crystal Nova',
        subtitle: isZh ? '防系主動技（琥珀分泌）・厚實晶盾爆發' : 'Defense Active (Amber Secretion) · Heavy Barrier Nova',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 晶盾衝擊・半徑 ${radius}px` : `360° Crystal Nova · R ${radius}px`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '爆發半徑' : 'Nova Radius', value: `360° / R ${radius}px`, accent: true },
          { label: isZh ? '護盾量' : 'Shield Gain', value: `+${shieldGain}`, accent: true },
          { label: isZh ? '護盾上限比' : 'Shield Cap', value: '≤65% MaxHP' },
          { label: isZh ? '爆發傷害' : 'Nova Damage', value: `${dmg}` },
          { label: isZh ? '技能倍率' : 'Power Mult', value: `×${power.toFixed(2)}` },
        ],
        detailNote: isZh
          ? `瞬間凝結最高可達 65% 最大血量的厚實琥珀晶盾（本次 +${shieldGain}），並對周圍 ${radius}px 內敵人造成晶體震盪傷害。`
          : `Conjures a thick amber barrier (+${shieldGain}, scaling up to 65% MaxHP) while blasting nearby enemies within ${radius}px for ${dmg} damage.`,
        visual: {
          kind: 'shield-nova',
          primaryRadius: radius,
          damageNumber: dmg,
          shieldNumber: shieldGain,
          statusTag: isZh ? `護盾+${shieldGain}` : `Shield +${shieldGain}`,
        },
      };
    }

    case 'attackSpeed': {
      const dashDist = Math.round(560 * 0.24);
      const frenzyDur = Number(Math.min(6.5, (isApex ? 4.4 : 3.4) + effectivePts * 0.04).toFixed(1));
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '疾影閃襲' : 'Gale Mirage Rush',
        subtitle: isZh ? '敏系主動技（疾速反射）・無敵突進＋攻速狂熱' : 'Agility Active (Quick Reflexes) · Invuln Dash + Frenzy',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `定向疾衝 ${dashDist}px（0.24s）` : `Directional Dash ${dashDist}px (0.24s)`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '衝刺距離' : 'Dash Dist', value: `${dashDist}px (560px/s)`, accent: true },
          { label: isZh ? '攻速增益' : 'ASPD Buff', value: `+45% (${frenzyDur}s)`, accent: true },
          { label: isZh ? '閃避無敵' : 'I-Frames', value: '0.45s' },
          { label: isZh ? '殘影分身' : 'Afterimages', value: '×3' },
        ],
        detailNote: isZh
          ? `朝面向方向高速疾衝 ${dashDist}px 並留下 3 道青色殘影，期間獲得 0.45 秒無敵幀，結束後維持 ${frenzyDur} 秒 +45% 攻擊速度狂熱。`
          : `Dashes ${dashDist}px forward with 3 afterimages and 0.45s full invulnerability, entering a ${frenzyDur}s +45% Attack Speed mirage frenzy.`,
        visual: {
          kind: 'dash-rush',
          primaryRadius: dashDist,
          dashDistance: dashDist,
          statusTag: isZh ? `攻速+45% ${frenzyDur}s` : `+45% ASPD ${frenzyDur}s`,
        },
      };
    }

    case 'moveSpeed': {
      const radius = 150;
      const flightDur = Number(Math.min(7.5, (isApex ? 4.8 : 3.5) + effectivePts * 0.04).toFixed(1));
      const dmg = Math.round(stats.attack * 1.15 * power);
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '皇翼升空' : 'Winged Updraft',
        subtitle: isZh ? '敏系主動技（迅捷奔躍）・原地起飛滑翔＋氣流推敵' : 'Agility Active (Swift Stride) · Instant Flight + Gust',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 氣流推敵 R ${radius}px ＋ 飛空 ${flightDur}s` : `360° Gust R ${radius}px + Flight ${flightDur}s`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '起飛氣流' : 'Gust Radius', value: `360° / R ${radius}px`, accent: true },
          { label: isZh ? '飛空時間' : 'Flight Time', value: `${flightDur}s`, accent: true },
          { label: isZh ? '氣流傷害' : 'Gust Damage', value: `${dmg}` },
          { label: isZh ? '擊退距離' : 'Knockback', value: '72px (Boss 14px)' },
          { label: isZh ? '起飛無敵' : 'I-Frames', value: '0.40s' },
        ],
        detailNote: isZh
          ? `無需大樹即可原地振翼升空 ${flightDur} 秒（閃避地面敵人並擴大視野、獲得飛空里程經驗加成），起飛氣流震飛半徑 ${radius}px 內敵人並具 0.4 秒無敵。`
          : `Launches directly into ${flightDur}s of aerial flight (dodging ground foes with zoomed-out vision and boosted Kinetic XP) while blasting foes within ${radius}px back.`,
        visual: {
          kind: 'flight-gust',
          primaryRadius: radius,
          damageNumber: dmg,
          statusTag: isZh ? `飛空 ${flightDur}s` : `Fly ${flightDur}s`,
        },
      };
    }

    case 'attackRange': {
      const spikes = 10 + Math.min(8, Math.floor(effectivePts / 5)) + (isApex ? 4 : 0);
      const needleRange = Math.round(410 * 1.8);
      const dmg = Math.round(stats.attack * 1.15 * power);
      const pierce = isApex ? 2 : 1;
      const canSplit = effectivePts >= 30;
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '萬針齊射' : 'Homing Spine Storm',
        subtitle: isZh ? '敏系主動技（彈射棘刺）・360° 自動追蹤齊射' : 'Agility Active (Launching Quills) · 360° Homing Volley',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh ? `360° 追蹤射程 ${needleRange}px（×${spikes}枚）` : `360° Homing ${needleRange}px (×${spikes})`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '追蹤射程' : 'Max Range', value: `${needleRange}px (410px/s)`, accent: true },
          { label: isZh ? '齊射針數' : 'Needles', value: `×${spikes} 枚`, accent: true },
          { label: isZh ? '單針傷害' : 'Per Needle', value: `${dmg}` },
          { label: isZh ? '穿透次數' : 'Pierce', value: `${pierce}` },
          { label: isZh ? '30pt 分裂彈' : '30pt Split', value: canSplit ? (isZh ? '已啟用' : 'Active') : (isZh ? '未解鎖' : 'Locked') },
        ],
        detailNote: isZh
          ? `向 360° 齊射 ${spikes} 枚自動鎖敵追蹤毒針（最遠射程 ${needleRange}px、穿透 ${pierce} 次），射程達 30pt 覺醒後命中敵人還會觸發二次分裂散射。`
          : `Fires ${spikes} auto-tracking spines in 360° (${needleRange}px range, ${pierce} pierce). At 30pt Range, hits split into secondary projectiles.`,
        visual: {
          kind: 'homing-volley',
          primaryRadius: 210,
          projectileCount: spikes,
          damageNumber: dmg,
          statusTag: isZh ? `追蹤×${spikes}` : `×${spikes} Homing`,
        },
      };
    }

    case 'stealth': {
      const dur = Number(Math.min(7.0, (isApex ? 5.2 : 4.0) + effectivePts * 0.045).toFixed(1));
      const decoyCount = isApex ? 3 : 2;
      const lullRadius = isApex ? 165 : 140;
      const gemSweep = Math.round(lullRadius * 1.5);
      const sleepDur = isApex ? 3.2 : 2.5;
      const heal = Math.round(stats.maxHp * (isApex ? 0.12 : 0.08));
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '幽影幻分' : 'Phantom Decoys',
        subtitle: isZh ? '森系主動技（保護色）・假分身＋隱身＋催眠＋吸經驗' : 'Forest Active (Camouflage) · Decoys + Sleep + XP Sweep',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `催眠 R ${lullRadius}px（經驗掃描 ${gemSweep}px）`
          : `Sleep R ${lullRadius}px (XP Sweep ${gemSweep}px)`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '催眠半徑' : 'Sleep Radius', value: `${lullRadius}px (${sleepDur}s)`, accent: true },
          { label: isZh ? '假分身數' : 'Decoys', value: `×${decoyCount} (${dur}s)`, accent: true },
          { label: isZh ? '隱身時間' : 'Stealth Dur', value: `${dur}s` },
          { label: isZh ? '即時回血' : 'Heal', value: `+${heal} (${isApex ? '12%' : '8%'}HP)` },
          { label: isZh ? '席捲經驗' : 'XP Sweep', value: `R ${gemSweep}px` },
        ],
        detailNote: isZh
          ? `立即隱身 ${dur} 秒並在身旁製造 ${decoyCount} 個嘲諷假分身（分身會協助吸收附近經驗球），同時催眠半徑 ${lullRadius}px 內野怪 ${sleepDur} 秒、回復 ${heal} 血量並席捲 ${gemSweep}px 內經驗球。`
          : `Enters ${dur}s Stealth and spawns ${decoyCount} taunt decoys (which also collect XP gems), puts foes within ${lullRadius}px to sleep for ${sleepDur}s, heals ${heal} HP, and sweeps XP within ${gemSweep}px.`,
        visual: {
          kind: 'decoy-sleep',
          primaryRadius: lullRadius,
          secondaryRadius: gemSweep,
          decoyCount,
          healNumber: heal,
          statusTag: isZh ? `分身×${decoyCount} 催眠` : `×${decoyCount} Decoys`,
        },
      };
    }

    case 'friendship': {
      const castRadius = (isApex ? 280 : 225) + Math.min(85, effectivePts * 2);
      const sleepRadius = Math.round(castRadius * 1.25);
      const maxConvert = Math.min(6, 3 + Math.floor(effectivePts / 10) + (isApex ? 2 : 0));
      const sleepDur = isApex ? 6.5 : 4.5;
      const allyDmg = Math.round(stats.attack * 0.85 * power);
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '森靈呼喚' : 'Wilderness Charm',
        subtitle: isZh ? '森系主動技（親和氣息）・馴服野獸＋大範圍催眠' : 'Forest Active (Soothing Scent) · Tame Beasts + Wide Sleep',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `馴服 R ${castRadius}px ＋ 外圈催眠＆吸經驗 R ${sleepRadius}px`
          : `Tame R ${castRadius}px + Outer Sleep/Sweep R ${sleepRadius}px`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '馴服半徑' : 'Tame Radius', value: `${castRadius}px`, accent: true },
          { label: isZh ? '催眠＆採集' : 'Sleep/Sweep', value: `${sleepRadius}px (${sleepDur}s)`, accent: true },
          { label: isZh ? '最多馴服' : 'Max Tame', value: isZh ? `${maxConvert} 隻 (保底2精靈)` : `${maxConvert} (min 2)` },
          { label: isZh ? '友軍攻擊' : 'Ally Damage', value: `${allyDmg} (16s)` },
          { label: isZh ? '優先對象' : 'Priority', value: isZh ? '優先馴服睡眠目標' : 'Sleeping Foes First' },
        ],
        detailNote: isZh
          ? `優先將半徑 ${castRadius}px 內處於睡眠或鄰近的野怪（最多 ${maxConvert} 隻）收編為己方戰鬥與採集精靈，並讓外圈 ${sleepRadius}px 內剩餘野怪沉睡 ${sleepDur} 秒、席捲經驗球。`
          : `Prioritizes taming sleeping or nearby beasts within ${castRadius}px (up to ${maxConvert}, min 2 spirit helpers) that fight and collect XP, puts remaining foes within ${sleepRadius}px to sleep for ${sleepDur}s, and sweeps XP gems.`,
        visual: {
          kind: 'tame-sleep',
          primaryRadius: castRadius,
          secondaryRadius: sleepRadius,
          statusTag: isZh ? `馴服×${maxConvert} 催眠` : `Tame ×${maxConvert}`,
        },
      };
    }

    case 'regen': {
      const radius = (isApex ? 235 : 185) + Math.min(40, effectivePts);
      const gemSweep = Math.round(radius * 1.35);
      const healAmt = Math.round(
        stats.maxHp * Math.min(0.6, 0.35 + effectivePts * 0.005 + (isApex ? 0.1 : 0)),
      );
      const hotDur = isApex ? 7.0 : 5.0;
      const sleepDur = isApex ? 5.5 : 4.0;
      return {
        id: skillId,
        isFusion: false,
        title: isZh ? '古木綻放' : 'Elder Bloom',
        subtitle: isZh ? '森系主動技（細胞再生）・高額治療＋溢出護盾＋安撫催眠' : 'Forest Active (Rapid Healing) · Heavy Heal + Overheal Shield + Sleep',
        accentColor: color,
        casterSprite,
        isApexSimulated: isApex,
        powerMult: Number(power.toFixed(2)),
        rangeSummary: isZh
          ? `安撫催眠 R ${radius}px（經驗掃描 ${gemSweep}px）`
          : `Soothing Sleep R ${radius}px (XP Sweep ${gemSweep}px)`,
        cooldownSummary: cdText,
        metrics: [
          { label: isZh ? '安撫半徑' : 'Bloom Radius', value: `${radius}px`, accent: true },
          { label: isZh ? '即時治療' : 'Instant Heal', value: `+${healAmt}`, accent: true },
          { label: isZh ? '溢出轉護盾' : 'Overheal Shield', value: '≤30% MaxHP' },
          { label: isZh ? '持續回血' : 'Regen HoT', value: `${hotDur}s` },
          { label: isZh ? '安撫催眠' : 'Sleep + Push', value: `${sleepDur}s (推42px)` },
          { label: isZh ? '友軍續命' : 'Ally Extend', value: '+4.0s' },
        ],
        detailNote: isZh
          ? `純粹生命綻放：立即治療 ${healAmt} HP（溢出轉為護盾，上限 30% 最大血量），開啟 ${hotDur} 秒持續回血並為所有森靈友軍續命 4 秒，溫和推開並催眠 ${radius}px 內敵人 ${sleepDur} 秒。`
          : `Pure life surge: restores ${healAmt} HP (excess converts to Barrier up to 30% MaxHP), grants ${hotDur}s HoT + extends ally duration by 4s, gently pushes and lulls foes within ${radius}px for ${sleepDur}s, and sweeps XP.`,
        visual: {
          kind: 'bloom-heal',
          primaryRadius: radius,
          secondaryRadius: gemSweep,
          healNumber: healAmt,
          statusTag: isZh ? `回血+${healAmt} 催眠` : `Heal +${healAmt}`,
        },
      };
    }
  }
}

/**
 * Self-contained live Canvas animator mounted inside the Skill Lab preview viewport.
 * Renders the exact HD Q-pixel species sprite, calibrated range rings, proportional skill
 * geometry (fan cone / dash lunge / linear waves / circular nova / homing volley / decoys / taming),
 * and interactive dummy woodland monsters on a cozy sunlit meadow arena.
 */
export class SkillPreviewPlayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private spec: SkillPreviewSpec;
  private rafId = 0;
  private cycleTime = 0;
  private lastTs = 0;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, spec: SkillPreviewSpec) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.spec = spec;
    this.start();
  }

  setSpec(spec: SkillPreviewSpec): void {
    this.spec = spec;
    this.cycleTime = 0;
  }

  replay(): void {
    this.cycleTime = 0;
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private start(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.cycleTime = (this.cycleTime + dt) % 2.6;
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = this.canvas.clientWidth || 320;
    const cssH = this.canvas.clientHeight || 156;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Cozy sunlit meadow backdrop
    const bgGrad = ctx.createRadialGradient(cssW * 0.45, cssH * 0.5, 16, cssW * 0.5, cssH * 0.5, cssW * 0.72);
    bgGrad.addColorStop(0, '#5a9954');
    bgGrad.addColorStop(1, '#3b6f3b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle grass tufts
    ctx.strokeStyle = 'rgba(30, 62, 32, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const tufts = [
      [26, 28],
      [cssW - 34, 30],
      [44, cssH - 22],
      [cssW - 58, cssH - 24],
      [cssW * 0.55, 22],
    ];
    for (const [tx, ty] of tufts) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 3.5, ty - 6);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 3.5, ty - 5.5);
      ctx.stroke();
    }

    const { visual, accentColor, casterSprite } = this.spec;
    const isDirectional =
      visual.kind === 'cone' ||
      visual.kind === 'lunge' ||
      visual.kind === 'wave' ||
      visual.kind === 'dash-rush' ||
      visual.kind === 'fusion-mantis';

    // Fit world range cleanly inside viewport using consistent pixel scale
    const maxWorldRange = Math.max(150, visual.secondaryRadius ?? visual.primaryRadius);
    const scale = isDirectional
      ? Math.min(0.42, (cssW * 0.56) / Math.min(340, maxWorldRange))
      : Math.min(0.4, (cssH * 0.4) / Math.min(280, maxWorldRange));

    const originX = isDirectional ? cssW * 0.24 : cssW * 0.5;
    const originY = cssH * 0.54;

    // 2. Calibrated concentric range reference rings (100px & 200px world units)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    for (const refWorld of [100, 200]) {
      const rr = refWorld * scale;
      if (rr > 18 && rr < Math.max(cssW, cssH) * 0.72) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(originX, originY, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Animation timeline: 0..0.28 windup -> 0.28..1.65 active VFX -> 1.65..2.6 settle
    const t = this.cycleTime;
    const activeT = Math.max(0, t - 0.24);
    const castProgress = Math.min(1, activeT / 0.52);
    const isActive = t >= 0.24 && t < 1.95;

    // Dummy targets positioned proportionally in world coordinates relative to origin
    const dummies = isDirectional
      ? [
          { wx: Math.min(155, Math.max(85, visual.primaryRadius * 0.55)), wy: -18, kind: 'mite' as SpriteKey },
          { wx: Math.min(210, Math.max(125, visual.primaryRadius * 0.78)), wy: 24, kind: 'beetle-brute' as SpriteKey },
          { wx: Math.min(255, Math.max(165, visual.primaryRadius * 0.92)), wy: -6, kind: 'hornet' as SpriteKey },
        ]
      : [
          { wx: -Math.min(130, visual.primaryRadius * 0.58), wy: -42, kind: 'mite' as SpriteKey },
          { wx: Math.min(140, visual.primaryRadius * 0.62), wy: -24, kind: 'hornet' as SpriteKey },
          { wx: Math.min(110, visual.primaryRadius * 0.52), wy: 56, kind: 'beetle-brute' as SpriteKey },
          { wx: -Math.min(115, visual.primaryRadius * 0.55), wy: 48, kind: 'mite' as SpriteKey },
        ];

    // 3. Always-visible translucent skill range blueprint overlay (so exact range shape is crystal clear!)
    ctx.save();
    ctx.translate(originX, originY);
    if (visual.kind === 'cone') {
      const r = visual.primaryRadius * scale;
      const half = visual.coneHalfAngle ?? 0.85;
      ctx.fillStyle = `${accentColor}28`;
      ctx.strokeStyle = `${accentColor}bb`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -half, half);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (visual.kind === 'lunge') {
      const dashPx = (visual.dashDistance ?? 170) * scale;
      const biteR = visual.primaryRadius * scale;
      ctx.strokeStyle = `${accentColor}99`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dashPx, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `${accentColor}24`;
      ctx.strokeStyle = `${accentColor}cc`;
      ctx.beginPath();
      ctx.arc(dashPx, 0, biteR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (visual.kind === 'wave') {
      const len = Math.min(cssW - originX - 18, visual.primaryRadius * scale);
      const halfW = this.spec.isApexSimulated ? 15 : 12;
      ctx.fillStyle = `${accentColor}22`;
      ctx.strokeStyle = `${accentColor}aa`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(10, -halfW, len, halfW * 2);
      ctx.strokeRect(10, -halfW, len, halfW * 2);
      ctx.setLineDash([]);
    } else if (visual.kind === 'dash-rush' || visual.kind === 'fusion-mantis') {
      const dashPx = (visual.dashDistance ?? 150) * scale;
      ctx.strokeStyle = `${accentColor}bb`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dashPx, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      if (visual.kind === 'fusion-mantis') {
        const hitR = Math.min(cssH * 0.42, visual.primaryRadius * scale);
        ctx.fillStyle = `${accentColor}20`;
        ctx.strokeStyle = `${accentColor}99`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(dashPx * 0.65, 0, hitR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Radial area skills (outer secondary ring if present + primary circle)
      if (visual.secondaryRadius) {
        const sr = Math.min(cssH * 0.45, visual.secondaryRadius * scale);
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const pr = Math.min(cssH * 0.41, visual.primaryRadius * scale);
      ctx.fillStyle = `${accentColor}22`;
      ctx.strokeStyle = `${accentColor}bb`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 4. Caster position (moves on dash/lunge, lifts on flight, stays stationary on crit wave!)
    let casterX = originX;
    let casterY = originY;
    let casterAlpha = 1;
    let casterScale = 1;

    if (visual.kind === 'lunge' && isActive) {
      const p = Math.min(1, activeT / 0.2);
      const ease = 1 - (1 - p) * (1 - p);
      casterX = originX + (visual.dashDistance ?? 170) * scale * ease;
    } else if ((visual.kind === 'dash-rush' || visual.kind === 'fusion-mantis') && isActive) {
      const p = Math.min(1, activeT / 0.26);
      const ease = 1 - (1 - p) * (1 - p);
      casterX = originX + (visual.dashDistance ?? 150) * scale * ease;
    } else if (visual.kind === 'flight-gust' && isActive) {
      const lift = Math.min(1, activeT / 0.35);
      casterY = originY - 18 * lift + Math.sin(activeT * 10) * 2.5;
      casterScale = 1 + 0.14 * lift;
    } else if ((visual.kind === 'decoy-sleep' || visual.kind === 'fusion-phantom') && isActive) {
      casterAlpha = 0.48;
      casterX = originX + Math.min(34, activeT * 28);
    }

    // 5. Render dummy target monsters with knockback / hit flash / sleep / tamed reactions
    const hitWindow = activeT > 0.14 && activeT < 1.35;
    for (let i = 0; i < dummies.length; i++) {
      const d = dummies[i];
      let dx = originX + d.wx * scale;
      let dy = originY + d.wy * scale;
      let hit = false;
      let sleeping = false;
      let tamed = false;

      if (hitWindow) {
        if (
          visual.kind === 'cone' ||
          visual.kind === 'quake' ||
          visual.kind === 'flight-gust' ||
          visual.kind === 'fusion-heavy'
        ) {
          const push = Math.min(1, (activeT - 0.14) / 0.35) * 16;
          const ang = Math.atan2(dy - originY, dx - originX);
          dx += Math.cos(ang) * push;
          dy += Math.sin(ang) * push;
          hit = activeT < 0.52;
        } else if (visual.kind === 'lunge' || visual.kind === 'wave' || visual.kind === 'fusion-mantis') {
          hit = activeT > 0.18 + i * 0.08 && activeT < 0.65 + i * 0.08;
        } else if (visual.kind === 'decoy-sleep' || visual.kind === 'bloom-heal') {
          sleeping = true;
          if (visual.kind === 'bloom-heal') {
            const ang = Math.atan2(dy - originY, dx - originX);
            dx += Math.cos(ang) * 9 * Math.min(1, activeT / 0.35);
            dy += Math.sin(ang) * 9 * Math.min(1, activeT / 0.35);
          }
        } else if (visual.kind === 'tame-sleep' || visual.kind === 'fusion-thorn' || visual.kind === 'fusion-phantom') {
          if (i < 2) tamed = true;
          else sleeping = visual.kind === 'tame-sleep';
          hit = !tamed && !sleeping && activeT < 0.55;
        } else if (visual.kind !== 'dash-rush') {
          hit = activeT < 0.55;
        }
      }

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 30, 18, 0.3)';
      ctx.beginPath();
      ctx.ellipse(dx, dy + 11, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const spr = getLoadedSprite(tamed ? 'forest-ally' : d.kind);
      ctx.save();
      ctx.translate(dx, dy);
      if (spr) {
        drawFittedSprite(ctx, spr, tamed ? 26 : 28, dx > originX);
        if (hit) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.65;
          drawFittedSprite(ctx, spr, 28, dx > originX);
        }
      } else {
        ctx.fillStyle = tamed ? '#84cc16' : hit ? '#ffffff' : '#65a30d';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sleeping) {
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ddd6fe';
        ctx.fillText('💤', 0, -15 - Math.sin(activeT * 5 + i) * 2);
      } else if (tamed) {
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#bef264';
        ctx.fillText('💚', 0, -15);
      }
      ctx.restore();
    }

    // 6. Active skill VFX animation layer
    if (isActive) {
      ctx.save();
      if (visual.kind === 'cone') {
        const r = visual.primaryRadius * scale * Math.min(1, 0.4 + castProgress * 0.65);
        const half = visual.coneHalfAngle ?? 0.85;
        const alpha = Math.max(0, 1 - activeT / 0.85);
        ctx.translate(originX, originY);
        ctx.fillStyle = `${accentColor}`;
        ctx.globalAlpha = alpha * 0.42;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -half, half);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = this.spec.isApexSimulated ? '#fef08a' : accentColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r, -half, half);
        ctx.stroke();
      } else if (visual.kind === 'lunge') {
        const alpha = Math.max(0, 1 - activeT / 0.8);
        // Crimson trail + bite burst
        ctx.globalAlpha = alpha * 0.5;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(casterX, casterY);
        ctx.stroke();
        if (activeT > 0.14) {
          const biteR = visual.primaryRadius * scale * Math.min(1, (activeT - 0.14) / 0.25);
          ctx.globalAlpha = Math.max(0, 1 - (activeT - 0.14) / 0.6);
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(casterX, casterY, biteR, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (visual.kind === 'wave') {
        const count = visual.projectileCount ?? 3;
        const maxLen = Math.min(cssW - originX - 14, visual.primaryRadius * scale);
        for (let k = 0; k < count; k++) {
          const wt = activeT - k * 0.09;
          if (wt <= 0 || wt > 0.85) continue;
          const p = wt / 0.85;
          const wx = originX + 14 + p * maxLen;
          const waveR = this.spec.isApexSimulated ? 16 : 13;
          ctx.save();
          ctx.translate(wx, originY);
          ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
          ctx.strokeStyle = this.spec.isApexSimulated ? '#fde047' : '#fb7185';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(-4, 0, waveR, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      } else if (visual.kind === 'dash-rush' || visual.kind === 'fusion-mantis') {
        for (let k = 0; k < 3; k++) {
          const p = Math.max(0, Math.min(1, activeT / 0.26) - k * 0.14);
          const ax = originX + (visual.dashDistance ?? 150) * scale * p;
          ctx.fillStyle = accentColor;
          ctx.globalAlpha = Math.max(0, (0.35 - k * 0.08) * (1 - activeT / 1.1));
          ctx.beginPath();
          ctx.ellipse(ax, originY, 14, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (visual.kind === 'fusion-mantis') {
          // 6 homing blades fanning forward
          const p = Math.min(1, activeT / 0.9);
          for (let i = 0; i < 6; i++) {
            const ang = ((i - 2.5) * Math.PI) / 6;
            const bx = casterX + Math.cos(ang) * p * 115;
            const by = casterY + Math.sin(ang) * p * 75;
            ctx.globalAlpha = Math.max(0, 1 - p);
            ctx.fillStyle = '#fb7185';
            ctx.beginPath();
            ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (visual.kind === 'homing-volley' || visual.kind === 'fusion-phantom') {
        const count = Math.min(16, visual.projectileCount ?? 12);
        const p = Math.min(1, activeT / 1.05);
        for (let i = 0; i < count; i++) {
          const baseAng = (i * Math.PI * 2) / count;
          const target = dummies[i % dummies.length];
          const tx = originX + target.wx * scale;
          const ty = originY + target.wy * scale;
          const straightX = originX + Math.cos(baseAng) * 55;
          const straightY = originY + Math.sin(baseAng) * 48;
          // Smooth curve from radial launch toward dummy target
          const inv = 1 - p;
          const px = inv * inv * originX + 2 * inv * p * straightX + p * p * tx;
          const py = inv * inv * originY + 2 * inv * p * straightY + p * p * ty;
          ctx.globalAlpha = Math.max(0, 1 - p * 0.8);
          ctx.fillStyle = accentColor;
          ctx.beginPath();
          ctx.arc(px, py, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Radial expanding wave pulse
        const maxR = Math.min(cssH * 0.42, visual.primaryRadius * scale);
        const ringR = maxR * Math.min(1, activeT / 0.55);
        const alpha = Math.max(0, 1 - activeT / 1.05);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3.6;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(originX, originY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        if (visual.secondaryRadius) {
          const outerR = Math.min(cssH * 0.46, visual.secondaryRadius * scale) * Math.min(1, activeT / 0.65);
          ctx.strokeStyle = '#c4b5fd';
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = alpha * 0.85;
          ctx.beginPath();
          ctx.arc(originX, originY, outerR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Moss Decoys for stealth & phantom-swarm
      if ((visual.kind === 'decoy-sleep' || visual.kind === 'fusion-phantom') && visual.decoyCount) {
        const cloneSpr = getLoadedSprite(casterSprite);
        for (let i = 0; i < visual.decoyCount; i++) {
          const ang = (i * Math.PI * 2) / visual.decoyCount + Math.PI * 0.5;
          const dist = visual.decoyCount === 1 ? 0 : 24;
          const cx = originX + Math.cos(ang) * dist;
          const cy = originY + Math.sin(ang) * dist;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.globalAlpha = 0.72;
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 2, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (cloneSpr) drawFittedSprite(ctx, cloneSpr, 28, false);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 7. Caster ground shadow + HD Q-pixel sprite + shield/fortress aura
    ctx.fillStyle = 'rgba(15, 30, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(casterX, originY + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(casterX, casterY);
    ctx.globalAlpha = casterAlpha;
    ctx.scale(casterScale, casterScale);
    const casterLoaded = getLoadedSprite(casterSprite);
    if (casterLoaded) {
      drawFittedSprite(ctx, casterLoaded, 40, false);
    } else {
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isActive && (visual.shieldNumber || visual.kind === 'fortress')) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 8. Floating preview badge (damage / heal / status)
    if (isActive && activeT < 1.35) {
      const floatY = casterY - 24 - activeT * 10;
      const parts: string[] = [];
      if (visual.damageNumber) parts.push(`💥 ${visual.damageNumber}`);
      if (visual.healNumber) parts.push(`+${visual.healNumber}HP`);
      if (visual.shieldNumber) parts.push(`🛡+${visual.shieldNumber}`);
      if (visual.statusTag && parts.length < 2) parts.push(visual.statusTag);
      if (parts.length > 0) {
        ctx.save();
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10, 18, 13, 0.78)';
        const text = parts.join(' · ');
        const tw = ctx.measureText(text).width + 12;
        ctx.beginPath();
        ctx.roundRect(casterX - tw * 0.5, floatY - 11, tw, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillText(text, casterX, floatY + 1);
        ctx.restore();
      }
    }

    // 9. Bottom-right calibrated scale bar (100px world reference)
    const barPx = Math.max(24, Math.round(100 * scale));
    const bx = cssW - barPx - 10;
    const by = cssH - 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by - 3);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 3);
    ctx.stroke();
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.fillText('100px', cssW - 10, by - 5);

    ctx.restore();
  }
}
