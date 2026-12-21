import { DECKS, type DeckId } from '../expedition';
import { deriveSeed } from '../rng';
import type { ContentDB, MapNode } from '../types';

const routes = {
  invertebrate: ['ink-cloud','ram-shell','sun-drift','kelp-veil'],
  carnivore: ['hunt-leap','hunt-cry','hunt-fish','hunt-bite'],
  herbivore: ['herd-tail','herd-sun','herd-wall','herd-horn'],
  plant: ['thorn-wall','seed','root-net','equisetites'],
  mammal: ['ice-hunt','megaloceros','ovibos','glyptodon'],
  sea: ['stenopterygius','plesiosaurus','placodus','tide-wall'],
  flyer: ['archaeopteryx','pteranodon','wind','bank'],
} as const;

const TRAIL_CARDS = ['coelophysis', 'equisetites', 'nothosaurus', 'plateosaurus'] as const;

// Replacing like for like keeps the deck at ten, with the same attack ratio.
export function trailCard(db: ContentDB, seed: number, act: number, node: MapNode, deckId: DeckId = 'classic') {
  if (act !== 0 || node.floor !== 0 || node.type !== 'fight') return null;
  const start = deriveSeed(seed, 0x54524149) % TRAIL_CARDS.length;
  const pool = deckId === 'classic' ? TRAIL_CARDS : routes[deckId];
  const id = pool[(start + node.lane) % pool.length];
  const card = id ? db.cards[id] : undefined;
  if (!card) return null;
  const source = deckId === 'classic' ? db.starterDeck : DECKS[deckId].cards;
  const original = db.cards[source[card.type === 'attack' ? 0 : 5]!];
  return original ? { card, original } : null;
}
