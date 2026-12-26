# Neon Drift — 霓虹疾馳

One-handed cyber-neon endless dodge arcade PWA built with **TypeScript + Vite + HTML5 Canvas 2D + Web Audio API**, designed to be developed, tested, and played purely from a smartphone.

**Live Play (GitHub Pages):** https://jonas2k614.github.io/neon-drift/

## Features

- **One-Handed Mobile Controls**: Defaults to **Relative Drag** (slide anywhere without blocking your ship), with an optional **Absolute Y-Offset** mode in Settings.
- **Near-Miss Combo & Fever Mode**: Graze close to obstacles to build combo multipliers and charge **Fever Mode** (invincible smash-through + 2x score).
- **Pickups & Unlockable Skins**: Collect **Shield**, **Slow-Mo**, and **Energy Orbs**; unlock 5 procedural cyber-neon ship geometries saved locally.
- **Zero-Asset Procedural Art & Synth SFX**: High-DPI vector rendering + Web Audio synthesized sound effects for instant mobile load and offline PWA play.
- **Bilingual UI**: Traditional Chinese (`zh-TW`) & English (`en`).
- **Built-in Mobile Debug HUD**: Toggle in Settings to view live FPS, deployed Git commit hash, hitboxes (`BOX`), and God Mode (`GOD`).

## Reusing `src/engine/` in Other Open-Source Projects (MIT)

All modules under `src/engine/` have zero external runtime dependencies and are licensed under MIT:

- `GameLoop` (`src/engine/loop.ts`) — Delta-clamped loop with `timeScale` & FPS tracking
- `TouchDragController` (`src/engine/input.ts`) — One-handed relative/absolute touch input
- `SynthAudio` (`src/engine/audio.ts`) — Procedural Web Audio arcade sound effects
- `ParticleSystem` (`src/engine/particles.ts`) — 2D particle bursts & motion trails
- `SafeStorage` (`src/engine/storage.ts`) — Schema-versioned localStorage wrapper
- `I18n` (`src/engine/i18n.ts`) — Lightweight typed localization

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
