# AGENTS.md — Mobile Antigravity Development Guide

This repository (`neon-drift`) is designed for **mobile-first, phone-only AI-assisted development** with Antigravity and GitHub Pages.

## Architecture & Module Boundaries

- `src/engine/` — **Reusable MIT game engine modules** (keep completely decoupled from Neon Drift game rules so they can be copied or published for other open-source games):
  - `loop.ts`: `GameLoop` (`requestAnimationFrame`, delta clamping, `timeScale`, FPS telemetry)
  - `input.ts`: `TouchDragController` (one-handed `relative` drag & `absolute` Y-offset drag)
  - `audio.ts`: `SynthAudio` (zero-asset Web Audio API arcade SFX synthesizer)
  - `particles.ts`: `ParticleSystem` (2D particle bursts + glowing motion trails)
  - `storage.ts`: `SafeStorage<T>` (schema-versioned `localStorage` wrapper)
  - `i18n.ts`: `I18n<L, K>` (typed locale dictionary helper)
- `src/game/` — **Neon Drift gameplay**:
  - `collision.ts`: Pure math/scoring functions (must remain DOM-free so Vitest can test them in Node)
  - `skins.ts`: Unlockable cyber-neon ship shapes & palettes
  - `locales.ts`: Traditional Chinese (`zh-TW`) & English (`en`) strings
  - `NeonDriftGame.ts`: Canvas 2D renderer, wave spawner, Fever/Slow-Mo/Shield state, debug hitboxes
- `src/main.ts` & `src/style.css` — Mobile UI shell, HUD, modals, PWA registration, and floating mobile debug panel.

## Mandatory Verification Before Pushing

Always run all three checks before committing or pushing to `main`:

```bash
npm run typecheck
npm test
npm run build
```

## Mobile Testing & Deployment Flow

1. Pushing to `main` automatically runs `.github/workflows/deploy-pages.yml`.
2. After CI passes, the live PWA updates at `https://jonas2k614.github.io/neon-drift/`.
3. On mobile, enable **Settings → 手機除錯面板 (Mobile Debug HUD)** to inspect live FPS, deployed commit SHA (`#xxxxxxx`), hitboxes (`BOX`), and invincibility (`GOD`).
