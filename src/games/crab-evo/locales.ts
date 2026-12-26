import type { HubLocale } from '../../hub/types';

export type CrabTextKey =
  | 'title'
  | 'subtitle'
  | 'play'
  | 'resume'
  | 'restart'
  | 'hub'
  | 'paused'
  | 'gameOver'
  | 'victoryTitle'
  | 'victoryDesc'
  | 'enterEndless'
  | 'bestTime'
  | 'clears'
  | 'kills'
  | 'level'
  | 'bossIncoming'
  | 'bossName'
  | 'levelUpTitle'
  | 'levelUpHint'
  | 'hintControls'
  | 'path_offense'
  | 'path_defense'
  | 'path_agility'
  | 'path_forest'
  | 'skill_offense'
  | 'skill_defense'
  | 'skill_agility'
  | 'skill_forest'
  | 'card_heavy-claw_name'
  | 'card_heavy-claw_desc'
  | 'card_rending-edge_name'
  | 'card_rending-edge_desc'
  | 'card_frenzy-snap_name'
  | 'card_frenzy-snap_desc'
  | 'card_titan-shell_name'
  | 'card_titan-shell_desc'
  | 'card_thorn-carapace_name'
  | 'card_thorn-carapace_desc'
  | 'card_tidal-regen_name'
  | 'card_tidal-regen_desc'
  | 'card_needle-spit_name'
  | 'card_needle-spit_desc'
  | 'card_swift-legs_name'
  | 'card_swift-legs_desc'
  | 'card_gale-volley_name'
  | 'card_gale-volley_desc'
  | 'card_beetle-pack_name'
  | 'card_beetle-pack_desc'
  | 'card_moss-cloak_name'
  | 'card_moss-cloak_desc'
  | 'card_spore-charm_name'
  | 'card_spore-charm_desc';

export const CRAB_LOCALES: Record<HubLocale, Record<CrabTextKey, string>> = {
  'zh-TW': {
    title: '萬物皆可蟹',
    subtitle: '森海演化生存・單手割草＋四大突變路線',
    play: '開始演化',
    resume: '繼續生存',
    restart: '重新演化',
    hub: '← 返回大廳',
    paused: '暫停中',
    gameOver: '演化終止',
    victoryTitle: '首領討伐成功！',
    victoryDesc: '你征服了 3 分鐘森海潮汐！要繼續挑戰無盡演化嗎？',
    enterEndless: '進入無盡模式',
    bestTime: '最長生存',
    clears: '通關次數',
    kills: '擊敗數',
    level: '等級',
    bossIncoming: '森海巨顎領主現身！',
    bossName: '森海巨顎領主',
    levelUpTitle: '選擇基因突變',
    levelUpHint: '不同路線會改變你的甲殼外觀與主動技能',
    hintControls: '單指拖曳走位・武器自動攻擊・右下角可觸發進化主動技',
    path_offense: '攻擊強化',
    path_defense: '防禦反甲',
    path_agility: '靈活遠程',
    path_forest: '森林之友',
    skill_offense: '巨鉗裂地',
    skill_defense: '反甲堡壘',
    skill_agility: '疾風棘射',
    skill_forest: '森隱呼喚',
    'card_heavy-claw_name': '巨鉗增生',
    'card_heavy-claw_desc': '大幅提升攻擊力與巨鉗揮砍範圍',
    'card_rending-edge_name': '鋸齒裂甲',
    'card_rending-edge_desc': '暴擊率 +16% 並附加額外破甲傷害',
    'card_frenzy-snap_name': '狂暴連夾',
    'card_frenzy-snap_desc': '自動攻擊與連夾頻率 +22%',
    'card_titan-shell_name': '厚甲壁壘',
    'card_titan-shell_desc': '最大生命 +38、立即回復並提升減傷',
    'card_thorn-carapace_name': '棘刺反甲',
    'card_thorn-carapace_desc': '受擊時反彈大量尖刺傷害給周圍敵人',
    'card_tidal-regen_name': '潮汐再生',
    'card_tidal-regen_desc': '持續回復生命並擴大結晶吸取範圍',
    'card_needle-spit_name': '毒針飛射',
    'card_needle-spit_desc': '自動向附近敵人發射遠程毒針（+1 發）',
    'card_swift-legs_name': '八足疾行',
    'card_swift-legs_desc': '移動速度大幅提升，閃避率 +11%',
    'card_gale-volley_name': '散射水泡',
    'card_gale-volley_desc': '遠程彈道 +1、攻速與閃避小幅提升',
    'card_beetle-pack_name': '甲蟲護衛',
    'card_beetle-pack_desc': '召喚 2 隻森林甲蟲自動護駕並撕咬敵人',
    'card_moss-cloak_name': '苔蘚隱身',
    'card_moss-cloak_desc': '強化隱身潛行，敵人失去仇恨且移速提升',
    'card_spore-charm_name': '孢子感化',
    'card_spore-charm_desc': '擊敗敵人有機率感化小怪成為森林夥伴',
  },
  en: {
    title: 'CRAB EVOLUTION',
    subtitle: 'Wild Tidepool Survival · 4 Evolution Paths',
    play: 'EVOLVE',
    resume: 'RESUME',
    restart: 'RETRY',
    hub: '← Arcade Hub',
    paused: 'PAUSED',
    gameOver: 'EXTINCT',
    victoryTitle: 'APEX BOSS DEFEATED!',
    victoryDesc: 'You survived the 3-minute wild tide! Continue into Endless Mode?',
    enterEndless: 'ENDLESS MODE',
    bestTime: 'BEST TIME',
    clears: 'CLEARS',
    kills: 'KILLS',
    level: 'LVL',
    bossIncoming: 'ANCIENT MIRE LEVIATHAN APPROACHES!',
    bossName: 'MIRE LEVIATHAN',
    levelUpTitle: 'CHOOSE MUTATION',
    levelUpHint: 'Your dominant path transforms your shell & active skill',
    hintControls: 'Drag anywhere to move · Auto-attacks · Tap skill button to trigger',
    path_offense: 'Offense',
    path_defense: 'Thorns Tank',
    path_agility: 'Agility',
    path_forest: 'Forest Friend',
    skill_offense: 'Crusher Slam',
    skill_defense: 'Thorn Fortress',
    skill_agility: 'Gale Volley',
    skill_forest: 'Forest Veil',
    'card_heavy-claw_name': 'Titan Pincers',
    'card_heavy-claw_desc': 'Boosts attack power and melee claw sweep arc',
    'card_rending-edge_name': 'Serrated Edge',
    'card_rending-edge_desc': '+16% crit chance and extra armor-rending damage',
    'card_frenzy-snap_name': 'Frenzy Snap',
    'card_frenzy-snap_desc': '+22% faster automatic attack cadence',
    'card_titan-shell_name': 'Bastion Carapace',
    'card_titan-shell_desc': '+38 Max HP, instant heal & damage reduction',
    'card_thorn-carapace_name': 'Spiked Thorns',
    'card_thorn-carapace_desc': 'Reflects heavy spiky damage back to attackers',
    'card_tidal-regen_name': 'Tidal Vitality',
    'card_tidal-regen_desc': 'Continuous HP regeneration & wider gem pickup',
    'card_needle-spit_name': 'Spine Volley',
    'card_needle-spit_desc': 'Auto-fires ranged needles at nearby foes (+1)',
    'card_swift-legs_name': 'Skitter Stride',
    'card_swift-legs_desc': 'Higher movement speed & +11% dodge chance',
    'card_gale-volley_name': 'Bubble Barrage',
    'card_gale-volley_desc': '+1 ranged projectile, faster attack & dodge',
    'card_beetle-pack_name': 'Beetle Guard',
    'card_beetle-pack_desc': 'Summons 2 friendly forest beetles to protect you',
    'card_moss-cloak_name': 'Moss Camouflage',
    'card_moss-cloak_desc': 'Extends stealth cloak so foes lose aggro',
    'card_spore-charm_name': 'Spore Charm',
    'card_spore-charm_desc': 'Defeated foes can join you as forest helpers',
  },
};
