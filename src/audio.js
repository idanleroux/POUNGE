// Procedural WebAudio: SFX + simple generative music loop.
// All audio starts on first user input (autoplay-safe).
// Settings: master volume, sfx volume, music volume, mute.

let _ctx = null;
let _started = false;
let _musicLoopId = null;

const SETTINGS_KEY = 'pongue_audio';
let _settings = {
  master: 0.7,
  sfx: 0.8,
  music: 0.5,
  mute: false,
};

function _ensureCtx() {
  if (!_ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) _ctx = new Ctx();
  }
  return _ctx;
}

export function getAudioSettings() {
  return { ..._settings };
}

export function setAudioSettings(partial) {
  Object.assign(_settings, partial);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(_settings));
  } catch (e) {
    // localStorage unavailable; ignore
  }
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) _settings = { ..._settings, ...JSON.parse(saved) };
  } catch (e) {
    // ignore
  }
}

// Load persisted settings (best-effort)
try {
  const saved = localStorage.getItem(SETTINGS_KEY);
  if (saved) _settings = { ..._settings, ...JSON.parse(saved) };
} catch (e) {
  // ignore
}

function _gain() {
  const g = _ctx.createGain();
  g.gain.value = _settings.mute ? 0 : _settings.master;
  g.connect(_ctx.destination);
  return g;
}

const _sfxGain = _ctx ? _gain() : null;

function _startedCheck() {
  _ensureCtx();
  if (!_ctx) return false;
  if (_ctx.state === 'suspended') {
    try { _ctx.resume(); } catch (e) { return false; }
  }
  _started = true;
  if (!_sfxGain) {
    const g = _gain();
    _sfxGain.connect(_ctx.destination);
  }
  return true;
}

export function audioStarted() {
  return _started;
}

// Play a one-shot tone. opts: {type, freq, detune, duration, volume, fade, pan}
export function playTone(opts = {}) {
  if (!_startedCheck() || _settings.mute) return;
  const ctx = _ctx;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type || 'square';
  osc.frequency.setValueAtTime(opts.freq || 440, t);
  if (opts.detune) osc.detune.setValueAtTime(opts.detune, t);
  const dur = opts.duration || 0.1;
  const v = (opts.volume !== undefined ? opts.volume : 1) * _settings.sfx;
  gain.gain.setValueAtTime(v, t);
  if (opts.fade) {
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  } else {
    gain.gain.linearRampToValueAtTime(0, t + dur);
  }
  osc.connect(gain);
  gain.connect(_sfxGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  setTimeout(() => {
    try { osc.disconnect(); } catch (e) {}
    try { gain.disconnect(); } catch (e) {}
  }, (dur + 0.05) * 1000);
}

// Play a noise burst (hits / explosions)
export function playNoise(opts = {}) {
  if (!_startedCheck() || _settings.mute) return;
  const ctx = _ctx;
  const t = ctx.currentTime;
  const bufSize = ctx.sampleRate * (opts.duration || 0.1);
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 2);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(((opts.volume !== undefined ? opts.volume : 1) * _settings.sfx), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + (opts.duration || 0.1));
  noise.connect(gain);
  gain.connect(_sfxGain);
  noise.start(t);
  noise.stop(t + (opts.duration || 0.1) + 0.02);
  setTimeout(() => {
    try { noise.disconnect(); } catch (e) {}
    try { gain.disconnect(); } catch (e) {}
  }, ((opts.duration || 0.1) + 0.05) * 1000);
}

// ---------- SFX helpers used by the game ----------

export const SFX = {
  hitPaddle: (pitch = 1) => playTone({ type: 'square', freq: 180 * pitch, duration: 0.06, volume: 0.4 }),
  hitWall: (pitch = 1) => playTone({ type: 'sine', freq: 110 * pitch, duration: 0.05, volume: 0.3 }),
  score: () => {
    playTone({ type: 'triangle', freq: 520, duration: 0.12, volume: 0.5 });
    setTimeout(() => playTone({ type: 'triangle', freq: 660, duration: 0.12, volume: 0.5 }), 80);
  },
  concede: () => {
    playTone({ type: 'sawtooth', freq: 140, duration: 0.3, volume: 0.5 });
    setTimeout(() => playTone({ type: 'sawtooth', freq: 110, duration: 0.3, volume: 0.5 }), 120);
  },
  serve: () => playTone({ type: 'square', freq: 400, duration: 0.05, volume: 0.3 }),
  ability: () => playTone({ type: 'square', freq: 900, duration: 0.08, volume: 0.5 }),
  upgradePick: () => {
    playTone({ type: 'sine', freq: 600, duration: 0.1, volume: 0.5 });
    setTimeout(() => playTone({ type: 'sine', freq: 900, duration: 0.1, volume: 0.5 }), 90);
  },
  buy: () => playTone({ type: 'sine', freq: 700, duration: 0.07, volume: 0.4 }),
  uiHover: () => playTone({ type: 'sine', freq: 500, duration: 0.03, volume: 0.15 }),
  uiConfirm: () => playTone({ type: 'square', freq: 700, duration: 0.06, volume: 0.3 }),
  hitStop: () => playNoise({ duration: 0.04, volume: 0.2 }),
  bossPhase: () => {
    playTone({ type: 'sawtooth', freq: 220, duration: 0.4, volume: 0.6 });
    setTimeout(() => playTone({ type: 'sawtooth', freq: 110, duration: 0.4, volume: 0.6 }), 200);
  },
  victory: () => {
    const notes = [520, 660, 780, 1040];
    notes.forEach((f, i) => setTimeout(() => playTone({ type: 'triangle', freq: f, duration: 0.18, volume: 0.5 }), i * 130));
  },
  gameover: () => {
    playTone({ type: 'sawtooth', freq: 200, duration: 0.5, volume: 0.6 });
    setTimeout(() => playTone({ type: 'sawtooth', freq: 130, duration: 0.6, volume: 0.6 }), 250);
  },
};

// ---------- Generative music loop ----------

const _musicNotes = [
  { f: 261.63, d: 0.5 }, // C4
  { f: 329.63, d: 0.5 }, // E4
  { f: 392.00, d: 0.5 }, // G4
  { f: 523.25, d: 1.0 }, // C5
  { f: 392.00, d: 0.5 }, // G4
  { f: 329.63, d: 0.5 }, // E4
];

let _musicIndex = 0;
let _musicIntensity = 1; // 1..3, raised during boss / high tension

export function setMusicIntensity(v) {
  _musicIntensity = Math.max(1, Math.min(3, v | 0));
}

function _tickMusic() {
  if (!_started || _settings.mute || _settings.music <= 0) {
    _musicLoopId = requestAnimationFrame(_tickMusic);
    return;
  }
  const ctx = _ctx;
  const t = ctx.currentTime;
  const note = _musicNotes[_musicIndex];
  _musicIndex = (_musicIndex + 1) % _musicNotes.length;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(note.f * (1 + (_musicIntensity - 1) * 0.05), t);
  const base = 0.08 * _settings.music * _settings.master;
  const dur = note.d * 0.5 * (4 / _musicIntensity);
  gain.gain.setValueAtTime(base * 0.5, t);
  gain.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(gain);
  gain.connect(_ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
  setTimeout(() => {
    try { osc.disconnect(); } catch (e) {}
    try { gain.disconnect(); } catch (e) {}
  }, (dur + 0.1) * 1000);
  const nextMs = Math.max(250, dur * 1000 * 0.9);
  _musicLoopId = setTimeout(_tickMusic, nextMs);
}

export function startMusic() {
  stopMusic();
  if (!_startedCheck()) return;
  _tickMusic();
}

export function stopMusic() {
  if (_musicLoopId) {
    clearTimeout(_musicLoopId);
    _musicLoopId = null;
  }
  _musicIndex = 0;
}

export function resumeAudio() {
  _startedCheck();
  if (_started && _settings.music > 0 && !_settings.mute) startMusic();
}
