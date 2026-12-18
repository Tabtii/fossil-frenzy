import { canPlay, endTurn, playCard, startCombat } from './combat';
import { CARDS_PER_TURN, drawCards } from './combat/draft';
import { DECKS, type DeckId } from './expedition';
import { deriveSeed, shuffle } from './rng';
import type { CardInstance, CombatState, ContentDB } from './types';

export const bosses = ['postosuchus', 'allosaurus', 'tyrannosaurus', 'mammuthus'] as const;
type Piles = Pick<CombatState, 'drawPile' | 'discardPile' | 'exhaustPile'>;
export interface Duo {
  combat: CombatState;
  partner: Piles;
  seat: 0 | 1;
  passing: boolean;
}

function teamDeck(db: ContentDB, id: DeckId, seat: number): CardInstance[] {
  const ids = id === 'classic' ? db.starterDeck : DECKS[id].cards;
  return [...ids, 'pack-call'].map((defId, i) => ({
    uid: `p${seat}-${i}`, defId, upgraded: i === 0 || i === 5,
    evolution: i === 0 ? 'force' : i === 5 ? 'instinct' : undefined,
  }));
}

// A single team turn has two hands. Only the active player's piles are in
// combat, so draw, deck scaling and reshuffles never borrow the other deck.
export function beginDuo(db: ContentDB, first: DeckId, second: DeckId, enemyId: typeof bosses[number], seed: number): Duo {
  const combat = startCombat(db, { deck: teamDeck(db, first, 0), playerHp: 68, playerMaxHp: 68, enemyId, seed });
  combat.energy = combat.maxEnergy = 2;
  const drawPile = shuffle(deriveSeed(seed, 0x44554f), teamDeck(db, second, 1)).value;
  return { combat, seat: 0, passing: false, partner: { drawPile, discardPile: [], exhaustPile: [] } };
}

export function duoPlay(db: ContentDB, state: Duo, uid: string): Duo {
  if (state.passing || !canPlay(db, state.combat, uid).ok) return state;
  return { ...state, combat: playCard(db, state.combat, uid) };
}

export function passDevice(db: ContentDB, state: Duo): Duo {
  const c = state.combat;
  if (state.passing || c.phase !== 'player') return state;
  const partner = { drawPile: c.drawPile, discardPile: [...c.discardPile, ...c.hand], exhaustPile: c.exhaustPile };
  const next: CombatState = { ...c, ...state.partner, hand: [], events: [] };
  if (state.seat === 0) {
    next.energy = 2 + Math.min(c.energy, 1);
    drawCards(next, CARDS_PER_TURN);
    return { combat: next, partner, seat: 1, passing: true };
  }
  const combat = endTurn(db, next);
  return { combat, partner, seat: 0, passing: combat.phase === 'player' };
}
