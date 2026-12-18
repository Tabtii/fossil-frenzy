import { relicEnergy } from '@/engine/expedition';
import { COVER, RIDGE_BLOCK, type Terrain } from '@/engine/terrain';
import type { CombatState } from '@/engine/types';

export const regions: Record<Terrain, { name: string; rule: string }> = {
  ash: {name:'Vulkan',rule:'Nach dem Gegnerzug verlieren beide Seiten 2 LP durch Asche. Block schützt nicht. Bei gleichzeitigem K. o. gewinnst du.'},
  freeze: {name:'Frost',rule:'Du behältst bis zu 6 Block bis zur nächsten Runde. Der Gegner erhält zu Beginn jeder Runde 4 Block.'},
  oxygen: {name:'O₂-Hoch',rule:'Ab Runde 2 erhalten beide Seiten zu Beginn jeder Runde 1 zusätzliche Stärke.'},
  ferns: {
    name: 'Dickicht',
    rule: `Der Gegner erhält jeden Zug ${COVER} zusätzlichen Block. Spiele zuerst eine Verteidigung, um diesen Bonus sofort zu entfernen.`,
  },
  tide: {
    name: 'Gezeiten',
    rule: 'In ungeraden Zügen hast du 2 Energie, in geraden 4. Nutze die Flut für teure Kombinationen.',
  },
  mist: {
    name: 'Nebel',
    rule: 'Du ziehst nur 4 Karten. Beginne mit Verteidigung oder Unterstützung, um 2 weitere Karten zu ziehen.',
  },
  hunt: {
    name: 'Blutspur',
    rule: 'Spielst du mindestens zwei Angriffskarten in einem Zug, erhält der Gegner ab dem nächsten Zug dauerhaft 1 Stärke dazu. Mehrfachtreffer zählen als eine Karte.',
  },
  ridge: {
    name: 'Geröll',
    rule: `Nach deiner ersten Angriffskarte pro Zug erhält der Gegner ${RIDGE_BLOCK} Block. Mehrfachtreffer landen vor dem Block.`,
  },
};

export function terrainHint(c: CombatState): string {
  if (c.pendingTerrain) return c.enemy.hp * 2 <= c.enemy.maxHp ? 'Phase 2 ab nächstem Zug' : 'Phase 2 ab 50 % LP';
  switch (c.terrain) {
    case 'ash': return 'Nach dem Gegnerzug −2 LP für beide';
    case 'freeze': return 'Bis 6 Block behalten · Gegner +4 Block';
    case 'oxygen': return 'Nächste Runde +1 Stärke für beide';
    case 'ferns': return c.cardsPlayedThisTurn === 0 ? `Verteidigung zuerst entfernt ${COVER} Block` : 'Nächster Zug wieder mit Deckung';
    case 'tide': return `Nächster Zug mit ${(c.turn % 2 ? 4 : 2) + relicEnergy(c.turn + 1, c.relics)} Energie`;
    case 'mist': return c.cardsPlayedThisTurn === 0 ? 'Ohne Angriff starten → +2 Karten' : 'Nebel · Weniger Startkarten';
    case 'hunt': return c.attacksPlayedThisTurn >= 2 ? 'Nächster Zug: Gegner +1 Stärke'
      : c.attacksPlayedThisTurn === 1 ? 'Weiterer Angriff stärkt den Gegner' : 'Ab 2 Angriffen wird der Gegner stärker';
    case 'ridge': return c.attacksPlayedThisTurn === 0 ? `Nach dem ersten Angriff +${RIDGE_BLOCK} Gegnerblock` : 'Geröll für diesen Zug ausgelöst';
    default: return '';
  }
}
