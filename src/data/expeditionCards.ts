import type { CardDef, CardEffect, CardTag, Scaling } from '@/engine/types';

const group = (tag: CardTag, max: number): Scaling => ({ per: 'tagInZone', tag, zone: 'deck', amount: 1, max });
const hit = (amount: number, scaling?: Scaling): CardEffect => ({ type: 'damage', amount, ...(scaling ? { scaling } : {}) });
const guard = (amount: number, scaling?: Scaling): CardEffect => ({ type: 'block', amount, ...(scaling ? { scaling } : {}) });
const draw = (amount: number): CardEffect => ({ type: 'draw', amount });
const bleed = (amount: number): CardEffect => ({ type: 'status', status: 'bleed', target: 'enemy', amount });
const wound = (amount: number): CardEffect => ({
  type: 'conditional', condition: { kind: 'enemyHasStatus', status: 'bleed' }, then: [hit(amount)],
});
const shell = (amount: number): CardEffect => ({
  type: 'conditional', condition: { kind: 'playerBlockAtLeast', value: 5 }, then: [hit(amount)],
});

export const EXPEDITION_CARDS: CardDef[] = [
  {
    id: 'desmatosuchus', name: 'Desmatosuchus', fossilId: 'desmatosuchus', emoji: '🛡️',
    era: 'trias', type: 'defense', rarity: 'common', cost: 1, tags: ['herbivore'],
    effects: [guard(4), hit(2)], upgrade: { effects: [guard(6), hit(3)] },
  },
  {
    id: 'root-net', name: 'Wurzelgeflecht', fossilId: 'equisetites', emoji: '🌿',
    era: 'trias', type: 'defense', rarity: 'uncommon', cost: 1, tags: ['plant'],
    effects: [guard(3, group('plant', 5)), draw(1)], upgrade: { effects: [guard(5, group('plant', 6)), draw(1)] },
  },
  {
    id: 'pack-call', name: 'Rudelruf', fossilId: 'coelophysis', emoji: '🐾',
    era: 'trias', type: 'attack', rarity: 'rare', cost: 2, tags: ['pack', 'carnivore'],
    effects: [hit(6, group('pack', 5)), hit(5), draw(1)], upgrade: { effects: [hit(8, group('pack', 6)), hit(6), draw(1)] },
  },
  {
    id: 'stenopterygius', name: 'Stenopterygius', fossilId: 'stenopterygius', emoji: '🌊',
    era: 'jura', type: 'attack', rarity: 'common', cost: 1, tags: ['marine', 'carnivore'],
    effects: [hit(3, group('marine', 4))], upgrade: { effects: [hit(6, group('marine', 5))] },
  },
  {
    id: 'dimorphodon', name: 'Dimorphodon', fossilId: 'dimorphodon', emoji: '🪽',
    era: 'jura', type: 'attack', rarity: 'uncommon', cost: 1, tags: ['flyer', 'carnivore'],
    effects: [hit(4), shell(5)], upgrade: { effects: [hit(6), shell(6)] },
  },
  {
    id: 'liopleurodon', name: 'Liopleurodon', fossilId: 'liopleurodon', emoji: '🦷',
    era: 'jura', type: 'attack', rarity: 'rare', cost: 2, tags: ['marine', 'carnivore'],
    effects: [hit(9), wound(7), bleed(2)], upgrade: { effects: [hit(12), wound(8), bleed(2)] },
  },
  {
    id: 'thorn-wall', name: 'Dornenwall', fossilId: 'archaefructus', emoji: '🌱',
    era: 'kreide', type: 'attack', rarity: 'common', cost: 1, tags: ['plant'],
    effects: [hit(3, group('plant', 4)), guard(2)], upgrade: { effects: [hit(4, group('plant', 5)), guard(3)] },
  },
  {
    id: 'quetzalcoatlus', name: 'Quetzalcoatlus', fossilId: 'quetzalcoatlus', emoji: '🪽',
    era: 'kreide', type: 'support', rarity: 'uncommon', cost: 0, exhaust: true, tags: ['flyer'],
    effects: [draw(2), { type: 'energy', amount: 1 }], upgrade: { effects: [draw(3), { type: 'energy', amount: 1 }] },
  },
  {
    id: 'spinosaurus', name: 'Spinosaurus', fossilId: 'spinosaurus', emoji: '🦖',
    era: 'kreide', type: 'attack', rarity: 'rare', cost: 2, tags: ['carnivore'],
    effects: [hit(10, group('marine', 6)), bleed(2)], upgrade: { effects: [hit(13, group('marine', 7)), bleed(2)] },
  },
  {
    id: 'fur-ring', name: 'Herdenkreis', fossilId: 'ovibos', emoji: '🦬',
    era: 'eiszeit', type: 'defense', rarity: 'common', cost: 1, tags: ['mammal', 'herbivore'],
    effects: [guard(3, group('mammal', 5))], upgrade: { effects: [guard(5, group('mammal', 6))] },
  },
  {
    id: 'ice-hunt', name: 'Hatz im Eis', fossilId: 'crocuta-spelaea', emoji: '🐾',
    era: 'eiszeit', type: 'attack', rarity: 'uncommon', cost: 1, tags: ['mammal', 'carnivore', 'pack'],
    effects: [hit(5), wound(4)], upgrade: { effects: [hit(7), wound(5)] },
  },
  {
    id: 'stampede', name: 'Mammutsturm', fossilId: 'mammuthus', emoji: '🦣',
    era: 'eiszeit', type: 'attack', rarity: 'rare', cost: 2, tags: ['mammal', 'herbivore'],
    effects: [hit(8, group('mammal', 7)), shell(6)], upgrade: { effects: [hit(11, group('mammal', 8)), shell(7)] },
  },
];
