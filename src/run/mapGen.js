import { OPPONENTS } from '../content/opponents.js';
import { MODIFIERS } from '../content/modifiers.js';
import { EVENTS } from '../content/events.js';

function pickNodeType(rng, act) {
  const roll = rng.next();
  if (act === 1) {
    if (roll < 0.55) return 'match';
    if (roll < 0.75) return 'shop';
    if (roll < 0.88) return 'rest';
    return 'event';
  }
  if (act === 2) {
    if (roll < 0.5) return 'match';
    if (roll < 0.65) return 'elite';
    if (roll < 0.8) return 'shop';
    if (roll < 0.9) return 'rest';
    return 'event';
  }
  if (roll < 0.45) return 'match';
  if (roll < 0.55) return 'elite';
  if (roll < 0.68) return 'shop';
  if (roll < 0.8) return 'rest';
  return 'event';
}

function opponentForAct(rng, act) {
  const pool = OPPONENTS.filter(o => o.act === act);
  return rng.pick(pool);
}

function modifierForAct(rng, act, isElite) {
  if (!isElite) return null;
  if (rng.chance(0.6)) return rng.pick(MODIFIERS);
  return null;
}

export function generateMap(act, seed, rng) {
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = rng.rangeInt(2, 3);
    const layerNodes = [];
    const usedTypes = new Set();
    for (let i = 0; i < count; i++) {
      let type = pickNodeType(rng, act);
      if ((type === 'shop' || type === 'rest') && usedTypes.has(type)) {
        type = 'match';
      }
      usedTypes.add(type);
      layerNodes.push(makeNode(rng, act, type, layer, i, count));
    }
    layers.push(layerNodes);
  }
  const all = layers.flat();
  const hasShop = all.some(n => n.type === 'shop');
  const hasRest = all.some(n => n.type === 'rest');
  if (!hasShop) {
    const l = rng.rangeInt(0, 2);
    layers[l][0] = makeNode(rng, act, 'shop', l, 0, layers[l].length);
  }
  if (!hasRest) {
    let placed = false;
    for (let li = 0; li < 3 && !placed; li++) {
      for (let ni = 0; ni < layers[li].length; ni++) {
        if (layers[li][ni].type === 'match') {
          layers[li][ni] = makeNode(rng, act, 'rest', li, ni, layers[li].length);
          placed = true;
          break;
        }
      }
    }
  }
  const boss = makeNode(rng, act, 'boss', 3, 0, 1);
  return [...layers, [boss]];
}

function makeNode(rng, act, type, layer, idx, layerCount) {
  const x = 200 + (idx / Math.max(1, layerCount - 1)) * 880;
  const y = 200 + layer * 150;
  const node = { id: `a${act}_l${layer}_n${idx}`, type, act, layer, idx, x, y };
  if (type === 'match' || type === 'elite') {
    const opp = opponentForAct(rng, act);
    node.opponent = opp.id;
    node.opponentName = opp.name;
    node.targetScore = type === 'elite' ? 7 : 5;
    node.modifier = modifierForAct(rng, act, type === 'elite');
    node.coins = type === 'elite' ? 25 : 15;
  } else if (type === 'event') {
    node.event = EVENTS[rng.rangeInt(0, EVENTS.length - 1)].id;
  } else if (type === 'boss') {
    node.boss = true;
    node.targetScore = 0;
  }
  return node;
}

export function nodeDisplayName(node) {
  if (node.type === 'boss') return 'BOSS';
  if (node.type === 'elite') return 'ELITE MATCH';
  if (node.type === 'match') return 'MATCH';
  if (node.type === 'shop') return 'SHOP';
  if (node.type === 'rest') return 'REST';
  if (node.type === 'event') return 'EVENT';
  return node.type.toUpperCase();
}
