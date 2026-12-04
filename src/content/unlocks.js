export const UNLOCKS = [
  { id: 'unlock_architect', name: 'Architect Loadout', type: 'loadout', ballType: 'architect', cost: 60, desc: 'Unlock the Architect starting loadout.' },
  { id: 'unlock_glass', name: 'Glass Loadout', type: 'loadout', ballType: 'glass', cost: 40, desc: 'Unlock the Glass ball type.' },
  { id: 'unlock_pinball', name: 'Pinball Loadout', type: 'loadout', ballType: 'pinball', cost: 30, desc: 'Unlock the Pinball ball type.' },
  { id: 'unlock_orbit', name: 'Orbit Loadout', type: 'loadout', ballType: 'orbit', cost: 20, desc: 'Unlock the Orbit ball type.' },
  { id: 'unlock_comet', name: 'Comet Loadout', type: 'loadout', ballType: 'comet', cost: 10, desc: 'Unlock the Comet ball type.' },
  { id: 'hp_plus_one', name: 'Extra Starting HP', type: 'hp', amount: 1, cost: 50, desc: 'Start every run with +1 HP (max +2).' },
  { id: 'hp_plus_two', name: 'Resilient', type: 'hp', amount: 1, cost: 90, desc: 'Start every run with +1 HP (max +2).' },
  { id: 'upgrade_pierce', name: 'Pierce Upgrade Pool', type: 'upgradePool', upgradeId: 'pierce', cost: 55, desc: 'Add Pierce to the upgrade pool.' },
  { id: 'upgrade_echo', name: 'Echo Upgrade Pool', type: 'upgradePool', upgradeId: 'echo', cost: 70, desc: 'Add Echo to the upgrade pool.' },
  { id: 'ascension_one', name: 'Ascension I', type: 'ascension', level: 1, cost: 0, desc: 'Unlock Ascension 1 (beat the game once).' },
];

export function getUnlock(id) {
  return UNLOCKS.find(u => u.id === id) || null;
}

export function allUnlocks() {
  return UNLOCKS;
}
