export const EVENTS = [
  {
    id: 'shady_vendor', name: 'Shady Vendor',
    text: 'A flickering stall offers a cursed upgrade on credit.',
    choices: [
      { label: 'Buy cursed upgrade (-25 coins)', cost: 25, reward: { upgrade: 'glass_cannon' }, desc: 'Glass Cannon: faster ball, -2 HP.' },
      { label: 'Walk away', cost: 0, reward: null, desc: 'Nothing happens.' },
    ],
  },
  {
    id: 'broken_console', name: 'Broken Console',
    text: 'An old cabinet sparks. Gamble HP for a random upgrade.',
    choices: [
      { label: 'Spend 1 HP for a random upgrade', hpCost: 1, reward: { upgrade: 'random' }, desc: 'Random common/uncommon upgrade.' },
      { label: 'Leave it be', cost: 0, reward: null, desc: 'Safe.' },
    ],
  },
  {
    id: 'old_champion', name: 'Old Champion',
    text: 'A retired champ offers a relic if you can win a quick duel.',
    choices: [
      { label: 'Duel for a relic (+30 coins, +1 upgrade)', cost: 0, reward: { coins: 30, upgrade: 'random' }, desc: 'Short match against a tough AI.' },
      { label: 'Decline', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'free_practice', name: 'Free Practice',
    text: 'A training bot lets you drill your paddle control.',
    choices: [
      { label: 'Practice (+1 paddle speed permanently)', cost: 0, reward: { upgrade: 'featherweight' }, desc: 'Featherweight upgrade.' },
      { label: 'Skip', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'glitch', name: 'Glitch',
    text: 'The console glitches. Duplicate or delete an owned upgrade.',
    choices: [
      { label: 'Duplicate a stackable upgrade', cost: 0, reward: { dup: true }, desc: 'Duplicate one stackable upgrade.' },
      { label: 'Delete a curse', cost: 0, reward: { removeCurse: true }, desc: 'Remove one cursed upgrade.' },
      { label: 'Ignore', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'health_well', name: 'Health Well',
    text: 'A glowing well offers healing at a price.',
    choices: [
      { label: 'Heal 2 HP (-20 coins)', cost: 20, reward: { heal: 2 }, desc: 'Restore 2 HP.' },
      { label: 'Heal 1 HP (free)', cost: 0, reward: { heal: 1 }, desc: 'Restore 1 HP.' },
      { label: 'Pass', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'coin_flip', name: 'Coin Flip',
    text: 'A neon coin spins. Heads you gain, tails you lose.',
    choices: [
      { label: 'Flip for +/- 40 coins', cost: 0, reward: { gamble: 40 }, desc: '50/50 coin swing.' },
      { label: 'Decline', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'upgrade_forge', name: 'Upgrade Forge',
    text: 'Evolve one of your upgrades early, but it costs HP.',
    choices: [
      { label: 'Evolve an upgrade (-1 HP)', hpCost: 1, reward: { evolve: true }, desc: 'Evolve one owned upgrade.' },
      { label: 'Pass', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'shard_cache', name: 'Shard Cache',
    text: 'A hidden cache of meta-shards from a previous run.',
    choices: [
      { label: 'Take +5 shards', cost: 0, reward: { shards: 5 }, desc: 'Meta-currency for the Vault.' },
      { label: 'Take +20 coins instead', cost: 0, reward: { coins: 20 }, desc: 'Immediate coins.' },
    ],
  },
  {
    id: 'paddle_paint', name: 'Paddle Paint',
    text: 'A vendor offers cosmetic paddle colors.',
    choices: [
      { label: 'Unlock a paddle color (-15 coins)', cost: 15, reward: { cosmetic: 'paddle' }, desc: 'Cosmetic unlock.' },
      { label: 'Look but do not buy', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'time_rift', name: 'Time Rift',
    text: 'A rift slows the next match but costs a little HP.',
    choices: [
      { label: 'Enter rift (-1 HP, next match slowed)', hpCost: 1, reward: { slowNext: true }, desc: 'Next match in slow motion.' },
      { label: 'Seal the rift', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
  {
    id: 'free_upgrade', name: 'Free Upgrade',
    text: 'A mysterious drift offers a free uncommon upgrade.',
    choices: [
      { label: 'Take it', cost: 0, reward: { upgrade: 'uncommon' }, desc: 'Free uncommon upgrade.' },
      { label: 'Too good to be true - pass', cost: 0, reward: null, desc: 'Move on.' },
    ],
  },
];

export function getEvent(id) {
  return EVENTS.find(e => e.id === id) || EVENTS[0];
}

export function allEvents() {
  return EVENTS;
}
