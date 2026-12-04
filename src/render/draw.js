// Render helpers. All drawing happens in logical 1280x720 space; main.js handles
// letterbox scaling and DPI. Neon vector / synthwave aesthetic.

import { CONFIG } from '../config.js';
const C = CONFIG.COLOR;

export function clear(ctx) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
}

export function drawArena(ctx, opts = {}) {
  const { top = ARENA_TOP(), bottom = ARENA_BOTTOM(), left = ARENA_LEFT(), right = ARENA_RIGHT() } = opts;
  ctx.strokeStyle = C.neonCyan;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo((left + right) / 2, top);
  ctx.lineTo((left + right) / 2, bottom);
  ctx.stroke();
  ctx.setLineDash([]);

  // walls
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.lineWidth = 1;
}

function ARENA_TOP() { return 80; }
function ARENA_BOTTOM() { return 640; }
function ARENA_LEFT() { return 60; }
function ARENA_RIGHT() { return 1220; }

export function drawPaddle(ctx, p, opts = {}) {
  const { shakeX = 0, shakeY = 0, alpha = 1, color = p.color } = opts;
  const h = p.h;
  const w = p.w;
  const x = p.x + shakeX;
  const y = p.y + shakeY;
  // squash & stretch
  const stretch = 1 + (p.squash - 1) * 0.6;
  const drawW = w * stretch;
  const drawH = h / stretch;
  const drawX = x - (drawW - w) / 2;
  const drawY = y + (h - drawH) / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillRect(drawX, drawY, drawW, drawH);
  // rim
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 2;
  ctx.strokeRect(drawX, drawY, drawW, drawH);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();

  // hit stop flash
  if (p.hitStop > 0) {
    ctx.fillStyle = C.white;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(drawX, drawY, drawW, drawH);
    ctx.globalAlpha = 1;
  }
}

export function drawBall(ctx, b, opts = {}) {
  const { shakeX = 0, shakeY = 0, alpha = 1 } = opts;
  let a = alpha;
  if (b.invisibleUntil && b.invisibleUntil > 0) {
    // flicker
    a = Math.sin(Date.now() / 60) > 0 ? 0.35 : 0.02;
  }
  if (a <= 0) return;
  const x = b.x + shakeX;
  const y = b.y + shakeY;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = b.color;
  ctx.shadowColor = b.color;
  ctx.shadowBlur = b.isDecoy ? 0 : 16;
  ctx.beginPath();
  ctx.arc(x, y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // core highlight
  ctx.fillStyle = C.white;
  ctx.globalAlpha = a * 0.6;
  ctx.beginPath();
  ctx.arc(x - b.r * 0.35, y - b.r * 0.35, b.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawTrail(ctx, b, shakeX = 0, shakeY = 0) {
  if (!b.trail || b.trail.length < 2) return;
  if (b.invisibleUntil && b.invisibleUntil > 0) return;
  ctx.save();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 10;
  for (let i = 1; i < b.trail.length; i++) {
    const t = i / b.trail.length;
    ctx.globalAlpha = t * 0.45;
    ctx.beginPath();
    ctx.moveTo(b.trail[i - 1].x + shakeX, b.trail[i - 1].y + shakeY);
    ctx.lineTo(b.trail[i].x + shakeX, b.trail[i].y + shakeY);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawBumper(ctx, b) {
  ctx.save();
  ctx.fillStyle = C.neonOrange;
  ctx.shadowColor = C.neonOrange;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();
}

export function drawPortal(ctx, p) {
  ctx.save();
  ctx.strokeStyle = C.neonPink;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = C.neonPink;
  ctx.globalAlpha = 0.15;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.restore();
}

export function drawText(ctx, text, x, y, opts = {}) {
  const {
    size = 20, color = C.white, font = 'monospace', align = 'left', alpha = 1,
    stroke = false, strokeColor = '#000', glow = false,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight(opts)} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 12; }
  if (stroke) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 4; ctx.strokeText(text, x, y); }
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

function weight(opts) {
  return opts.bold ? 'bold' : 'normal';
}

export function drawPanel(ctx, x, y, w, h, opts = {}) {
  const { fill = C.panel, stroke = C.neonCyan, radius = 8, glow = true, lineWidth = 2 } = opts;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  if (glow) { ctx.shadowColor = stroke; ctx.shadowBlur = 14; }
  // rounded rect
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();
}

export function drawButton(ctx, x, y, w, h, label, opts = {}) {
  const { active = true, color = C.neonCyan, textColor = C.white, glow = true } = opts;
  ctx.save();
  const a = active ? 1 : 0.4;
  ctx.globalAlpha = a;
  ctx.fillStyle = active ? color : '#222233';
  ctx.shadowColor = active ? color : '#000';
  ctx.shadowBlur = glow ? 14 : 0;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, 8) : ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = textColor;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawBar(ctx, x, y, w, h, pct, opts = {}) {
  const { color = C.neonGreen, bg = '#1a1a2e', border = C.white } = opts;
  pct = Math.max(0, Math.min(1, pct));
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  if (pct > 0) {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillRect(x, y, w * pct, h);
    ctx.shadowBlur = 0;
  }
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

// Screenshake helper: returns offset {x,y} given magnitude
export function shakeOffset(magnitude, seed) {
  const s = magnitude;
  const x = (Math.sin(seed * 13.1) * 0.53 + 0.5) * 2 - 1;
  const y = (Math.cos(seed * 7.9) * 0.53 + 0.5) * 2 - 1;
  return { x: x * s, y: y * s };
}

// Neon connector / line (for map)
export function drawLine(ctx, x1, y1, x2, y2, color = C.neonCyan, width = 2, dash = null) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function glowCircle(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}
