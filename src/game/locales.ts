import type { Locale } from './types';

export type TextKey =
  | 'title'
  | 'subtitle'
  | 'play'
  | 'resume'
  | 'restart'
  | 'home'
  | 'skins'
  | 'settings'
  | 'best'
  | 'score'
  | 'combo'
  | 'nearMiss'
  | 'fever'
  | 'slowMo'
  | 'shield'
  | 'paused'
  | 'gameOver'
  | 'newBest'
  | 'survival'
  | 'maxCombo'
  | 'unlockedSkin'
  | 'controlMode'
  | 'controlRelative'
  | 'controlAbsolute'
  | 'controlHintRelative'
  | 'controlHintAbsolute'
  | 'sound'
  | 'soundOn'
  | 'soundOff'
  | 'language'
  | 'debugMode'
  | 'debugOn'
  | 'debugOff'
  | 'close'
  | 'equipped'
  | 'select'
  | 'locked'
  | 'skin_cyan-pulse'
  | 'skin_magenta-flare'
  | 'skin_solar-gold'
  | 'skin_emerald-viper'
  | 'skin_prismatic-void'
  | 'unlock_default'
  | 'unlock_bestScore'
  | 'unlock_bestCombo'
  | 'unlock_totalNearMisses'
  | 'dragHint';

export const LOCALE_DICTS: Record<Locale, Record<TextKey, string>> = {
  'zh-TW': {
    title: 'NEON DRIFT',
    subtitle: '霓虹疾馳・單指極速閃避',
    play: '開始疾馳',
    resume: '繼續遊戲',
    restart: '再來一局',
    home: '返回主畫面',
    skins: '機體外觀',
    settings: '遊戲設定',
    best: '最高分',
    score: '分數',
    combo: '連擊',
    nearMiss: '擦身!',
    fever: '狂熱無敵',
    slowMo: '子彈時間',
    shield: '護盾啟動',
    paused: '暫停中',
    gameOver: '訊號中斷',
    newBest: '刷新最高紀錄！',
    survival: '生存時間',
    maxCombo: '最高連擊',
    unlockedSkin: '解鎖新外觀',
    controlMode: '單指操控模式',
    controlRelative: '相對拖曳（推薦）',
    controlAbsolute: '絕對跟隨（上方偏移）',
    controlHintRelative: '手指在螢幕任意位置滑動即可操控，完全不擋視野',
    controlHintAbsolute: '飛行器固定跟隨在手指上方偏移處',
    sound: '合成音效',
    soundOn: '開啟',
    soundOff: '靜音',
    language: '介面語言',
    debugMode: '手機除錯面板',
    debugOn: '顯示',
    debugOff: '隱藏',
    close: '關閉',
    equipped: '使用中',
    select: '裝備',
    locked: '未解鎖',
    'skin_cyan-pulse': '電光脈衝',
    'skin_magenta-flare': '霓虹焰翼',
    'skin_solar-gold': '日蝕金菱',
    'skin_emerald-viper': '翠綠新星',
    'skin_prismatic-void': '幻彩稜鏡',
    unlock_default: '預設機體',
    unlock_bestScore: '最高分達 {n}',
    unlock_bestCombo: '最高連擊達 {n}x',
    unlock_totalNearMisses: '累計擦身達 {n} 次',
    dragHint: '單指按住滑動閃避障礙，貼近擦身累積狂熱！',
  },
  en: {
    title: 'NEON DRIFT',
    subtitle: 'ONE-HANDED CYBER DODGE',
    play: 'PLAY',
    resume: 'RESUME',
    restart: 'RETRY',
    home: 'MENU',
    skins: 'SKINS',
    settings: 'SETTINGS',
    best: 'BEST',
    score: 'SCORE',
    combo: 'COMBO',
    nearMiss: 'NEAR MISS!',
    fever: 'FEVER MODE',
    slowMo: 'SLOW-MO',
    shield: 'SHIELD ON',
    paused: 'PAUSED',
    gameOver: 'SIGNAL LOST',
    newBest: 'NEW HIGH SCORE!',
    survival: 'SURVIVAL',
    maxCombo: 'MAX COMBO',
    unlockedSkin: 'SKIN UNLOCKED',
    controlMode: 'TOUCH CONTROL',
    controlRelative: 'Relative Drag',
    controlAbsolute: 'Absolute Offset',
    controlHintRelative: 'Slide anywhere on screen without blocking your view',
    controlHintAbsolute: 'Ship hovers directly above your thumb',
    sound: 'SYNTH AUDIO',
    soundOn: 'ON',
    soundOff: 'MUTE',
    language: 'LANGUAGE',
    debugMode: 'MOBILE DEBUG HUD',
    debugOn: 'ON',
    debugOff: 'OFF',
    close: 'CLOSE',
    equipped: 'EQUIPPED',
    select: 'EQUIP',
    locked: 'LOCKED',
    'skin_cyan-pulse': 'Cyan Pulse',
    'skin_magenta-flare': 'Magenta Flare',
    'skin_solar-gold': 'Solar Gold',
    'skin_emerald-viper': 'Emerald Nova',
    'skin_prismatic-void': 'Prismatic Void',
    unlock_default: 'Default',
    unlock_bestScore: 'Reach {n} score',
    unlock_bestCombo: 'Reach {n}x combo',
    unlock_totalNearMisses: '{n} total near misses',
    dragHint: 'Drag with one finger to dodge & graze obstacles for Fever!',
  },
};
