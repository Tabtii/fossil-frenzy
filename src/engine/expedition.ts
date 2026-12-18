import { addStatus } from './combat/damage';
import { drawCards } from './combat/draft';
import { deriveSeed, shuffle } from './rng';
import type { CardDef, CombatState, ContentDB, EnemyTier, RunState } from './types';

export const DECKS = {
  classic: { name: 'Klassisch', art: 'eoraptor', hint: 'Fünf schnelle Angriffe, vier Schilde und ein schwerer Biss.', cards: [] },
  plant: { name: 'Pflanzen', art: 'equisetites', hint: 'Sammle Pflanzen für stärkere Dornen und ziehe hinter deinem Schild nach.', cards: ['thorn-wall', 'root-net'] },
  mammal: { name: 'Säugetiere', art: 'mammuthus', hint: 'Eine große Herde verstärkt Angriff und Schutzkreis.', cards: ['crocuta-spelaea', 'megaloceros', 'fur-ring'] },
  pack: { name: 'Rudel', art: 'coelophysis', hint: 'Spiele günstige Karten vor dem Rudel und nutze Blutungen für Eisjagd.', cards: ['coelophysis', 'ice-hunt', 'nothosaurus'] },
  sea: { name: 'Meerestiere', art: 'liopleurodon', hint: 'Kombiniere Blutungen und Angriffe, die mit jeder Meereskarte stärker werden.', cards: ['stenopterygius', 'nothosaurus'] },
} as const;
export type DeckId = keyof typeof DECKS;
export const deckIds = Object.keys(DECKS) as DeckId[];

export function setDeck(db: ContentDB, run: RunState, id: DeckId, impact = !!run.impact): RunState {
  if (run.screen.type !== 'map' || run.act !== 0 || run.currentNodeId !== null || run.visited.length ||
      !deckIds.includes(id) || run.deck.length !== db.starterDeck.length) return run;
  const ids = [...db.starterDeck];
  const slots = id === 'plant' ? [0, 5, 6] : id === 'pack' ? [0, 1, 2] : [0, 1, 5];
  DECKS[id].cards.forEach((card, i) => { ids[slots[i]!] = card; });
  if (ids.some(card => !db.cards[card])) return run;
  return { ...run, deckId: id, impact, deck: run.deck.map((card, i) => ({ ...card, defId: ids[i]! })) };
}

export const RELICS = {
  shell: ['Panzerplatte', 'Starte jeden Kampf mit 5 Block.', 'elite'],
  claw: ['Sichelkralle', 'Der erste Angriff im Kampf verursacht zusätzlich 2 Blutung.', 'elite'],
  shale: ['Schieferfächer', 'Ziehe im ersten Zug 2 zusätzliche Karten.', 'elite'],
  sap: ['Bernsteinharz', 'Spiele zuerst eine Verteidigung für 2 zusätzlichen Block.', 'elite'],
  tooth: ['Doppelzahn', 'Die zweite Angriffskarte jedes Zuges gibt 2 Block.', 'elite'],
  fern: ['Farnabdruck', 'Beginne einen Zug mit Unterstützung, um 1 Karte zu ziehen.', 'elite'],
  pearl: ['Flussperle', 'Jeder dritte Zug beginnt mit 1 zusätzlicher Energie.', 'elite'],
  horn: ['Hornsplitter', 'In Zug 2 erhält der Gegner 1 Verwundbarkeit.', 'elite'],
  flint: ['Feuerstein', 'In Zug 2 erhältst du 1 zusätzliche Energie.', 'elite'],
  reed: ['Schilfsiegel', 'Die vierte Karte jedes Zuges zieht 1 Karte nach.', 'elite'],
  egg: ['Steinei', 'In Zug 3 erhältst du 6 Block.', 'elite'],
  fang: ['Haiwirbel', 'In Zug 2 erleidet der Gegner 2 Blutung.', 'elite'],
  sun: ['Sonnenstein', 'Beginne jeden Kampf mit 1 zusätzlicher Energie.', 'boss'],
  heart: ['Mammutherz', 'Starte die Züge 2 und 3 mit je 4 Block.', 'boss'],
  jaw: ['Urzahn', 'Ab Zug 3 hast du für diesen Kampf 1 Stärke mehr.', 'boss'],
  eye: ['Ammonitenauge', 'Ziehe in jedem geraden Zug 1 Karte mehr.', 'boss'],
  plume: ['Urzeitfeder', 'Die dritte Karte jedes Zuges gibt 3 Block.', 'boss'],
  ember: ['Lavakern', 'Die dritte Angriffskarte jedes Zuges verursacht 2 Blutung.', 'boss'],
} as const;
export type Relic = keyof typeof RELICS;
export const relicIds = Object.keys(RELICS) as Relic[];
export function isRelic(id: unknown): id is Relic {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(RELICS, id);
}
export function validRelics(ids: unknown): ids is Relic[] {
  return Array.isArray(ids) && ids.every(isRelic) && new Set(ids).size === ids.length;
}

export function drops(run: RunState, tier: EnemyTier): Relic[] {
  if (tier === 'normal') return [];
  const pool = relicIds.filter(id => RELICS[id][2] === tier && !run.relics?.includes(id));
  return shuffle(deriveSeed(run.rngState, 0x52454c), pool).value.slice(0, tier === 'boss' ? 2 : 1);
}

function block(d: CombatState, amount: number) {
  d.player.block += amount;
  d.events.push({ type: 'block', target: 'player', amount });
}
function bleed(d: CombatState) {
  addStatus(d.enemy.statuses, 'bleed', 2);
  d.events.push({ type: 'status', target: 'enemy', status: 'bleed', amount: 2 });
}
export function relicTurn(d: CombatState) {
  if (d.impact && d.turn > 1 && (d.turn - 1) % 3 === 0) {
    addStatus(d.enemy.statuses, 'strength', 1);
    d.events.push({ type: 'status', target: 'enemy', status: 'strength', amount: 1 });
  }
  const r = d.relics;
  if (!r?.length) return;
  if (d.turn === 2 && r.includes('fang')) bleed(d);
  if (d.turn === 3 && r.includes('egg')) block(d, 6);
  if (d.turn === 1 && r.includes('shell')) block(d, 5);
  if (d.turn === 1 && r.includes('shale')) drawCards(d, 2);
  if (d.turn === 2 && r.includes('horn')) {
    addStatus(d.enemy.statuses, 'vulnerable', 1);
    d.events.push({ type: 'status', target: 'enemy', status: 'vulnerable', amount: 1 });
  }
  if ((d.turn === 2 || d.turn === 3) && r.includes('heart')) block(d, 4);
  if (d.turn === 3 && r.includes('jaw')) {
    addStatus(d.player.statuses, 'strength', 1);
    d.events.push({ type: 'status', target: 'player', status: 'strength', amount: 1 });
  }
  if (d.turn % 2 === 0 && r.includes('eye')) drawCards(d, 1);
  if ((d.turn === 2 && r.includes('flint')) || (d.turn === 1 && r.includes('sun')) || (d.turn % 3 === 0 && r.includes('pearl'))) {
    d.energy++;
    d.events.push({ type: 'energy', amount: 1 });
  }
}

export function relicCard(d: CombatState, type: CardDef['type']) {
  const r = d.relics;
  if (!r?.length || d.phase !== 'player') return;
  if (type === 'attack') {
    if (r.includes('claw') && !d.clawUsed) {
      d.clawUsed = true;
      bleed(d);
    }
    if (r.includes('tooth') && d.attacksPlayedThisTurn === 2) block(d, 2);
    if (r.includes('ember') && d.attacksPlayedThisTurn === 3) bleed(d);
  }
  if (r.includes('sap') && type === 'defense' && d.cardsPlayedThisTurn === 1) block(d, 2);
  if (r.includes('fern') && type === 'support' && d.cardsPlayedThisTurn === 1) drawCards(d, 1);
  if (r.includes('reed') && d.cardsPlayedThisTurn === 4) drawCards(d, 1);
  if (r.includes('plume') && d.cardsPlayedThisTurn === 3) block(d, 3);
}
