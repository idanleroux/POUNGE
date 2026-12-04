import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel } from '../render/draw.js';
import { resumeAudio, startMusic, stopMusic } from '../audio.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const summary = {
  name: SCENE.SUMMARY,
  _run: null, _won: false, _t: 0,
  enter(data) {
    this._run = data.run; this._won = data.won; this._t = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    this._t += dt;
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY) || input.justPressed(INPUT.BACK)) {
      setScene(SCENE.TITLE, {});
    }
  },
  exit() { stopMusic(); },
  render(ctx) {
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, this._won ? 'VICTORY' : 'RUN OVER', 640, 120, { size: 48, color: this._won ? '#00ff9d' : '#ff3333', align: 'center', bold: true, glow: true });
    const rows = [
      `Nodes reached: ${this._run.nodesCleared}/12`,
      `Coins: ${this._run.coins}`,
      `Upgrades collected: ${(this._run.upgrades || []).length}`,
      `Longest rally: ${(this._run.stats && this._run.stats.longestRally) || 0}`,
    ];
    rows.forEach((r, i) => drawText(ctx, r, 640, 220 + i * 40, { size: 17, color: '#ccccdd', align: 'center' }));
    drawPanel(ctx, 380, 430, 520, 70, { fill: '#121220', stroke: '#333344' });
    drawText(ctx, 'Press Enter/Space/Back to return to title', 640, 466, { size: 15, color: '#ccccdd', align: 'center' });
  },
};

registerScene(SCENE.SUMMARY, summary);
export default summary;
