// Swept circle-vs-segment collision for tunneling-safe Pong physics.
// Returns { hit: boolean, t: number in [0,1], normal: {x,y}, point: {x,y} }
// t is the fraction of the timestep at which contact first occurs.

import { vec, solveQuad } from './vec.js';

const EPS = 1e-6;

// Circle center C moves from C0 along velocity v over fraction t in [0,1].
// Segment from A to B. Circle radius r.
// Earliest contact time where dist(C(t), segment) == r.
export function circleSegmentSweep(C0, v, r, A, B) {
  const d = vec.sub(B, A);
  const len2 = vec.dot(d, d);
  if (len2 < EPS) {
    // Degenerate segment -> point vs moving circle
    return circlePointSweep(C0, v, r, A);
  }

  let bestT = null;
  let bestNormal = { x: 0, y: 0 };
  let bestPoint = { x: 0, y: 0 };

  const consider = (t, normal, point) => {
    if (t < -EPS || t > 1 + EPS) return;
    const tt = Math.max(0, Math.min(1, t));
    if (bestT === null || tt < bestT - EPS) {
      bestT = tt;
      bestNormal = normal;
      bestPoint = point;
    }
  };

  // Case 1: closest point is interior projection (s in (0,1)).
  // Distance from C(t) to the infinite line = r.
  // Solve |C(t)-A|^2 - ((C(t)-A)·d)^2/len2 = r^2  -> quadratic in t.
  {
    const w = vec.sub(C0, A); // C0 - A
    // C(t) - A = w + t*v
    // Let f(t) = |w + t v|^2 - ((w + t v)·d)^2 / len2 - r^2
    // = |w|^2 + 2t w·v + t^2|v|^2 - ( (w·d) + t (v·d) )^2 / len2 - r^2
    const wd = vec.dot(w, d);
    const vd = vec.dot(v, d);
    const vv = vec.dot(v, v);
    const wv = vec.dot(w, v);
    const ww = vec.dot(w, w);
    // a*t^2 + b*t + c
    const a = vv - (vd * vd) / len2;
    const b = 2 * wv - (2 * wd * vd) / len2;
    const c = ww - (wd * wd) / len2 - r * r;
    const roots = solveQuad(a, b, c);
    for (const t of roots) {
      if (t < -EPS || t > 1 + EPS) continue;
      const tt = Math.max(0, Math.min(1, t));
      const Ct = vec.add(C0, vec.scale(v, tt));
      const s = vec.dot(vec.sub(Ct, A), d) / len2;
      if (s > EPS && s < 1 - EPS) {
        // closest point is the projection; normal points from segment to circle
        const proj = vec.add(A, vec.scale(d, s));
        const normal = vec.normalize(vec.sub(Ct, proj));
        // ensure normal points from segment toward circle center
        const point = proj;
        consider(tt, normal, point);
      }
    }
  }

  // Case 2: closest point is endpoint A.
  considerPoint(C0, v, r, A, best => consider(best.t, best.normal, best.point));
  // Case 3: closest point is endpoint B.
  considerPoint(C0, v, r, B, best => consider(best.t, best.normal, best.point));

  if (bestT === null) return { hit: false };
  return { hit: true, t: bestT, normal: bestNormal, point: bestPoint };
}

// Moving circle vs a fixed point P (endpoint case). Solve |C(t) - P| = r.
function circlePointSweep(C0, v, r, P) {
  const w = vec.sub(C0, P);
  const vv = vec.dot(v, v);
  const wv = vec.dot(w, v);
  const ww = vec.dot(w, w) - r * r;
  const roots = solveQuad(vv, 2 * wv, ww);
  let best = null;
  for (const t of roots) {
    if (t < -EPS || t > 1 + EPS) continue;
    const tt = Math.max(0, Math.min(1, t));
    const Ct = vec.add(C0, vec.scale(v, tt));
    const normal = vec.normalize(vec.sub(Ct, P));
    if (best === null || tt < best.t) best = { t: tt, normal, point: Ct };
  }
  return best || { hit: false };
}

function considerPoint(C0, v, r, P, cb) {
  const res = circlePointSweep(C0, v, r, P);
  if (!res.hit) return;
  cb(res);
}

// Reflect a velocity off a unit normal.
export function reflect(v, n) {
  return vec.reflect(v, n);
}
