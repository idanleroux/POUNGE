import { CONFIG } from '../config.js';

export const BALL_TYPES = [
  {
    id: 'classic', name: 'Classic', locked: false,
    abilityId: 'smash',
    description: 'Balanced. Smash ability.',
    hpBonus: 0,
    color: CONFIG.COLOR.neonCyan,
  },
  {
    id: 'comet', name: 'Comet', locked: false,
    abilityId: 'smash',
    description: 'Faster ball with a trail; weaker Smash.',
    hpBonus: 0,
    color: CONFIG.COLOR.neonYellow,
    startingUpgrades: [], // handled by serve speed
    serveSpeedMult: 1.25,
  },
  {
    id: 'orbit', name: 'Orbit', locked: false,
    abilityId: 'smash',
    description: 'A satellite ball can score when the main ball scores.',
    hpBonus: 0,
    color: CONFIG.COLOR.neonGreen,
    orbit: true,
  },
  {
    id: 'pinball', name: 'Pinball', locked: false,
    abilityId: 'smash',
    description: 'Arena starts with bumpers. Lower HP, higher coin gain.',
    hpBonus: -1,
    color: CONFIG.COLOR.neonOrange,
    pinball: true,
  },
  {
    id: 'glass', name: 'Glass', locked: false,
    abilityId: 'smash',
    description: 'Points count more, but only 3 HP.',
    hpBonus: -2,
    color: CONFIG.COLOR.neonRed,
    doublePoints: true,
  },
  {
    id: 'architect', name: 'Architect', locked: true, unlockId: 'unlock_architect',
    abilityId: 'timedilation',
    description: 'Starts with Time Dilation and 2 random upgrades.',
    hpBonus: 0,
    color: CONFIG.COLOR.neonPink,
  },
];

export function getBallType(id) {
  return BALL_TYPES.find(bt => bt.id === id) || BALL_TYPES[0];
}
