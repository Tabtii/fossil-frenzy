import { deriveSeed } from './rng';
import type { CombatState, MapNode } from './types';
import { drawCards, CARDS_PER_TURN } from './combat/draft';
import { addStatus } from './combat/damage';

const common = ['ferns', 'tide', 'mist', 'hunt', 'ridge'] as const;
const hazards = ['ash','freeze','oxygen'] as const;
export const TERRAINS = [...common, ...hazards] as const;
export const hazard = (t?: Terrain) => hazards.some(h => h === t);
export type Terrain = typeof TERRAINS[number];
export const COVER = 5;
export const RIDGE_BLOCK = 4;
const BOSS_TERRAINS: readonly Terrain[] = ['hunt', 'tide', 'ferns', 'ridge'];

// A rotating offset gives sibling fights distinct rules without consuming
// the run RNG (map layout, draws and rewards remain on their own streams).
export function terrainFor(seed: number, act: number, node: MapNode): Terrain | undefined {
  if (node.type === 'boss') return BOSS_TERRAINS[act];
  if (node.type !== 'fight' && node.type !== 'elite') return undefined;
  const offset = deriveSeed(seed, 0x57494c44 + act) % TERRAINS.length;
  if (node.floor > 0 && (offset + node.floor + node.lane) % 3 === 0) {
    return hazards[(Math.floor(offset/3) + node.floor) % hazards.length];
  }
  return common[(offset + 2 * node.floor + node.lane) % common.length];
}

function grantBlock(d: CombatState, amount: number) {
  d.enemy.block += amount;
  d.events.push({ type: 'block', target: 'enemy', amount });
}

// Only mutate a fresh action draft. Boss rules start at a turn boundary
// so crossing half HP never changes an intent already shown to the player.
export function openTurn(d: CombatState) {
  if (d.pendingTerrain && d.enemy.hp * 2 <= d.enemy.maxHp) {
    d.terrain = d.pendingTerrain;
    delete d.pendingTerrain;
  }
  if (d.terrain === 'freeze') grantBlock(d, 4);
  if (d.terrain === 'oxygen' && d.turn > 1) {
    for (const target of ['player','enemy'] as const) {
      addStatus(d[target].statuses, 'strength', 1);
      d.events.push({ type: 'status', target, status:'strength', amount:1 });
    }
  }
  if (d.terrain === 'ferns') grantBlock(d, COVER);
  if (d.terrain === 'tide') d.energy = d.maxEnergy = d.turn % 2 ? 2 : 4;
  const handSize = d.terrain === 'mist' ? 4 : CARDS_PER_TURN;
  drawCards(d, handSize - (d.relics?.includes('fossil') ? 1 : 0));
}

export function afterCard(d: CombatState, type: 'attack' | 'defense' | 'support') {
  if (d.enemy.hp <= 0) return;
  if (d.terrain === 'ridge' && type === 'attack' && d.attacksPlayedThisTurn === 1) grantBlock(d, RIDGE_BLOCK);
  if (d.cardsPlayedThisTurn !== 1) return;
  if (d.terrain === 'mist' && type !== 'attack') drawCards(d, 2);
}

export function closeRound(d: CombatState) {
  if (d.terrain === 'hunt' && d.attacksPlayedThisTurn >= 2) {
    addStatus(d.enemy.statuses, 'strength', 1);
    d.events.push({ type: 'status', target: 'enemy', status: 'strength', amount: 1 });
  }
}
