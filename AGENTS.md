# AGENTS.md — Mobile Antigravity Development Guide

This repository (`neon-drift`) hosts **Pocket Arcade (口袋單手街機合集)** — a multi-game mobile PWA designed for **phone-only AI-assisted development** with Antigravity and GitHub Pages.

## Architecture & Module Boundaries

- `src/engine/` — **Reusable MIT game engine modules** (keep decoupled from game-specific rules):
  - `loop.ts`: `GameLoop` (`requestAnimationFrame`, delta clamping, `timeScale`, FPS telemetry)
  - `input.ts`: `TouchDragController` (one-handed `relative` & `absolute` drag)
  - `joystick.ts`: `VirtualJoystick` & `computeJoystickVector` (one-handed floating 360° joystick)
  - `audio.ts`: `SynthAudio` (zero-asset Web Audio API synthesizer)
  - `particles.ts`: `ParticleSystem` (2D particle bursts & motion trails)
  - `storage.ts`: `SafeStorage<T>` (schema-versioned `localStorage` wrapper)
  - `i18n.ts`: `I18n<L, K>` (typed locale dictionary helper)
- `src/hub/` — **Multi-Game Hub Shell**:
  - `types.ts`: `MiniGameEntry`, `MiniGameHandle`, `HubMountContext`
  - `registry.ts`: Register new mini-games in `MINI_GAMES`
- `src/games/`:
  - `crab-evo/`: **萬物皆可蟹 (Crab Evolution)** — organic forest/tidepool survival auto-battler with 4 evolution paths (Offense, Defense/Thorns, Agility/Ranged, Forest Friend), adaptive thumb active skill button, 3-minute Boss Victory + Endless Mode
  - `neon-drift/`: **霓虹疾馳 (Neon Drift)** — cyber-neon endless dodge arcade (core logic in `src/game/`, preserves `neon-drift-save`)

## Mandatory Verification Before Pushing

```bash
npm run typecheck
npm test
npm run build
```

## Mobile Testing & Deployment Flow

1. Pushing to `main` triggers `.github/workflows/deploy-pages.yml` and updates `https://jonas2k614.github.io/neon-drift/`.
2. Enable **DBG** in the Hub top bar to unlock mobile debug tools inside every game (`FPS`, `#Commit`, `BOX`, `GOD`, plus `LVL+` and `BOSS` in Crab Evolution).
