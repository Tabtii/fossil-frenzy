import { addStatus } from './combat/damage';
import { beginAction, checkCombatEnd, dealDamage, drawCards, HAND_LIMIT } from './combat/draft';
import type { CombatState, RunState } from './types';

export const companions = {
  kiro: { name: 'Kiro', species: 'Velociraptor', skill: 'Flankenbiss', power: [6, 8, 10],
    rule: 'Ignoriert Block. Nach einem Angriff im selben Zug +3 Schaden.' },
  taro: { name: 'Taro', species: 'Triceratops', skill: 'Schildwall', power: [5, 7, 9],
    rule: 'Hast du schon Block, erhältst du 2 Block mehr.' },
  maja: { name: 'Maja', species: 'Wollhaarmammut', skill: 'Donnertritt', power: [4, 6, 8],
    rule: 'Schwäche senkt den Angriffsschaden des Gegners in diesem Zug um 25 %.' },
  zefi: { name: 'Zefi', species: 'Pteranodon', skill: 'Aufwind', power: [2, 3, 4],
    rule: 'Nach zwei gespielten Karten im selben Zug kostenlos. Das Handlimit liegt bei 10 Karten.' },
} as const;

export type CompanionId = keyof typeof companions;
export const companionIds = Object.keys(companions) as CompanionId[];
export type Companion = { id: CompanionId; bond: number };
export const thresholds = [0, 3, 7] as const;
export const maxBond = thresholds[2];
export const stages = ['Jungtier', 'Heranwachsend', 'Ausgewachsen'] as const;
export function stage(bond: number) {
  return bond >= thresholds[2] ? 2 : bond >= thresholds[1] ? 1 : 0;
}

export function recruit(run: RunState, id?: CompanionId): RunState {
  if (run.screen.type !== 'map' || run.wave || run.act !== 0 || run.currentNodeId !== null || run.visited.length) return run;
  if (id !== undefined && !companionIds.includes(id)) return run;
  return { ...run, companion: id ? { id, bond: 0 } : undefined };
}

export function effectText(id: CompanionId, power: number) {
  if (id === 'taro') return power + ' Block';
  if (id === 'zefi') return power + ' Karten ziehen';
  return power + ' Schaden' + (id === 'maja' ? ' + 1 Schwäche' : '');
}

// Preview and execution use the same pricing, hand limits and conditional bonuses.
export function previewCall(c: CombatState, pet: Companion) {
  const { id, bond } = pet;
  const boosted = (id === 'kiro' && c.attacksPlayedThisTurn > 0) || (id === 'taro' && c.player.block > 0);
  const cost = id === 'zefi' && c.cardsPlayedThisTurn >= 2 ? 0 : 1;
  let power: number = companions[id].power[stage(bond)] + (boosted ? (id === 'kiro' ? 3 : 2) : 0);
  if (id === 'zefi') power = Math.max(0, Math.min(power, HAND_LIMIT - c.hand.length, c.drawPile.length + c.discardPile.length));
  const blocked = c.phase !== 'player' ? 'Kampf beendet' : c.companionUsed ? 'Bereits eingesetzt'
    : !power ? 'Keine Karte ziehbar' : c.energy < cost ? 'Zu wenig Energie' : null;
  return { power, cost, blocked };
}

export function callCompanion(c: CombatState, pet: Companion): CombatState {
  const { power, cost, blocked } = previewCall(c, pet);
  if (blocked) return c;
  const d = beginAction(c);
  d.companionUsed = true;
  d.energy -= cost;
  switch (pet.id) {
    case 'kiro':
      dealDamage(d, 'enemy', power, 'player', true);
      break;
    case 'taro':
      d.player.block += power;
      d.events.push({ type: 'block', target: 'player', amount: power });
      break;
    case 'maja':
      dealDamage(d, 'enemy', power, 'player', false);
      if (d.enemy.hp > 0) {
        addStatus(d.enemy.statuses, 'weak', 1);
        d.events.push({ type: 'status', target: 'enemy', status: 'weak', amount: 1 });
      }
      break;
    case 'zefi':
      drawCards(d, power);
      break;
  }
  checkCombatEnd(d);
  return d;
}
