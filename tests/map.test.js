import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../src/run/mapGen.js';
import { LocalPRNG } from '../src/run/runState.js';

describe('Map generation', () => {
  it('generates 3 choice layers + boss per act with shop and rest reachable', () => {
    const rng = new LocalPRNG(123);
    const map = generateMap(1, 123, rng);
    assert.strictEqual(map.length, 4);
    for (let l = 0; l < 3; l++) {
      assert.ok(map[l].length >= 2 && map[l].length <= 3);
    }
    assert.strictEqual(map[3][0].type, 'boss');
    const flat = map.flat();
    assert.ok(flat.some(n => n.type === 'shop'), 'shop present');
    assert.ok(flat.some(n => n.type === 'rest'), 'rest present');
  });

  it('every act ends in a boss', () => {
    for (let act = 1; act <= 3; act++) {
      const map = generateMap(act, 999 + act, new LocalPRNG(999 + act));
      assert.strictEqual(map[3][0].type, 'boss');
    }
  });
});
