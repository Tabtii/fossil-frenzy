import { affinities, affinityOf, polarity, triggerAffinity } from './affinity';
import { addStatus } from './combat/damage';
import { drawCards } from './combat/draft';
import { deriveSeed, shuffle } from './rng';
import type { CardDef, CombatState, ContentDB, EnemyTier, RunState } from './types';

export const DECKS = {
  classic: { name: 'Klassisch', art: 'eoraptor', hint: 'Fünf schnelle Angriffe, vier Schilde und ein schwerer Biss.', cards: [] },
  invertebrate: { name: 'Ammoniten', art: 'dactylioceras', hint: 'Schalenwehr kontert Angriffe. Spiele Rückstoß spät im Zug für bis zu 6 Extraschaden.',
    cards: ['coil-jet','coil-jet','coil-jet','coil-jet','coil-jet','shell-hide','shell-hide','shell-hide','shell-hide','shell-hide'] },
  carnivore: { name: 'Fleischfresser', art: 'tyrannosaurus', hint: 'Öffne mit Reißklaue. Blutende Gegner geben dir stärkere Folgeangriffe und mehr Block.',
    cards: ['hunt-cut','hunt-cut','hunt-cut','hunt-cut','hunt-cut','hunt-stalk','hunt-stalk','hunt-stalk','hunt-stalk','hunt-stalk'] },
  herbivore: { name: 'Pflanzenfresser', art: 'triceratops', hint: 'Baue zuerst 5 Block auf. Dann trifft dein Ansturm doppelt.',
    cards: ['herd-rush','herd-rush','herd-rush','herd-rush','herd-rush','herd-stand','herd-stand','herd-stand','herd-stand','herd-stand'] },
  plant: { name: 'Pflanzen', art: 'equisetites', hint: 'Schütze dich mit Borke und nutze Block für stärkere Angriffe.',
    cards: ['reed-cut','reed-cut','reed-cut','reed-cut','seed','bark','bark','bark','bark','equisetites'] },
  mammal: { name: 'Säugetiere', art: 'mammuthus', hint: 'Eiszeit. Baue eine Herde auf und nutze den Herdenkreis.',
    cards: ['hoof','hoof','hoof','hoof','hoof','hide','hide','hide','hide','coelodonta'] },
  sea: { name: 'Meerestiere', art: 'liopleurodon', hint: 'Löse Blutungen aus und nutze sie für weitere Angriffe.',
    cards: ['fin','fin','fin','fin','nothosaurus','tuck','tuck','tuck','tide-wall','tanystropheus'] },
  flyer: { name: 'Flieger', art: 'pteranodon', hint: 'Durchdringe Block und plane deinen ersten Angriff.',
    cards: ['wing','wing','wing','wing','gust','glide','glide','glide','glide','dimorphodon'] },
} as const;
export type DeckId = keyof typeof DECKS;
export const deckIds = Object.keys(DECKS) as DeckId[];

// Neutral is a draft category. Keep biological tags for combat and relics.
export function isNeutral(card: CardDef): boolean {
  if (card.specialist) return false;
  return card.tags.includes('pack') || !card.tags.some(t =>
    t === 'plant' || t === 'marine' || t === 'flyer' || t === 'mammal');
}

export function fitsDeck(card: CardDef, id?: DeckId): boolean {
  if (!id || id === 'classic') return true;
  if (id === 'carnivore' || id === 'herbivore' || id === 'invertebrate') return card.specialist === id;
  return card.tags.includes(id === 'sea' ? 'marine' : id) && (id !== 'mammal' || card.era === 'eiszeit');
}

export function setDeck(db: ContentDB, run: RunState, id: DeckId, impact = !!run.impact, extinction = !!run.extinction): RunState {
  if (run.screen.type !== 'map' || run.wave || run.act !== 0 || run.currentNodeId !== null || run.visited.length ||
      !deckIds.includes(id) || run.deck.length !== db.starterDeck.length) return run;
  const ids = id === 'classic' ? db.starterDeck : DECKS[id].cards;
  if (ids.length !== run.deck.length) return run;
  if (ids.some(card => !db.cards[card])) return run;
  return { ...run, deckId: id, impact, extinction: impact && extinction, deck: run.deck.map((card, i) => ({ ...card, defId: ids[i]! })) };
}

export const RELICS = {
  coral: affinities.coral.entry,
  wave: affinities.wave.entry,
  ink: affinities.ink.entry,
  nacre: affinities.nacre.entry,
  leaf: affinities.leaf.entry,
  kernel: affinities.kernel.entry,
  maw: affinities.maw.entry,
  crystal: affinities.crystal.entry,
  quill: affinities.quill.entry,
  pinion: affinities.pinion.entry,
  tusk: affinities.tusk.entry,
  saber: affinities.saber.entry,
  cinder: ['Aschenkralle', 'Der erste Angriff in jedem geraden Zug verursacht 2 Blutung.', 'boss'],
  jadehorn: ['Horn aus Jade', 'Spiele als zweite Karte eine Verteidigung für 3 zusätzlichen Block.', 'elite'],
  track: ['Fährtenstein', 'Spiele als dritte Karte einen Angriff, um 1 Karte zu ziehen.', 'elite'],
  moon: ['Mondopal', 'Beginne jeden ungeraden Zug mit 3 Block.', 'boss'],
  ruby: affinities.ruby.entry, ribs: affinities.ribs.entry,
  obsidian: affinities.obsidian.entry, jade: affinities.jade.entry,
  crown: affinities.crown.entry, kelp: affinities.kelp.entry, talon: affinities.talon.entry,
  pollen: affinities.pollen.entry, wing: affinities.wing.entry, glacier: affinities.glacier.entry,
  thorn: affinities.thorn.entry, howl: affinities.howl.entry, current: affinities.current.entry, sky: affinities.sky.entry,
  shell: ['Panzerplatte', 'Starte jeden Kampf mit 5 Block.', 'elite'],
  claw: ['Sichelkralle', 'Der erste Angriff im Kampf verursacht zusätzlich 2 Blutung.', 'elite'],
  shale: ['Schieferfächer', 'Ziehe im ersten Zug 2 zusätzliche Karten.', 'elite'],
  sap: ['Bernsteinharz', 'Spiele zuerst eine Verteidigung für 2 zusätzlichen Block.', 'elite'],
  tooth: ['Doppelzahn', 'Die zweite Angriffskarte jedes Zuges gibt 2 Block.', 'elite'],
  fern: ['Farnabdruck', 'Beginne einen Zug mit Unterstützung, um 1 Karte zu ziehen.', 'elite'],
  pearl: ['Flussperle', 'Jeder dritte Zug beginnt mit 1 zusätzlicher Energie.', 'elite'],
  horn: ['Hornsplitter', 'In Zug 2 erhält der Gegner 1 Verwundbarkeit.', 'elite'],
  flint: ['Feuerstein', 'In Zug 2 erhältst du 1 zusätzliche Energie.', 'elite'],
  reed: ['Expeditionskompass', 'Die vierte Karte jedes Zuges zieht 1 Karte nach.', 'elite'],
  egg: ['Steinei', 'In Zug 3 erhältst du 6 Block.', 'elite'],
  fang: ['Haiwirbel', 'In Zug 2 erleidet der Gegner 2 Blutung.', 'elite'],
  agate: ['Achatkern', 'Erhalte in Zug 2 zusätzlich 3 Block.', 'elite'],
  crest: ['Federkamm', 'Ziehe in Zug 3 zwei zusätzliche Karten.', 'elite'],
  salt: ['Salzkruste', 'Starte mit 10 Block. In Zug 2 hast du 1 Energie weniger.', 'elite'],
  spark: ['Glutkeil', 'Starte mit 1 Energie mehr. Der Gegner startet mit 6 Block.', 'elite'],
  scent: ['Blutköder', 'Der Gegner startet mit 4 Blutung und 1 Stärke.', 'elite'],
  mist: ['Nebelglas', 'Ziehe zu Beginn 3 Karten mehr. Im ersten Zug bist du geschwächt.', 'elite'],
  ridge: ['Basaltgrat', 'Beginne deinen Zug mit Verteidigung für 3 zusätzlichen Block.', 'boss'],
  scale: ['Drachenschuppe', 'Erhalte in jedem dritten Zug 7 Block.', 'boss'],
  fire: ['Feuerherz', 'Starte mit 2 Stärke. Der Gegner startet mit 2 Stärke.', 'boss'],
  fossil: ['Steinauge', 'Erhalte jeden Zug 1 Energie mehr. Ziehe pro Zug 1 Karte weniger.', 'boss'],
  amber: ['Bernsteinfluch', 'Starte mit 2 Energie mehr. Beim ersten Gegnerzug bist du verwundbar.', 'boss'],
  sunken: ['Flutidol', 'Erhalte in geraden Zügen 2 Energie mehr, in ungeraden 1 weniger.', 'boss'],
  sun: ['Sonnenstein', 'Beginne jeden Kampf mit 1 zusätzlicher Energie.', 'boss'],
  heart: ['Mammutherz', 'Starte die Züge 2 und 3 mit je 4 Block.', 'boss'],
  jaw: ['Urzahn', 'Ab Zug 3 hast du für diesen Kampf 1 Stärke mehr.', 'boss'],
  eye: ['Ammonitenauge', 'Ziehe in jedem geraden Zug 1 Karte mehr.', 'boss'],
  plume: ['Urzeitfeder', 'Die dritte Karte jedes Zuges gibt 3 Block.', 'boss'],
  ember: ['Lavakern', 'Die dritte Angriffskarte jedes Zuges verursacht 2 Blutung.', 'boss'],
} as const;
export type Relic = keyof typeof RELICS;
export const relicIds = Object.keys(RELICS) as Relic[];
const risky: readonly Relic[] = ['salt','spark','scent','mist','fire','fossil','amber','sunken'];
export const isRisk = (id: Relic) => risky.includes(id) || !!affinityOf(id);
export function isRelic(id: unknown): id is Relic {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(RELICS, id);
}
export function validRelics(ids: unknown): ids is Relic[] {
  return Array.isArray(ids) && ids.every(isRelic) && new Set(ids).size === ids.length;
}

export function drops(run: RunState, tier: EnemyTier, db?: ContentDB): Relic[] {
  if (tier === 'normal') return [];
  const pool = relicIds.filter(id => RELICS[id][2] === tier && !run.relics?.includes(id));
  const ordered = shuffle(deriveSeed(run.rngState, 0x52454c), pool).value;
  const safe = ordered.filter(id => !isRisk(id)).slice(0, tier === 'boss' ? 2 : 1);
  // Endless play can exhaust the safe pool. Never auto-equip a risk relic.
  if (!safe.length) return [];
  const typed = db && ordered.find(id => affinityOf(id) && run.deck.some(c => {
    const card = db.cards[c.defId];
    return card && polarity(id, card) === 1;
  }));
  const general = ordered.find(id => risky.includes(id));
  const risk = typed && (!general || deriveSeed(run.rngState, 0x45564f) % 2 === 0) ? typed : general;
  // First option stays safe for skips, legacy clients and automatic play.
  return risk ? [...safe, risk] : safe;
}

function block(d: CombatState, amount: number) {
  d.player.block += amount;
  d.events.push({ type: 'block', target: 'player', amount });
}
function bleed(d: CombatState) {
  addStatus(d.enemy.statuses, 'bleed', 2);
  d.events.push({ type: 'status', target: 'enemy', status: 'bleed', amount: 2 });
}
export function relicEnergy(turn: number, r: readonly Relic[] = []) {
  let bonus = r.includes('fossil') ? 1 : 0;
  if (turn === 1 && r.includes('spark')) bonus++;
  if (turn === 1 && r.includes('amber')) bonus += 2;
  if (turn === 2 && r.includes('salt')) bonus--;
  if (r.includes('sunken')) bonus += turn % 2 ? -1 : 2;
  if (turn === 2 && r.includes('flint')) bonus++;
  if (turn === 1 && r.includes('sun')) bonus++;
  if (turn % 3 === 0 && r.includes('pearl')) bonus++;
  return bonus;
}

export function relicTurn(d: CombatState) {
  if (d.impact && d.turn > 1 && (d.turn - 1) % (d.extinction ? 2 : 3) === 0) {
    addStatus(d.enemy.statuses, 'strength', 1);
    d.events.push({ type: 'status', target: 'enemy', status: 'strength', amount: 1 });
  }
  const r = d.relics;
  if (!r?.length) return;
  const opening = d.turn === 1;
  const status = (target: 'enemy' | 'player', key: 'strength' | 'weak' | 'vulnerable' | 'bleed', amount: number) => {
    addStatus(d[target].statuses, key, amount);
    d.events.push({ type: 'status', target, status: key, amount });
  };
  if (d.turn % 2 === 1 && r.includes('moon')) block(d, 3);
  if (d.turn === 2 && r.includes('agate')) block(d, 3);
  if (d.turn === 3 && r.includes('crest')) drawCards(d, 2);
  if (d.turn % 3 === 0 && r.includes('scale')) block(d, 7);
  if (opening && r.includes('salt')) block(d, 10);
  if (opening && r.includes('spark')) {
    d.enemy.block += 6;
    d.events.push({ type: 'block', target: 'enemy', amount: 6 });
  }
  if (opening && r.includes('scent')) {
    status('enemy', 'bleed', 4);
    status('enemy', 'strength', 1);
  }
  if (opening && r.includes('mist')) {
    drawCards(d, 3);
    status('player', 'weak', 1);
  }
  if (opening && r.includes('fire')) {
    status('player', 'strength', 2);
    status('enemy', 'strength', 2);
  }
  if (opening && r.includes('amber')) status('player', 'vulnerable', 2);
  const bonus = relicEnergy(d.turn, r);
  if (bonus) {
    d.energy += bonus;
    d.events.push({ type: 'energy', amount: bonus });
  }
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

}

export function relicCard(d: CombatState, card: CardDef) {
  const r = d.relics;
  if (!r?.length || d.phase !== 'player') return;
  const { type } = card;
  if (r.includes('jadehorn') && type === 'defense' && d.cardsPlayedThisTurn === 2) block(d, 3);
  if (r.includes('track') && type === 'attack' && d.cardsPlayedThisTurn === 3) drawCards(d, 1);
  if (r.includes('cinder') && type === 'attack' && d.turn % 2 === 0 && d.attacksPlayedThisTurn === 1) bleed(d);
  if (d.cardsPlayedThisTurn === 1) for (const id of r) triggerAffinity(d, id, card);
  if (type === 'attack') {
    if (r.includes('claw') && !d.clawUsed) {
      d.clawUsed = true;
      bleed(d);
    }
    if (r.includes('tooth') && d.attacksPlayedThisTurn === 2) block(d, 2);
    if (r.includes('ember') && d.attacksPlayedThisTurn === 3) bleed(d);
  }
  if (r.includes('ridge') && type === 'defense' && d.cardsPlayedThisTurn === 1) block(d, 3);
  if (r.includes('sap') && type === 'defense' && d.cardsPlayedThisTurn === 1) block(d, 2);
  if (r.includes('fern') && type === 'support' && d.cardsPlayedThisTurn === 1) drawCards(d, 1);
  if (r.includes('reed') && d.cardsPlayedThisTurn === 4) drawCards(d, 1);
  if (r.includes('plume') && d.cardsPlayedThisTurn === 3) block(d, 3);
}
