import { CONFIG } from '../config.js';
const { BALL, PADDLE, MATCH } = CONFIG;

// Helper: clamp ball to min horizontal so it never goes perfectly vertical
function _keepHorizontal(ball) {
  const mh = BALL.minHorizontal;
  if (Math.abs(ball.vx) < mh) ball.vx = (ball.vx >= 0 ? 1 : -1) * mh;
}

// Common upgrade definitions. Hooks receive (world, data, instance).
// The world exposes: balls[], player, opponent, stats, eventBus, addEffect, removeBall, spawnBall, abilityCooldown, abilityActive, activateAbility, rallyHits, matchTime, playerHP, maxHP, opponentScore, playerScore, targetScore, state.

export const UPGRADES = {

  // ---------------------------------------------------------------- Paddle
  wide_body: {
    id: 'wide_body', name: 'Wide Body', rarity: 'common', tags: ['paddle'],
    description: '+20% paddle height. Stacks (3).',
    stackable: true, maxStacks: 3,
    modifyStats: (s, u) => { s.paddleHeightMult *= Math.pow(1.20, u.stacks); },
  },
  featherweight: {
    id: 'featherweight', name: 'Featherweight', rarity: 'common', tags: ['paddle'],
    description: '+30% paddle movement speed.',
    stackable: true, maxStacks: 2,
    modifyStats: (s, u) => { s.paddleSpeedMult *= Math.pow(1.30, u.stacks); },
  },
  magnet_edge: {
    id: 'magnet_edge', name: 'Magnet Edge', rarity: 'uncommon', tags: ['paddle'],
    description: 'Paddle gently pulls the ball when it is nearby.',
    stackable: false,
    hooks: {
      onTick: (world, d, u) => {
        const pull = 0.35 * u.stacks;
        for (const b of world.balls) {
          const dx = (world.player.x + PADDLE.width/2) - b.x;
          const dy = (world.player.y + world.player.h/2) - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 140 && dist > 0 && Math.sign(b.vx) < 0) {
            b.vx += (dx / dist) * pull * d.dt;
            b.vy += (dy / dist) * pull * d.dt;
            _keepHorizontal(b);
          }
        }
      },
    },
  },
  twin_paddles: {
    id: 'twin_paddles', name: 'Twin Paddles', rarity: 'rare', tags: ['paddle'],
    description: 'A second smaller paddle mirrors your movement on the far side.',
    stackable: false,
    hooks: {
      onTick: (world, d, u) => {
        // visual + gameplay mirror handled in render + a second hitbox
        if (!world._twin) world._twin = { x: CONFIG.LOGICAL_ARENA_RIGHT || 1220, y: world.player.y, w: 10, h: 60, active: true };
        const t = world._twin;
        t.y = world.player.y;
        t.h = PADDLE.height * world.stats.paddleHeightMult * 0.5;
        // second hitbox on the right edge for the player
        const r = 10;
        for (const b of world.balls) {
          if (b.vx > 0 && b.x + r >= CONFIG.LOGICAL_WIDTH - 26 && b.x - r <= CONFIG.LOGICAL_WIDTH - 10 &&
              b.y + r >= t.y && b.y - r <= t.y + t.h) {
            world._handlePaddleHit(b, { side: 'player', x: CONFIG.LOGICAL_WIDTH - 26, w: 16, h: t.h, y: t.y, vy: world.player.vy });
          }
        }
      },
    },
  },
  spring_loaded: {
    id: 'spring_loaded', name: 'Spring Loaded', rarity: 'uncommon', tags: ['paddle'],
    description: 'Ball leaves faster off the paddle edges.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        const rel = Math.abs((d.ball.y - (d.paddle.y + d.paddle.h / 2)) / (d.paddle.h / 2));
        if (rel > 0.6) {
          d.ball.vx *= 1.15;
          d.ball.vy *= 1.15;
        }
      },
    },
  },
  shock_absorber: {
    id: 'shock_absorber', name: 'Shock Absorber', rarity: 'uncommon', tags: ['paddle'],
    description: 'For 3s after you concede, ball hits do not speed up.',
    stackable: false,
    hooks: {
      onConceded: (world, d, u) => { world._shockUntil = world.matchTime + 3; },
      onHit: (world, d, u) => {
        if (world._shockUntil && world.matchTime < world._shockUntil) {
          // neutralize the speed ramp: ramp factor applied later is 1.0
          d.ball._noRamp = true;
        }
      },
      onServe: (world, d, u) => { delete d.ball._noRamp; },
    },
  },
  gravity_well: {
    id: 'gravity_well', name: 'Gravity Well', rarity: 'rare', tags: ['paddle'],
    description: 'Briefly pull the ball toward paddle center on your hit.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        const dy = (d.paddle.y + d.paddle.h / 2) - d.ball.y;
        d.ball.vy += dy * 0.15;
        d.ball.vx *= 1.05;
        _keepHorizontal(d.ball);
      },
    },
  },

  // ---------------------------------------------------------------- Ball
  multi_ball: {
    id: 'multi_ball', name: 'Multi-Ball', rarity: 'uncommon', tags: ['ball'],
    description: 'Every 4th hit spawns an extra ball.',
    stackable: true, maxStacks: 2,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        if ((d.hits % 4) === 0) {
          const b = world.spawnBall({ x: d.ball.x, y: d.ball.y, vx: d.ball.vx * 0.9, vy: (d.ball.vy || 0) + (world.rng.rangeInt(-3, 3) * 40), color: CONFIG.COLOR.neonYellow });
          b.hitsThisPoint = d.ball.hitsThisPoint;
          world._addEffect('spawnBall', { x: b.x, y: b.y });
        }
      },
    },
  },
  split_shot: {
    id: 'split_shot', name: 'Split Shot', rarity: 'uncommon', tags: ['ball'],
    description: 'Ball splits in two after crossing midfield; the copy is a decoy that vanishes on hit.',
    stackable: false,
    hooks: {
      onServe: (world, d, u) => { for (const b of world.balls) { b.splitDone = false; b._side = b.x < CONFIG.LOGICAL_WIDTH / 2 ? 'L' : 'R'; } },
      onTick: (world, d, u) => {
        for (const b of world.balls) {
          if (b.splitDone) continue;
          const side = b.x < CONFIG.LOGICAL_WIDTH / 2 ? 'L' : 'R';
          if (b._side && side !== b._side) {
            b.splitDone = true;
            const decoy = world.spawnBall({ x: b.x, y: b.y, vx: b.vx * 1.05, vy: -b.vy * 1.05, color: CONFIG.COLOR.gray, r: 6 });
            decoy.isDecoy = true;
            world._addEffect('split', { x: b.x, y: b.y });
          }
          b._side = side;
        }
      },
    },
  },
  heavy_ball: {
    id: 'heavy_ball', name: 'Heavy Ball', rarity: 'common', tags: ['ball'],
    description: 'Ball is slower but shoves the opponent paddle when hit.',
    stackable: false,
    modifyStats: (s) => { s.serveSpeedMult = 0.85; },
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side === 'opponent') {
          world.opponent.vy += d.ball.vy * 0.5;
        }
      },
    },
  },
  curveball: {
    id: 'curveball', name: 'Curveball', rarity: 'uncommon', tags: ['ball'],
    description: 'Ball curves based on your paddle motion at impact.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        d.ball.curve = d.paddle.vy * 0.8;
      },
      onTick: (world, d, u) => {
        for (const b of world.balls) {
          if (b.curve) b.vy += b.curve * d.dt * 0.5;
          b.curve *= 0.9; // decay
        }
      },
    },
  },
  phase_ball: {
    id: 'phase_ball', name: 'Phase Ball', rarity: 'rare', tags: ['ball'],
    description: 'Passes through the first wall hit each point (teleports top<->bottom).',
    stackable: false,
    hooks: {
      onServe: (world, d, u) => { for (const b of world.balls) b._phasesLeft = 1; },
      onWallHit: (world, d, u) => {
        const b = d.ball;
        const { ARENA } = CONFIG;
        if (b._phasesLeft > 0) {
          b._phasesLeft -= 1;
          if (b.y <= ARENA.top + b.r) { b.y = ARENA.bottom - b.r; b.vy = -Math.abs(b.vy); }
          else if (b.y >= ARENA.bottom - b.r) { b.y = ARENA.top + b.r; b.vy = Math.abs(b.vy); }
          world._addEffect('phase', { x: b.x, y: b.y });
        }
      },
    },
  },
  ghost_ball: {
    id: 'ghost_ball', name: 'Ghost Ball', rarity: 'rare', tags: ['ball'],
    description: 'Ball turns invisible for 1s after crossing midfield.',
    stackable: false,
    hooks: {
      onTick: (world, d, u) => {
        for (const b of world.balls) {
          if (Math.abs(b.x - CONFIG.LOGICAL_WIDTH / 2) < 4 && !b._ghosted) {
            b._ghosted = true; b.invisibleUntil = world.matchTime + 1;
          }
          if (b.x < CONFIG.LOGICAL_WIDTH / 2 - 60) b._ghosted = false;
        }
      },
    },
  },
  boomerang: {
    id: 'boomerang', name: 'Boomerang', rarity: 'legendary', tags: ['ball'],
    description: 'Once per point the ball reverses direction at a random moment.',
    stackable: false,
    hooks: {
      onServe: (world, d, u) => { for (const b of world.balls) b._boomerangLeft = 1; },
      onTick: (world, d, u) => {
        for (const b of world.balls) {
          if (b._boomerangLeft > 0 && world.rng.chance(0.006)) {
            b.vx = -b.vx; b._boomerangLeft -= 1; world._addEffect('boomerang', { x: b.x, y: b.y });
          }
        }
      },
    },
  },
  ricochet: {
    id: 'ricochet', name: 'Ricochet', rarity: 'common', tags: ['ball'],
    description: 'Each wall bounce adds a little speed.',
    stackable: true, maxStacks: 3,
    hooks: {
      onWallHit: (world, d, u) => {
        const sp = Math.hypot(d.ball.vx, d.ball.vy);
        d.ball.vx *= 1.06 * u.stacks;
        d.ball.vy *= 1.06 * u.stacks;
        _keepHorizontal(d.ball);
      },
    },
  },

  // ---------------------------------------------------------------- Offense
  overcharge: {
    id: 'overcharge', name: 'Overcharge', rarity: 'uncommon', tags: ['offense'],
    description: 'Every 5 hits, your next hit is a fast, steep shot.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        if ((d.hits % 5) === 0) {
          d.ball.vx = (d.ball.vx > 0 ? 1 : -1) * Math.min(Math.abs(d.ball.vx) * 1.5, BALL.speedCap);
          d.ball.vy = Math.sign(d.ball.vy || 1) * Math.min(Math.abs(d.ball.vy) * 1.5, 700);
          _keepHorizontal(d.ball);
        }
      },
    },
  },
  pierce: {
    id: 'pierce', name: 'Pierce', rarity: 'legendary', tags: ['offense'],
    description: 'Ball passes through the opponent paddle once per point; scores only if it then reaches the edge.',
    stackable: false,
    hooks: {
      onServe: (world, d, u) => { for (const b of world.balls) b._pierceLeft = 1; },
      onHit: (world, d, u) => {
        if (d.paddle.side === 'opponent' && d.ball._pierceLeft > 0) {
          d.ball._pierceLeft -= 1;
          // do not reflect; let it pass through (caller will skip reflect)
          d.ball._piercePass = true;
        }
      },
    },
  },
  sniper: {
    id: 'sniper', name: 'Sniper', rarity: 'rare', tags: ['offense'],
    description: 'After an 8+ hit rally, your next hit aims at the opponent far edge.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        if (world.rallyHits >= 8) {
          const dy = (CONFIG.LOGICAL_HEIGHT / 2) - d.ball.y; // aim at mid (far edge)
          const sp = Math.hypot(d.ball.vx, d.ball.vy);
          const ang = Math.atan2(dy, 1);
          d.ball.vx = Math.cos(ang) * sp * 1.2;
          d.ball.vy = Math.sin(ang) * sp;
          _keepHorizontal(d.ball);
        }
      },
    },
  },
  two_for_one: {
    id: 'two_for_one', name: 'Two for One', rarity: 'rare', tags: ['offense'],
    description: 'Points scored at high speed count double.',
    stackable: false,
    modifyStats: (s) => { s.doublePoints = true; },
  },

  // ---------------------------------------------------------------- Defense
  second_wind: {
    id: 'second_wind', name: 'Second Wind', rarity: 'rare', tags: ['defense'],
    description: 'Once per run, ignore a lost point.',
    stackable: false,
    hooks: {
      onConceded: (world, d, u) => {
        if (world._secondWindUsed) return;
        if (d.side === 'player') {
          world._secondWindUsed = true;
          world.playerHP += 1; // undo the HP loss
          world.opponentScore = Math.max(0, world.opponentScore - 1); // undo score
          world._addEffect('secondWind', {});
        }
      },
    },
  },
  armor_plating: {
    id: 'armor_plating', name: 'Armor Plating', rarity: 'uncommon', tags: ['defense'],
    description: 'The first point conceded each match costs no HP.',
    stackable: false,
    hooks: {
      onConceded: (world, d, u) => {
        if (d.side !== 'player') return;
        if (world._armorUsed) return;
        world._armorUsed = true;
        world.playerHP += 1; // undo HP loss
        world._addEffect('armor', {});
      },
      onServe: (world, d, u) => { world._armorUsed = false; },
    },
  },
  mirror_shield: {
    id: 'mirror_shield', name: 'Mirror Shield', rarity: 'rare', tags: ['defense', 'ability'],
    description: 'Ability: back wall briefly bounces the ball back (once per match).',
    stackable: false,
    hooks: {
      onAbility: (world, d, u) => { world._mirrorUntil = world.matchTime + 2.5; },
      onWallHit: (world, d, u) => {
        const b = d.ball;
        if (world._mirrorUntil && world.matchTime < world._mirrorUntil) {
          const side = b.x < CONFIG.LOGICAL_WIDTH / 2 ? 'left' : 'right';
          // reflect back inward
          if (side === 'left') b.vx = Math.abs(b.vx); else b.vx = -Math.abs(b.vx);
          world._mirrorUntil = 0;
        }
      },
    },
  },
  time_dilation: {
    id: 'time_dilation', name: 'Time Dilation', rarity: 'rare', tags: ['defense', 'ability'],
    description: 'Ability: slow time for 1.5s. Long cooldown.',
    stackable: false,
    hooks: {
      onAbility: (world, d, u) => { world._slowUntil = world.matchTime + 1.5; world._addEffect('slow', {}); },
      onTick: (world, d, u) => {
        if (world._slowUntil && world.matchTime < world._slowUntil) {
          d.dt *= 0.35; // slow simulation
        } else { world._slowUntil = 0; }
      },
    },
  },
  lifesteal: {
    id: 'lifesteal', name: 'Lifesteal', rarity: 'uncommon', tags: ['defense'],
    description: 'Every 8 points scored heals 1 HP.',
    stackable: false,
    hooks: {
      onScore: (world, d, u) => {
        if (d.side === 'opponent') return; // player scored
        if (world.playerScore % 8 === 0 && world.playerHP < world.maxHP) {
          world.playerHP += 1; world._addEffect('heal', {});
        }
      },
    },
  },

  // ---------------------------------------------------------------- Economy
  pocket_change: {
    id: 'pocket_change', name: 'Pocket Change', rarity: 'common', tags: ['economy'],
    description: '+1 coin per point scored.',
    stackable: true, maxStacks: 3,
    hooks: {
      onScore: (world, d, u) => {
        if (d.side === 'opponent') world._coinBonus = (world._coinBonus || 0) + u.stacks;
      },
    },
  },
  interest: {
    id: 'interest', name: 'Interest', rarity: 'uncommon', tags: ['economy'],
    description: 'Gain 10% of coins on hand per match (capped at 15).',
    stackable: true, maxStacks: 2,
    hooks: {
      onConceded: (world, d, u) => { /* handled at match end in run layer */ },
    },
  },
  bargain_hunter: {
    id: 'bargain_hunter', name: 'Bargain Hunter', rarity: 'uncommon', tags: ['economy'],
    description: 'Shops are 20% cheaper.',
    stackable: false,
  },
  gambler: {
    id: 'gambler', name: 'Gambler', rarity: 'rare', tags: ['economy'],
    description: 'Rerolls are free but choices are weirder.',
    stackable: false,
  },

  // ---------------------------------------------------------------- Synergy / weird
  chain_lightning: {
    id: 'chain_lightning', name: 'Chain Lightning', rarity: 'rare', tags: ['synergy'],
    description: 'Every 3rd consecutive hit shrinks the opponent paddle for the rally.',
    stackable: false,
    hooks: {
      onHit: (world, d, u) => {
        if (d.paddle.side !== 'player') return;
        if ((d.hits % 3) === 0) {
          world.opponent.h *= 0.85;
          world._addEffect('chain', {});
        }
      },
    },
  },
  overclock: {
    id: 'overclock', name: 'Overclock', rarity: 'rare', tags: ['synergy'],
    description: 'Raise ball speed cap; score bonus coins at high speed.',
    stackable: false,
    modifyStats: (s) => { s.speedCapMult = 1.25; },
  },
  pinball_mode: {
    id: 'pinball_mode', name: 'Pinball Mode', rarity: 'rare', tags: ['synergy'],
    description: 'Arena gains bumpers at top and bottom.',
    stackable: false,
    hooks: {
      onServe: (world, d, u) => {
        world._bumpers = [
          { x: CONFIG.LOGICAL_WIDTH / 2, y: 100, r: 24 },
          { x: CONFIG.LOGICAL_WIDTH / 2, y: CONFIG.LOGICAL_HEIGHT - 100, r: 24 },
        ];
      },
      onTick: (world, d, u) => {
        if (!world._bumpers) return;
        for (const b of world.balls) {
          for (const bu of world._bumpers) {
            const dx = b.x - bu.x, dy = b.y - bu.y, dist = Math.hypot(dx, dy);
            if (dist < bu.r + b.r) {
              const n = { x: dx / dist, y: dy / dist };
              const v = { x: b.vx, y: b.vy };
              const dot = v.x * n.x + v.y * n.y;
              b.vx = (v.x - 2 * dot * n.x) * 1.05;
              b.vy = (v.y - 2 * dot * n.y) * 1.05;
              b.x = bu.x + n.x * (bu.r + b.r);
              b.y = bu.y + n.y * (bu.r + b.r);
              _keepHorizontal(b);
              world._addEffect('bumper', { x: bu.x, y: bu.y });
            }
          }
        }
      },
    },
  },
  paddle_bomb: {
    id: 'paddle_bomb', name: 'Paddle Bomb', rarity: 'rare', tags: ['synergy', 'ability'],
    description: 'Ability: drop a mine on the opponent side that stuns their paddle on touch.',
    stackable: false,
    hooks: {
      onAbility: (world, d, u) => {
        world._bomb = { x: CONFIG.LOGICAL_WIDTH - 140, y: CONFIG.LOGICAL_HEIGHT / 2 + world.rng.rangeInt(-120, 120), r: 20, ttl: 5 };
        world._addEffect('bombDrop', { x: world._bomb.x, y: world._bomb.y });
      },
      onTick: (world, d, u) => {
        if (!world._bomb) return;
        world._bomb.ttl -= d.dt;
        if (world._bomb.ttl <= 0) { world._bomb = null; return; }
        const dx = world.opponent.x + world.opponent.w / 2 - world._bomb.x;
        const dy = world.opponent.y + world.opponent.h / 2 - world._bomb.y;
        if (Math.hypot(dx, dy) < world._bomb.r + 40) {
          world.opponent.vy = 0;
          world.opponent.targetY = world.opponent.y + world.opponent.h / 2;
          world._bomb = null;
          world._addEffect('bombStun', {});
        }
      },
    },
  },
  echo: {
    id: 'echo', name: 'Echo', rarity: 'legendary', tags: ['synergy'],
    description: 'The last upgrade you gained triggers again, rarely.',
    stackable: false,
    hooks: {
      onUpgradeAdded: (world, d, u) => {
        // handled in run layer
      },
    },
  },

  // ---------------------------------------------------------------- Cursed
  glass_cannon: {
    id: 'glass_cannon', name: 'Glass Cannon', rarity: 'legendary', tags: ['cursed'],
    description: 'Ball much faster, but -2 max HP.',
    stackable: false,
    modifyStats: (s) => { s.serveSpeedMult = 1.4; },
    hooks: {
      onAdd: (world, d, u) => { world.maxHP = Math.max(1, world.maxHP - 2); world.playerHP = Math.min(world.playerHP, world.maxHP); },
    },
  },
  blind_faith: {
    id: 'blind_faith', name: 'Blind Faith', rarity: 'legendary', tags: ['cursed'],
    description: 'Ball hidden half the time, big coin gain.',
    stackable: false,
    hooks: {
      onTick: (world, d, u) => {
        for (const b of world.balls) b.invisibleUntil = world.matchTime + 0.5;
      },
    },
  },

  // ---------------------------------------------------------------- Utility
  endurance: {
    id: 'endurance', name: 'Endurance', rarity: 'uncommon', tags: ['utility'],
    description: '+1 max HP.',
    stackable: true, maxStacks: 2,
    hooks: {
      onAdd: (world, d, u) => { world.maxHP += 1; world.playerHP += 1; },
    },
  },
  tempo: {
    id: 'tempo', name: 'Tempo', rarity: 'common', tags: ['utility'],
    description: 'Ball speed ramp reduced (slower rallies, more control).',
    stackable: false,
    modifyStats: (s) => { s.ballSpeedRampMult = 0.85; },
  },
  angler: {
    id: 'angler', name: 'Angler', rarity: 'common', tags: ['utility'],
    description: 'Wider paddle hit angles (±75°).',
    stackable: false,
    modifyStats: (s) => { s.hitAngleMax = 75; },
  },
  weighted: {
    id: 'weighted', name: 'Weighted', rarity: 'common', tags: ['utility'],
    description: 'Ball starts each point faster.',
    stackable: true, maxStacks: 2,
    modifyStats: (s) => { s.serveSpeedMult *= 1.15; },
  },
  focus: {
    id: 'focus', name: 'Focus', rarity: 'uncommon', tags: ['utility'],
    description: '-20% ability cooldown.',
    stackable: true, maxStacks: 2,
    modifyStats: (s) => { /* cooldown handled via abilityCooldown multiply at activation */ },
    hooks: {
      onAbility: (world, d, u) => { world.abilityCooldown *= 0.8; },
    },
  },
  second_chance: {
    id: 'second_chance', name: 'Second Chance', rarity: 'rare', tags: ['utility'],
    description: 'A ball that would concede is saved once per match.',
    stackable: false,
    hooks: {
      onConceded: (world, d, u) => {
        if (d.side !== 'player' || world._secondChanceUsed) return;
        world._secondChanceUsed = true;
        world.playerHP = Math.min(world.maxHP, world.playerHP + 1);
        world._addEffect('secondChance', {});
      },
    },
  },
  coin_magnet: {
    id: 'coin_magnet', name: 'Coin Magnet', rarity: 'common', tags: ['economy'],
    description: '+2 coins per match won.',
    stackable: false,
    hooks: {
      onConceded: (world, d, u) => { /* match end handled in run layer */ },
    },
  },
};

export const UPGRADE_LIST = Object.values(UPGRADES);
