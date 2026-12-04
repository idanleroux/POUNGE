import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, glowCircle } from '../render/draw.js';
import { resumeAudio, startMusic } from '../audio.js';
import { createRun, saveRun } from '../run/runState.js';
import { generateMap } from '../run/mapGen.js';
import { LocalPRNG } from '../run/runState.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const PAGES = [
  { title: 'Welcome to PONGUE', body: 'Defeat opponents in short Pong matches. Winning earns coins and upgrades. Lose all HP and the run ends.' },
  { title: 'Controls', body: 'Move your paddle with W/S or Up/Down (or mouse/touch). Press SPACE to use your ability. ESC pauses.' },
  { title: 'HP matters', body: 'Every point the opponent scores costs 1 HP. Matches do not heal you — every point counts.' },
  { title: 'Upgrades', body: 'Between matches, pick upgrades that warp the rules of Pong. Build powerful combinations.' },
];

const tutorial = {
  name: SCENE.TUTORIAL,
  _page: 0,
  enter() { this._page = 0; resumeAudio(); startMusic(); },
  update(dt, input) {
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY) || input.justPressed(INPUT.BACK)) {
      if (this._page < PAGES.length - 1) { this._page++; SFX.uiConfirm(); }
      else { this._startRun(); }
    }
  },
  _startRun() {
    const run = createRun({ seed: Math.floor(Math.random() * 1000000), ascension: 0, ballTypeId: 'classic' });
    run.unlocked.add('classic');
    run.map = generateMap(1, run.seed, new LocalPRNG(run.seed));
    saveRun(run);
    setScene(SCENE.MAP, { run });
  },
  render(ctx) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    const p = PAGES[this._page];
    drawText(ctx, 'TUTORIAL', 640, 90, { size: 30, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawPanel(ctx, 200, 160, 880, 300, { fill: '#121220', stroke: C.neonCyan });
    drawText(ctx, p.title, 640, 205, { size: 24, color: '#ffffff', align: 'center', bold: true });
    // simple wrap
    const words = p.body.split(' ');
    let line = '', ly = 250;
    for (const w of words) {
      const t = line + (line ? ' ' : '') + w;
      if (t.length > 60) { drawText(ctx, line, 640, ly, { size: 16, color: '#ccccdd', align: 'center' }); line = w; ly += 28; } else line = t;
    }
    if (line) drawText(ctx, line, 640, ly, { size: 16, color: '#ccccdd', align: 'center' });
    drawText(ctx, `${this._page + 1} / ${PAGES.length}   •   Press Enter/Space to continue`, 640, 620, { size: 14, color: '#8888aa', align: 'center' });
  },
};

registerScene(SCENE.TUTORIAL, tutorial);
export default tutorial;
