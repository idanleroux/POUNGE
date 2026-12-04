// Small 2D vector helpers. Pure, no DOM.

export const vec = {
  create(x = 0, y = 0) { return { x, y }; },
  clone(v) { return { x: v.x, y: v.y }; },
  add(v, w) { return { x: v.x + w.x, y: v.y + w.y }; },
  sub(v, w) { return { x: v.x - w.x, y: v.y - w.y }; },
  scale(v, s) { return { x: v.x * s, y: v.y * s }; },
  dot(v, w) { return v.x * w.x + v.y * w.y; },
  cross(v, w) { return v.x * w.y - v.y * w.x; },
  lenSq(v) { return v.x * v.x + v.y * v.y; },
  len(v) { return Math.sqrt(v.x * v.x + v.y * v.y); },
  distSq(v, w) { const d = { x: v.x - w.x, y: v.y - w.y }; return d.x * d.x + d.y * d.y; },
  dist(v, w) { return Math.sqrt(this.distSq(v, w)); },
  normalize(v) { const l = this.len(v); return l === 0 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l }; },
  limit(v, max) { const l = this.len(v); if (l > max) return this.scale(v, max / l); return this.clone(v); },
  setLen(v, l) { const n = this.normalize(v); return { x: n.x * l, y: n.y * l }; },
  angle(v) { return Math.atan2(v.y, v.x); },
  fromAngle(a, len = 1) { return { x: Math.cos(a) * len, y: Math.sin(a) * len }; },
  lerp(v, w, t) { return { x: v.x + (w.x - v.x) * t, y: v.y + (w.y - v.y) * t }; },
  reflect(v, n) { // reflect vector v off unit normal n
    const d = 2 * this.dot(v, n);
    return { x: v.x - d * n.x, y: v.y - d * n.y };
  },
  clamp(v, min, max) {
    return {
      x: Math.min(Math.max(v.x, min), max),
      y: Math.min(Math.max(v.y, min), max),
    };
  },
  equals(v, w, eps = 1e-6) {
    return Math.abs(v.x - w.x) < eps && Math.abs(v.y - w.y) < eps;
  },
};

// Solve a*t^2 + b*t + c = 0. Returns sorted real roots in [t0, t1] or [].
export function solveQuad(a, b, c) {
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) < 1e-9) return [];
    return [-c / b];
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return [];
  const sq = Math.sqrt(disc);
  return [(-b - sq) / (2 * a), (-b + sq) / (2 * a)];
}
