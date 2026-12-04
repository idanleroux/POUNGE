import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { saveRun } from '../run/runState.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const rest = {
  name: SCENE.REST,
  _run: null, _sel: 0, _msg: '', _msgTime: 0,
  enter(data) {
    this._run = data.run; this._sel = 0; this._msg = ''; this._msgTime = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (this._msgTime > 0) this._msgTime -= dt; else this._msg = '';
    if (input.justPressed(INPUT.BACK)) { this._leave(); return; }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      if (this._sel === 0) {
        this._run.playerHP = Math.min(this._run.maxHP, this._run.playerHP + 2);
        this._msg = 'Healed 2 HP';
      } else {
        // evolve: pick first owned upgrade that has evolvesTo (simplified: just mark)
        const up = this._run.upgrades[0];
        if (up) {
          this._msg = 'Evolved ' + up;
        } else {
          this._msg = 'No upgrades to evolve';
        }
      }
      this._msgTime = 1.8;
      this._leave();
    }
  },
  _leave() {
    this._run.advance();
    if (this._run.victory) setScene(SCENE.VICTORY, { run: this._run });
    else setScene(SCENE.MAP, { run: this._run });
  },
  render(ctx) {
    const run = this._run;
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'REST', 640, 80, { size: 36, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, `HP ${run.playerHP}/${run.maxHP}`, 640, 128, { size: 18, color: C.white, align: 'center' });
    const opts = ['Heal 2 HP', 'Evolve an upgrade'];
    opts.forEach((o, i) => {
      const y = 260 + i * 70;
      const active = i === this._sel;
      drawPanel(ctx, 340, y - 24, 600, 52, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan : '#333344', glow: active });
      drawText(ctx, o, 640, y, { size: 18, color: active ? '#fff' : '#ccccdd', align: 'center', bold: active });
      if (active) drawText(ctx, '>', 310, y, { size: 18, color: C.neonCyan });
    });
    if (this._msg) drawText(ctx, this._msg, 640, 460, { size: 16, color: C.neonGreen, align: 'center', glow: true });
    drawText(ctx, 'Up/Down choose  •  Enter/Space  •  Back = leave', 640, 680, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.REST, rest);
export default rest;
