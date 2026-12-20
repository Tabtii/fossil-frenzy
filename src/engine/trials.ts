import { deriveSeed } from './rng';
import type { CombatState, MapNode } from './types';

export const stake = 6;
export const payout = 18;
export const trials = {
  rush: ['Blitzjagd', 'Gewinne spätestens in Zug 3.'],
  guard: ['Heile Haut', 'Beende den Kampf mit höchstens 4 LP weniger als beim Start.'],
  focus: ['Ruhige Hand', 'Spiele höchstens zwei Karten pro Zug. Dein Begleiter zählt nicht mit.'],
} as const;
export type Trial = keyof typeof trials;
const ids = Object.keys(trials) as Trial[];

export function trialFor(seed: number, act: number, node: MapNode) {
  if (node.type !== 'fight') return undefined;
  return ids[(deriveSeed(seed, 0x2900 + act) + node.floor + node.lane) % ids.length];
}

export function meetsTrial(c: CombatState, hp: number) {
  switch (c.trial) {
    case 'rush': return c.turn <= 3;
    case 'guard': return c.player.hp >= hp - 4;
    case 'focus': return !c.overLimit && c.cardsPlayedThisTurn <= 2;
    default: return false;
  }
}

export function trialHint(c: CombatState, hp: number) {
  if (!c.trial) return '';
  const label = trials[c.trial][0];
  if (c.trial === 'guard') return label + ' · Ziel ≥ ' + Math.max(1, hp - 4) + ' LP';
  if (!meetsTrial(c, hp)) return label + ' · Einsatz verloren';
  return label + (c.trial === 'rush' ? ' · Zug ' + c.turn + '/3' : ' · Karten ' + c.cardsPlayedThisTurn + '/2');
}
