import { CONFIG, INPUT, SCENE } from './config.js';
import { input } from './input.js';
import { PRNG } from './rng.js';

export { CONFIG, INPUT, SCENE };
import { audioStarted, resumeAudio, startMusic, stopMusic, setAudioSettings, getAudioSettings } from './audio.js';
import { UPGRADE_LIST } from './content/upgrades.js';

// Lookup table for upgrade definitions by id (used by run/match scenes)
window.__UPGRADES_BY_ID = {};
for (const u of UPGRADE_LIST) window.__UPGRADES_BY_ID[u.id] = u;

// Scenes are registered here by the scene modules.
const scenes = {};

let _canvas;
let _ctx;
let _dpr = 1;
let _displayW = CONFIG.LOGICAL_WIDTH;
let _displayH = CONFIG.LOGICAL_HEIGHT;

let _current = null;
let _currentName = null;
let _pending = null; // {name, data}

let _lastTime = 0;
let _accumulator = 0;
let _running = false;
let _rafId = null;

const _dt = CONFIG.DT;

export function registerScene(name, scene) {
  scenes[name] = scene;
}

export function getScenes() {
  return scenes;
}

export function setScene(name, data = {}) {
  _pending = { name, data };
}

export function getCurrentScene() {
  return _current;
}

export function getCurrentSceneName() {
  return _currentName;
}

function _applyPending() {
  if (!_pending) return;
  if (_current && _current.exit) _current.exit();
  _currentName = _pending.name;
  _current = scenes[_currentName];
  if (!_current) {
    console.error(`[main] unknown scene: ${_pending.name}`);
    _pending = null;
    return;
  }
  const data = _pending.data;
  _pending = null;
  if (_current.enter) _current.enter(data);
  // Resume audio on first interaction-driven scene change
  resumeAudio();
}

function _resize() {
  if (!_canvas) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  _dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  _displayW = w;
  _displayH = h;

  // Backing store at high DPI
  _canvas.width = Math.ceil(w * _dpr);
  _canvas.height = Math.ceil(h * _dpr);
  _canvas.style.width = w + 'px';
  _canvas.style.height = h + 'px';
  _ctx.scale(_dpr, _dpr);

  _drawFrame(0);
}

function _computeLetterbox() {
  const aspect = CONFIG.LOGICAL_WIDTH / CONFIG.LOGICAL_HEIGHT;
  const w = _displayW;
  const h = _displayH;
  let scale, drawW, drawH, offX, offY;
  if (w / h > aspect) {
    // pillarbox: black bars left/right
    scale = h / CONFIG.LOGICAL_HEIGHT;
    drawW = CONFIG.LOGICAL_WIDTH * scale;
    drawH = h;
    offX = (w - drawW) / 2;
    offY = 0;
  } else {
    // letterbox: black bars top/bottom (or fit)
    scale = w / CONFIG.LOGICAL_WIDTH;
    drawW = w;
    drawH = CONFIG.LOGICAL_HEIGHT * scale;
    offX = 0;
    offY = (h - drawH) / 2;
  }
  return { scale, offX, offY, drawW, drawH };
}

function _clearScreen() {
  // Default to the game's bg color so a blank canvas isn't pitch black
  // between scene loads or before the first scene applies.
  _ctx.fillStyle = CONFIG.COLOR.bg;
  _ctx.fillRect(0, 0, _displayW, _displayH);
}

function _drawFrame(alpha) {
  _clearScreen();
  const lb = _computeLetterbox();
  _ctx.save();
  _ctx.translate(lb.offX, lb.offY);
  _ctx.scale(lb.scale, lb.scale);
  // Fill letterbox area color
  _ctx.fillStyle = CONFIG.COLOR.bg;
  _ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
  if (_current && _current.render) {
    _current.render(_ctx, alpha);
  } else {
    // No scene yet — draw a bright startup marker so we know rendering works.
    _ctx.fillStyle = '#ff00ff';
    _ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    _ctx.fillStyle = '#ffffff';
    _ctx.font = 'bold 24px monospace';
    _ctx.textAlign = 'center';
    _ctx.textBaseline = 'middle';
    _ctx.fillText('PONGUE — starting...', CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2);
  }
  _ctx.restore();
}

function _step(dt) {
  _applyPending();
  if (_current && _current.update) _current.update(dt, input);
}

// Surface JS errors directly on the canvas so a broken scene isn't mistaken
// for a black screen.
function _showErrorOnCanvas(message) {
  try {
    if (!_canvas) return;
    const c = _canvas;
    const w = c.width / Math.max(1, _dpr);
    const h = c.height / Math.max(1, _dpr);
    _ctx.setTransform(1, 0, 0, 1, 0, 0);
    _ctx.fillStyle = '#0a0a12';
    _ctx.fillRect(0, 0, w, h);
    _ctx.fillStyle = '#ff3333';
    _ctx.font = 'bold 20px monospace';
    _ctx.textAlign = 'center';
    _ctx.textBaseline = 'middle';
    _ctx.fillText('PONGUE ERROR', w / 2, h / 2 - 20);
    _ctx.fillStyle = '#ccccdd';
    _ctx.font = '14px monospace';
    const lines = String(message).split('\n').slice(0, 4);
    lines.forEach((line, i) => {
      _ctx.fillText(line, w / 2, h / 2 + 10 + i * 20);
    });
  } catch (e) {
    console.error('Error while rendering error:', e);
  }
}

function _safeStep(dt) {
  try {
    _step(dt);
  } catch (e) {
    _running = false;
    _showErrorOnCanvas('Simulation error:\n' + (e && e.stack ? e.stack.split('\n')[0] : e));
    console.error('[main] simulation error', e);
  }
}

function _safeDrawFrame(alpha) {
  try {
    _drawFrame(alpha);
  } catch (e) {
    _running = false;
    _showErrorOnCanvas('Render error:\n' + (e && e.stack ? e.stack.split('\n')[0] : e));
    console.error('[main] render error', e);
  }
}

window.addEventListener('error', (ev) => {
  _showErrorOnCanvas('Uncaught error:\n' + (ev.message || 'unknown'));
  console.error('[main] uncaught error', ev);
});

window.addEventListener('unhandledrejection', (ev) => {
  _showErrorOnCanvas('Unhandled promise rejection:\n' + (ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason)));
  console.error('[main] unhandled rejection', ev);
});

export function start(canvasEl) {
  console.log('[main] start() called');
  _canvas = canvasEl;
  const ctx = canvasEl.getContext('2d', { alpha: false });
  if (!ctx) {
    console.error('[main] could not get 2d context');
    return;
  }
  _ctx = ctx;
  _ctx.imageSmoothingEnabled = true;

  window.addEventListener('resize', _resize);
  // Don't draw yet — _drawFrame handles the no-scene state with a startup marker.
  // Connect input (keyboard / mouse / touch / gamepad)
  input.connect(canvasEl);

  // Boot into the splash screen on first frame
  setScene(SCENE.BOOT, {});
  _applyPending();

  _lastTime = performance.now();
  _running = true;
  _loop();
  console.log('[main] loop started');
}

export function stop() {
  _running = false;
  if (_rafId) cancelAnimationFrame(_rafId);
  window.removeEventListener('resize', _resize);
  input.disconnect();
  stopMusic();
}

function _loop(now) {
  if (!_running) return;
  _rafId = requestAnimationFrame(_loop);
  const frameTime = (now - _lastTime) / 1000;
  _lastTime = now;
  // Clamp large frames (tab blur)
  const stepped = Math.min(frameTime, 0.25);
  _accumulator += stepped;

  input.beginFrame();
  let steps = 0;
  while (_accumulator >= _dt) {
    _safeStep(_dt);
    if (!_running) break;
    _accumulator -= _dt;
    steps++;
    if (steps > CONFIG.MAX_ACCUMULATOR_STEPS) {
      _accumulator = 0;
      break;
    }
  }
  input.endFrame();

  const alpha = _accumulator / _dt;
  _safeDrawFrame(alpha);
}

// Expose for tests / headless
export const DT = _dt;
