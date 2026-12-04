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
    // Bright background so we can confirm this scene is actually rendering.
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, 1280, 720);
    // Grid for scale reference
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 1;
    for (let i = 0; i < 1280; i += 80) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 720); ctx.stroke();
    }
    for (let i = 0; i < 720; i += 80) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1280, i); ctx.stroke();
    }
    drawText(ctx, 'PONGUE', 640, 300, { size: 64, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, 'A Pong Roguelike', 640, 360, { size: 20, color: '#ff00ff', align: 'center' });
    drawText(ctx, 'BOOT — scene rendering', 640, 420, { size: 16, color: '#00ff9d', align: 'center' });
    drawText(ctx, 'loading...', 640, 500, { size: 16, color: '#8888aa', align: 'center' });
  },
};

registerScene(SCENE.BOOT, boot);
export default boot;
