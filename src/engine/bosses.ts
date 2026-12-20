import type { CardType, CombatState } from './types';

const traits: Record<string, { name: string; rule: string }> = {
  frostfang: { name: 'Lautjäger', rule: 'Ab der dritten gespielten Karte im selben Zug verursacht Frostzahn 3 Schaden mehr pro Treffer. Ein Begleiterruf zählt nicht als Karte.' },
  ember: { name: 'Hitzestau', rule: 'Wenn dir am Zugende keine Energie bleibt, verursacht Glutkamm 4 Schaden mehr pro Treffer.' },
  postosuchus: { name: 'Panzerhaut', rule: 'In ungeraden Zügen startet der Boss mit 5 zusätzlichen Punkten Block. Eine Verteidigung als erste Karte bricht diesen Schutz.' },
  allosaurus: { name: 'Lauerjäger', rule: 'Jeder Treffer verursacht 3 Punkte mehr Schaden. Eine Angriffskarte in diesem Zug verhindert den Bonus.' },
  tyrannosaurus: { name: 'Blutgeruch', rule: 'Blutet eine Seite, verursacht der Boss 3 Punkte mehr Schaden pro Treffer. Beende deinen Zug mit mindestens 7 Block, um den Bonus zu verhindern.' },
  mammuthus: { name: 'Stampfwut', rule: 'Pro verlorenem Viertel seiner maximalen LP erhöht sich der Schaden des Mammuts um 1 je Treffer. Heilung kann diesen Bonus senken.' },
};
export const bossTrait = (id?: string) =>
  id && Object.prototype.hasOwnProperty.call(traits, id) ? traits[id] : undefined;

export function bossGuard(d: CombatState) {
  if (d.enemy.defId !== 'postosuchus' || d.turn % 2 !== 1) return;
  d.enemy.block += 5;
  d.events.push({ type: 'block', target: 'enemy', amount: 5 });
}

export function crackGuard(d: CombatState, type: CardType) {
  if (d.enemy.defId === 'postosuchus' && d.turn % 2 === 1 && type === 'defense' && d.cardsPlayedThisTurn === 1) {
    d.enemy.block = Math.max(0, d.enemy.block - 5);
  }
}

// Lock the displayed bonus at the end of the player turn, before bleed or a multi-hit attack.
export function bossBonus(c: CombatState) {
  switch (c.enemy.defId) {
    case 'frostfang': return c.cardsPlayedThisTurn >= 3 ? 3 : 0;
    case 'ember': return c.energy === 0 ? 4 : 0;
    case 'allosaurus': return c.attacksPlayedThisTurn === 0 ? 3 : 0;
    case 'tyrannosaurus': return (c.enemy.statuses.bleed || c.player.statuses.bleed) && c.player.block < 7 ? 3 : 0;
    case 'mammuthus': return Math.min(3, Math.floor(4 * (c.enemy.maxHp - c.enemy.hp) / c.enemy.maxHp));
    default: return 0;
  }
}
export function bossHint(c: CombatState): string {
  const bonus = bossBonus(c);
  switch (c.enemy.defId) {
    case 'frostfang': return bonus ? '+3 je Treffer · Lärm' : 'Leise bleiben · bis zu 2 Karten';
    case 'ember': return bonus ? '+4 je Treffer · Hitzestau' : '1 Energie übrig lassen';
    case 'postosuchus': return c.turn % 2 === 1 && !c.cardsPlayedThisTurn ? 'Verteidigung zuerst bricht 5 Block' : '5 Block in ungeraden Zügen';
    case 'allosaurus': return bonus ? 'Angriff spielen gegen +3 je Treffer' : 'Lauerangriff verhindert';
    case 'tyrannosaurus': return bonus ? '+3 je Treffer · 7 Block stoppen den Bonus' : 'Bei Blutung mit 7 Block absichern';
    case 'mammuthus': return `+${bonus} je Treffer · pro Viertel LP steigt die Wut`;
    default: return '';
  }
}
