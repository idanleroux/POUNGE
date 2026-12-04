import { save, load, STORAGE } from '../save.js';
import { CONFIG } from '../config.js';

const SAVE_KEY = 'save';

export class RunState {
  constructor(opts = {}) {
    this.seed = opts.seed || Math.floor(Math.random() * 1000000);
    this.ascension = opts.ascension || 0;
    this.ballTypeId = opts.ballTypeId || 'classic';
    this.act = 1;
    this.nodeIndex = 0;
    this.playerHP = CONFIG.RUN.hpStart;
    this.maxHP = this.playerHP;
    this.coins = 0;
    this.shards = 0;
    this.upgrades = [];
    this.abilityId = 'smash';
    this.runOver = false;
    this.victory = false;
    this.map = null;
    this.nodesCleared = 0;
    this.unlocked = new Set(['classic']);
    this.unlockedUpgrades = new Set();
    this.ascensionUnlocked = 0;
    this.codex = { upgrades: new Set(), opponents: new Set(), bosses: new Set() };
    this.stats = { wins: 0, runs: 0, bestRunNodes: 0, totalPoints: 0, fastestWin: null, longestRally: 0 };
  }

  startMap(rng) {
    this.map = generateMap(this.act, this.seed, rng);
    this.nodeIndex = 0;
  }

  currentNode() {
    if (!this.map) return null;
    return this.map[this.act - 1][this.nodeIndex];
  }

  advance() {
    this.nodeIndex++;
    if (this.nodeIndex >= this.map[this.act - 1].length) {
      this.act++;
      this.nodeIndex = 0;
      if (this.act > CONFIG.RUN.acts) {
        this.victory = true;
        this.runOver = true;
      } else {
        this.map[this.act - 1] = generateMap(this.act, this.seed, new LocalPRNG(this.seed + this.act));
      }
    }
    this.nodesCleared++;
  }
}

export function LocalPRNG(seed) {
  let s = seed >>> 0;
  return {
    next() {
      let t = (s += 0x6d2b79f5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    rangeInt(min, max) { return Math.floor(this.next() * (max - min + 1)) + min; },
    pick(arr) { return arr[this.rangeInt(0, arr.length - 1)]; },
    chance(p) { return this.next() < p; },
  };
}

export function createRun(opts) {
  return new RunState(opts);
}

export function saveRun(run) {
  const data = {
    seed: run.seed, ascension: run.ascension, ballTypeId: run.ballTypeId,
    act: run.act, nodeIndex: run.nodeIndex, playerHP: run.playerHP, maxHP: run.maxHP,
    coins: run.coins, shards: run.shards, upgrades: run.upgrades,
    abilityId: run.abilityId, runOver: run.runOver, victory: run.victory,
    nodesCleared: run.nodesCleared, unlocked: Array.from(run.unlocked),
    unlockedUpgrades: Array.from(run.unlockedUpgrades),
    ascensionUnlocked: run.ascensionUnlocked,
    codex: {
      upgrades: Array.from(run.codex.upgrades),
      opponents: Array.from(run.codex.opponents),
      bosses: Array.from(run.codex.bosses),
    },
    stats: run.stats,
  };
  save(STORAGE.SAVE, data);
}

export function loadRun() {
  const data = load(STORAGE.SAVE, null);
  if (!data) return null;
  const run = new RunState({ seed: data.seed, ascension: data.ascension, ballTypeId: data.ballTypeId });
  run.act = data.act; run.nodeIndex = data.nodeIndex;
  run.playerHP = data.playerHP; run.maxHP = data.maxHP;
  run.coins = data.coins; run.shards = data.shards;
  run.upgrades = data.upgrades || [];
  run.abilityId = data.abilityId;
  run.runOver = !!data.runOver; run.victory = !!data.victory;
  run.nodesCleared = data.nodesCleared || 0;
  run.unlocked = new Set(data.unlocked || ['classic']);
  run.unlockedUpgrades = new Set(data.unlockedUpgrades || []);
  run.ascensionUnlocked = data.ascensionUnlocked || 0;
  run.codex = {
    upgrades: new Set(data.codex && data.codex.upgrades || []),
    opponents: new Set(data.codex && data.codex.opponents || []),
    bosses: new Set(data.codex && data.codex.bosses || []),
  };
  run.stats = data.stats || { wins: 0, runs: 0, bestRunNodes: 0, totalPoints: 0, fastestWin: null, longestRally: 0 };
  return run;
}
