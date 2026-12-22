import type { DeckId } from './expedition';
import type { MetaState } from './types';

export const modes = [
  { title: 'Normal', hint: 'Keine zusätzliche Stärke für Gegner.', key: 'deckWins' },
  { title: 'Einschlag', hint: 'Gegner erhalten in Zug 4, 7, 10 … je 1 Stärke.', key: 'impactWins' },
  { title: 'Aussterben', hint: 'Gegner erhalten in Zug 3, 5, 7 … je 1 Stärke.', key: 'extinctionWins' },
] as const;
const titles: Record<DeckId, string> = {
  classic: 'Pionier der Urzeit', plant: 'Hüter des Urwalds', mammal: 'Stimme der Steppe',
  sea: 'Herr der Gezeiten', flyer: 'König der Lüfte', carnivore: 'Spitzenjäger',
  herbivore: 'Schild der Herde', invertebrate: 'Meister der Spirale',
};

export function mastery(meta: MetaState, id: DeckId) {
  const count = modes.filter(mode => meta[mode.key]?.includes(id)).length;
  return { count, title: count === modes.length ? titles[id] : undefined };
}
