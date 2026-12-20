import { routeSeed } from './endgame';
import { affinityOf } from './affinity';
import { fitsDeck, isRisk, RELICS, relicIds, type Relic } from './expedition';
import { deriveSeed, shuffle } from './rng';
import { rewardPool } from './run/rewards';
import type { CardInstance, ContentDB, MapNode, RunState } from './types';

export const sites = {
  market: ['Bernsteinhändler', 'Händler', 'Am alten Wildpfad tauscht ein Händler Bernstein gegen seltene Funde. Jedes Angebot gilt einmal.'],
  nest: ['Brutstätte', 'Nest', 'Hüte das Ei für drei Siege und erhalte eine seltene Karte für dein Deck. Oder sammle den Bernstein am Nestrand.'],
  shrine: ['Uralter Schrein', 'Schrein', 'Ein versteinerter Schädel wacht über den Altar. Wecke ihn mit einem Blutopfer oder nimm die kleinen Splitter.'],
  cave: ['Verfluchte Höhle', 'Höhle', 'An der Felswand pulsiert ein roter Kristall. Eine scharfe Kante versperrt den Weg zum Relikt.'],
  spring: ['Heiße Quelle', 'Quelle', 'Im warmen Wasser glitzert Bernstein. Die Zeit reicht für ein Bad oder für die Suche am Grund.'],
  crater: ['Einschlagskrater', 'Krater', 'Im glühenden Gestein kannst du eine Karte verbrennen. Am kühlen Rand liegt Bernstein.'],
} as const;
export type Site = keyof typeof sites;
const finds = ['nest', 'shrine', 'cave', 'spring', 'crater'] as const;
export function siteFor(seed: number, act: number, node?: MapNode): Site | undefined {
  if (!node || node.type === 'boss') return;
  if (node.floor === 2) return 'market';
  if (node.floor !== 1 && node.floor !== 3) return;
  const offset = deriveSeed(seed, 0x514f + act);
  // Leave enough time for an egg to hatch even on an all-rest route.
  const list = act >= 2 ? ['spring','crater','shrine','cave'] as const : finds;
  return list[(offset + node.floor + node.lane) % list.length];
}

export const services = ['card','relic','remove','rest','egg','gather'] as const;
export type Service = typeof services[number];
export type Visit = { nodeId: string; service: Service; uid?: string };
export type Egg = { id: string; wins: number };
export interface Offer {
  service: Service;
  cost: number;
  hp: number;
  card?: string;
  relic?: Relic;
}
export function addCard(run: RunState, defId: string): Pick<RunState, 'deck' | 'nextUid'> {
  const card: CardInstance = { uid: `c${run.nextUid}`, defId, upgraded: false };
  return { deck: [...run.deck, card], nextUid: run.nextUid + 1 };
}

export function currentSite(run: RunState) {
  return siteFor(routeSeed(run), run.act, run.map.find(n => n.id === run.currentNodeId));
}

// All offers are rebuilt from the route, never from the combat RNG or a price supplied by the UI.
export function offers(db: ContentDB, run: RunState): Offer[] {
  const site = currentSite(run);
  if (!site || run.screen.type !== 'map') return [];
  const node = run.map.find(n => n.id === run.currentNodeId)!;
  const seed = deriveSeed(routeSeed(run), 0x261000 + run.act * 32 + node.floor * 4 + node.lane);
  const cards = rewardPool(db,run.deckId).filter(c => fitsDeck(c,run.deckId));
  const card = shuffle(seed,cards.filter(c => c.rarity === (site === 'market' ? 'uncommon' : 'rare'))).value[0]?.id;
  const relic = shuffle(deriveSeed(seed,22),relicIds.filter(r =>
    !run.relics?.includes(r) && !affinityOf(r) && isRisk(r) === (site === 'cave') &&
    (site !== 'market' || RELICS[r][2] === 'elite'))).value[0];
  const options: Offer[] = [];
  if (site === 'market') {
    if (card) options.push({service:'card',cost:16,hp:0,card});
    if (relic) options.push({service:'relic',cost:42,hp:0,relic});
    options.push({service:'remove',cost:20,hp:0});
    return options.filter(o=>!run.bought?.includes(o.service));
  }
  if (run.bought?.length) return [];
  if (site === 'shrine' && card) options.push({service:'card',cost:0,hp:-6,card});
  if (site === 'nest' && !run.egg && card) options.push({service:'egg',cost:0,hp:0,card});
  if (site === 'spring') options.push({service:'rest',cost:0,hp:12});
  if (site === 'cave' && relic) options.push({service:'relic',cost:0,hp:-5,relic});
  if (site === 'crater') options.push({service:'remove',cost:0,hp:-4});
  options.push({service:'gather',cost:-12,hp:0});
  return options;
}

export function canAfford(run: RunState, o: Offer) {
  return (run.amber ?? 0) >= o.cost && run.hp + o.hp > 0 &&
    (o.hp <= 0 || run.hp < run.maxHp) && (o.service !== 'remove' || run.deck.length > 5);
}

export function visitSite(db: ContentDB, run: RunState, choice: Visit): RunState {
  if (run.currentNodeId !== choice.nodeId) return run;
  const o = offers(db,run).find(x => x.service === choice.service);
  if (!o || !canAfford(run,o)) return run;
  let next = { ...run, amber:(run.amber ?? 0)-o.cost, hp:Math.min(run.maxHp,run.hp+o.hp),
    bought:[...(run.bought ?? []),o.service] };
  if (o.service === 'remove') {
    const deck = run.deck.filter(c=>c.uid!==choice.uid);
    if (deck.length !== run.deck.length-1 || !deck.some(c=>db.cards[c.defId]?.type==='attack')) return run;
    next = {...next,deck};
  }
  if (o.service === 'egg' && o.card) next.egg = {id:o.card,wins:3};
  if (o.service === 'card' && o.card) next = {...next,...addCard(run,o.card)};
  if (o.relic) next.relics = [...(run.relics ?? []), o.relic];
  return next;
}
