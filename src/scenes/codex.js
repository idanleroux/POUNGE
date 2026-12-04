import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { UPGRADE_LIST } from '../content/upgrades.js';
import { OPPONENTS } from '../content/opponents.js';
import { BOSSES } from '../content/bosses.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const codex = {
  name: SCENE.CODEX,
  _tab: 0, // 0 upgrades, 1 opponents, 2 bosses
  _run: null,
  enter(data) {
    this._run = data.run || {};
    this._tab = 0;
    resumeAudio(); startMusic();
  },
  update(dt, input) {
    if (input.justPressed(INPUT.BACK)) { setScene(SCENE.TITLE, {}); return; }
    if (input.justPressed(INPUT.LEFT)) { this._selTab(Math.max(0, this._tab - 1)); SFX.uiHover(); }
    if (input.justPressed(INPUT.RIGHT)) { this._selTab(Math.min(2, this._tab + 1)); SFX.uiHover(); }
  },
  _selTab(t) { this._tab = t; },
  render(ctx) {
    const codex = (this._run && this._run.codex) || { upgrades: [], opponents: [], bosses: [] };
    const upSet = new Set(codex.upgrades || []);
    const opSet = new Set(codex.opponents || []);
    const boSet = new Set(codex.bosses || []);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'CODEX', 640, 50, { size: 36, color: '#00ffff', align: 'center', bold: true, glow: true });
    const tabs = ['UPGRADES', 'OPPONENTS', 'BOSSES'];
    tabs.forEach((t, i) => {
      const x = 260 + i * 380;
      const active = i === this._tab;
      drawText(ctx, t, x, 110, { size: 16, color: active ? '#00ffff' : '#666', align: 'center', bold: active });
    });
    let list, label;
    if (this._tab === 0) { list = UPGRADE_LIST; label = 'upgrades'; }
    else if (this._tab === 1) { list = OPPONENTS; label = 'opponents'; }
    else { list = BOSSES; label = 'bosses'; }
    const set = this._tab === 0 ? upSet : (this._tab === 1 ? opSet : boSet);
    drawText(ctx, `Discovered: ${list.filter(e => set.has(e.id)).length} / ${list.length}`, 640, 150, { size: 15, color: C.gray, align: 'center' });
    const startY = 190;
    list.forEach((e, i) => {
      const y = startY + i * 30;
      if (y > 660) return;
      const known = set.has(e.id);
      drawText(ctx, (known ? e.id : '???'), 120, y, { size: 13, color: known ? '#ccccdd' : '#555566', align: 'left' });
      if (known) drawText(ctx, e.description || '', 320, y, { size: 12, color: '#8888aa', align: 'left' });
    });
    drawText(ctx, 'Left/Right tabs  •  Back = title', 640, 690, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.CODEX, codex);
export default codex;
