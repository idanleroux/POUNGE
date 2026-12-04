import { World } from '../src/sim/world.js';
import { PRNG } from '../src/rng.js';

// Headless bot that plays a match using the real World simulation.
// skill: 0..1 (0 = poor, 1 = near-perfect). Returns { winner, scores, hp, steps }.
export function playMatch(opts = {}) {
  const seed = opts.seed || 0;
  const skill = Math.max(0, Math.min(1, opts.skill || 0.5));
  const rng = new PRNG(seed);
  const targetScore = opts.targetScore || 5;
  const playerHP = opts.playerHP || 5;
  const opp = opts.opponent || { reactionDelay: 0.2, error: 40, maxSpeed: 700, sizeMult: 1, noPrediction: false };

  const w = new World({ rng, seed, targetScore, playerHP, opponent: opp, modifiers: opts.modifiers || [], bossMode: !!opts.boss });

  let steps = 0;
  const maxSteps = opts.maxSteps || 30000;
  let reactionTimer = 0;
  let lastIntent = 0;

  while (steps < maxSteps && w.state !== 'over' && !w.runOver) {
    reactionTimer -= 1 / 120;
    const b = w.balls[0];
    if (reactionTimer <= 0) {
      const predErr = (1 - skill) * 140;
      let aimY = 360; // recover to center by default
      if (b && b.vx < 0) {
        // ball coming toward player: predict intercept at player paddle
        const targetX = w.player.x;
        let predictY = b.y;
        if (w._predictYAtX) predictY = w._predictYAtX(b, targetX);
        aimY = predictY + w.rng.rangeInt(-predErr, predErr);
      }
      const cy = w.player.y + w.player.h / 2;
      lastIntent = Math.abs(aimY - cy) > 6 ? (aimY > cy ? 1 : -1) : 0;
      reactionTimer = 0.10 + (1 - skill) * 0.25;
    }
    w.setPlayerIntent(lastIntent);
    w.step(1 / 120);
    steps++;
  }

  return {
    winner: w.winner,
    playerScore: w.playerScore,
    opponentScore: w.opponentScore,
    hp: w.playerHP,
    runOver: w.runOver,
    steps,
  };
}

export function playBotMatch(opts) {
  return playMatch(opts);
}
