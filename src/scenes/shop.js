import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { generateShop, buy, shopPrice } from '../run/shop.js';
import { PRNG } from '../rng.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const shop = {
  name: SCENE.SHOP,
  _run: null, _node: null, _offers: [], _sel: 0, _msg: '', _msgTime: 0, _rng: null,
  enter(data) {
    this._run = data.run; this._node = data.node;
    this._rng = new PRNG(this._run.seed + this._run.nodesCleared * 1000 + 21);
    this._offers = generateShop(this._rng, this._run);
    this._sel = 0; this._msg = ''; this._msgTime = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (this._msgTime > 0) this._msgTime -= dt; else this._msg = '';
    if (input.justPressed(INPUT.BACK)) { this._leave(); return; }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(this._offers.length - 1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      const offer = this._offers[this._sel];
      const res = buy(this._run, offer);
      if (res.ok) {
        this._msg = 'Purchased: ' + (offer.def ? offer.def.name : offer.desc);
        this._msgTime = 1.5;
        if (offer.kind === 'reroll') this._offers = generateShop(this._rng, this._run);
        else this._offers.splice(this._sel, 1);
        this._sel = Math.min(this._sel, this._offers.length - 1);
      } else {
        this._msg = 'Not enough coins';
        this._msgTime = 1.5;
      }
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
    drawText(ctx, 'SHOP', 640, 60, { size: 36, color: '#ffe600', align: 'center', bold: true, glow: true });
    drawText(ctx, `Coins: ${run.coins}   HP: ${run.playerHP}/${run.maxHP}`, 640, 100, { size: 16, color: C.white, align: 'center' });

    const cx = 640, startY = 170;
    this._offers.forEach((o, i) => {
      const y = startY + i * 70;
      const active = i === this._sel;
      const affordable = run.coins >= o.price;
      drawPanel(ctx, 180, y - 24, 920, 52, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan : '#333344', glow: active });
      const label = o.kind === 'upgrade' ? (o.def && o.def.name) : o.desc;
      drawText(ctx, label, 210, y, { size: 17, color: affordable ? (active ? '#fff' : '#ccccdd') : '#554444', align: 'left', bold: active });
      drawText(ctx, `${o.price} c`, 860, y, { size: 16, color: affordable ? '#ffe600' : '#666', align: 'right' });
      if (active) drawText(ctx, '>', 160, y, { size: 18, color: C.neonCyan });
    });
    if (this._msg) drawText(ctx, this._msg, 640, 490, { size: 16, color: C.neonYellow, align: 'center', glow: true });
    drawText(ctx, 'Up/Down choose  •  Enter/Space buy  •  Back = leave', 640, 680, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.SHOP, shop);
export default shop;
