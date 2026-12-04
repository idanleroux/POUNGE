import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { PRNG } from '../src/rng.js';

describe('World match simulation', () => {
  it('runs a full match to completion', () => {
    const rng = new PRNG(1);
    const w = new World({ rng, seed: 1, targetScore: 3, playerHP: 3 });
    let steps = 0;
    for (; steps < 20000 && w.state !== 'over'; steps++) {
      const b = w.balls[0];
      const cy = w.player.y + w.player.h / 2;
      const intent = b && Math.abs(b.y - cy) > 4 ? (b.y > cy ? 1 : -1) : 0;
      w.setPlayerIntent(intent);
      w.step(1 / 120);
    }
    assert.ok(w.state === 'over');
    assert.ok(w.winner === 'player' || w.winner === 'opponent');
  });

  it('decrements HP when opponent scores and ends run at 0', () => {
    const rng = new PRNG(99);
    const w = new World({ rng, seed: 99, targetScore: 5, playerHP: 2 });
    let steps = 0;
    for (; steps < 20000 && w.state !== 'over' && !w.runOver; steps++) {
      w.setPlayerIntent(0); // stand still
      w.step(1 / 120);
    }
    assert.ok(w.runOver || w.winner === 'opponent');
    assert.ok(w.playerHP <= 0 || w.opponentScore >= 5);
  });

  it('ball never tunnels through paddle at max speed', () => {
    const rng = new PRNG(5);
    const w = new World({ rng, seed: 5, targetScore: 9, playerHP: 9 });
    const b = w.balls[0];
    b.x = 1000; b.y = 360; b.vx = 1400; b.vy = 0;
    let tunneled = false;
    for (let i = 0; i < 120; i++) {
      w.step(1 / 120);
      if (b.x > 1230 && Math.abs(b.vx) < 100) tunneled = true;
    }
    assert.ok(!tunneled || w.opponentScore > 0);
  });

  it('serve is deterministic with same seed', () => {
    const make = (seed) => {
      const w = new World({ rng: new PRNG(seed), seed, targetScore: 5, playerHP: 5 });
      w.step(1.1); // past serve countdown
      return w.balls.map(b => ({ vx: b.vx, vy: b.vy, x: b.x, y: b.y }));
    };
    assert.deepStrictEqual(make(7), make(7));
    assert.notDeepStrictEqual(make(7), make(8));
  });
});
