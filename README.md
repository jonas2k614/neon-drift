# Pocket Arcade — 口袋單手街機合集

A multi-game, one-handed mobile PWA hub built with **TypeScript + Vite + HTML5 Canvas 2D + Web Audio API**, designed to be developed, tested, and played purely from a smartphone.

**Live Play (GitHub Pages):** https://jonas2k614.github.io/pocket-arcade/

## Included Games

1. **森林之王 Forest King** *(Wild Forest Evolution Survival)*
   - One-handed floating virtual joystick + auto-attacks + adaptive thumb active skill
   - 9 core stats, structured 3-slot level-up draft, 4 paths with dedicated Secondary Skills, and Single Active Synergy (first-reached tie-breaking)
   - Interactive forest map (full-HP fruit frenzy, 40s owl full-map magnet, bush ambush, winged flight `zoom: 0.75`)
   - 3-minute pacing (1:30 Elite Venom Beetle chest + 3:00 Mire Leviathan red-telegraph boss + Endless Mode) & built-in Game Guide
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
