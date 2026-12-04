import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, drawButton, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { loadRun } from '../run/runState.js';
import { loadMeta } from '../run/meta.js';

const C = CONFIG.COLOR;

const MENU = ['NEW RUN', 'CONTINUE', 'VAULT', 'CODEX', 'SETTINGS'];

const title = {
  name: SCENE.TITLE,
  _sel: 0,
  _t: 0,
  enter() {
    console.log('[title] enter');
    this._sel = 0;
    this._t = 0;
    resumeAudio();
    startMusic();
  },
  exit() { },
  update(dt, input) {
    this._t += dt;
    if (input.justPressed(INPUT.UP) || input.justPressed(INPUT.LEFT)) { this._sel = (this._sel - 1 + MENU.length) % MENU.length; }
    if (input.justPressed(INPUT.DOWN) || input.justPressed(INPUT.RIGHT)) { this._sel = (this._sel + 1) % MENU.length; }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      const pick = MENU[this._sel];
      if (pick === 'NEW RUN') setScene(SCENE.NEW_RUN, {});
      else if (pick === 'CONTINUE') {
        const run = loadRun();
        if (run && !run.runOver && !run.victory) setScene(SCENE.MAP, { run });
        else setScene(SCENE.NEW_RUN, {});
      } else if (pick === 'VAULT') setScene(SCENE.VAULT, {});
      else if (pick === 'CODEX') setScene(SCENE.CODEX, {});
      else if (pick === 'SETTINGS') setScene(SCENE.SETTINGS, {});
    }
  },
  render(ctx) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    // subtle grid
    ctx.strokeStyle = '#1a1a2e'; ctx.lineWidth = 1;
    for (let i = 0; i < 1280; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 720); ctx.stroke(); }
    for (let i = 0; i < 720; i += 64) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1280, i); ctx.stroke(); }

    const pulse = 0.6 + 0.4 * Math.sin(this._t * 2);
    drawText(ctx, 'PONGUE', 640, 170, { size: 70, color: '#00ffff', align: 'center', bold: true, glow: true, alpha: pulse });
    drawText(ctx, 'A PONG ROGUELIKE', 640, 220, { size: 18, color: '#ff00ff', align: 'center', alpha: 0.8 });

    const cx = 640, cy = 360;
    MENU.forEach((m, i) => {
      const active = i === this._sel;
      const y = cy + (i - 2) * 50;
      drawPanel(ctx, cx - 150, y - 20, 300, 40, { fill: active ? '#1b1b30' : '#0f0f1a', stroke: active ? C.neonCyan : '#333344', glow: active });
      drawText(ctx, m, cx, y, { size: 22, color: active ? '#ffffff' : '#8888aa', align: 'center', bold: active });
      if (active) drawText(ctx, '>', cx - 170, y, { size: 22, color: C.neonCyan, align: 'right' });
    });

    const hasSave = !!loadRun();
    drawText(ctx, hasSave ? 'Save data found' : 'No save data', 640, 620, { size: 14, color: C.gray, align: 'center' });
    drawText(ctx, 'Arrow keys/WASD to move  •  Enter/Space to confirm  •  ESC to pause', 640, 680, { size: 13, color: C.gray, align: 'center' });
  },
};

registerScene(SCENE.TITLE, title);
export default title;
