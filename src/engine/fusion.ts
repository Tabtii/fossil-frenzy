import type { ContentDB, RunState } from './types';
import type { DeckId } from './expedition';

// A pair of untouched starting cards is exchanged for one rare specimen.
const recipes: Record<DeckId, [string, string, string, string]> = {
  classic: ['eoraptor', 'proganochelys', 'ambush', 'encircle'],
  plant: ['reed-cut', 'bark', 'roots', 'canopy'],
  mammal: ['hoof', 'hide', 'ice-march', 'frost'],
  sea: ['fin', 'tuck', 'breaker', 'abyss'],
  flyer: ['wing', 'glide', 'swoop', 'sunrise'],
  carnivore: ['hunt-cut', 'hunt-stalk', 'hunt-bite', 'hunt-fish'],
  herbivore: ['herd-rush', 'herd-stand', 'herd-horn', 'herd-wall'],
  invertebrate: ['coil-jet', 'shell-hide', 'spiral', 'deep-rise'],
};
export const fusionCost = 35;

export function fusionOffer(db: ContentDB, run: RunState) {
  if (run.screen.type !== 'rest' || run.fused || run.deck.length <= 5) return;
  const [a, b, left, right] = recipes[run.deckId ?? 'classic'];
  const first = run.deck.find(c => c.defId === a && !c.upgraded);
  const second = run.deck.find(c => c.defId === b && !c.upgraded);
  const results = [db.cards[left], db.cards[right]];
  if (!first || !second || !db.cards[a] || !db.cards[b] || results.some(c => c?.rarity !== 'rare')) return;
  return { first, second, results: [db.cards[left]!, db.cards[right]!] };
}

export function fuse(db: ContentDB, run: RunState, result: string): RunState {
  const offer = fusionOffer(db, run);
  if (!offer || (run.amber ?? 0) < fusionCost || !offer.results.some(c => c.id === result)) return run;
  const deck = run.deck.filter(c => c.uid !== offer.second.uid).map(c =>
    c.uid === offer.first.uid ? { uid: c.uid, defId: result, upgraded: false } : c);
  if (!deck.some(c => db.cards[c.defId]?.type === 'attack')) return run;
  return { ...run, amber: (run.amber ?? 0) - fusionCost, fused: true, deck };
}
