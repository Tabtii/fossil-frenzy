import type { CardDef, CardTag, CombatState } from './types';
import { drawCards } from './combat/draft';
import { addStatus } from './combat/damage';

const effects = {
  armor: '3 Block für dich', shield: '4 Block für den Gegner',
  draw: '1 Karte ziehen', energy: '1 Energie für dich',
  loss: '1 Energie weniger', wound: '2 Blutung beim Gegner',
  rage: '1 Stärke für den Gegner', slow: '1 Schwäche beim Gegner',
} as const;
type Effect = keyof typeof effects;
const names = { plant: 'Pflanze', mammal: 'Säuger', marine: 'Meer', flyer: 'Flieger', pack: 'Rudel',
  carnivore: 'Fleischfresser', herbivore: 'Pflanzenfresser', invertebrate: 'Wirbellose' };

function affinity(name: string, tier: 'elite' | 'boss', plus: CardTag, gain: Effect, minus: CardTag, cost: Effect) {
  const rule = `Erste Karte pro Zug · ${names[plus]} → ${effects[gain]}. ${names[minus]} → ${effects[cost]}.`;
  return { entry: [name, rule, tier] as const, plus, gain, minus, cost };
}

export const affinities = {
  coral: affinity('Korallenspule', 'elite', 'invertebrate', 'armor', 'pack', 'shield'),
  wave: affinity('Wellenstein', 'elite', 'invertebrate', 'draw', 'carnivore', 'loss'),
  ink: affinity('Tintenkern', 'boss', 'invertebrate', 'slow', 'herbivore', 'rage'),
  nacre: affinity('Perlspirale', 'boss', 'invertebrate', 'energy', 'pack', 'rage'),
  leaf: affinity('Silberblatt', 'elite', 'plant', 'armor', 'carnivore', 'shield'),
  kernel: affinity('Bernsteinkorn', 'boss', 'plant', 'energy', 'herbivore', 'loss'),
  maw: affinity('Riffkiefer', 'elite', 'marine', 'wound', 'herbivore', 'shield'),
  crystal: affinity('Flutkristall', 'boss', 'marine', 'energy', 'pack', 'loss'),
  quill: affinity('Bronzefeder', 'elite', 'flyer', 'draw', 'carnivore', 'shield'),
  pinion: affinity('Flügelspange', 'boss', 'flyer', 'wound', 'pack', 'rage'),
  tusk: affinity('Eiszahn', 'elite', 'mammal', 'slow', 'plant', 'loss'),
  saber: affinity('Blutdolch', 'boss', 'mammal', 'wound', 'flyer', 'rage'),
  ruby: affinity('Rubinkralle', 'elite', 'carnivore', 'wound', 'herbivore', 'shield'),
  ribs: affinity('Goldrippen', 'elite', 'herbivore', 'armor', 'carnivore', 'loss'),
  obsidian: affinity('Obsidianzahn', 'boss', 'carnivore', 'energy', 'herbivore', 'rage'),
  jade: affinity('Jadepanzer', 'boss', 'herbivore', 'draw', 'pack', 'rage'),
  crown: affinity('Frostkrone', 'elite', 'mammal', 'armor', 'plant', 'shield'),
  kelp: affinity('Tangspirale', 'elite', 'marine', 'draw', 'flyer', 'loss'),
  talon: affinity('Jagdzeichen', 'elite', 'pack', 'wound', 'marine', 'shield'),
  pollen: affinity('Pollenstein', 'elite', 'plant', 'draw', 'mammal', 'shield'),
  wing: affinity('Windknochen', 'elite', 'flyer', 'armor', 'pack', 'loss'),
  glacier: affinity('Gletscherkern', 'boss', 'mammal', 'energy', 'marine', 'rage'),
  thorn: affinity('Dornenkrone', 'boss', 'plant', 'wound', 'flyer', 'rage'),
  howl: affinity('Echozahn', 'boss', 'pack', 'energy', 'plant', 'loss'),
  current: affinity('Gezeitenauge', 'boss', 'marine', 'slow', 'pack', 'rage'),
  sky: affinity('Himmelsstein', 'boss', 'flyer', 'energy', 'mammal', 'shield'),
};
export function affinityOf(id: string) {
  return Object.prototype.hasOwnProperty.call(affinities, id) ? affinities[id as keyof typeof affinities] : undefined;
}

// Only the opening card counts. An unrelated opener can avoid all penalties.
export function polarity(id: string, card: CardDef) {
  const a = affinityOf(id);
  if (!a) return 0;
  if (card.tags.includes(a.plus)) return 1;
  return card.tags.includes(a.minus) ? -1 : 0;
}

export function triggerAffinity(d: CombatState, id: string, card: CardDef) {
  const a = affinityOf(id);
  const sign = polarity(id, card);
  if (!a || !sign || d.cardsPlayedThisTurn !== 1) return;
  const effect = sign > 0 ? a.gain : a.cost;
  if (effect === 'draw') return drawCards(d, 1);
  if (effect === 'energy' || effect === 'loss') {
    const amount = effect === 'energy' ? 1 : -Math.min(1, d.energy);
    d.energy += amount;
    if (amount) d.events.push({ type: 'energy', amount });
  } else if (effect === 'armor' || effect === 'shield') {
    const target = effect === 'armor' ? 'player' : 'enemy';
    const amount = effect === 'armor' ? 3 : 4;
    d[target].block += amount;
    d.events.push({ type: 'block', target, amount });
  } else {
    const status = effect === 'wound' ? 'bleed' : effect === 'rage' ? 'strength' : 'weak';
    const amount = effect === 'wound' ? 2 : 1;
    addStatus(d.enemy.statuses, status, amount);
    d.events.push({ type: 'status', target: 'enemy', status, amount });
  }
}

export function affinityPreview(ids: readonly string[] | undefined, card: CardDef) {
  const benefits: string[] = [];
  const penalties: string[] = [];
  for (const id of ids ?? []) {
    const a = affinityOf(id);
    if (!a) continue;
    const sign = polarity(id, card);
    if (sign > 0) benefits.push(effects[a.gain]);
    if (sign < 0) penalties.push(effects[a.cost]);
  }
  const mark = (benefits.length ? '+' : '') + (penalties.length ? '−' : '');
  return { mark, text: [...benefits, ...penalties].join(' · ') };
}
