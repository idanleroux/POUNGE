import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { getEvent } from '../content/events.js';
import { UPGRADE_LIST } from '../content/upgrades.js';
import { saveRun } from '../run/runState.js';
import { SFX } from '../audio.js';
import { PRNG } from '../rng.js';

const C = CONFIG.COLOR;

const event = {
  name: SCENE.EVENT,
  _run: null, _node: null, _ev: null, _sel: 0, _rng: null,
  enter(data) {
    this._run = data.run; this._node = data.node;
    this._ev = getEvent(this._node.event);
    this._rng = new PRNG(this._run.seed + this._run.nodesCleared * 1000 + 31);
    this._sel = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (input.justPressed(INPUT.BACK)) { this._leave(); return; }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(this._ev.choices.length - 1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      this._pick(this._sel);
    }
  },
  _pick(i) {
    const ch = this._ev.choices[i];
    const run = this._run;
    if (ch.cost && ch.cost > 0) {
      if (run.coins < ch.cost) { this._leave(); return; }
      run.coins -= ch.cost;
    }
    if (ch.hpCost) run.playerHP = Math.max(0, run.playerHP - ch.hpCost);
    const r = ch.reward;
    if (r) {
      if (r.coins) run.coins += r.coins;
      if (r.shards) { /* meta shards handled at run end */ }
      if (r.heal) run.playerHP = Math.min(run.maxHP, run.playerHP + r.heal);
      if (r.upgrade === 'random') {
        const pool = UPGRADE_LIST.filter(u => u.rarity === 'common' || u.rarity === 'uncommon');
        run.upgrades.push(this._rng.pick(pool).id);
      } else if (r.upgrade === 'uncommon') {
        const pool = UPGRADE_LIST.filter(u => u.rarity === 'uncommon');
        run.upgrades.push(this._rng.pick(pool).id);
      } else if (r.upgrade) {
        run.upgrades.push(r.upgrade);
      }
    }
    saveRun(run);
    this._leave();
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
    drawText(ctx, 'EVENT', 640, 60, { size: 36, color: '#ff00ff', align: 'center', bold: true, glow: true });
    drawText(ctx, this._ev.name, 640, 108, { size: 20, color: '#ffffff', align: 'center', bold: true });
    drawPanel(ctx, 160, 140, 960, 150, { fill: '#121220', stroke: '#333344' });
    // wrapped text simple
    const words = this._ev.text.split(' ');
    let line = '', ly = 170;
    for (const w of words) {
      const t = line + (line ? ' ' : '') + w;
      if (t.length > 72 || w === '\n') { drawText(ctx, line, 200, ly, { size: 16, color: '#ccccdd', align: 'left' }); line = w; ly += 24; } else line = t;
    }
    if (line) drawText(ctx, line, 200, ly, { size: 16, color: '#ccccdd', align: 'left' });

    const cy = 340;
    this._ev.choices.forEach((ch, i) => {
      const y = cy + i * 62;
      const active = i === this._sel;
      let costTxt = '';
      if (ch.cost) costTxt = ` (-${ch.cost} coins)`;
      if (ch.hpCost) costTxt = ` (-${ch.hpCost} HP)`;
      drawPanel(ctx, 180, y - 20, 920, 48, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan : '#333344', glow: active });
      drawText(ctx, ch.label + costTxt, 210, y, { size: 16, color: active ? '#fff' : '#ccccdd', align: 'left', bold: active });
      drawText(ctx, ch.desc, 860, y, { size: 13, color: '#8888aa', align: 'right' });
      if (active) drawText(ctx, '>', 160, y, { size: 18, color: C.neonCyan });
    });
    drawText(ctx, 'Up/Down choose  •  Enter/Space pick  •  Back = leave', 640, 680, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.EVENT, event);
export default event;
