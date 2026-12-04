import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic, stopMusic } from '../audio.js';
import { saveRun } from '../run/runState.js';
import { awardShards } from '../run/meta.js';
import { loadMeta, saveMeta } from '../run/meta.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const victory = {
  name: SCENE.VICTORY,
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
      meta.stats = meta.stats || {};
      meta.stats.wins = (meta.stats.wins || 0) + 1;
      this._run.stats.wins = (this._run.stats.wins || 0) + 1;
      // unlock ascension on first win

      saveMeta(meta);
      this._run.runOver = true;
      this._awarded = true;
    }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY) || input.justPressed(INPUT.BACK)) {
      saveRun(this._run);
      setScene(SCENE.SUMMARY, { run: this._run, won: true });
    }
  },
  exit() { stopMusic(); },
  render(ctx) {
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'VICTORY', 640, 190, { size: 50, color: '#00ff9d', align: 'center', bold: true, glow: true });
    drawText(ctx, 'You defeated the Architect.', 640, 240, { size: 18, color: '#ffffff', align: 'center' });
    drawText(ctx, `Coins: ${this._run.coins}   Shards earned: +${this._shards}`, 640, 272, { size: 18, color: '#ffe600', align: 'center' });
    drawPanel(ctx, 420, 340, 440, 90, { fill: '#121220', stroke: '#333344' });
    drawText(ctx, 'Press Enter/Space/Back to return to title', 640, 388, { size: 15, color: '#ccccdd', align: 'center' });
  },
};

registerScene(SCENE.VICTORY, victory);
export default victory;
