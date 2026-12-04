import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle, drawLine, drawButton } from '../render/draw.js';
import { resumeAudio, startMusic, setMusicIntensity } from '../audio.js';
import { nodeDisplayName } from '../run/mapGen.js';
import { bossForAct } from '../content/bosses.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const mapScene = {
  name: SCENE.MAP,
  _run: null,
  _sel: 0,
  _t: 0,
  enter(data) {
    this._run = data.run;
    this._sel = 0;
    this._t = 0;
    resumeAudio();
    startMusic();
    setMusicIntensity(1);
  },
  update(dt, input) {
    this._t += dt;
    const node = this._run.currentNode();
    const layer = this._run.map[this._run.act - 1][this._run.nodeIndex];
    if (input.justPressed(INPUT.BACK)) { setScene(SCENE.TITLE, {}); return; }
    // left/right pick node in current layer
    if (input.justPressed(INPUT.LEFT)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.RIGHT)) { this._sel = Math.min(layer.length - 1, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      const chosen = layer[this._sel];
      this._enterNode(chosen);
    }
  },
  _enterNode(node) {
    const run = this._run;
    // record codex discovery
    if (node.type === 'match' || node.type === 'elite') run.codex.opponents.add(node.opponent);
    if (node.boss) run.codex.bosses.add(bossForAct(run.act).id);
    if (node.type === 'match' || node.type === 'elite' || node.boss) {
      setScene(SCENE.MATCH, { run, node });
    } else if (node.type === 'shop') {
      setScene(SCENE.SHOP, { run, node });
    } else if (node.type === 'rest') {
      setScene(SCENE.REST, { run, node });
    } else if (node.type === 'event') {
      setScene(SCENE.EVENT, { run, node });
    }
  },
  render(ctx) {
    const run = this._run;
    const act = run.act;
    const layer = run.map[act - 1][run.nodeIndex];
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, `ACT ${act} / ${CONFIG.RUN.acts}`, 640, 50, { size: 24, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, `HP  ${run.playerHP}/${run.maxHP}   COINS ${run.coins}   SEED ${run.seed}`, 640, 80, { size: 16, color: C.white, align: 'center' });

    // draw connections between chosen path so far (simple: draw lines from center to nodes)
    const cx = 640, cy0 = 240;
    // layer label
    const names = ['APPROACH', 'CHAOS', 'CONVERGE', 'BOSS'];
    drawText(ctx, names[run.nodeIndex] || 'NODE', 640, 128, { size: 16, color: C.gray, align: 'center' });

    layer.forEach((node, i) => {
      const x = node.x, y = node.y;
      const active = i === this._sel;
      // line from center-top
      drawLine(ctx, cx, 170, x, y - 30, active ? C.neonCyan : '#2a2a44', 2, active ? null : [6, 4]);
      const r = 30;
      ctx.save();
      ctx.globalAlpha = active ? 1 : 0.6;
      ctx.fillStyle = active ? '#1b1b30' : '#121220';
      ctx.strokeStyle = active ? C.neonCyan : '#444466';
      ctx.lineWidth = active ? 3 : 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // type color dot
      const tColor = { match: C.neonGreen, elite: C.neonOrange, shop: C.neonYellow, rest: C.neonGreen, event: C.neonPink, boss: C.neonRed }[node.type] || C.white;
      ctx.save(); ctx.fillStyle = tColor; ctx.beginPath(); ctx.arc(x, y - r + 7, 6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      drawText(ctx, nodeDisplayName(node), x, y, { size: 13, color: active ? '#fff' : '#aaa', align: 'center' });
      if (node.opponentName) drawText(ctx, node.opponentName, x, y + 18, { size: 11, color: C.gray, align: 'center' });
      if (node.modifier) drawText(ctx, '!' + node.modifier.name, x, y + 34, { size: 10, color: C.neonRed, align: 'center' });
    });

    // hint
    drawText(ctx, 'Left/Right choose node  •  Enter/Space enter  •  Back = title', 640, 690, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.MAP, mapScene);
export default mapScene;
