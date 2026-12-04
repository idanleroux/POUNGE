export const BOSSES = [
  {
    id: 'crt', name: 'THE CRT', act: 1,
    title: 'The Core Cabinet',
    bossHP: 20,
    description: 'An arcade cabinet. Glitch bars spawn in phase 2; extra balls in phase 3.',
    phases: [
      { name: 'Cabinet', hp: 8, rules: 'Normal pong with a big paddle.' },
      { name: 'Glitch Bars', hp: 6, rules: 'Moving glitch bars obstruct the arena.' },
      { name: 'Corner Fire', hp: 6, rules: 'Extra balls fired from corners periodically.' },
    ],
  },
  {
    id: 'prism', name: 'THE PRISM', act: 2,
    title: 'The Twin Prisms',
    bossHP: 26,
    description: 'Two coordinated paddles; prism phases change ball color and speed.',
    phases: [
      { name: 'Dual Defense', hp: 10, rules: 'Two paddles defend; one angles serves.' },
      { name: 'Prism Red', hp: 8, rules: 'Ball turns red; only red shots can score.' },
      { name: 'Prism Blue', hp: 8, rules: 'Ball turns blue; faster, angled serves.' },
    ],
  },
  {
    id: 'architect', name: 'THE ARCHITECT', act: 3,
    title: 'The Final Boss',
    bossHP: 34,
    description: 'Rewrites rules mid-fight: gravity flips, controls swap, then a pure high-speed duel.',
    phases: [
      { name: 'Rule Rewriter', hp: 12, rules: 'Gravity flips periodically.' },
      { name: 'Control Swap', hp: 10, rules: 'Your controls invert for a phase.' },
      { name: 'Turnabout', hp: 6, rules: 'Your own upgrades used against you.' },
      { name: 'Pure Duel', hp: 6, rules: 'High-speed pong in a shrinking arena.' },
    ],
  },
];

export function getBoss(id) {
  return BOSSES.find(b => b.id === id) || BOSSES[0];
}

export function bossForAct(act) {
  return BOSSES.find(b => b.act === act);
}
