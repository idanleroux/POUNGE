import { registerScene, setScene, SCENE } from '../main.js';
import { drawText } from '../render/draw.js';

const boot = {
  name: SCENE.BOOT,
  _t: 0,
  enter() {
    this._t = 0;
    console.log('[boot] enter');
  },
  update(dt, input) {
    this._t += dt;
    const anyKey = input.justPressed('confirm') || input.justPressed('ability') ||
      input.justPressed('up') || input.justPressed('down') ||
      input.justPressed('left') || input.justPressed('right');
    if (this._t > 0.4 || anyKey) {
      console.log('[boot] advancing to title after', this._t, 's');
      setScene(SCENE.TITLE, {});
    }
  },
  render(ctx) {
    // Bright magenta background so we can confirm this scene is rendering.
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, 1280, 720);
    drawText(ctx, 'PONGUE', 640, 300, { size: 64, color: '#00ffff', align: 'center', bold: true, glow: true });
    drawText(ctx, 'A Pong Roguelike', 640, 360, { size: 20, color: '#ffffff', align: 'center' });
    drawText(ctx, 'BOOT — scene rendering', 640, 420, { size: 18, color: '#ffffff', align: 'center', bold: true });
    drawText(ctx, 'If you see magenta, the canvas works.', 640, 460, { size: 15, color: '#ffffff', align: 'center' });
    drawText(ctx, 'Open F12 → Console for any errors.', 640, 490, { size: 14, color: '#ffff00', align: 'center' });
  },
};

registerScene(SCENE.BOOT, boot);
export default boot;
