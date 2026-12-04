import { CONFIG } from '../config.js';
const { ARENA } = CONFIG;

export const MODIFIERS = [
  {
    id: 'low_gravity', name: 'Low Gravity Walls', rarity: 'common',
    description: 'Wall bounces curve the ball.',
    apply(world) {},
    onWallHit(world, b) {
      b.vy += (world.rng.rangeInt(-1, 1) * 90);
      b.vx *= 1.02;
    },
  },
  {
    id: 'fog', name: 'Fog', rarity: 'common',
    description: 'Ball only visible near the paddles.',
    apply(world) { world._fog = true; },
  },
  {
    id: 'moving_obstacle', name: 'Moving Obstacle', rarity: 'uncommon',
    description: 'A block drifts across midfield.',
    apply(world) {
      world._obstacle = { x: CONFIG.LOGICAL_WIDTH / 2, y: CONFIG.LOGICAL_HEIGHT / 2, r: 28, vx: 140, vy: 60 };
    },
    onTick(world, dt) {
      const o = world._obstacle; if (!o) return;
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < 200 || o.x > CONFIG.LOGICAL_WIDTH - 200) o.vx = -o.vx;
      if (o.y < ARENA.top + 40 || o.y > ARENA.bottom - 40) o.vy = -o.vy;
      for (const b of world.balls) {
        const dx = b.x - o.x, dy = b.y - o.y, dist = Math.hypot(dx, dy);
        if (dist < o.r + b.r) {
          const n = { x: dx / dist, y: dy / dist };
          const dot = b.vx * n.x + b.vy * n.y;
          b.vx = (b.vx - 2 * dot * n.x) * 1.05;
          b.vy = (b.vy - 2 * dot * n.y) * 1.05;
          b.x = o.x + n.x * (o.r + b.r); b.y = o.y + n.y * (o.r + b.r);
        }
      }
    },
  },
  {
    id: 'shrinking_arena', name: 'Shrinking Arena', rarity: 'uncommon',
    description: 'Top/bottom walls slowly close in.',
    apply(world) { world._shrink = 0; },
    onTick(world, dt) {
      world._shrink = (world._shrink || 0) + dt * 6;
      const s = Math.min(world._shrink, 180);
      for (const b of world.balls) {
        const top = ARENA.top + s, bottom = ARENA.bottom - s;
        if (b.y - b.r < top) { b.y = top + b.r; b.vy = -Math.abs(b.vy); }
        if (b.y + b.r > bottom) { b.y = bottom - b.r; b.vy = Math.abs(b.vy); }
      }
    },
  },
  {
    id: 'double_time', name: 'Double Time', rarity: 'common',
    description: 'Ball starts each point faster.',
    apply(world) { world._dtMult = 1.5; },
    onServe(world) {
      for (const b of world.balls) { b.vx *= 1.5; b.vy *= 1.5; }
    },
  },
  {
    id: 'mirror_controls', name: 'Mirror Controls', rarity: 'uncommon',
    description: 'Controls invert briefly at random times (telegraphed).',
    apply(world) { world._mirrorUntil = 0; },
    onTick(world, dt) {
      if (world.rng.chance(0.002)) world._mirrorUntil = world.matchTime + 2.5;
      if (world._mirrorUntil && world.matchTime > world._mirrorUntil) world._mirrorUntil = 0;
    },
  },
  {
    id: 'portals', name: 'Portals', rarity: 'rare',
    description: 'Ball teleports between two portals.',
    apply(world) {
      world._portals = [
        { x: 300, y: 160, r: 22 },
        { x: CONFIG.LOGICAL_WIDTH - 300, y: CONFIG.LOGICAL_HEIGHT - 160, r: 22 },
      ];
    },
    onTick(world) {
      const ps = world._portals; if (!ps) return;
      for (const b of world.balls) {
        for (let i = 0; i < ps.length; i++) {
          const p = ps[i];
          const dx = b.x - p.x, dy = b.y - p.y, dist = Math.hypot(dx, dy);
          if (dist < p.r + b.r && !b._portalCooldown) {
            const other = ps[1 - i];
            b.x = other.x; b.y = other.y; b._portalCooldown = 0.4;
          }
        }
      }
      for (const b of world.balls) if (b._portalCooldown) { b._portalCooldown -= (1 / 120); if (b._portalCooldown < 0) b._portalCooldown = 0; }
    },
  },
  {
    id: 'speed_lanes', name: 'Speed Lanes', rarity: 'rare',
    description: 'Horizontal zones boost or slow the ball.',
    apply(world) {
      world._lanes = [
        { y: 180, mult: 1.4 },
        { y: 360, mult: 0.6 },
        { y: 540, mult: 1.4 },
      ];
    },
    onTick(world, dt) {
      const lanes = world._lanes; if (!lanes) return;
      for (const b of world.balls) {
        for (const l of lanes) {
          if (Math.abs(b.y - l.y) < 30) {
            b.vx *= l.mult; b.vy *= l.mult;
          }
        }
      }
    },
  },
];

export function getModifier(id) {
  return MODIFIERS.find(m => m.id === id) || MODIFIERS[0];
}
