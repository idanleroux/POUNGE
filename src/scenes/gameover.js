import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic, stopMusic } from '../audio.js';
import { saveRun } from '../run/runState.js';
import { awardShards } from '../run/meta.js';
import { loadMeta, saveMeta } from '../run/meta.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const gameover = {
  name: SCENE.GAMEOVER,
  _run: null, _t: 0, _shards: 0, _awarded: false,
  enter(data) {
    this._run = data.run; this._t = 0; this._awarded = false;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    this._t += dt;
    if (!this._awarded) {
      this._shards = awardShards(this._run);
      const meta = loadMeta();
      meta.shards = (meta.shards || 0) + this._shards;
      saveMeta(meta);
      this._run.stats.runs = (this._run.stats.runs || 0) + 1;
      saveRun(this._run);
      this._awarded = true;
    }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY) || input.justPressed(INPUT.BACK)) {
      this._run.runOver = true;
      saveRun(this._run);
      setScene(SCENE.SUMMARY, { run: this._run, won: false });
    }
  },
  exit() { stopMusic(); },
  render(ctx) {
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'RUN OVER', 640, 200, { size: 50, color: '#ff3333', align: 'center', bold: true, glow: true });
    drawText(ctx, `Nodes reached: ${this._run.nodesCleared}/12`, 640, 260, { size: 18, color: '#ffffff', align: 'center' });
    drawText(ctx, `Coins: ${this._run.coins}   Shards earned: +${this._shards}`, 640, 292, { size: 18, color: '#ffe600', align: 'center' });
    drawText(ctx, `Upgrades: ${(this._run.upgrades || []).length}`, 640, 324, { size: 16, color: '#ccccdd', align: 'center' });
    drawPanel(ctx, 420, 380, 440, 70, { fill: '#121220', stroke: '#333344' });
    drawText(ctx, 'Press Enter/Space/Back to return to title', 640, 416, { size: 15, color: '#ccccdd', align: 'center' });
  },
};

registerScene(SCENE.GAMEOVER, gameover);
export default gameover;
