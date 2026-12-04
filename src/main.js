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
  _ctx.fillStyle = '#000000';
  _ctx.fillRect(0, 0, _displayW, _displayH);
}

function _drawFrame(alpha) {
  _clearScreen();
  if (!_current) return;
  const lb = _computeLetterbox();
  _ctx.save();
  _ctx.translate(lb.offX, lb.offY);
  _ctx.scale(lb.scale, lb.scale);
  // Fill letterbox area color
  _ctx.fillStyle = CONFIG.COLOR.bg;
  _ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
  if (_current.render) _current.render(_ctx, alpha);
  _ctx.restore();
}

function _step(dt) {
  _applyPending();
  if (_current && _current.update) _current.update(dt, input);
}

export function start(canvasEl) {
  _canvas = canvasEl;
  const ctx = canvasEl.getContext('2d', { alpha: false });
  if (!ctx) {
    console.error('[main] could not get 2d context');
    return;
  }
  _ctx = ctx;
  _ctx.imageSmoothingEnabled = true;

  window.addEventListener('resize', _resize);
  _resize();

  // Boot into the splash screen on first frame
  setScene(SCENE.BOOT, {});

  _lastTime = performance.now();
  _running = true;
  _loop();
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
    _step(_dt);
    _accumulator -= _dt;
    steps++;
    if (steps > CONFIG.MAX_ACCUMULATOR_STEPS) {
      _accumulator = 0;
      break;
    }
  }
  input.endFrame();

  const alpha = _accumulator / _dt;
  _drawFrame(alpha);
}

// Expose for tests / headless
export const DT = _dt;
