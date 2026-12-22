import { addStatus } from './combat/damage';
import { drawCards } from './combat/draft';
import { deriveSeed } from './rng';
import type { CombatState, MapNode } from './types';

export const disasters = {
  quake: { name: 'Erdbeben', task: 'Mind. 2 Karten spielen', reward: '+6 Block', penalty: 'Gegner +7 Block',
    success: (c: CombatState) => c.cardsPlayedThisTurn >= 2 },
  flood: { name: 'Sturzflut', task: 'Höchstens 1 Angriff spielen', reward: '+2 Karten', penalty: 'Gegner +7 Block',
    success: (c: CombatState) => c.attacksPlayedThisTurn <= 1 },
  ashfall: { name: 'Ascheregen', task: 'Mind. 1 Energie behalten', reward: '+1 Energie', penalty: '1 Schwäche',
    success: (c: CombatState) => c.energy >= 1 },
  avalanche: { name: 'Lawine', task: 'Verteidigung oder Hilfe spielen', reward: '+1 Energie', penalty: 'Gegner +7 Block',
    success: (c: CombatState) => c.cardsPlayedThisTurn > c.attacksPlayedThisTurn },
};
export type Disaster = keyof typeof disasters;
const events = Object.keys(disasters) as Disaster[];
export function disasterRule(id: Disaster) {
  const { reward, penalty } = disasters[id];
  return `In Zug 3, 6, 9 … erfüllen. Nächster Zug · ${reward}, sonst ${penalty}.`;
}

export function disasterFor(seed: number, act: number, node: MapNode): Disaster | undefined {
  if (node.type !== 'boss' && node.type !== 'elite') return undefined;
  const roll = deriveSeed(seed, 0x3200 + act * 100 + node.floor * 4 + node.lane);
  return events[(act + roll % 2) % events.length];
}

export function disasterHint(c: CombatState) {
  if (!c.disaster) return '';
  const event = disasters[c.disaster];
  const remaining = (3 - c.turn % 3) % 3;
  if (remaining) return event.name + ' in Zug ' + (c.turn + remaining);
  return event.task + ' · ' + (event.success(c) ? '✓ ' + event.reward : event.penalty);
}

// Snapshot before the enemy acts. Apply the result after the next hand is dealt.
export function disasterOutcome(c: CombatState) {
  if (!c.disaster || c.turn % 3 !== 0) return undefined;
  return disasters[c.disaster].success(c);
}
export function resolveDisaster(c: CombatState, success?: boolean) {
  if (success === undefined || !c.disaster) return;
  if (!success && c.disaster === 'ashfall') {
    addStatus(c.player.statuses, 'weak', 1);
    c.events.push({ type: 'status', target: 'player', status: 'weak', amount: 1 });
  } else if (!success) {
    c.enemy.block += 7;
    c.events.push({ type: 'block', target: 'enemy', amount: 7 });
  } else if (c.disaster === 'quake') {
    c.player.block += 6;
    c.events.push({ type: 'block', target: 'player', amount: 6 });
  } else if (c.disaster === 'flood') {
    drawCards(c, 2);
  } else {
    c.energy++;
    c.events.push({ type: 'energy', amount: 1 });
  }
}
