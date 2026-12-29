import type { CreatureForm, EvoPath, SynergyId } from './types';

export interface SpeciesStageSpec {
  minPoints: number;
  nameZh: string;
  nameEn: string;
  visualCueZh: string;
  visualCueEn: string;
  requiresPureMastery?: boolean;
}

export interface SpeciesVisualSpec {
  form: CreatureForm;
  path: EvoPath | null;
  speciesZh: string;
  speciesEn: string;
  archetypeZh: string;
  archetypeEn: string;
  primaryBehaviorZh: string;
  primaryBehaviorEn: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
  };
  silhouetteZh: string;
  silhouetteEn: string;
  stages: SpeciesStageSpec[];
}

export interface HybridSpeciesVisualSpec {
  synergy: Extract<SynergyId, 'heavy-beetle' | 'mantis-raid' | 'thorn-symbiosis' | 'phantom-swarm'>;
  paths: [EvoPath, EvoPath];
  speciesZh: string;
  speciesEn: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
  };
  silhouetteZh: string;
  silhouetteEn: string;
}

export interface EnvOrganVisualSpec {
  id: 'fur' | 'sweat' | 'vision' | 'perception';
  nameZh: string;
  nameEn: string;
  visualCueZh: string;
  visualCueEn: string;
}

/**
 * Forest Field-Guide Species Catalog (Scheme 1 — Natural Ecology & Wondrous Hybridization).
 * Supports 4-stage single-path evolution (10 / 15 / 30 / 40pt Pure Mastery >=70% share)
 * and 4 wondrous dual-path hybrid subspecies (40pt <70% share).
 */
export const SPECIES_CATALOG: Record<CreatureForm, SpeciesVisualSpec> = {
  proto: {
    form: 'proto',
    path: null,
    speciesZh: '林間原初幼體',
    speciesEn: 'Proto-Sprout',
    archetypeZh: '未分化原始幼獸',
    archetypeEn: 'Undifferentiated Forest Hatchling',
    primaryBehaviorZh: '依行為傾向自由分化',
    primaryBehaviorEn: 'Adapts dynamically to player actions',
    palette: { primary: '#8fe3c4', secondary: '#5eead4', accent: '#fef3c7' },
    silhouetteZh: '圓潤原初幼體，依最高行為傾向萌出微弱尖耳、鱗片、尾羽或嫩芽',
    silhouetteEn: 'Plump translucent sprout body; hints of lynx ears, scales, glider tail, or leaf bud',
    stages: [
      {
        minPoints: 0,
        nameZh: '原初幼體',
        nameEn: 'Proto-Sprout',
        visualCueZh: '半透明翠青核心，柔和自然光澤',
        visualCueEn: 'Soft mint-emerald nucleus glow',
      },
    ],
  },
  'stag-crab': {
    form: 'stag-crab',
    path: 'offense',
    speciesZh: '劍齒山貓',
    speciesEn: 'Saber-Lynx',
    archetypeZh: '貓科掠食（攻）',
    archetypeEn: 'Feline Predator (Offense)',
    primaryBehaviorZh: '攻擊敵人與獵殺升級・連擊狩獵亢奮',
    primaryBehaviorEn: 'Levels by dealing damage & kills · Predator Momentum',
    palette: { primary: '#e05a47', secondary: '#7f1d1d', accent: '#fef3c7' },
    silhouetteZh: '銳利耳簇、敏捷貓科軀幹、彎弧利爪與露出犬齒',
    silhouetteEn: 'Tufted lynx ears, agile feline body, curved claws & saber fangs',
    stages: [
      {
        minPoints: 10,
        nameZh: '幼山貓',
        nameEn: 'Lynx Cub',
        visualCueZh: '三角耳簇、暖褐條紋與靈巧前爪',
        visualCueEn: 'Tufted ears, warm russet stripes & nimble paws',
      },
      {
        minPoints: 15,
        nameZh: '赤紋山貓',
        nameEn: 'Russet Lynx',
        visualCueZh: '利爪伸長、體側赤褐獵紋加深並露出小犬齒',
        visualCueEn: 'Longer claws, vivid russet hunter stripes & emerging fangs',
      },
      {
        minPoints: 30,
        nameZh: '劍齒山貓',
        nameEn: 'Saber-Tooth Lynx',
        visualCueZh: '修長象牙劍齒與強化肩胛，普攻附帶裂氣斬擊',
        visualCueEn: 'Long ivory saber fangs & powerful shoulders with shockwave slashes',
      },
      {
        minPoints: 30,
        requiresPureMastery: true,
        nameZh: '長鬃劍齒豹',
        nameEn: 'Long-Mane Saber Cat',
        visualCueZh: '40pt 純攻專精（≥70%）：豐厚赤褐長鬃、修長豹軀與純血猛攻追擊',
        visualCueEn: '40pt Pure Mastery (>=70%): flowing russet mane, lithe leopard frame & bonus predator follow-ups',
      },
    ],
  },
  'armored-beetle': {
    form: 'armored-beetle',
    path: 'defense',
    speciesZh: '岩甲穿山甲',
    speciesEn: 'Crag Pangolin',
    archetypeZh: '鱗甲重獸（防）',
    archetypeEn: 'Armored Beast (Defense)',
    primaryBehaviorZh: '承受傷害與護盾吸收升級・受擊鍛甲反震',
    primaryBehaviorEn: 'Levels by absorbing hits & shielding · Tempered Carapace',
    palette: { primary: '#d99b26', secondary: '#78350f', accent: '#fde047' },
    silhouetteZh: '層疊菱形岩鱗背甲、寬厚甲尾與堅固頭盾',
    silhouetteEn: 'Overlapping diamond rock scales, plated broad tail & brow shield',
    stages: [
      {
        minPoints: 10,
        nameZh: '幼穿山甲',
        nameEn: 'Pangolin Pup',
        visualCueZh: '三排土黃重疊背鱗與寬盾小尾',
        visualCueEn: 'Three rows of overlapping ochre scales & plated tail',
      },
      {
        minPoints: 15,
        nameZh: '棘鱗穿山甲',
        nameEn: 'Thorn-Scale Pangolin',
        visualCueZh: '鱗緣生出細銳骨棘與周身琥珀護盾',
        visualCueEn: 'Spiked scale rims & orbiting amber barrier',
      },
      {
        minPoints: 30,
        nameZh: '岩甲穿山甲',
        nameEn: 'Crag-Shell Pangolin',
        visualCueZh: '厚實黑岩金邊菱鱗，受擊震盪周遭敵人',
        visualCueEn: 'Heavy dark-stone gold-rimmed scales triggering impact shockwaves',
      },
      {
        minPoints: 30,
        requiresPureMastery: true,
        nameZh: '玄岩巨穿山甲',
        nameEn: 'Obsidian Giant Pangolin',
        visualCueZh: '40pt 純防專精（≥70%）：巨型黑曜金邊重甲、主動附帶額外玄岩護盾與大範圍震波',
        visualCueEn: '40pt Pure Mastery (>=70%): massive obsidian-gold plating granting bonus rock shields & quake waves',
      },
    ],
  },
  'swift-mantis': {
    form: 'swift-mantis',
    path: 'agility',
    speciesZh: '風翼飛鼯',
    speciesEn: 'Wind Glider',
    archetypeZh: '樹冠滑翔（敏）',
    archetypeEn: 'Canopy Glider (Agility)',
    primaryBehaviorZh: '移動里程、閃避與極限擦彈強化基因・動能風刃',
    primaryBehaviorEn: 'Levels via distance, dodge & near-miss graze · Kinetic Surge',
    palette: { primary: '#2aa198', secondary: '#0ea5e9', accent: '#99f6e4' },
    silhouetteZh: '靈敏圓耳、修長流線身軀、體側展開滑翔翼膜與條紋長尾',
    silhouetteEn: 'Alert ears, sleek gliding body, lateral wing membranes & striped tail',
    stages: [
      {
        minPoints: 10,
        nameZh: '林間小鼯鼠',
        nameEn: 'Woodland Glider Pup',
        visualCueZh: '大圓耳、輕巧四足與青紋長尾',
        visualCueEn: 'Alert round ears, agile paws & wind-striped tail',
      },
      {
        minPoints: 15,
        nameZh: '青膜飛鼯',
        nameEn: 'Teal-Wing Glider',
        visualCueZh: '展開透光青色滑翔翼膜，可藉大樹起飛並射風針',
        visualCueEn: 'Translucent teal gliding membranes, tree take-off & wind needles',
      },
      {
        minPoints: 30,
        nameZh: '長尾風鼯',
        nameEn: 'Gale-Tail Glider',
        visualCueZh: '寬展青金滑翔翼與疾風尾流，飛空持續灑落風刃',
        visualCueEn: 'Wide teal-gold wings & brisk air trails raining wind blades aloft',
      },
      {
        minPoints: 30,
        requiresPureMastery: true,
        nameZh: '四翼冠飛鼯',
        nameEn: 'Four-Wing Canopy Glider',
        visualCueZh: '40pt 純敏專精（≥70%）：雙層四片透光翼膜與冠羽，施招即短距飛空並齊射追蹤風刃',
        visualCueEn: '40pt Pure Mastery (>=70%): dual-pair four-wing canopy membranes granting lift & homing wind-blades',
      },
    ],
  },
  'forest-spirit': {
    form: 'forest-spirit',
    path: 'forest',
    speciesZh: '林間角鹿',
    speciesEn: 'Woodland Stag',
    archetypeZh: '共生草食（森）',
    archetypeEn: 'Symbiotic Forager (Forest)',
    primaryBehaviorZh: '四階森林覓食與和平感化升級・林間盟友共生',
    primaryBehaviorEn: 'Levels by 4-tier foraging & peaceful taming · Grove Symbiosis',
    palette: { primary: '#5da649', secondary: '#166534', accent: '#fef08a' },
    silhouetteZh: '柔和鹿耳與梅花斑、頭頂分岔生機枝角、背披苔蘚葉簇',
    silhouetteEn: 'Gentle stag ears, dappled fawn coat, blooming branching antlers & moss mantle',
    stages: [
      {
        minPoints: 10,
        nameZh: '嫩角幼鹿',
        nameEn: 'Sprout-Antler Fawn',
        visualCueZh: '頭頂長出兩根發芽嫩枝小鹿角',
        visualCueEn: 'Twin sprouting twig antlers & soft woodland spots',
      },
      {
        minPoints: 15,
        nameZh: '花枝林鹿',
        nameEn: 'Blossom-Antler Stag',
        visualCueZh: '分岔枝角綻放林間野花與漿果，吸引動物同行',
        visualCueEn: 'Branching antlers blooming with wildflowers & forest berries',
      },
      {
        minPoints: 30,
        nameZh: '苔冠大鹿',
        nameEn: 'Moss-Crown Stag',
        visualCueZh: '肩背披覆翠綠青苔毯，枝角形成林冠花葉',
        visualCueEn: 'Velvet emerald moss mantle & leafy canopy antlers',
      },
      {
        minPoints: 30,
        requiresPureMastery: true,
        nameZh: '共生古樹鹿',
        nameEn: 'Living-Canopy Stag',
        visualCueZh: '40pt 純森專精（≥70%）：鹿角與古木花枝共生並散落螢火，施招綻放群體生機與額外盟友',
        visualCueEn: '40pt Pure Mastery (>=70%): living canopy antlers with fireflies, bonus allies & healing pollen bursts',
      },
    ],
  },
};

/**
 * 4 Wondrous Dual-Path Hybrid Subspecies (unlocked at 40 combined pts when Primary share < 70%).
 */
export const HYBRID_SPECIES_CATALOG: Record<
  HybridSpeciesVisualSpec['synergy'],
  HybridSpeciesVisualSpec
> = {
  'heavy-beetle': {
    synergy: 'heavy-beetle',
    paths: ['offense', 'defense'],
    speciesZh: '鱗甲劍齒貓',
    speciesEn: 'Scale-Backed Saber-Lynx',
    palette: { primary: '#f59e0b', secondary: '#b91c1c', accent: '#fde047' },
    silhouetteZh: '結合山貓利爪犬齒與穿山甲層疊岩鱗背甲的奇異林間猛獸',
    silhouetteEn: 'Saber-lynx clad in overlapping stone-amber pangolin dorsal scales',
  },
  'mantis-raid': {
    synergy: 'mantis-raid',
    paths: ['offense', 'agility'],
    speciesZh: '翼膜飛貓',
    speciesEn: 'Wing-Membrane Lynx',
    palette: { primary: '#fb7185', secondary: '#0284c7', accent: '#fef08a' },
    silhouetteZh: '體側長出寬展滑翔翼膜、可從樹冠俯衝突襲的敏捷飛貓',
    silhouetteEn: 'Striped lynx with wide russet-teal gliding membranes for canopy raids',
  },
  'thorn-symbiosis': {
    synergy: 'thorn-symbiosis',
    paths: ['defense', 'forest'],
    speciesZh: '荊花苔甲獸',
    speciesEn: 'Thorn-Moss Pangolin',
    palette: { primary: '#a3e635', secondary: '#92400e', accent: '#fde047' },
    silhouetteZh: '岩鱗縫隙長滿共生青苔、細蕨與綻放荊棘野花的移動樹叢甲獸',
    silhouetteEn: 'Armored pangolin overgrown with emerald moss, briar vines & woodland blossoms',
  },
  'phantom-swarm': {
    synergy: 'phantom-swarm',
    paths: ['agility', 'forest'],
    speciesZh: '葉翼角鹿',
    speciesEn: 'Leaf-Wing Stag',
    palette: { primary: '#2dd4bf', secondary: '#4d7c0f', accent: '#e0f2fe' },
    silhouetteZh: '展開透光葉脈滑翔翼膜、頭頂發芽鹿角並能輕盈滑翔的奇幻林鹿',
    silhouetteEn: 'Dappled woodland stag with translucent leaf-veined wings & budding antlers',
  },
};

/**
 * Stackable environmental adaptation organ visual cues (applicable to any species).
 */
export const ENV_ORGAN_VISUALS: EnvOrganVisualSpec[] = [
  {
    id: 'fur',
    nameZh: '厚實毛皮',
    nameEn: 'Thick Fur',
    visualCueZh: '頸間柔和半透明雪絨毛領（達 75 透出淡冰晶光澤）',
    visualCueEn: 'Soft translucent winter fur collar (subtle frost sheen at 75)',
  },
  {
    id: 'sweat',
    nameZh: '發達汗腺',
    nameEn: 'Sweat Glands',
    visualCueZh: '身側清涼水藍水珠微光（達 75 浮現恆溫水霧環）',
    visualCueEn: 'Cooling cyan dewdrop shimmer (thermoregulating mist ring at 75)',
  },
  {
    id: 'vision',
    nameZh: '林間視力',
    nameEn: 'Forest Vision',
    visualCueZh: '雙眼星芒高光，黑夜散發金青夜視光點',
    visualCueEn: 'Starlit eye glints glowing amber-cyan in night darkness',
  },
  {
    id: 'perception',
    nameZh: '嗅覺感知',
    nameEn: 'Smell & Sense',
    visualCueZh: '吻部微動感應光鬚，偵測伏擊與氣候預兆時泛起波紋',
    visualCueEn: 'Twitching sensory whiskers emitting scent ripples near ambushes',
  },
];

/**
 * Returns the active evolution stage metadata for a creature form based on primary path points
 * and whether 40pt Pure Mastery (>=70% primary path share) is unlocked.
 */
export function getSpeciesStage(
  form: CreatureForm,
  primaryPathPoints: number,
  isPureMastery = false,
): SpeciesStageSpec {
  const spec = SPECIES_CATALOG[form];
  let current = spec.stages[0];
  for (const stage of spec.stages) {
    if (stage.requiresPureMastery && !isPureMastery) continue;
    if (primaryPathPoints >= stage.minPoints) {
      current = stage;
    }
  }
  return current;
}
