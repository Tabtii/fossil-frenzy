import { deriveSeed } from '../rng';
import type { ContentDB, MapNode } from '../types';

const TRAIL_CARDS = ['coelophysis', 'equisetites', 'nothosaurus', 'plateosaurus'] as const;

// Replacing like for like keeps the deck at ten, with the same attack ratio.
export function trailCard(db: ContentDB, seed: number, act: number, node: MapNode) {
  if (act !== 0 || node.floor !== 0 || node.type !== 'fight') return null;
  const start = deriveSeed(seed, 0x54524149) % TRAIL_CARDS.length;
  const id = TRAIL_CARDS[(start + node.lane) % TRAIL_CARDS.length];
  const card = id ? db.cards[id] : undefined;
  if (!card) return null;
  const original = db.cards[card.type === 'attack' ? 'eoraptor' : 'proganochelys'];
  return original ? { card, original } : null;
}
