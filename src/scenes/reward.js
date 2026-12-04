import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle, drawButton } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { generateRewards, upgradeRarityColor } from '../run/rewards.js';
import { PRNG } from '../rng.js';
import { saveRun } from '../run/runState.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const reward = {
  name: SCENE.REWARD,
  _run: null, _node: null, _coins: 0, _offers: [], _sel: 0, _rng: null,
  enter(data) {
    this._run = data.run;
    this._node = data.node;
    this._coins = data.coins || 0;
    this._run.coins += this._coins;
    this._rng = new PRNG(this._run.seed + this._run.nodesCleared * 1000 + 7);
    this._offers = generateRewards(this._rng, this._run, 3);
    this._sel = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (input.justPressed(INPUT.BACK)) { this._pick(2); return; } // skip for coins handled below
    if (input.justPressed(INPUT.LEFT)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.RIGHT)) { this._sel = Math.min(this._offers.length - 1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      this._pick(this._sel);
    }
  },
  _pick(i) {
    const offer = this._offers[i];
    if (offer.id === 'skip') {
      this._run.coins += 20;
    } else {
      this._run.upgrades.push(offer.id);
    }
    saveRun(this._run);
    this._run.advance();
    if (this._run.victory) setScene(SCENE.VICTORY, { run: this._run });
    else setScene(SCENE.MAP, { run: this._run });
  },
  render(ctx) {
    const run = this._run;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'REWARD', 640, 70, { size: 36, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, `+${this._coins} coins`, 640, 110, { size: 18, color: '#ffe600', align: 'center' });
    drawText(ctx, `HP ${run.playerHP}/${run.maxHP}   Coins ${run.coins}`, 640, 136, { size: 15, color: C.white, align: 'center' });

    const cx = 640, cy = 330;
    this._offers.forEach((o, i) => {
      const x = cx + (i - 1) * 320;
      const active = i === this._sel;
      const col = upgradeRarityColor(o.rarity);
      drawPanel(ctx, x - 150, cy - 90, 290, 200, { fill: active ? '#1b1b30' : '#121220', stroke: active ? col : '#333344', glow: active });
      drawText(ctx, o.name, x, cy - 60, { size: 18, color: active ? '#fff' : '#ccccdd', align: 'center', bold: active });
      drawText(ctx, o.description, x, cy - 30, { size: 13, color: '#8888aa', align: 'center' });
      drawText(ctx, o.rarity.toUpperCase(), x, cy + 10, { size: 12, color: col, align: 'center', bold: true });
      if (active) drawText(ctx, '>', x - 170, cy - 60, { size: 20, color: col });
    });
    drawText(ctx, 'Left/Right choose  •  Enter/Space take  •  Back = skip for 20 coins', 640, 660, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.REWARD, reward);
export default reward;
