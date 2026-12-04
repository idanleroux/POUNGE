import { UNLOCKS } from '../content/unlocks.js';
import { load, save, STORAGE } from '../save.js';

export function loadMeta() {
  return load(STORAGE.META, { shards: 0, unlocked: [], ascension: 0, hpBonus: 0, codex: { upgrades: [], opponents: [], bosses: [] }, stats: { wins: 0, runs: 0 } });
}

export function saveMeta(meta) {
  const m = { ...meta, unlocked: Array.from(meta.unlocked || []) };
  save(STORAGE.META, m);
}

export function awardShards(run) {
  let shards = 10;
  if (run.victory) shards += 50;
  else shards += Math.floor(run.nodesCleared * 5);
  return shards;
}

export function canUnlock(meta, unlockId) {
  const u = UNLOCKS.find(x => x.id === unlockId);
  if (!u) return false;
  if (meta.unlocked && meta.unlocked.includes(unlockId)) return false;
  if (u.type === 'ascension' && meta.ascension < u.level - 1) return false;
  return meta.shards >= u.cost;
}

export function purchaseUnlock(meta, unlockId) {
  const u = UNLOCKS.find(x => x.id === unlockId);
  if (!u || !canUnlock(meta, unlockId)) return false;
  meta.shards -= u.cost;
  if (!meta.unlocked) meta.unlocked = [];
  meta.unlocked.push(unlockId);
  if (u.type === 'hp') meta.hpBonus = (meta.hpBonus || 0) + u.amount;
  if (u.type === 'ascension') meta.ascension = Math.max(meta.ascension || 0, u.level);
  saveMeta(meta);
  return true;
}
