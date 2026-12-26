# Pocket Arcade — 口袋單手街機合集

A multi-game, one-handed mobile PWA hub built with **TypeScript + Vite + HTML5 Canvas 2D + Web Audio API**, designed to be developed, tested, and played purely from a smartphone.

**Live Play (GitHub Pages):** https://jonas2k614.github.io/neon-drift/

## Included Games

1. **萬物皆可蟹 Crab Evolution** *(Natural Forest & Tidepool Evolution Survival)*
   - One-handed floating virtual joystick + automatic attacks + thumb active skill button
   - 4 evolution paths inspired by *Everything is Crab*: **Offense (巨鉗猛攻)**, **Defense & Thorns (防禦反甲)**, **Agility & Ranged (靈活遠程)**, and **Forest Friend (隱身與召喚森林小怪)**
   - Dynamic visual carapace/pincer/moss/thorn mutations + adaptive active skill
   - 3-minute Apex Boss clear with optional **Endless Mode**
2. **霓虹疾馳 Neon Drift** *(Cyber-Neon Endless Dodge)*
   - One-finger relative/absolute drag dodge, Near-Miss combos, Fever Mode, and 5 unlockable skins

## Reusable MIT Engine (`src/engine/`)

Zero external runtime dependencies: `GameLoop`, `TouchDragController`, `VirtualJoystick`, `SynthAudio`, `ParticleSystem`, `SafeStorage`, and `I18n`.

## Local Development

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## License

[MIT](./LICENSE)
