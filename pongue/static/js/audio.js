/* PONGUE — procedural WebAudio audio (static/js/audio.js).
 *
 * Played sound effects triggered by events the server includes in snapshots
 * (e.g. "hit", "score", "wall", "serve"). No game logic here — just pitched
 * SFX from a small oscillator/noise synth.
 *
 * Sound toggle / volume stored in settings; respect the toggle.
 */
(function () {
  "use strict";

  var AudioContext = window.AudioContext || window.webkitAudioContext;
  var ctx = null;

  function ensureCtx() {
    if (!ctx && AudioContext) {
      try {
        ctx = new AudioContext();
      } catch (e) {
        ctx = false;
      }
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when) {
    var c = ensureCtx();
    if (!c) return;
    var t = when || c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol || 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, vol, when) {
    var c = ensureCtx();
    if (!c) return;
    var t = when || c.currentTime;
    var bufferSize = c.sampleRate * dur;
    var buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    var src = c.createBufferSource();
    src.buffer = buffer;
    var gain = c.createGain();
    gain.gain.setValueAtTime(vol || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + dur);
  }

  var sfx = {
    hit: function () { tone(440, 0.06, "square", 0.1); },
    strong_hit: function () { tone(660, 0.08, "square", 0.14); },
    wall: function () { tone(320, 0.05, "square", 0.07); },
    score: function () {
      tone(520, 0.12, "square", 0.12);
      setTimeout(function () { tone(780, 0.16, "square", 0.12); }, 110);
    },
    concede: function () {
      tone(220, 0.3, "sawtooth", 0.1);
    },
    serve: function () { tone(880, 0.05, "square", 0.08); },
    phase_change: function () {
      tone(400, 0.15, "square", 0.15);
      setTimeout(function () { tone(600, 0.15, "square", 0.15); }, 130);
    },
    upgrade_trigger: function () { tone(1040, 0.1, "sine", 0.12); },
  };

  var api = {
    enabled: true,
    volume: 1,
    play: function (type, ev) {
      if (!api.enabled) return;
      var fn = sfx[type];
      if (fn) {
        try { fn(); } catch (e) { /* audio blocked until user gesture */ }
      }
    },
  };

  // Unmute on first user interaction (browsers block audio until then).
  document.addEventListener(
    "pointerdown",
    function () {
      ensureCtx();
      if (ctx && ctx.state === "suspended") ctx.resume();
    },
    { once: true }
  );

  window.PONGUE_AUDIO = api;
})();
