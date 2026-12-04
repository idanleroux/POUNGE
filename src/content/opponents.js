export const OPPONENTS = [
  {
    id: 'rookie', name: 'Rookie', act: 1,
    reactionDelay: 0.35, error: 70, maxSpeed: 560, sizeMult: 1.0, noPrediction: true,
    personality: 'Slow reactions, no bounce prediction.',
    variants: ['Rookie', 'Novice', 'Beginner'],
  },
  {
    id: 'wall', name: 'Wall', act: 1,
    reactionDelay: 0.25, error: 30, maxSpeed: 420, sizeMult: 1.5, noPrediction: false,
    personality: 'Big paddle, slow, predictable.',
    variants: ['Wall', 'Bastion', 'Block'],
  },
  {
    id: 'sprinter', name: 'Sprinter', act: 1,
    reactionDelay: 0.12, error: 60, maxSpeed: 1050, sizeMult: 0.7, noPrediction: false,
    personality: 'Very fast paddle, small size, mispredicts bounces.',
    variants: ['Sprinter', 'Dash', 'Rusher'],
  },
  {
    id: 'trickster', name: 'Trickster', act: 2,
    reactionDelay: 0.2, error: 40, maxSpeed: 700, sizeMult: 1.0, noPrediction: false,
    personality: 'Fakes reading the ball then snaps to the real path.',
    variants: ['Trickster', 'Mirage', 'Feint'],
  },
  {
    id: 'twins', name: 'Twins', act: 2,
    reactionDelay: 0.22, error: 35, maxSpeed: 620, sizeMult: 0.6, noPrediction: false,
    personality: 'Two small paddles covering separate zones.',
    variants: ['Twins', 'Duo', 'Pair'],
    twins: true,
  },
  {
    id: 'ghost', name: 'Ghost', act: 2,
    reactionDelay: 0.18, error: 45, maxSpeed: 760, sizeMult: 0.9, noPrediction: false,
    personality: 'Paddle flickers in and out; cannot be blocked while transparent.',
    variants: ['Ghost', 'Spectre', 'Wraith'],
    ghost: true,
  },
  {
    id: 'sniper', name: 'Sniper', act: 3,
    reactionDelay: 0.15, error: 20, maxSpeed: 800, sizeMult: 0.85, noPrediction: false,
    personality: 'Hits harder and aims at your far edge.',
    variants: ['Sniper', 'Sharpshooter', 'Marksman'],
  },
  {
    id: 'mimic', name: 'Mimic', act: 3,
    reactionDelay: 0.2, error: 25, maxSpeed: 740, sizeMult: 1.0, noPrediction: false,
    personality: 'Copies one of your upgrades for the match.',
    variants: ['Mimic', 'Copycat', 'Doppelganger'],
  },
];

export function getOpponent(id) {
  return OPPONENTS.find(o => o.id === id) || OPPONENTS[0];
}

export function opponentsForAct(act) {
  return OPPONENTS.filter(o => o.act <= act && o.act >= act - 1);
}
