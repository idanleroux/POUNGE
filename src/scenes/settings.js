import { registerScene, setScene, SCENE, INPUT, CONFIG } from '../main.js';
import { input } from '../input.js';
import { drawText, drawPanel, drawBar } from '../render/draw.js';
import { getAudioSettings, setAudioSettings } from '../audio.js';
import { SFX } from '../audio.js';

const C = CONFIG.COLOR;

const settings = {
  name: SCENE.SETTINGS,
  _sel: 0,
  enter() { this._sel = 0; },
  update(dt, input) {
    if (input.justPressed(INPUT.BACK)) { setScene(SCENE.TITLE, {}); return; }
    if (input.justPressed(INPUT.UP)) { this._sel = Math.max(0, this._sel - 1); SFX.uiHover(); }
    if (input.justPressed(INPUT.DOWN)) { this._sel = Math.min(3, this._sel + 1); SFX.uiHover(); }
    const s = getAudioSettings();
    if (input.justPressed(INPUT.LEFT) || input.justPressed(INPUT.RIGHT)) {
      const dir = input.justPressed(INPUT.LEFT) ? -1 : 1;
      if (this._sel === 0) setAudioSettings({ master: clamp(s.master + dir * 0.1, 0, 1) });
      if (this._sel === 1) setAudioSettings({ sfx: clamp(s.sfx + dir * 0.1, 0, 1) });
      if (this._sel === 2) setAudioSettings({ music: clamp(s.music + dir * 0.1, 0, 1) });
      if (this._sel === 3) setAudioSettings({ mute: !s.mute });
      SFX.uiConfirm();
    }
  },
  render(ctx) {
    const s = getAudioSettings();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    drawText(ctx, 'SETTINGS', 640, 70, { size: 36, color: '#00ffff', align: 'center', bold: true, glow: true });
    const rows = [
      { label: 'MASTER VOLUME', v: Math.round(s.master * 100) + '%' },
      { label: 'SFX VOLUME', v: Math.round(s.sfx * 100) + '%' },
      { label: 'MUSIC VOLUME', v: Math.round(s.music * 100) + '%' },
      { label: 'MUTE', v: s.mute ? 'ON' : 'OFF' },
    ];
    rows.forEach((r, i) => {
      const y = 180 + i * 60;
      const active = i === this._sel;
      drawPanel(ctx, 300, y - 20, 680, 44, { fill: active ? '#1b1b30' : '#121220', stroke: active ? C.neonCyan : '#333344', glow: active });
      drawText(ctx, r.label, 340, y, { size: 18, color: active ? '#fff' : '#ccccdd', align: 'left', bold: active });
      drawText(ctx, r.v, 940, y, { size: 18, color: active ? '#ffe600' : '#8888aa', align: 'right' });
      if (active) drawText(ctx, '<  >', 955, y, { size: 16, color: C.neonCyan, align: 'right' });
    });
    drawText(ctx, 'Up/Down choose  •  Left/Right adjust  •  Back = title', 640, 660, { size: 13, color: C.gray, align: 'center' });
  },
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

registerScene(SCENE.SETTINGS, settings);
export default settings;
