import { setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { World } from '../sim/world.js';
import { input } from '../input.js';
import { SFX, setMusicIntensity, stopMusic, resumeAudio } from '../audio.js';
import { drawArena, drawPaddle, drawBall, drawTrail, drawBumper, drawPortal, drawText, drawBar, shakeOffset } from '../render/draw.js';
import { burst, update as pUpdate, draw as pDraw } from '../render/particles.js';
import { getOpponent } from '../content/opponents.js';
import { getBoss } from '../content/bosses.js';
import { saveRun } from '../run/runState.js';
import { PRNG } from '../rng.js';

const C = CONFIG.COLOR;
const { ARENA } = CONFIG;

export const matchScene = {
  name: SCENE.MATCH,
  _world: null,
  _run: null,
  _node: null,
  _shake: 0,
  _shakeDecay: 0.9,
  _bossHP: 0,
  _bossMaxHP: 0,
  _bossPhase: 0,
  _boss: null,
  _msg: '',
  _msgTime: 0,

  enter(data) {
    this._run = data.run;
    this._node = data.node;
    resumeAudio();
    const oppDef = getOpponent(this._node.opponent || 'rookie');
    const mods = this._node.modifier ? [this._node.modifier] : [];
    const asc = this._run.ascension || 0;
    const opp = { ...oppDef, maxSpeed: oppDef.maxSpeed * (1 + asc * 0.12), error: Math.max(6, oppDef.error - asc * 8) };

    const UP = window.__UPGRADES_BY_ID || {};
    const startDefs = (this._run.upgrades || []).map(id => UP[id]).filter(Boolean);
    if (!window.__RUN_RNG__) window.__RUN_RNG__ = new PRNG(this._run.seed);

    this._world = new World({
      rng: window.__RUN_RNG__,
      seed: this._run.seed,
      difficulty: this._run.act,
      ascension: asc,
      targetScore: this._node.targetScore || 5,
      playerHP: this._run.playerHP,
      opponent: opp,
      modifiers: mods,
      abilityId: this._run.abilityId,
      bossMode: !!this._node.boss,
      startingUpgrades: startDefs,
    });

    if (this._node.boss) {
      const boss = getBoss(this._node.bossId || 'crt');
      this._boss = boss;
      this._bossMaxHP = boss.bossHP + asc * 4;
      this._bossHP = this._bossMaxHP;
      this._bossPhase = 0;
    }

    this._shake = 0;
    this._msg = '';
    this._msgTime = 0;
    setMusicIntensity(this._node.boss ? 3 : 1);
  },

  exit() {
    stopMusic();
  },

  update(dt, input) {
    if (input.justPressed(INPUT.PAUSE)) {
      setScene(SCENE.PAUSE, { world: this._world, run: this._run, node: this._node, scene: SCENE.MATCH });
      return;
    }
    if (this._world.state === 'paused') return;

    if (input.justPressed(INPUT.ABILITY)) {
      this._world.activateAbility();
      SFX.ability();
    }

    let intent = 0;
    if (input.isPressed(INPUT.UP)) intent = -1;
    else if (input.isPressed(INPUT.DOWN)) intent = 1;
    const targetY = input.mouseY * (ARENA.bottom - ARENA.top) + ARENA.top;
    const cur = this._world.player.y + this._world.player.h / 2;
    if (!input.isPressed(INPUT.UP) && !input.isPressed(INPUT.DOWN) && Math.abs(targetY - cur) > 3) {
      intent = targetY > cur ? 1 : -1;
    }
    if (input.hasTouch) {
      const tY = input.touchY * (ARENA.bottom - ARENA.top) + ARENA.top;
      if (Math.abs(tY - cur) > 3) intent = tY > cur ? 1 : -1;
    }
    this._world.setPlayerIntent(intent);
    this._world.step(dt);

    this._applyEffects();
    this._updateShake(dt);
    this._updateMsg(dt);

    if (this._world.state === 'over') {
      this._handleMatchEnd();
    }
  },

  _applyEffects() {
    const fx = this._world.effects;
    for (const e of fx) {
      if (e.type === 'hitPaddle') {
        burst(e.x, e.y, 6, { color: C.neonCyan, speed: 150, size: 3 });
        this._addShake(4);
      } else if (e.type === 'hitWall') {
        burst(e.x, e.y, 4, { color: C.neonPink, speed: 80, size: 2.5 });
        this._addShake(2);
      } else if (e.type === 'score') {
        burst(CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2, 12, { color: C.neonGreen, speed: 200, size: 4 });
        this._addShake(6);
        SFX.score();
        if (this._boss) {
          this._bossHP -= 1;
          const boss = this._boss;
          // phase transitions at thresholds
          const total = boss.bossHP + (this._run.ascension || 0) * 4;
          const phase = boss.phases.findIndex((_, i) => this._bossHP > total * (1 - (i + 1) / boss.phases.length));
          const targetPhase = phase < 0 ? boss.phases.length - 1 : phase;
          if (targetPhase !== this._bossPhase) {
            this._bossPhase = targetPhase;
            this._msg = boss.phases[this._bossPhase].name;
            this._msgTime = 2.5;
            SFX.bossPhase ? SFX.bossPhase() : null;
          }
          if (this._bossHP <= 0) {
            this._bossHP = 0;
            this._world.state = 'over';
            this._world.winner = 'player';
          }
        }
      } else if (e.type === 'concede') {
        this._addShake(12);
        SFX.concede();
        burst(CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2, 10, { color: C.neonRed, speed: 140, size: 4 });
      } else if (e.type === 'serve') {
        SFX.serve();
      } else if (e.type === 'abilityHit') {
        burst(CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2, 14, { color: C.neonYellow, speed: 220, size: 4 });
        this._addShake(8);
      }
    }
  },

  _addShake(m) { this._shake = Math.min(16, this._shake + m); },
  _updateShake(dt) { this._shake *= this._shakeDecay; if (this._shake < 0.3) this._shake = 0; },
  _updateMsg(dt) { if (this._msgTime > 0) this._msgTime -= dt; else this._msg = ''; },
  showMsg(text, t = 2) { this._msg = text; this._msgTime = t; },

  _handleMatchEnd() {
    const w = this._world;
    if (w.winner === 'player') {
      this._run.playerHP = Math.max(0, w.playerHP);
      const coins = this._node.boss ? 25 : (this._node.coins || 15);
      this._run.coins += coins;
      this._run.codex.opponents.add(this._node.opponent);
      this._run.advance();
      if (this._run.victory) setScene(SCENE.VICTORY, { run: this._run });
      else if (this._node.boss) setScene(SCENE.MAP, { run: this._run });
      else setScene(SCENE.REWARD, { run: this._run, node: this._node, coins });
    } else {
      this._run.playerHP = Math.max(0, w.playerHP);
      this._run.runOver = true;
      setScene(SCENE.GAMEOVER, { run: this._run });
    }
  },

  render(ctx, alpha) {
    const w = this._world;
    const s = this._shake;
    const sh = s > 0 ? shakeOffset(s, w.matchTime) : { x: 0, y: 0 };

    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawArena(ctx);

    if (w._fog) {
      ctx.save(); ctx.fillStyle = 'rgba(10,10,20,0.55)'; ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT); ctx.restore();
    }
    if (w._bumpers) for (const bu of w._bumpers) drawBumper(ctx, bu);
    if (w._portals) for (const p of w._portals) drawPortal(ctx, p);
    if (w._shrink) {
      const s2 = Math.min(w._shrink, 180);
      ctx.strokeStyle = C.neonRed; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.strokeRect(ARENA.left + s2, ARENA.top + s2, ARENA.right - ARENA.left - 2 * s2, ARENA.bottom - ARENA.top - 2 * s2);
      ctx.setLineDash([]);
    }
    if (w._obstacle) {
      const o = w._obstacle;
      ctx.save(); ctx.fillStyle = C.neonOrange; ctx.shadowColor = C.neonOrange; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.restore();
    }

    for (const b of w.balls) {
      drawTrail(ctx, b, sh.x, sh.y);
      drawBall(ctx, b, { shakeX: sh.x, shakeY: sh.y });
    }
    drawPaddle(ctx, w.player, { shakeX: sh.x, shakeY: sh.y });
    drawPaddle(ctx, w.opponent, { shakeX: sh.x, shakeY: sh.y });
    if (w._twin) drawPaddle(ctx, { x: CONFIG.LOGICAL_WIDTH - 26, y: w._twin.y, w: 10, h: w._twin.h, color: C.neonCyan, hitStop: 0, squash: 1 }, { shakeX: sh.x, shakeY: sh.y });

    pDraw(ctx, sh.x, sh.y);
    this._drawHUD(ctx);
  },

  _drawHUD(ctx) {
    const w = this._world;
    drawText(ctx, 'HP', 20, 34, { size: 16, color: C.neonCyan });
    drawBar(ctx, 50, 24, 160, 14, w.playerHP / Math.max(1, w.maxHP), { color: C.neonCyan });
    drawText(ctx, w.playerHP, 218, 31, { size: 14, color: C.white });
    drawText(ctx, `SCORE  ${w.playerScore}   ${w.opponentScore}`, CONFIG.LOGICAL_WIDTH / 2, 34, { size: 20, color: C.white, align: 'center', bold: true });
    drawText(ctx, `COINS ${this._run.coins}`, CONFIG.LOGICAL_WIDTH - 20, 34, { size: 16, color: C.neonYellow, align: 'right' });
    const cd = w.abilityCooldown;
    drawText(ctx, 'ABILITY [SPACE]', 20, CONFIG.LOGICAL_HEIGHT - 34, { size: 14, color: C.neonPink });
    drawBar(ctx, 50, CONFIG.LOGICAL_HEIGHT - 28, 150, 10, cd <= 0 ? 1 : 1 - cd / 6, { color: cd <= 0 ? C.neonGreen : C.neonPink });
    if (this._boss) {
      const bw = 460, bh = 18, bx = CONFIG.LOGICAL_WIDTH / 2 - bw / 2, by = 70;
      drawText(ctx, this._boss.name, CONFIG.LOGICAL_WIDTH / 2, 46, { size: 18, color: C.neonPink, align: 'center', bold: true, glow: true });
      drawBar(ctx, bx, by, bw, bh, this._bossHP / this._bossMaxHP, { color: C.neonPink });
      drawText(ctx, `PHASE ${this._bossPhase + 1} / ${this._boss.phases.length}`, CONFIG.LOGICAL_WIDTH / 2, by + bh + 16, { size: 12, color: C.white, align: 'center' });
    }
    if (this._msg) {
      drawText(ctx, this._msg, CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2 - 60, { size: 24, color: C.neonYellow, align: 'center', glow: true, bold: true });
    }
    drawText(ctx, 'ESC = pause', CONFIG.LOGICAL_WIDTH - 20, CONFIG.LOGICAL_HEIGHT - 24, { size: 12, color: C.gray, align: 'right' });
  },
};

export default matchScene;
export { matchScene };
