import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { UNLOCKS } from '../content/unlocks.js';
import { loadMeta, saveMeta, canUnlock, purchaseUnlock } from '../run/meta.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const vault = {
  name: SCENE.VAULT,
  _meta: null, _sel: 0, _msg: '', _msgTime: 0,
  enter(data) {
    this._meta = loadMeta();
    this._sel = 0; this._msg = ''; this._msgTime = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (this._msgTime > 0) this._msgTime -= dt; else this._msg = '';
    if (input.justPressed(INPUT.BACK)) { setScene(SCENE.TITLE, {}); return; }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(UNLOCKS.length - 1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      const u = UNLOCKS[this._sel];
      if (!canUnlock(this._meta, u.id)) {
        this._msg = 'Locked / not enough shards';
        this._msgTime = 1.5;
      } else {
        const ok = purchaseUnlock(this._meta, u.id);
        this._msg = ok ? 'Purchased: ' + u.name : 'Failed';
        this._msgTime = 1.5;
        this._meta = loadMeta();
      }
    }
  },
  render(ctx) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'VAULT', 640, 50, { size: 36, color: '#ffe600', align: 'center', bold: true, glow: true });
    drawText(ctx, `Shards: ${(this._meta && this._meta.shards) || 0}`, 640, 90, { size: 18, color: '#ffe600', align: 'center' });
    const list = UNLOCKS.filter(u => u.type !== 'ascension');
    list.forEach((u, i) => {
      const y = 140 + i * 52;
      if (y > 640) return;
      const active = i === this._sel;
      const unlocked = (this._meta.unlocked || []).includes(u.id);
      const ok = canUnlock(this._meta, u.id);
      drawPanel(ctx, 100, y - 20, 1080, 40, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan : '#333344', glow: active });
      drawText(ctx, u.name, 130, y, { size: 15, color: unlocked ? '#00ff9d' : (active ? '#fff' : '#ccccdd'), align: 'left', bold: active || unlocked });
      drawText(ctx, u.desc, 130, y + 18, { size: 12, color: '#8888aa', align: 'left' });
      drawText(ctx, unlocked ? 'OWNED' : (ok ? `${u.cost} shards` : 'LOCKED'), 1140, y, { size: 13, color: unlocked ? '#00ff9d' : (ok ? '#ffe600' : '#666'), align: 'right' });
      if (active) drawText(ctx, '>', 80, y, { size: 18, color: C.neonCyan });
    });
    if (this._msg) drawText(ctx, this._msg, 640, 660, { size: 16, color: C.neonYellow, align: 'center', glow: true });
    drawText(ctx, 'Up/Down choose  •  Enter/Space purchase  •  Back = title', 640, 695, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.VAULT, vault);
export default vault;
