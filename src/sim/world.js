// Pure match simulation. Zero DOM / rendering dependencies. Runs in Node and
// in the browser. All gameplay randomness uses the seeded PRNG.

import { CONFIG, INPUT } from '../config.js';
import { vec, solveQuad } from './vec.js';
import { circleSegmentSweep, reflect } from './collisions.js';
import { EventBus } from './events.js';

const { PADDLE, BALL, MATCH, ARENA, ABILITY } = CONFIG;

// ---------------------------------------------------------------------------
// Upgrade instance: an upgrade from the content pool applied to a world.
// ---------------------------------------------------------------------------
class UpgradeInstance {
  constructor(def, stacks = 1) {
    this.def = def;
    this.stacks = stacks;
    this._hooks = {};
    if (def.hooks) {
      for (const k of Object.keys(def.hooks)) {
        this._hooks[k] = def.hooks[k];
      }
    }
    // persistent per-instance state
    this.state = {};
  }
}

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
export class World {
  constructor(opts = {}) {
    this.rng = opts.rng || null; // must be a PRNG for determinism
    this.seed = opts.seed || 0;
    this.difficulty = opts.difficulty || 1; // 1..3 act
    this.ascension = opts.ascension || 0;

    // Match config
    this.targetScore = opts.targetScore ?? MATCH.targetScore;
    this.playerHP = opts.playerHP ?? MATCH.hpStart;
    this.maxHP = this.playerHP;

    // State
    this.state = 'serving'; // serving | playing | paused | over
    this.winner = null; // 'player' | 'opponent' | null
    this.runOver = false; // HP hit 0
    this.playerScore = 0;
    this.opponentScore = 0;

    // Timers (seconds)
    this.serveTimer = 0;
    this.serveCountdown = MATCH.serveCountdownSec;
    this.serveTowardPlayer = false;
    this.matchTime = 0;
    this.noHitTimer = 0;
    this.rallyHits = 0;
    this.rallyStartTime = 0;

    // Entities
    this.player = this._makePaddle(ARENA.left + 10, 'player');
    this.opponent = this._makePaddle(ARENA.right - 10 - PADDLE.width, 'opponent');
    this.balls = [];
    this.spawnBall(); // first ball

    // Systems
    this.eventBus = new EventBus();
    this.upgrades = []; // UpgradeInstance[]
    this.modifiers = []; // {id, data}
    this.abilityId = opts.abilityId || 'smash';
    this.abilityCooldown = 0;
    this.abilityActive = false;
    this.abilityTimeLeft = 0;
    this._bossMode = !!opts.bossMode;

    // Stats pipeline (modified by upgrades)
    this.stats = {
      paddleSpeedMult: 1,
      paddleHeightMult: 1,
      ballSpeedRampMult: 1,
      speedCapMult: 1,
      englishMult: 1,
      hitAngleMax: PADDLE.hitAngleMax,
      serveSpeedMult: 1,
      concedeHPReduction: 1, // fraction of normal HP cost
      doublePoints: false,
      ballInvisibleChance: 0,
    };

    // Juice / events emitted for the renderer
    this.effects = []; // flushed each step: {type, ...}

    // AI state
    this.ai = {
      targetY: this.opponent.y,
      reactionTimer: 0,
      lastPredict: 0,
    };
    this.aiReactionDelay = (opts.opponent && opts.opponent.reactionDelay) || 0.18;
    this.aiError = (opts.opponent && opts.opponent.error) || 0;
    this.opponentData = opts.opponent || null;
    this.modifiers = opts.modifiers || [];
    this.modifiers.forEach(m => { if (m.apply) m.apply(this); });

    // Apply any starting upgrades (from loadout)
    if (opts.startingUpgrades) {
      for (const def of opts.startingUpgrades) this.addUpgrade(def);
    }

    this._recomputeStats();
  }

  // ---------- entity factories ----------

  _makePaddle(x, side) {
    const h = PADDLE.height;
    return {
      side,
      x,
      y: CONFIG.LOGICAL_HEIGHT / 2 - h / 2,
      w: PADDLE.width,
      h,
      vy: 0,
      targetY: CONFIG.LOGICAL_HEIGHT / 2 - h / 2,
      color: side === 'player' ? CONFIG.COLOR.neonCyan : CONFIG.COLOR.neonPink,
      hitStop: 0,
      squash: 1,
      lastHitTime: 0,
    };
  }

  spawnBall(opts = {}) {
    const r = BALL.radius;
    const b = {
      id: opts.id || Date.now() + Math.random(),
      x: opts.x ?? CONFIG.LOGICAL_WIDTH / 2,
      y: opts.y ?? CONFIG.LOGICAL_HEIGHT / 2,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      r,
      active: true,
      owner: null, // 'player' | 'opponent' | null
      color: opts.color ?? CONFIG.COLOR.neonGreen,
      trail: [],
      invisibleUntil: 0,
      curve: 0,
      speedMult: opts.speedMult ?? 1,
      hitsThisPoint: 0,
    };
    this.balls.push(b);
    return b;
  }

  removeBall(b) {
    const i = this.balls.indexOf(b);
    if (i >= 0) this.balls.splice(i, 1);
  }

  // ---------- stats pipeline ----------

  _recomputeStats() {
    const s = this.stats;
    s.paddleSpeedMult = 1;
    s.paddleHeightMult = 1;
    s.ballSpeedRampMult = 1;
    s.speedCapMult = 1;
    s.englishMult = 1;
    s.serveSpeedMult = 1;
    s.concedeHPReduction = 1;
    s.doublePoints = false;
    s.hitAngleMax = PADDLE.hitAngleMax;
    s.ballInvisibleChance = 0;

    for (const u of this.upgrades) {
      if (u.def.modifyStats) {
        try { u.def.modifyStats(s, u); } catch (e) { console.error('upgrade modifyStats error', u.def.id, e); }
      }
    }
    // clamp
    if (s.paddleSpeedMult < 0.2) s.paddleSpeedMult = 0.2;
    if (s.paddleHeightMult < 0.5) s.paddleHeightMult = 0.5;
  }

  addUpgrade(def, stacks = 1) {
    // prevent duplicate non-stackables
    if (!def.stackable) {
      const existing = this.upgrades.find(u => u.def.id === def.id);
      if (existing) {
        existing.stacks = Math.min(existing.stacks + stacks, def.maxStacks || 1);
        this._recomputeStats();
        this.eventBus.emit('upgradeAdded', { upgrade: existing });
        return existing;
      }
    }
    const u = new UpgradeInstance(def, stacks);
    this.upgrades.push(u);
    // wire hooks to the event bus (guarded so removed upgrades stop firing)
    if (u.def.hooks) {
      for (const k of Object.keys(u.def.hooks)) {
        const fn = u.def.hooks[k];
        const sub = (data) => {
          if (!this.upgrades.includes(u)) return;
          try { fn(this, data, u); } catch (e) { console.error('upgrade hook error', def.id, k, e); }
        };
        u._sub = u._sub || [];
        u._sub.push(this.eventBus.on(k, sub));
      }
    }
    this._recomputeStats();
    this.eventBus.emit('upgradeAdded', { upgrade: u });
    this.eventBus.emit('onAdd', { world: this, upgrade: u });
    return u;
  }

  removeUpgrade(id) {
    const i = this.upgrades.findIndex(u => u.def.id === id);
    if (i >= 0) {
      const u = this.upgrades.splice(i, 1)[0];
      if (u._sub) u._sub.forEach(s => this.eventBus.off(s));
      this._recomputeStats();
      return u;
    }
    return null;
  }

  removeUpgrade(id) {
    const i = this.upgrades.findIndex(u => u.def.id === id);
    if (i >= 0) {
      const u = this.upgrades.splice(i, 1)[0];
      this._recomputeStats();
      return u;
    }
    return null;
  }

  hasUpgrade(id) {
    return this.upgrades.some(u => u.def.id === id);
  }

  // ---------- helpers ----------

  _addEffect(type, data) {
    this.effects.push({ type, ...data, t: this.matchTime });
  }

  _playHitStop(ms = 40) {
    this.player.hitStop = ms;
    this.opponent.hitStop = ms;
  }

  // Serve the ball toward the player who just lost the point.
  _serve(towardPlayer) {
    const speed = BALL.baseSpeed * this.stats.serveSpeedMult;
    // shallow random angle: -30..+30 deg relative to horizontal toward target
    let angleDeg = this.rng.rangeInt(-30, 30);
    let dirX;
    if (towardPlayer) {
      // ball travels left toward the player on the left
      dirX = -1;
      // player is on left; angle relative to -x axis
    } else {
      dirX = 1;
      angleDeg = -angleDeg; // mirror so it's symmetric-ish
    }
    const a = (angleDeg * Math.PI) / 180;
    const vx = dirX * Math.cos(a) * speed;
    const vy = Math.sin(a) * speed;
    const b = this.balls[this.balls.length - 1];
    b.x = CONFIG.LOGICAL_WIDTH / 2;
    b.y = CONFIG.LOGICAL_HEIGHT / 2 + this.rng.rangeInt(-40, 40);
    b.vx = vx;
    b.vy = vy;
    b.owner = null;
    b.hitsThisPoint = 0;
    b.invisibleUntil = 0;
    b.curve = 0;
    this.state = 'playing';
    this.serveTimer = 0;
    this.noHitTimer = 0;
    this.rallyHits = 0;
    this._addEffect('serve', {});
    this.modifiers.forEach(m => { if (m.onServe) m.onServe(this); });
  }

  // ---------- scoring ----------

  _concedePoint(side) {
    // side = who conceded (scored against). Opponent scores if player conceded.
    if (side === 'player') {
      this.opponentScore += 1;
      this.playerHP -= 1 * this.stats.concedeHPReduction;
      if (this.playerHP <= 0) {
        this.playerHP = 0;
        this.runOver = true;
      }
      this._addEffect('concede', { hp: this.playerHP });
    } else {
      this.playerScore += this.stats.doublePoints && this._ballFast() ? 2 : 1;
      this._addEffect('score', { score: this.playerScore });
    }
    this.eventBus.emit(side === 'player' ? 'onConceded' : 'onScore', {
      side,
      playerScore: this.playerScore,
      opponentScore: this.opponentScore,
      hp: this.playerHP,
    });
    // Serve (after countdown) toward the player who just lost the point.
    this.state = 'serving';
    this.serveTimer = 0;
    this.serveTowardPlayer = side === 'player';
    this._checkMatchEnd();
  }

  _ballFast() {
    // any ball near speed cap
    return this.balls.some(b => Math.hypot(b.vx, b.vy) >= BALL.speedCap * 0.8);
  }

  _checkMatchEnd() {
    if (this._bossMode) return false;
    const p = this.playerScore;
    const o = this.opponentScore;
    if (p >= this.targetScore && p - o >= 1) {
      this.state = 'over';
      this.winner = 'player';
      this._addEffect('matchEnd', { winner: 'player' });
      return true;
    }
    if (o >= this.targetScore && o - p >= 1) {
      this.state = 'over';
      this.winner = 'opponent';
      this._addEffect('matchEnd', { winner: 'opponent' });
      return true;
    }
    return false;
  }

  // ---------- collision / physics ----------

  _updatePaddle(p, dt, intent, opts = {}) {
    // intent: -1 (up), 0, 1 (down). For AI intent computed externally.
    const maxSpeed = PADDLE.maxSpeed * this.stats.paddleSpeedMult * (opts.speedMult || 1);
    const accel = PADDLE.accel;
    const friction = PADDLE.friction;
    const acc = intent * accel;
    p.vy += acc * dt;
    p.vy *= 1 - friction * dt;
    p.vy = vec.limit({ x: 0, y: p.vy }, maxSpeed).y;
    p.y += p.vy * dt;
    // clamp to arena
    const half = (PADDLE.height * this.stats.paddleHeightMult * (opts.sizeMult || 1)) / 2;
    const top = ARENA.top;
    const bottom = ARENA.bottom;
    if (p.y < top) { p.y = top; p.vy = 0; }
    if (p.y + 2 * half > bottom) { p.y = bottom - 2 * half; p.vy = 0; }
    p.h = PADDLE.height * this.stats.paddleHeightMult;
    // squash decay
    if (p.squash > 1) p.squash = Math.max(1, p.squash - dt * 4);
    if (p.hitStop > 0) p.hitStop = Math.max(0, p.hitStop - dt * 1000);
  }

  _setPlayerIntent(input) {
    let intent = 0;
    if (input.isPressed(INPUT.UP)) intent = -1;
    else if (input.isPressed(INPUT.DOWN)) intent = 1;
    // mouse: paddle follows cursor Y when mouse is over canvas
    if (input.mouseY !== undefined) {
      const target = input.mouseY * (ARENA.bottom - ARENA.top) + ARENA.top;
      const cur = this.player.y + this.player.h / 2;
      if (Math.abs(target - cur) > 2) intent = target > cur ? 1 : -1;
    }
    // touch drag on left half
    if (input.hasTouch) {
      const target = input.touchY * (ARENA.bottom - ARENA.top) + ARENA.top;
      const cur = this.player.y + this.player.h / 2;
      if (Math.abs(target - cur) > 2) intent = target > cur ? 1 : -1;
    }
    return intent;
  }

  _aiIntent() {
    const p = this.opponent;
    // reaction delay
    if (this.ai.reactionTimer <= 0) {
      const b = this.balls[0];
      let targetY;
      if (this.opponentData && this.opponentData.noPrediction) {
        // Rookies react to current ball Y, no bounce prediction
        targetY = b.y;
      } else {
        targetY = this._predictYAtX(b, p.x);
      }
      // aim jitter / personality error
      if (this.aiError > 0) {
        targetY += this.rng.rangeInt(-this.aiError, this.aiError);
      }
      p.targetY = targetY;
      this.ai.reactionTimer = this.aiReactionDelay || 0.18;
    } else {
      this.ai.reactionTimer -= 1 / CONFIG.SIM_HZ;
    }
    // move toward target, capped by paddle max speed handled in _updatePaddle
    const center = p.y + p.h / 2;
    const diff = p.targetY - center;
    if (Math.abs(diff) > 4) return diff > 0 ? 1 : -1;
    return 0;
  }

  _predictYAtX(b, targetX) {
    // linear predict with top/bottom bounces, clamped
    let x = b.x;
    let y = b.y;
    let vx = b.vx;
    let vy = b.vy;
    const top = ARENA.top;
    const bottom = ARENA.bottom;
    const r = b.r;
    let t = 0;
    const maxT = 2;
    const dir = targetX > b.x ? 1 : -1;
    // step forward until we reach targetX (simulate bounces)
    const step = 1 / 120;
    while (t < maxT) {
      const nextX = x + vx * step;
      const nextY = y + vy * step;
      // wall bounces
      if (nextY - r < top) { y = top + r; vy = -vy; }
      else if (nextY + r > bottom) { y = bottom - r; vy = -vy; }
      else { y = nextY; }
      x = nextX;
      t += step;
      if ((dir > 0 && x >= targetX) || (dir < 0 && x <= targetX)) break;
    }
    return y;
  }

  // ---------- ball physics ----------

  _updateBall(b, dt) {
    if (!b.active) return;
    const r = b.r;
    const top = ARENA.top;
    const bottom = ARENA.bottom;
    const left = ARENA.left;
    const right = ARENA.right;

    // apply curve / modifiers
    // curveball: slight sideways force based on curve
    if (b.curve) b.vy += b.curve * dt * 60;
    // speed lanes / moving obstacles handled by modifiers via onTick hooks

    // Integrate sub-stepped for swept safety: split into up to 2 sub-steps.
    // Use b.vx/b.vy as source of truth so paddle hits take effect immediately.
    const subDt = dt / 2;
    for (let s = 0; s < 2; s++) {
      const sx = b.x + b.vx * subDt;
      const sy = b.y + b.vy * subDt;

      // top / bottom walls
      if (sy - r < top) {
        b.y = top + r;
        b.vy = -Math.abs(b.vy);
        this._wallHit(b);
        b.x = sx;
        break;
      } else if (sy + r > bottom) {
        b.y = bottom - r;
        b.vy = -Math.abs(b.vy);
        this._wallHit(b);
        b.x = sx;
        break;
      } else {
        b.y = sy;
        b.x = sx;
      }

      // paddles (may reflect b.vx/b.vx)
      this._checkPaddleHit(b);
    }

    // trail
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 12) b.trail.shift();

    // invisibility
    if (b.invisibleUntil > 0) {
      b.invisibleUntil -= dt;
      if (b.invisibleUntil < 0) b.invisibleUntil = 0;
    }

    // goals (score)
    if (b.x - r < left) {
      // ball passed left edge -> opponent scores (player conceded)
      this._concedePoint('player');
      return;
    }
    if (b.x + r > right) {
      // passed right edge -> player scores
      this._concedePoint('opponent');
      return;
    }
  }

  _wallHit(b) {
    this.eventBus.emit('onWallHit', { ball: b });
    this.rallyHits += 0; // wall hits don't count as paddle hits
    this.modifiers.forEach(m => { if (m.onWallHit) m.onWallHit(this, b); });
    this._addEffect('hitWall', { x: b.x, y: b.y });
  }

  _checkPaddleHit(b) {
    const r = b.r;
    // player paddle (left) - ball moving left
    if (b.vx < 0 && b.x - r <= this.player.x + this.player.w &&
        b.x + r >= this.player.x &&
        b.y + r >= this.player.y &&
        b.y - r <= this.player.y + this.player.h) {
      this._handlePaddleHit(b, this.player);
      return;
    }
    // opponent paddle (right) - ball moving right
    const oppRight = this.opponent.x + this.opponent.w;
    if (b.vx > 0 && b.x + r >= this.opponent.x &&
        b.x - r <= oppRight &&
        b.y + r >= this.opponent.y &&
        b.y - r <= this.opponent.y + this.opponent.h) {
      this._handlePaddleHit(b, this.opponent);
    }
  }

  _handlePaddleHit(b, paddle) {
    // decoys vanish on contact
    if (b.isDecoy) { b.active = false; return; }
    // resolve position: push ball out of paddle
    const r = b.r;
    const face = paddle.side === 'player' ? paddle.x + paddle.w : paddle.x;
    if (paddle.side === 'player') {
      b.x = face + r + 0.5;
    } else {
      b.x = face - r - 0.5;
    }

    // hit position on paddle: -1 (top) .. +1 (bottom)
    const rel = (b.y - (paddle.y + paddle.h / 2)) / (paddle.h / 2);
    const clamped = Math.max(-1, Math.min(1, rel));

    // angle: center = flat, edges = steep
    const angleMax = (this.stats.hitAngleMax * Math.PI) / 180;
    const angle = clamped * angleMax;

    // base direction away from paddle
    const dirX = paddle.side === 'player' ? 1 : -1;
    const speed = Math.hypot(b.vx, b.vy);
    const ramp = b._noRamp ? 1 : (BALL.speedRamp * this.stats.ballSpeedRampMult);
    const newSpeed = Math.min(speed * ramp, BALL.speedCap * this.stats.speedCapMult);

    let newVx = dirX * Math.cos(angle) * newSpeed;
    let newVy = Math.sin(angle) * newSpeed;

    // english: paddle velocity adds to ball
    newVy += paddle.vy * PADDLE.english * this.stats.englishMult;

    // ability empowerment (smash)
    if (this.abilityActive && paddle.side === 'player') {
      newVx *= 1.6;
      newVy *= 1.2;
      this.abilityActive = false;
      this._addEffect('abilityHit', {});
    }

    b.vx = newVx;
    b.vy = newVy;
    b.owner = paddle.side;
    b.hitsThisPoint += 1;
    this.rallyHits += 1;

    // hit stop & juice
    this._playHitStop(35);
    paddle.hitStop = 35;
    paddle.squash = 1.35;
    this.eventBus.emit('onHit', {
      ball: b, paddle, speed: Math.hypot(newVx, newVy), hits: this.rallyHits,
    });
    this._addEffect('hitPaddle', { x: b.x, y: b.y, paddle: paddle.side });
  }

  // ---------- ability ----------

  activateAbility() {
    if (this.abilityCooldown > 0) return false;
    if (this.abilityActive) return false;
    const def = this._getAbilityDef();
    const cd = def.cooldown ?? ABILITY.defaultCooldownSec;
    this.abilityCooldown = cd;
    this.eventBus.emit('onAbility', { ability: this.abilityId });
    this._addEffect('ability', { ability: this.abilityId });
    // Smash default: empower next hit
    if (this.abilityId === 'smash') {
      this.abilityActive = true;
      setTimeout(() => { this.abilityActive = false; }, 1000); // short window
      return true;
    }
    // other abilities handled by upgrade hooks / override in subclasses
    if (def.onActivate) {
      try { def.onActivate(this); } catch (e) { console.error('ability activate error', e); }
    }
    return true;
  }

  _getAbilityDef() {
    const ABILITIES = {
      smash: { cooldown: 6, name: 'Smash' },
      timedilation: { cooldown: 15, name: 'Time Dilation' },
      mirror: { cooldown: 12, name: 'Mirror Shield' },
      bomb: { cooldown: 10, name: 'Paddle Bomb' },
    };
    return ABILITIES[this.abilityId] || ABILITIES.smash;
  }

  // ---------- main step ----------

  step(dt) {
    if (this.state === 'paused' || this.state === 'over') {
      this.matchTime = this.matchTime; // no-op
      this.effects = [];
      return;
    }

    // serve countdown
    if (this.state === 'serving') {
      this.serveTimer += dt;
      if (this.serveTimer >= this.serveCountdown) {
        this._serve(this.serveTowardPlayer);
      }
      this.effects = [];
      return;
    }

    // ability cooldown
    if (this.abilityCooldown > 0) {
      this.abilityCooldown -= dt;
      if (this.abilityCooldown < 0) this.abilityCooldown = 0;
    }

    // match timer & stalemate
    this.matchTime += dt;
    this.noHitTimer += dt;
    if (this.noHitTimer > MATCH.stalemateSec) {
      // nudge speed up
      for (const b of this.balls) {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < BALL.speedCap) {
          const f = 1.05;
          b.vx *= f; b.vy *= f;
        }
      }
      this.noHitTimer = 0;
    }
    // minimum horizontal velocity (no stuck vertical)
    for (const b of this.balls) {
      if (Math.abs(b.vx) < BALL.minHorizontal) {
        b.vx = (b.vx >= 0 ? 1 : -1) * BALL.minHorizontal;
      }
    }

    // onTick hooks (modifiers / upgrades)
    this.eventBus.emit('onTick', { world: this, dt });
    this.modifiers.forEach(m => { if (m.onTick) m.onTick(this, dt); });

    // player input intent
    // NOTE: intent is passed by the scene via setPlayerIntent; here we use stored intent
    const pIntent = this._playerIntent ?? 0;
    this._updatePaddle(this.player, dt, pIntent);

    // AI
    const oIntent = this._aiIntent();
    const opp = this.opponentData || {};
    this._updatePaddle(this.opponent, dt, oIntent, {
      speedMult: opp.speedMult || 1,
      sizeMult: opp.sizeMult || 1,
    });

    // balls
    for (const b of this.balls) {
      if (b.active) this._updateBall(b, dt);
    }

    // remove inactive balls
    this.balls = this.balls.filter(b => b.active);

    // if no balls left (shouldn't happen), respawn
    if (this.balls.length === 0) this.spawnBall();

    this.effects = [];
  }

  setPlayerIntent(intent) {
    this._playerIntent = intent;
  }

  // snapshot for determinism / bot
  snapshot() {
    return {
      state: this.state,
      winner: this.winner,
      runOver: this.runOver,
      playerScore: this.playerScore,
      opponentScore: this.opponentScore,
      playerHP: this.playerHP,
      player: { y: this.player.y, vy: this.player.vy },
      opponent: { y: this.opponent.y, vy: this.opponent.vy },
      balls: this.balls.map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, active: b.active })),
      matchTime: this.matchTime,
      serveTimer: this.serveTimer,
      abilityCooldown: this.abilityCooldown,
    };
  }
}

export function createWorld(opts) {
  return new World(opts);
}
