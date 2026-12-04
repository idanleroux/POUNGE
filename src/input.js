// Input: keyboard / mouse / touch / gamepad -> abstract intents.
// Provides: pressed(this frame), held, justReleased, plus analog axes.
// No DOM rendering here - just event wiring and state.

import { INPUT } from './config.js';

const KEY_MAP = {
  ArrowUp: INPUT.UP,
  ArrowDown: INPUT.DOWN,
  w: INPUT.UP,
  W: INPUT.UP,
  s: INPUT.DOWN,
  S: INPUT.DOWN,
  ' ': INPUT.ABILITY,
  Escape: INPUT.PAUSE,
  Enter: INPUT.CONFIRM,
  Enter: INPUT.CONFIRM,
  NumpadEnter: INPUT.CONFIRM,
  Backspace: INPUT.BACK,
  ArrowLeft: INPUT.LEFT,
  ArrowRight: INPUT.RIGHT,
};

export class Input {
  constructor() {
    this._pressed = new Set(); // keys/buttons held this frame
    this._justPressed = new Set();
    this._justReleased = new Set();
    this._prev = new Set();

    // Analog axes in [-1, 1]
    this.vertical = 0; // paddle intent (negative = up)
    this.horizontal = 0; // menu navigation
    this.mouseY = 0; // normalized 0..1 over canvas
    this.touchY = 0;
    this.hasTouch = false;

    this._bound = {
      keydown: this._onKeyDown.bind(this),
      keyup: this._onKeyUp.bind(this),
      mousemove: this._onMouseMove.bind(this),
      mousedown: this._onMouseDown.bind(this),
      mouseup: this._onMouseUp.bind(this),
      touchstart: this._onTouchStart.bind(this),
      touchmove: this._onTouchMove.bind(this),
      touchend: this._onTouchEnd.bind(this),
      gamepadconnected: this._pollGamepad.bind(this),
      gamepaddisconnected: this._pollGamepad.bind(this),
    };

    this.gamepads = [];
  }

  // Call once per frame before reading state
  beginFrame() {
    this._justPressed.clear();
    this._justReleased.clear();
    this._prev = new Set(this._pressed);
    this.vertical = 0;
    this.horizontal = 0;
    this.hasTouch = false;
    this._pollGamepad();
  }

  // Call once per frame after logic, to end touch "just" states cleanly
  endFrame() {
    // nothing persistent needed
  }

  isPressed(key) {
    return this._pressed.has(key);
  }

  justPressed(key) {
    return this._justPressed.has(key);
  }

  justReleased(key) {
    return this._justReleased.has(key);
  }

  connect(canvas, opts = {}) {
    this._canvas = canvas;
    const el = opts.element || window;
    el.addEventListener('keydown', this._bound.keydown, { passive: false });
    el.addEventListener('keyup', this._bound.keyup, { passive: false });
    el.addEventListener('mousemove', this._bound.mousemove, { passive: true });
    el.addEventListener('mousedown', this._bound.mousedown, { passive: false });
    el.addEventListener('mouseup', this._bound.mouseup, { passive: false });
    el.addEventListener('touchstart', this._bound.touchstart, { passive: false });
    el.addEventListener('touchmove', this._bound.touchmove, { passive: false });
    el.addEventListener('touchend', this._bound.touchend, { passive: false });
    el.addEventListener('touchcancel', this._bound.touchend, { passive: false });
    window.addEventListener('gamepadconnected', this._bound.gamepadconnected);
    window.addEventListener('gamepaddisconnected', this._bound.gamepaddisconnected);
  }

  disconnect() {
    const el = this._canvas || window;
    el.removeEventListener('keydown', this._bound.keydown);
    el.removeEventListener('keyup', this._bound.keyup);
    el.removeEventListener('mousemove', this._bound.mousemove);
    el.removeEventListener('mousedown', this._bound.mousedown);
    el.removeEventListener('mouseup', this._bound.mouseup);
    el.removeEventListener('touchstart', this._bound.touchstart);
    el.removeEventListener('touchmove', this._bound.touchmove);
    el.removeEventListener('touchend', this._bound.touchend);
    el.removeEventListener('touchcancel', this._bound.touchend);
    window.removeEventListener('gamepadconnected', this._bound.gamepadconnected);
    window.removeEventListener('gamepaddisconnected', this._bound.gamepaddisconnected);
  }

  // ---------- internal ----------

  _onKeyDown(ev) {
    const k = KEY_MAP[ev.key];
    if (!k) return;
    ev.preventDefault();
    if (!this._pressed.has(k)) {
      this._justPressed.add(k);
    }
    this._pressed.add(k);
  }

  _onKeyUp(ev) {
    const k = KEY_MAP[ev.key];
    if (!k) return;
    ev.preventDefault();
    this._pressed.delete(k);
    this._justReleased.add(k);
  }

  _onMouseMove(ev) {
    if (!this._canvas) return;
    const rect = this._canvas.getBoundingClientRect();
    const y = (ev.clientY - rect.top) / Math.max(1, rect.height);
    this.mouseY = Math.max(0, Math.min(1, y));
  }

  _onMouseDown(ev) {
    if (ev.button === 0) this._press(INPUT.ABILITY);
  }

  _onMouseUp(ev) {
    if (ev.button === 0) this._release(INPUT.ABILITY);
  }

  _onTouchStart(ev) {
    ev.preventDefault();
    this.hasTouch = true;
    const t = ev.changedTouches[0];
    this._setTouchY(t);
    this._press(INPUT.ABILITY);
  }

  _onTouchMove(ev) {
    ev.preventDefault();
    this.hasTouch = true;
    const t = ev.changedTouches[0];
    this._setTouchY(t);
  }

  _onTouchEnd(ev) {
    ev.preventDefault();
    this._release(INPUT.ABILITY);
  }

  _setTouchY(t) {
    if (!this._canvas) return;
    const rect = this._canvas.getBoundingClientRect();
    const y = (t.clientY - rect.top) / Math.max(1, rect.height);
    this.touchY = Math.max(0, Math.min(1, y));
  }

  _press(k) {
    if (!this._pressed.has(k)) this._justPressed.add(k);
    this._pressed.add(k);
  }

  _release(k) {
    this._pressed.delete(k);
    this._justReleased.add(k);
  }

  _pollGamepad() {
    const raw = navigator.getGamepads ? navigator.getGamepads() : [];
    this.gamepads = [];
    for (let i = 0; i < raw.length; i++) {
      const gp = raw[i];
      if (gp) this.gamepads.push(gp);
    }
    if (this.gamepads.length === 0) return;
    const gp = this.gamepads[0];
    // Left stick / D-pad vertical -> paddle
    const ay = gp.axes[1] !== undefined ? gp.axes[1] : 0;
    const dpadUp = gp.buttons[12] ? gp.buttons[12].pressed : false;
    const dpadDown = gp.buttons[13] ? gp.buttons[13].pressed : false;
    let v = 0;
    if (ay < -0.2) v = -1;
    else if (ay > 0.2) v = 1;
    if (dpadUp) v = -1;
    if (dpadDown) v = 1;
    this.vertical = v;

    // Face button / right trigger -> ability
    const aBtn = gp.buttons[0] ? gp.buttons[0].pressed : false;
    const rt = gp.buttons[7] ? gp.buttons[7].pressed : false;
    if (aBtn || rt) this._press(INPUT.ABILITY);
    else this._release(INPUT.ABILITY);

    // Start -> pause, A/B confirm/back handled elsewhere via menu mapping
    const start = gp.buttons[9] ? gp.buttons[9].pressed : false;
    if (start) this._press(INPUT.PAUSE);
    else this._release(INPUT.PAUSE);
  }
}

export const input = new Input();
