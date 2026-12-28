import type { CreatureForm, EvoPath, SynergyId } from './types';

export interface SpeciesStageSpec {
  minPoints: number;
  nameZh: string;
  nameEn: string;
  visualCueZh: string;
  visualCueEn: string;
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
 * Representative Forest Beast Species Catalog & Visual Art Reference.
 * Serves both live procedural Q-style rendering (CrabRenderer) and future art production.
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
    silhouetteZh: '圓潤果凍幼體，依最高行為傾向長出微弱尖牙、甲片、尾羽或嫩芽',
    silhouetteEn: 'Plump translucent sprout body; hints of fang, scale, tail tuft, or leaf bud by behavior',
    stages: [
      {
        minPoints: 0,
        nameZh: '原初幼體',
        nameEn: 'Proto-Sprout',
        visualCueZh: '半透明翠青核心，柔和光澤',
        visualCueEn: 'Soft mint-emerald nucleus glow',
      },
    ],
  },
  'stag-crab': {
    form: 'stag-crab',
    path: 'offense',
    speciesZh: '緋爪劍齒山貓',
    speciesEn: 'Crimson Saber-Lynx',
    archetypeZh: '掠食狩獵者（攻）',
    archetypeEn: 'Apex Predator (Offense)',
    primaryBehaviorZh: '攻擊敵人與獵殺升級・連擊狩獵亢奮',
    primaryBehaviorEn: 'Levels by dealing damage & kills · Predator Momentum',
    palette: { primary: '#e05a47', secondary: '#7f1d1d', accent: '#fef3c7' },
    silhouetteZh: '銳利三角貓耳、寬肩猛獸體態、一對彎弧血色利爪與露出劍齒',
    silhouetteEn: 'Sharp lynx ears, broad predator shoulders, curved crimson claws & saber fangs',
    stages: [
      {
        minPoints: 10,
        nameZh: '幼爪山貓',
        nameEn: 'Lynx Cub',
        visualCueZh: '三角尖耳、赤紅條紋與弧形前爪',
        visualCueEn: 'Pointed ears, crimson stripes & curved claws',
      },
      {
        minPoints: 15,
        nameZh: '血紋獵貓',
        nameEn: 'Blood-Stripe Lynx',
        visualCueZh: '利爪伸長泛紅光、露出銳利劍齒',
        visualCueEn: 'Glowing crimson claws & protruding saber fangs',
      },
      {
        minPoints: 30,
        nameZh: '緋皇劍齒虎',
        nameEn: 'Crimson Saber-King',
        visualCueZh: '燃燒獅鬃＋王者金冠，普攻震波斬擊',
        visualCueEn: 'Fiery mane + golden apex crown & shockwave slashes',
      },
    ],
  },
  'armored-beetle': {
    form: 'armored-beetle',
    path: 'defense',
    speciesZh: '岩鱗穿山甲',
    speciesEn: 'Aegis Pangolin',
    archetypeZh: '重裝防禦獸（防）',
    archetypeEn: 'Armored Bastion (Defense)',
    primaryBehaviorZh: '承受傷害與護盾吸收升級・受擊鍛甲反震',
    primaryBehaviorEn: 'Levels by absorbing hits & shielding · Tempered Carapace',
    palette: { primary: '#d99b26', secondary: '#78350f', accent: '#fde047' },
    silhouetteZh: '層疊菱形重岩鱗甲、厚實寬甲尾與堅硬頭盾，受擊泛金輝',
    silhouetteEn: 'Overlapping diamond rock scales, plated broad tail & amber head shield',
    stages: [
      {
        minPoints: 10,
        nameZh: '硬殼幼穿山甲',
        nameEn: 'Shell Pangolin',
        visualCueZh: '三排土金重疊背鱗與圓盾尾',
        visualCueEn: 'Three rows of overlapping amber scales & plated tail',
      },
      {
        minPoints: 15,
        nameZh: '棘鱗重甲獸',
        nameEn: 'Spiked Pangolin',
        visualCueZh: '鱗緣生出棘刺＋周身琥珀護盾環',
        visualCueEn: 'Spiked scale edges + orbiting amber barrier',
      },
      {
        minPoints: 30,
        nameZh: '黃金不滅泰坦甲獸',
        nameEn: 'Golden Titan Pangolin',
        visualCueZh: '全身黑曜鍍金菱鱗，受擊張開金色震波',
        visualCueEn: 'Obsidian-gold armored plates releasing shockwaves on hit',
      },
    ],
  },
  'swift-mantis': {
    form: 'swift-mantis',
    path: 'agility',
    speciesZh: '疾翼蒼風飛鼯',
    speciesEn: 'Gale Sugar-Glider',
    archetypeZh: '極速滑翔獸（敏）',
    archetypeEn: 'Wind Glider (Agility)',
    primaryBehaviorZh: '移動里程、閃避與極限擦彈強化基因・動能風刃',
    primaryBehaviorEn: 'Levels via distance, dodge & near-miss graze · Kinetic Surge',
    palette: { primary: '#2aa198', secondary: '#0ea5e9', accent: '#99f6e4' },
    silhouetteZh: '靈敏圓大耳、修長流線身軀、體側展開滑翔翼膜與蓬鬆青尾',
    silhouetteEn: 'Large alert ears, sleek body, lateral gliding membranes & streaming wind tail',
    stages: [
      {
        minPoints: 10,
        nameZh: '輕足林鼬',
        nameEn: 'Fleet Forest Stoat',
        visualCueZh: '靈敏大耳、修長四足與青紋長尾',
        visualCueEn: 'Alert ears, agile limbs & wind-striped tail',
      },
      {
        minPoints: 15,
        nameZh: '蒼風滑翔飛鼯',
        nameEn: 'Gale Sugar-Glider',
        visualCueZh: '展開透光滑翔翼膜，可藉大樹起飛並射風針',
        visualCueEn: 'Translucent gliding wings, tree take-off & wind needles',
      },
      {
        minPoints: 30,
        nameZh: '皇翼迅雷天鼯',
        nameEn: 'Tempest Sky-Glider',
        visualCueZh: '雙層青金風翼＋殘影拖尾，飛空持續灑風刃',
        visualCueEn: 'Dual azure-gold wings + afterimages raining wind blades',
      },
    ],
  },
  'forest-spirit': {
    form: 'forest-spirit',
    path: 'forest',
    speciesZh: '古木森靈鹿',
    speciesEn: 'Elder Grove-Stag',
    archetypeZh: '採集共生獸（森）',
    archetypeEn: 'Foraging Symbiote (Forest)',
    primaryBehaviorZh: '四階森林覓食與和平感化升級・百獸豐饒軍團',
    primaryBehaviorEn: 'Levels by 4-tier foraging & peaceful taming · Grove Abundance',
    palette: { primary: '#5da649', secondary: '#166534', accent: '#fef08a' },
    silhouetteZh: '柔和圓吻與靈鹿雙耳、頭頂分岔生機枝角、身披葉冠苔蘚斗篷',
    silhouetteEn: 'Gentle stag ears, branching living antlers that bloom, leaf-moss mantle',
    stages: [
      {
        minPoints: 10,
        nameZh: '嫩芽幼鹿',
        nameEn: 'Sprout Fawn',
        visualCueZh: '頭頂長出兩根發芽嫩枝鹿角',
        visualCueEn: 'Twin sprouting twig antlers & firefly glow',
      },
      {
        minPoints: 15,
        nameZh: '花冠森靈鹿',
        nameEn: 'Blossom Grove-Stag',
        visualCueZh: '枝角盛開花朵與漿果，林間護衛環繞',
        visualCueEn: 'Blooming berry antlers & orbiting forest allies',
      },
      {
        minPoints: 30,
        nameZh: '蒼穹古樹鹿王',
        nameEn: 'Elder Canopy Monarch',
        visualCueZh: '枝角演化為發光迷你古樹冠＋懸浮果實光環',
        visualCueEn: 'Radiant mini ancient-tree crown & floating fruit halo',
      },
    ],
  },
};

/**
 * 4 Dual-Path Resonance Hybrid Species (unlocked at 40 combined pts).
 */
export const HYBRID_SPECIES_CATALOG: Record<
  HybridSpeciesVisualSpec['synergy'],
  HybridSpeciesVisualSpec
> = {
  'heavy-beetle': {
    synergy: 'heavy-beetle',
    paths: ['offense', 'defense'],
    speciesZh: '熔甲劍齒戰獅',
    speciesEn: 'Molten Aegis-Lion',
    palette: { primary: '#f59e0b', secondary: '#b91c1c', accent: '#fde047' },
    silhouetteZh: '劍齒猛獅披掛黃金穿山甲重鱗，熔岩巨爪震裂大地',
    silhouetteEn: 'Saber-lion clad in golden pangolin scales with magma-cracked claws',
  },
  'mantis-raid': {
    synergy: 'mantis-raid',
    paths: ['offense', 'agility'],
    speciesZh: '赤翼迅雷獵隼',
    speciesEn: 'Crimson Gale-Falcon',
    palette: { primary: '#fb7185', secondary: '#0284c7', accent: '#fef08a' },
    silhouetteZh: '滑翔翼化為緋紅刃翼，高速瞬斬留下赤藍雙色殘影',
    silhouetteEn: 'Gliding membranes honed into crimson blade-wings with dash afterimages',
  },
  'thorn-symbiosis': {
    synergy: 'thorn-symbiosis',
    paths: ['defense', 'forest'],
    speciesZh: '古樹棘甲森龜',
    speciesEn: 'Thorn-Canopy Tortoise',
    palette: { primary: '#a3e635', secondary: '#92400e', accent: '#fde047' },
    silhouetteZh: '穿山甲重岩背殼綻放玫瑰荊棘與古樹花藤的移動堡壘',
    silhouetteEn: 'Armored rock shell overgrown with rose thorns & blooming elder vines',
  },
  'phantom-swarm': {
    synergy: 'phantom-swarm',
    paths: ['agility', 'forest'],
    speciesZh: '月影螢翼靈鹿',
    speciesEn: 'Moonwing Spirit-Stag',
    palette: { primary: '#2dd4bf', secondary: '#4d7c0f', accent: '#e0f2fe' },
    silhouetteZh: '發光薄翼配星光鹿角，滑翔灑落螢火花粉驅動萬蜂齊射',
    silhouetteEn: 'Luminous glider wings paired with starlit antlers commanding pollen swarms',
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
    visualCueZh: '頸肩白色雪絨圍領（達 75 升級為冰晶絨毛披肩）',
    visualCueEn: 'White winter fur ruff around shoulders (frost-crystal trim at 75)',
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
 * Returns the active evolution stage metadata for a creature form based on primary path points.
 */
export function getSpeciesStage(form: CreatureForm, primaryPathPoints: number): SpeciesStageSpec {
  const spec = SPECIES_CATALOG[form];
  let current = spec.stages[0];
  for (const stage of spec.stages) {
    if (primaryPathPoints >= stage.minPoints) {
      current = stage;
    }
  }
  return current;
}
