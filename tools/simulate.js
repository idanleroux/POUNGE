import { World } from '../src/sim/world.js';
import { PRNG } from '../src/rng.js';
import { generateMap } from '../src/run/mapGen.js';
import { LocalPRNG } from '../src/run/runState.js';
import { playMatch } from '../tests/bot.js';
import { UPGRADE_LIST } from '../src/content/upgrades.js';
import { getOpponent } from '../src/content/opponents.js';

function pickUpgradeForRun(rng, runUpgrades) {
  const pool = UPGRADE_LIST.filter(u => {
    if (!u.stackable && runUpgrades.includes(u.id)) return false;
    if (u.stackable && runUpgrades.filter(id => id === u.id).length >= (u.maxStacks || 1)) return false;
    return true;
  });
  return pool.length ? rng.pick(pool) : null;
}

function simulateRun(seed, skill) {
  const runRng = new PRNG(seed);
  const actMaps = [1, 2, 3].map(a => generateMap(a, seed + a, new LocalPRNG(seed + a)));
  let playerHP = 5;
  const upgrades = [];
  let won = true;
  let nodesCleared = 0;

  for (let act = 1; act <= 3 && won; act++) {
    const layers = actMaps[act - 1];
    for (let layer = 0; layer < 3 && won; layer++) {
      const node = layers[layer][0];
      nodesCleared++;
      const opp = getOpponent(node.opponent || 'rookie');
      const mods = node.modifier ? [node.modifier] : [];
      const res = playMatch({
        seed: seed * 1000 + act * 100 + layer,
        skill,
        targetScore: node.targetScore,
        playerHP,
        opponent: opp,
        modifiers: mods,
      });
      playerHP = Math.max(0, res.hp);
      if (res.winner !== 'player' || res.runOver) { won = false; break; }
      const u = pickUpgradeForRun(runRng, upgrades);
      if (u) upgrades.push(u.id);
    }
    if (!won) break;
    const bossNode = layers[3][0];
    nodesCleared++;
    const bossOpp = { ...getOpponent('sniper'), maxSpeed: 900, error: 20 };
    const res = playMatch({
      seed: seed * 1000 + act * 100 + 3,
      skill,
      targetScore: 7,
      playerHP,
      opponent: bossOpp,
      modifiers: [],
    });
    playerHP = Math.max(0, res.hp);
    if (res.winner !== 'player') won = false;
    const u = pickUpgradeForRun(runRng, upgrades);
    if (u) upgrades.push(u.id);
  }
  return { won, nodesCleared, playerHP, upgrades: upgrades.length };
}

export function runSuite(skill, count = 200) {
  let wins = 0, totalNodes = 0;
  for (let i = 0; i < count; i++) {
    const r = simulateRun(i, skill);
    if (r.won) wins++;
    totalNodes += r.nodesCleared;
  }
  return { skill, count, wins, winRate: wins / count, avgNodes: totalNodes / count };
}

if (process.argv[1] && process.argv[1].includes('simulate.js')) {
  for (const skill of [0.25, 0.5, 0.8]) {
    const s = runSuite(skill, 150);
    console.log(`skill ${s.skill}: winRate ${(s.winRate * 100).toFixed(1)}%  wins ${s.wins}/${s.count}  avgNodes ${s.avgNodes.toFixed(1)}`);
  }
}
