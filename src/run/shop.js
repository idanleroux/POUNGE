import { UPGRADE_LIST } from '../content/upgrades.js';
import { generateRewards } from './rewards.js';

export function shopPrice(run, base) {
  const bargain = run.upgrades.includes('bargain_hunter');
  return Math.max(1, Math.round(base * (bargain ? 0.8 : 1)));
}

export function generateShop(rng, run) {
  const offers = [];
  const rewards = generateRewards(rng, run, 2);
  for (const u of rewards) {
    offers.push({ kind: 'upgrade', def: u, price: shopPrice(run, u.rarity === 'legendary' ? 60 : u.rarity === 'rare' ? 40 : u.rarity === 'uncommon' ? 25 : 15) });
  }
  offers.push({ kind: 'heal', price: shopPrice(run, 20), desc: 'Heal 2 HP' });
  offers.push({ kind: 'heal', price: shopPrice(run, 10), desc: 'Heal 1 HP' });
  offers.push({ kind: 'reroll', price: shopPrice(run, 10), desc: 'Reroll offers' });
  return offers;
}

export function buy(run, offer) {
  if (run.coins < offer.price) return { ok: false, reason: 'not enough coins' };
  run.coins -= offer.price;
  if (offer.kind === 'upgrade') {
    run.upgrades.push(offer.def.id);
  } else if (offer.kind === 'heal') {
    const heal = offer.desc.includes('2') ? 2 : 1;
    run.playerHP = Math.min(run.maxHP, run.playerHP + heal);
  }
  return { ok: true };
}
