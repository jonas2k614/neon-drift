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
  | 'bossName'
  | 'eliteName'
  | 'levelUpTitle'
  | 'levelUpHint'
  | 'hintControls'
  | 'slot_path'
  | 'slot_combat'
  | 'slot_eco'
  | 'path_offense'
  | 'path_defense'
  | 'path_agility'
  | 'path_forest'
  | 'skill_offense'
  | 'skill_defense'
  | 'skill_agility'
  | 'skill_forest'
  | 'subskill_offense'
  | 'subskill_defense'
  | 'subskill_agility'
  | 'subskill_forest'
  | 'syn_heavy-beetle'
  | 'syn_mantis-raid'
  | 'syn_ambush-jaws'
  | 'syn_venom-storm'
  | 'syn_thorn-symbiosis'
  | 'syn_phantom-swarm'
  | 'card_path-offense_name'
  | 'card_path-offense_desc'
  | 'card_path-defense_name'
  | 'card_path-defense_desc'
  | 'card_path-agility_name'
  | 'card_path-agility_desc'
  | 'card_path-forest_name'
  | 'card_path-forest_desc'
  | 'card_stat-attack_name'
  | 'card_stat-attack_desc'
  | 'card_stat-attackSpeed_name'
  | 'card_stat-attackSpeed_desc'
  | 'card_stat-attackCount_name'
  | 'card_stat-attackCount_desc'
  | 'card_stat-attackRange_name'
  | 'card_stat-attackRange_desc'
  | 'card_stat-lifesteal_name'
  | 'card_stat-lifesteal_desc'
  | 'card_stat-hp_name'
  | 'card_stat-hp_desc'
  | 'card_stat-defense_name'
  | 'card_stat-defense_desc'
  | 'card_eco-moveSpeed_name'
  | 'card_eco-moveSpeed_desc'
  | 'card_eco-stealth_name'
  | 'card_eco-stealth_desc'
  | 'card_eco-xpBonus_name'
  | 'card_eco-xpBonus_desc'
  | 'card_eco-worldRate_name'
  | 'card_eco-worldRate_desc';

export const CRAB_LOCALES: Record<HubLocale, Record<CrabTextKey, string>> = {
  'zh-TW': {
    title: '森林之王',
    subtitle: '森海演化生存・雙路線共鳴・飛空探索與首領戰',
    play: '踏入森林',
    resume: '繼續生存',
    restart: '重新演化',
    hub: '← 返回大廳',
    paused: '暫停中',
    gameOver: '演化終止',
    victoryTitle: '森林之王誕生！',
    victoryDesc: '你擊敗了 3:00 森海巨顎領主！要繼續挑戰無盡演化嗎？',
    enterEndless: '繼續進入無盡模式',
    bestTime: '最長生存',
    clears: '通關次數',
    kills: '擊敗數',
    level: '等級',
    bossName: '森海巨顎領主',
    eliteName: '菁英毒甲蟲',
    levelUpTitle: '選擇演化卡片',
    levelUpHint: '槽位固定：路線進化 / 核心戰鬥 / 生態機動（雙路線 Lv.2 解鎖共鳴）',
    hintControls: '單指搖桿走位・自動攻擊・樹叢伏擊・有翼穿大樹起飛',
    slot_path: '路線卡',
    slot_combat: '核心戰鬥',
    slot_eco: '生態機動',
    path_offense: '巨鉗猛攻',
    path_defense: '棘甲壁壘',
    path_agility: '疾行遠程',
    path_forest: '森林之友',
    skill_offense: '巨鉗裂地',
    skill_defense: '反甲堡壘',
    skill_agility: '疾風棘射',
    skill_forest: '森隱呼喚',
    subskill_offense: '副：裂甲追擊',
    subskill_defense: '副：自動護甲',
    subskill_agility: '副：滑步毒針',
    subskill_forest: '副：森靈庇護',
    'syn_heavy-beetle': '重裝甲蟲',
    'syn_mantis-raid': '螳螂突襲',
    'syn_ambush-jaws': '伏擊巨顎',
    'syn_venom-storm': '毒刺風暴',
    'syn_thorn-symbiosis': '荊棘共生',
    'syn_phantom-swarm': '幽影蜂群',
    'card_path-offense_name': '巨鉗猛攻路線 +1',
    'card_path-offense_desc': '強化近戰巨鉗威力與範圍，推進攻系外觀與共鳴',
    'card_path-defense_name': '棘甲壁壘路線 +1',
    'card_path-defense_desc': '提升血量、防禦與尖刺反傷，推進防系外觀與共鳴',
    'card_path-agility_name': '疾行遠程路線 +1',
    'card_path-agility_desc': '強化自動毒針與移速，Lv.2 解鎖飛空薄翅',
    'card_path-forest_name': '森林之友路線 +1',
    'card_path-forest_desc': '召喚森林甲蟲護衛與提升隱匿，Lv.2 解鎖飛空薄翅',
    'card_stat-attack_name': '攻擊力強化',
    'card_stat-attack_desc': '攻擊力 +20% 並額外 +4',
    'card_stat-attackSpeed_name': '攻擊速度',
    'card_stat-attackSpeed_desc': '自動普攻與遠程頻率 +18%',
    'card_stat-attackCount_name': '攻擊數量 +1',
    'card_stat-attackCount_desc': '增加額外揮擊／毒針發射數量',
    'card_stat-attackRange_name': '攻擊範圍',
    'card_stat-attackRange_desc': '巨鉗揮砍與鎖敵半徑 +14',
    'card_stat-lifesteal_name': '攻擊吸血',
    'card_stat-lifesteal_desc': '攻擊命中時回復造成傷害的 6% 血量',
    'card_stat-hp_name': '生命強化',
    'card_stat-hp_desc': '最大血量 +40 並立即回復 40 點',
    'card_stat-defense_name': '甲殼防禦',
    'card_stat-defense_desc': '防禦力 +7，減免傷害並提高反傷基數',
    'card_eco-moveSpeed_name': '移動速度',
    'card_eco-moveSpeed_desc': '移動速度 +22，更好拉扯與閃避紅圈',
    'card_eco-stealth_name': '隱匿值強化',
    'card_eco-stealth_desc': '隱匿值 +18，縮小怪物偵測半徑並加快脫戰',
    'card_eco-xpBonus_name': '怪物經驗加成',
    'card_eco-xpBonus_desc': '所有經驗球獲取量 +25%',
    'card_eco-worldRate_name': '生態豐饒',
    'card_eco-worldRate_desc': '果實再生與貓頭鷹出現頻率 +30%',
  },
  en: {
    title: 'FOREST KING',
    subtitle: 'Wild Evolution Survival · Dual Synergies · Flight & Bosses',
    play: 'ENTER FOREST',
    resume: 'RESUME',
    restart: 'RETRY',
    hub: '← Arcade Hub',
    paused: 'PAUSED',
    gameOver: 'EXTINCT',
    victoryTitle: 'FOREST KING CROWNED!',
    victoryDesc: 'You defeated the 3:00 Mire Leviathan! Enter Endless Mode?',
    enterEndless: 'ENTER ENDLESS MODE',
    bestTime: 'BEST TIME',
    clears: 'CLEARS',
    kills: 'KILLS',
    level: 'LVL',
    bossName: 'MIRE LEVIATHAN',
    eliteName: 'ELITE VENOM BEETLE',
    levelUpTitle: 'CHOOSE EVOLUTION',
    levelUpHint: 'Fixed slots: Path / Combat / Eco (Any two paths Lv.2 = Synergy)',
    hintControls: 'Drag to move · Auto-attack · Bush ambush · Fly through Great Trees',
    slot_path: 'PATH',
    slot_combat: 'COMBAT',
    slot_eco: 'ECO',
    path_offense: 'Titan Claws',
    path_defense: 'Thorn Shell',
    path_agility: 'Swift Spines',
    path_forest: 'Forest Friend',
    skill_offense: 'Crusher Slam',
    skill_defense: 'Thorn Fortress',
    skill_agility: 'Gale Volley',
    skill_forest: 'Forest Veil',
    subskill_offense: 'Sub: Rending Cleave',
    subskill_defense: 'Sub: Shell Barrier',
    subskill_agility: 'Sub: Skitter Spines',
    subskill_forest: 'Sub: Forest Wisp',
    'syn_heavy-beetle': 'Heavy Beetle',
    'syn_mantis-raid': 'Mantis Raid',
    'syn_ambush-jaws': 'Ambush Jaws',
    'syn_venom-storm': 'Venom Storm',
    'syn_thorn-symbiosis': 'Thorn Symbiosis',
    'syn_phantom-swarm': 'Phantom Swarm',
    'card_path-offense_name': 'Titan Claws +1',
    'card_path-offense_desc': 'Boosts melee claw damage & range toward offense synergies',
    'card_path-defense_name': 'Thorn Shell +1',
    'card_path-defense_desc': 'Boosts HP, defense & thorn reflection toward tank synergies',
    'card_path-agility_name': 'Swift Spines +1',
    'card_path-agility_desc': 'Boosts ranged spines & speed; unlocks insect wings at Lv.2',
    'card_path-forest_name': 'Forest Friend +1',
    'card_path-forest_desc': 'Summons beetle guards & stealth; unlocks insect wings at Lv.2',
    'card_stat-attack_name': 'Attack Power',
    'card_stat-attack_desc': '+20% Attack +4 flat damage',
    'card_stat-attackSpeed_name': 'Attack Speed',
    'card_stat-attackSpeed_desc': '+18% faster auto-attacks & ranged cadence',
    'card_stat-attackCount_name': 'Attack Count +1',
    'card_stat-attackCount_desc': 'Adds +1 extra strike or ranged needle per attack',
    'card_stat-attackRange_name': 'Attack Range',
    'card_stat-attackRange_desc': '+14 melee sweep & targeting radius',
    'card_stat-lifesteal_name': 'Lifesteal',
    'card_stat-lifesteal_desc': 'Heal for +6% of attack damage dealt',
    'card_stat-hp_name': 'Max Health',
    'card_stat-hp_desc': '+40 Max HP and heal 40 immediately',
    'card_stat-defense_name': 'Carapace Defense',
    'card_stat-defense_desc': '+7 Defense for damage mitigation & thorns',
    'card_eco-moveSpeed_name': 'Move Speed',
    'card_eco-moveSpeed_desc': '+22 Move Speed for kiting & dodging telegraphs',
    'card_eco-stealth_name': 'Stealth',
    'card_eco-stealth_desc': '+18 Stealth: shrinks enemy detection radius & faster de-aggro',
    'card_eco-xpBonus_name': 'XP Multiplier',
    'card_eco-xpBonus_desc': '+25% XP gained from all gems',
    'card_eco-worldRate_name': 'Forest Bounty',
    'card_eco-worldRate_desc': '+30% faster fruit regrowth & owl appearances',
  },
};
