import { registerScene, setScene, SCENE } from '../main.js';
import { drawText } from '../render/draw.js';

const boot = {
  name: SCENE.BOOT,
  _t: 0,
  enter() { this._t = 0; },
  update(dt, input) {
    this._t += dt;
    if (this._t > 0.6 || input.justPressed('confirm') || input.justPressed('ability')) {
      setScene(SCENE.TITLE, {});
    }
  },
  render(ctx) {
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, 1280, 720);
    drawText(ctx, 'PONGUE', 640, 300, { size: 64, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, 'A Pong Roguelike', 640, 360, { size: 20, color: '#ff00ff', align: 'center' });
    drawText(ctx, 'loading...', 640, 500, { size: 16, color: '#8888aa', align: 'center' });
  },
};

registerScene(SCENE.BOOT, boot);
export default boot;
