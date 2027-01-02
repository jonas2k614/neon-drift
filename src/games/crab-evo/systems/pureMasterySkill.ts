import type { ParticleSystem } from '../../../engine';
import type { CrabStats, Enemy, EvoPath, ForestAlly, Projectile } from '../types';

export interface PureMasteryCastContext {
  stats: CrabStats;
  playerX: number;
  playerY: number;
  facingAngle: number;
  survivalTime: number;
  enemies: Enemy[];
  allies: ForestAlly[];
  projectiles: Projectile[];
  particles: ParticleSystem;
  nextId: () => number;
  damageEnemy: (enemy: Enemy, amount: number, isCrit: boolean) => void;
  sweepForestXpGems: (collectRadius: number, magnetRadius: number) => number;
  spawnFloat: (x: number, y: number, text: string, color: string, big?: boolean) => void;
  setHuntBuff: (sec: number) => void;
  addBarrierShield: (amount: number, capRatio: number) => void;
  setFlight: (sec: number) => void;
  setKineticSurge: (sec: number) => void;
}

/**
 * Executes the independent 40pt Pure Specialization Mastery Ultimate (Secondary Active Skill, Scheme A):
 * - Offense: 獵皇血獄斬 (Crimson Sovereign) — wide guaranteed-crit slash + 5s Hunt Buff
 * - Defense: 玄岩山崩震 (Obsidian Quake) — 28% MaxHP shield + wide defense-scaled knockback quake
 * - Agility: 蒼穹疾影風暴 (Canopy Tempest) — instant 3.2s flight + 4.5s Kinetic Surge + 5 homing wind-blades
 * - Forest: 古樹共生領域 (Living Sanctuary) — 18% heal + wide hypnosis & vision-obscuring mist + 2 elite allies + XP sweep
 */
export function executePureMasteryUltimate(
  ctx: PureMasteryCastContext,
  path: EvoPath,
  power: number,
): void {
  if (path === 'offense') {
    ctx.setHuntBuff(5.5);
    const radius = 175;
    const dmg = Math.round(ctx.stats.attack * 1.65 * power);
    ctx.particles.emitRing(ctx.playerX, ctx.playerY, '#f97316', radius, 0.42);
    ctx.particles.emitBurst(ctx.playerX, ctx.playerY, '#fb7185', 22, 70, 220, 2.5, 5, 0.42);
    let hits = 0;
    for (const e of ctx.enemies) {
      if (Math.hypot(e.x - ctx.playerX, e.y - ctx.playerY) <= radius + e.radius) {
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.0);
        ctx.damageEnemy(e, dmg, true);
        hits += 1;
      }
    }
    if (hits > 0 && ctx.stats.lifesteal > 0) {
      const heal = Math.round(ctx.stats.maxHp * Math.min(0.15, hits * 0.03));
      ctx.stats.hp = Math.min(ctx.stats.maxHp, ctx.stats.hp + heal);
    }
    ctx.spawnFloat(ctx.playerX, ctx.playerY - 48, '✨ 獵皇血獄斬！', '#fed7aa', true);
    return;
  }

  if (path === 'defense') {
    const bonusShield = Math.round(ctx.stats.maxHp * 0.28);
    ctx.addBarrierShield(bonusShield, 0.78);
    const radius = 205;
    const dmg = Math.round((ctx.stats.defense * 3.5 + ctx.stats.attack * 0.95) * power);
    ctx.particles.emitRing(ctx.playerX, ctx.playerY, '#fde047', radius, 0.46);
    ctx.particles.emitBurst(ctx.playerX, ctx.playerY, '#f59e0b', 24, 60, 210, 3, 5.5, 0.45);
    for (const e of ctx.enemies) {
      const dx = e.x - ctx.playerX;
      const dy = e.y - ctx.playerY;
      const d = Math.hypot(dx, dy);
      if (d <= radius + e.radius) {
        ctx.damageEnemy(e, dmg, false);
        const ang = Math.atan2(dy, dx);
        const push = e.kind === 'boss' ? 22 : 84;
        e.x += Math.cos(ang) * push;
        e.y += Math.sin(ang) * push;
      }
    }
    ctx.spawnFloat(ctx.playerX, ctx.playerY - 48, `✨ 玄岩山崩震 +${bonusShield}`, '#fde047', true);
    return;
  }

  if (path === 'agility') {
    ctx.setFlight(3.2);
    ctx.setKineticSurge(4.5);
    ctx.particles.emitRing(ctx.playerX, ctx.playerY, '#5eead4', 150, 0.36);
    const blades = 5;
    for (let i = 0; i < blades; i++) {
      const a = ctx.facingAngle + ((i - 2) * Math.PI) / 5;
      ctx.projectiles.push({
        id: ctx.nextId(),
        x: ctx.playerX,
        y: ctx.playerY,
        vx: Math.cos(a) * 490,
        vy: Math.sin(a) * 490,
        radius: 5.5,
        damage: Math.round(ctx.stats.attack * 1.15 * power),
        life: 1.6,
        pierce: 2,
        color: '#5eead4',
        homing: true,
      });
    }
    ctx.spawnFloat(ctx.playerX, ctx.playerY - 48, '✨ 蒼穹疾影風暴！', '#99f6e4', true);
    return;
  }

  // Forest Pure Mastery: zero-damage non-combat sanctuary (heal + hypnosis + vision mist + 2 elite allies + XP sweep)
  const heal = Math.round(ctx.stats.maxHp * 0.18);
  ctx.stats.hp = Math.min(ctx.stats.maxHp, ctx.stats.hp + heal);
  const lullRadius = 215;
  const mistRadius = 300;
  ctx.particles.emitRing(ctx.playerX, ctx.playerY, '#86efac', lullRadius, 0.48);
  ctx.particles.emitBurst(ctx.playerX, ctx.playerY, '#c4b5fd', 22, 50, 190, 2.5, 5, 0.48, 'leaf');
  let slept = 0;
  for (const e of ctx.enemies) {
    if (e.kind === 'boss') continue;
    const d = Math.hypot(e.x - ctx.playerX, e.y - ctx.playerY);
    if (d <= lullRadius + e.radius) {
      e.sleepTimer = Math.max(e.sleepTimer ?? 0, 4.2);
      e.aggroLostTimer = Math.max(e.aggroLostTimer, 5.2);
      slept += 1;
    } else if (d <= mistRadius + e.radius) {
      e.aggroLostTimer = Math.max(e.aggroLostTimer, 4.0);
    }
  }
  for (let i = 0; i < 2 && ctx.allies.length < 10; i++) {
    const a = i * Math.PI + ctx.survivalTime;
    ctx.allies.push({
      id: ctx.nextId(),
      x: ctx.playerX + Math.cos(a) * 34,
      y: ctx.playerY + Math.sin(a) * 34,
      radius: 10,
      damage: Math.round(ctx.stats.attack * 0.24 * power),
      orbitAngle: a,
      attackCooldown: 0,
      life: 14,
      tint: '#86efac',
      elite: true,
    });
  }
  ctx.sweepForestXpGems(270, 440);
  ctx.spawnFloat(
    ctx.playerX,
    ctx.playerY - 48,
    slept > 0 ? `✨ 古樹共生領域 +${heal}・催眠×${slept}` : `✨ 古樹共生領域 +${heal} & 精靈×2`,
    '#bbf7d0',
    true,
  );
}
