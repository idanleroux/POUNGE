/* PONGUE — thin, dumb JavaScript client (static/js/client.js).
 *
 * Responsibilities (and nothing more):
 *   1. Connect to the Flask-SocketIO server.
 *   2. Draw the match state the server sends on a <canvas>.
 *   3. Forward user input (keyboard / mouse / touch) as input intents.
 *   4. Play audio events via audio.js.
 *
 * ZERO game rules live here: no physics, no scoring, no upgrades, no AI.
 * The server (pure Python, pongue/sim) is the single source of truth.
 *
 * Target: < 400 lines of core rendering/input code.
 */
(function () {
  "use strict";

  var config = window.PONGUE_CLIENT_CONFIG || {};
  var canvas = config.canvas || document.getElementById("game");
  var socketUrl = config.socketUrl || "";
  var runId = config.runId || null;

  if (!canvas) {
    // Not a match page; nothing to do.
    return;
  }

  var ctx = canvas.getContext("2d");
  var connectingEl = document.getElementById("connecting");

  // ---- State (entirely from the server) ----
  var state = {
    tick: 0,
    balls: [],
    paddles: [],
    scores: [0, 0],
    hp: 5,
    phase: "waiting",
    events: [],
  };

  var io = window.io; // provided by socket.io-client CDN script tag
  var socket = null;

  function connect() {
    if (!io) {
      showStatus("socket.io-client not loaded", true);
      return;
    }
    socket = io(socketUrl, { transports: ["websocket", "polling"] });

    socket.on("connect", function () {
      if (connectingEl) connectingEl.style.display = "none";
      showStatus("connected", false);
      if (runId) {
        socket.emit("join_match", { run_id: runId });
      }
    });

    socket.on("disconnect", function () {
      showStatus("disconnected — match auto-paused", true);
    });

    socket.on("snapshot", function (snap) {
      // Server is authoritative; overwrite local snapshot.
      state = snap || state;
      draw();
      maybePlayAudio(state.events || []);
    });

    socket.on("match_ended", function (packet) {
      // Match over: the server already applied the result to the run and
      // advanced the node. Return to the map to pick the next encounter.
      var data = packet && packet.snapshot ? packet : {};
      var runId = window.PONGUE_CLIENT_CONFIG && window.PONGUE_CLIENT_CONFIG.runId;
      showStatus("Match over — returning to map", false);
      setTimeout(function () {
        if (runId) {
          window.location.href = "/run/" + runId + "/map";
        } else {
          window.location.reload();
        }
      }, 1200);
    });

    socket.on("event", function (ev) {
      maybePlayAudio([ev]);
    });

    socket.on("error", function (msg) {
      showStatus("server error: " + String(msg), true);
    });
  }

  // ---- Rendering ----
  function draw() {
    var w = canvas.width;
    var h = canvas.height;

    // Clear with letterbox-safe fill.
    ctx.fillStyle = "#05050b";
    ctx.fillRect(0, 0, w, h);

    // Center line.
    ctx.strokeStyle = "rgba(0,255,255,0.25)";
    ctx.setLineDash([16, 16]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Balls.
    (state.balls || []).forEach(drawBall);

    // Paddles: index 0 = player (left), index 1 = opponent (right).
    (state.paddles || []).forEach(function (p, i) {
      drawPaddle(p, i === 0);
    });

    // HUD numbers are drawn by the page HTML, not here.
  }

  function drawBall(b) {
    if (!b) return;
    ctx.fillStyle = b.color || "#00ffff";
    ctx.shadowColor = b.color || "#00ffff";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r || 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawPaddle(p, isPlayer) {
    if (!p) return;
    ctx.fillStyle = isPlayer ? "#00ff88" : "#ff00ff";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.fillRect(p.x, p.y, p.w || 16, p.h || 120);
    ctx.shadowBlur = 0;
  }

  function showStatus(msg, error) {
    if (connectingEl) {
      connectingEl.textContent = msg;
      connectingEl.style.display = "flex";
      connectingEl.style.color = error ? "#ff3366" : "#00ff88";
    }
  }

  // ---- Audio events (delegated to audio.js) ----
  function maybePlayAudio(events) {
    if (!window.PONGUE_AUDIO || !Array.isArray(events)) return;
    events.forEach(function (ev) {
      if (ev && ev.type && window.PONGUE_AUDIO.play) {
        window.PONGUE_AUDIO.play(ev.type, ev);
      }
    });
  }

  // ---- Input forwarding (intent only, never game logic) ----
  var input = { targetY: null, ability: false, seq: 0 };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function sendInput() {
    if (!socket || !socket.connected) return;
    input.seq += 1;
    var payload = {
      seq: input.seq,
      target_y: input.targetY,
      ability: !!input.ability,
      t: performance.now(),
    };
    input.ability = false; // one-shot
    socket.emit("input", payload);
  }

  function setTargetFromY(clientY) {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var scaleY = canvas.height / Math.max(1, rect.height);
    var logicalY = (clientY - rect.top) * scaleY;
    input.targetY = clamp(logicalY, 0, canvas.height);
  }

  // Keyboard (continuous target for smooth movement).
  var keys = { up: false, down: false };
  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      keys.up = true;
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      keys.down = true;
    } else if (e.code === "Space" || e.key === " ") {
      e.preventDefault();
      input.ability = true;
      sendInput();
    } else if (e.key === "Escape") {
      socket && socket.emit("pause_toggle", {});
    }
  });
  window.addEventListener("keyup", function (e) {
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = false;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") keys.down = false;
  });

  // Mouse / touch drag → paddle target.
  canvas.addEventListener("mousemove", function (e) { setTargetFromY(e.clientY); sendInput(); });
  canvas.addEventListener("touchmove", function (e) {
    e.preventDefault();
    setTargetFromY(e.touches[0].clientY);
    sendInput();
  }, { passive: false });

  // Steady aim drift: move toward target each frame (client-side cosmetic only).
  var paddleY = canvas.height / 2;
  function tickInput() {
    if (input.targetY !== null) {
      var step = 14;
      if (paddleY < input.targetY) paddleY = Math.min(input.targetY, paddleY + step);
      else if (paddleY > input.targetY) paddleY = Math.max(input.targetY, paddleY - step);
    }
    sendInput();
  }

  // Render loop.
  var last = performance.now();
  function loop(now) {
    var dt = now - last;
    last = now;
    tickInput();
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  connect();
})();
