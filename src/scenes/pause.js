import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel } from '../render/draw.js';
import { SFX } from '../audio.js';

const C = CONFIG ? CONFIG.COLOR : {};

const pause = {
  name: SCENE.PAUSE,
  _sel: 0,
  _world: null,
  _run: null,
  _node: null,
  enter(data) {
    this._sel = 0;
    this._world = data.world;
    this._run = data.run;
    this._node = data.node;
    if (this._world) this._world.state = 'paused';
  },
  exit() {
    if (this._world) this._world.state = 'playing';
  },
  update(dt, input) {
    if (input.justPressed(INPUT.PAUSE) || input.justPressed(INPUT.BACK)) {
      setScene(SCENE.MATCH, { world: this._world, run: this._run, node: this._node });
      return;
    }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(2, this._sel + 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.CONFIRM) || input.justPressed(INPUT.ABILITY)) {
      if (this._sel === 0) { setScene(SCENE.MATCH, { world: this._world, run: this._run, node: this._node }); }
      else if (this._sel === 1) { setScene(SCENE.SETTINGS, {}); }
      else if (this._sel === 2) { setScene(SCENE.TITLE, {}); }
    }
  },
  render(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    drawText(ctx, 'PAUSED', 640, 260, { size: 48, color: '#00ffff', align: 'center', bold: true, glow: true });
    const items = ['RESUME', 'SETTINGS', 'ABANDON RUN'];
    items.forEach((m, i) => {
      const y = 360 + i * 55;
      const active = i === this._sel;
      drawPanel(ctx, 470, y - 20, 340, 44, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan || '#00ffff' : '#333344', glow: active });
      drawText(ctx, m, 640, y, { size: 20, color: active ? '#fff' : '#ccccdd', align: 'center', bold: active });
    });
  },
};

registerScene(SCENE.PAUSE, pause);
export default pause;
