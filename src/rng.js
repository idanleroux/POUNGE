// Seeded PRNG (mulberry32) for reproducible gameplay randomness.
// All simulation randomness must use this so runs and bugs are reproducible.

export class PRNG {
  constructor(seed = 0x89234abc) {
    this.seed = seed >>> 0;
  }

  setSeed(seed) {
    this.seed = seed >>> 0;
  }

  // mulberry32: returns [0, 1)
  next() {
    let t = (this.seed += 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // random int in [min, max] inclusive
  rangeInt(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  // pick one element from array
  pick(arr) {
    return arr[this.rangeInt(0, arr.length - 1)];
  }

  // shuffle a copy of array in place (Fisher-Yates), return it
  shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.rangeInt(0, i);
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // roll with probability p in [0,1]
  chance(p) {
    return this.next() < p;
  }

  // weighted pick: arr of {value, weight}
  weighted(arr) {
    let total = 0;
    for (const e of arr) total += e.weight;
    let r = this.next() * total;
    for (const e of arr) {
      r -= e.weight;
      if (r <= 0) return e.value;
    }
    return arr[arr.length - 1].value;
  }
}

// Unseeded RNG for visual-only randomness (particles, juice).
const _visual = Math.random;
export const visualRandom = () => _visual();
