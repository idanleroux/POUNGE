import { CONFIG } from '../config.js';
const { COLOR, RENDER } = CONFIG;

const POOL = [];
let _nextId = 0;

export function spawnParticle(x, y, opts = {}) {
  const {
    vx = 0, vy = 0, life = 0.4, color = COLOR.neonCyan, size = 3, fade = true,
    gravity = 0, drag = 0.9,
  } = opts;
  let p = POOL.find(q => !q.alive);
  if (!p) {
    p = { alive: false, id: _nextId++ };
    POOL.push(p);
  }
  p.alive = true;
  p.x = x; p.y = y;
  p.vx = vx; p.vy = vy;
  p.life = life; p.maxLife = life;
  p.color = color; p.size = size; p.fade = fade;
  p.gravity = gravity; p.drag = drag;
  return p;
}

export function burst(x, y, count, opts = {}) {
  const { color = COLOR.neonCyan, speed = 120, life = 0.5, size = 3, spread = Math.PI / 3 } = opts;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * spread * 2 - spread;
    const sp = speed * (0.5 + Math.random());
    spawnParticle(x, y, {
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life, color, size,
    });
  }
}

export function update(dt) {
  for (const p of POOL) {
    if (!p.alive) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= p.drag; p.vy *= p.drag;
    p.life -= dt;
    if (p.life <= 0) p.alive = false;
  }
  if (POOL.length > RENDER.particleCap) POOL.length = RENDER.particleCap;
}

export function draw(ctx, shakeX = 0, shakeY = 0) {
  ctx.save();
  for (const p of POOL) {
    if (!p.alive) continue;
    const t = 1 - p.life / p.maxLife;
    const a = p.fade ? (1 - t) : 1;
    const s = p.size * (1 - t * 0.6);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(p.x + shakeX - s / 2, p.y + shakeY - s / 2, s, s);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function clear() {
  for (const p of POOL) p.alive = false;
}

export function count() {
  return POOL.filter(p => p.alive).length;
}
