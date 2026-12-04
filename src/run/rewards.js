import { UPGRADE_LIST } from '../content/upgrades.js';
import { CONFIG } from '../config.js';

const { RARITY } = CONFIG;

export function rarityWeight(rarity) {
  return RARITY[rarity] || 0.1;
}

export function generateRewards(rng, run, count = 3) {
  const owned = new Set(run.upgrades);
  const pool = UPGRADE_LIST.filter(u => {
    if (!u.stackable && owned.has(u.id)) return false;
    if (u.stackable) {
      const n = run.upgrades.filter(id => id === u.id).length;
      if (n >= (u.maxStacks || 1)) return false;
    }
    return true;
  });
  const weighted = pool.map(u => ({ value: u, weight: rarityWeight(u.rarity) * (owned.has(u.id) ? 0.6 : 1) }));
  const picks = [];
  while (picks.length < count && weighted.length > 0) {
    const total = weighted.reduce((s, w) => s + w.weight, 0);
    let r = rng.next() * total;
    let chosen = null;
    for (let i = 0; i < weighted.length; i++) {
      r -= weighted[i].weight;
      if (r <= 0) { chosen = weighted[i]; break; }
    }
    if (!chosen) break;
    picks.push(chosen.value);
    const idx = weighted.findIndex(w => w.value.id === chosen.value.id);
    if (idx >= 0) weighted.splice(idx, 1);
  }
  if (picks.length === 0) {
    picks.push({ id: 'skip', name: 'Skip', description: 'Take coins instead.', rarity: 'common', tags: [], stackable: false });
  }
  return picks;
}

export function upgradeRarityColor(rarity) {
  switch (rarity) {
    case 'common': return '#8888aa';
    case 'uncommon': return '#00ffff';
    case 'rare': return '#ff00ff';
    case 'legendary': return '#ffe600';
    default: return '#8888aa';
  }
}
