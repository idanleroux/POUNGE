import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, drawButton, drawBar, glowCircle } from '../render/draw.js';
import { BALL_TYPES } from '../content/ballTypes.js';
import { UNLOCKS } from '../content/unlocks.js';
import { loadMeta } from '../run/meta.js';
import { createRun, saveRun } from '../run/runState.js';
import { generateMap } from '../run/mapGen.js';
import { LocalPRNG } from '../run/runState.js';
import { resumeAudio } from '../audio.js';
import { PRNG } from '../rng.js';

const C = CONFIG.COLOR;

const newrun = {
  name: SCENE.NEW_RUN,
  _sel: 0,
  _seed: Math.floor(Math.random() * 1000000),
  _asc: 0,
  _meta: null,
  enter() {
    this._sel = 0;
    this._seed = Math.floor(Math.random() * 1000000);
    this._asc = 0;
    this._meta = loadMeta();
  },
  enter() {
    this._sel = 0;
    this._bi = 0;
    this._seed = Math.floor(Math.random() * 1000000);
    this._asc = 0;
    this._meta = loadMeta();
  },
  update(dt, input) {
    if (input.justPressed(INPUT.BACK)) { setScene(SCENE.TITLE, {}); return; }
    // rows: 0 ball type, 1 seed, 2 ascension, 3 confirm
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(3, this._sel + 1); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      if (this._sel === 3) {
        const bt = BALL_TYPES[this._bi];
        if (bt.locked) return;
        const run = createRun({ seed: this._seed, ascension: this._asc, ballTypeId: bt.id });
        const hpBonus = (this._meta && this._meta.hpBonus) || 0;
        run.playerHP = CONFIG.RUN.hpStart + hpBonus;
        run.maxHP = run.playerHP;
        run.unlocked.add(bt.id);
        window.__RUN_RNG__ = new PRNG(run.seed);
        run.map = generateMap(1, run.seed, new LocalPRNG(run.seed));
        saveRun(run);
        setScene(SCENE.MAP, { run });
        return;
      }
    }
    if (this._sel === 0) {
      if (input.justPressed(INPUT.RIGHT)) { this._bi = (this._bi + 1) % BALL_TYPES.length; }
      if (input.justPressed(INPUT.LEFT)) { this._bi = (this._bi - 1 + BALL_TYPES.length) % BALL_TYPES.length; }
    }
    if (this._sel === 1) {
      if (input.justPressed(INPUT.RIGHT) || input.justPressed(INPUT.LEFT)) { this._seed = Math.floor(Math.random() * 1000000); }
    }
    if (this._sel === 2) {
      if (input.justPressed(INPUT.RIGHT)) { this._asc = Math.min(CONFIG.ASCENSION.maxLevel, this._asc + 1); }
      if (input.justPressed(INPUT.LEFT)) { this._asc = Math.max(0, this._asc - 1); }
    }
  },
  render(ctx) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'NEW RUN', 640, 80, { size: 40, color: '#00ffff', align: 'center', bold: true, glow: true });

    const bi = this._bi === undefined ? 0 : this._bi;
    const bt = BALL_TYPES[bi];
    const unlocked = this._meta.unlocked || [];
    const isUnlocked = !bt.locked || unlocked.includes('unlock_' + bt.id) || bt.id === 'classic';

    // ball type picker
    drawText(ctx, 'BALL TYPE', 260, 160, { size: 18, color: C.gray, align: 'left' });
    const bx = 560, by = 160;
    const locked = !isUnlocked;
    drawPanel(ctx, bx - 170, by - 26, 340, 52, { fill: locked ? '#2a1a1a' : '#121a2a', stroke: locked ? C.neonRed : C.neonCyan, glow: !locked });
    drawText(ctx, bt.name, bx, by, { size: 22, color: locked ? C.neonRed : '#ffffff', align: 'center', bold: !locked });
    drawText(ctx, bt.description, bx, by + 22, { size: 13, color: locked ? '#aa4444' : '#8888aa', align: 'center' });
    if (locked) drawText(ctx, 'LOCKED', bx, by + 40, { size: 13, color: C.neonRed, align: 'center' });

    drawText(ctx, 'Left/Right to change  •  ' + (isUnlocked ? 'ready' : 'unlock in Vault'), bx, by + 62, { size: 13, color: C.gray, align: 'center' });

    // seed
    drawText(ctx, 'SEED', 260, 260, { size: 18, color: C.gray, align: 'left' });
    drawPanel(ctx, 560 - 120, 246, 240, 34, { fill: '#121a2a', stroke: C.neonPink });
    drawText(ctx, String(this._seed), 560, 263, { size: 18, color: '#ffe600', align: 'center' });
    drawText(ctx, 'Left/Right to reroll', 560, 286, { size: 13, color: C.gray, align: 'center' });

    // ascension
    const ascUnlocked = (this._meta.ascension || 0) >= this._asc;
    drawText(ctx, 'ASCENSION', 260, 360, { size: 18, color: C.gray, align: 'left' });
    drawPanel(ctx, 560 - 90, 346, 180, 34, { fill: ascUnlocked ? '#121a2a' : '#2a1a1a', stroke: ascUnlocked ? C.neonCyan : C.neonRed });
    drawText(ctx, `Asc ${this._asc}`, 560, 363, { size: 18, color: ascUnlocked ? '#ffffff' : C.neonRed, align: 'center' });
    drawText(ctx, ascUnlocked ? 'Left/Right to change' : 'Unlock by winning', 560, 386, { size: 13, color: C.gray, align: 'center' });

    // confirm hint
    const y = 560;
    drawPanel(ctx, 460, y - 20, 360, 44, { fill: '#161628', stroke: C.neonGreen, glow: true });
    drawText(ctx, 'CONFIRM — START RUN', 640, y, { size: 20, color: '#ffffff', align: 'center', bold: true });
    drawText(ctx, 'BACK — return', 640, 660, { size: 14, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.NEW_RUN, newrun);
export default newrun;
