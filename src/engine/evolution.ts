import type { CardDef, CardEffect, CardInstance, CombatState, ContentDB, Evolution } from './types';

const hit = (amount: number, hits = 1): CardEffect => ({ type: 'damage', amount, hits });
const guard = (amount: number): CardEffect => ({ type: 'block', amount });
const draw = (amount = 1): CardEffect => ({ type: 'draw', amount });
const status = (status: 'bleed' | 'weak' | 'vulnerable', amount: number): CardEffect =>
  ({ type: 'status', status, amount, target: 'enemy' });
const riposte = (amount: number): CardEffect => ({ type: 'riposte', amount });
const bleeding = (...then: CardEffect[]): CardEffect =>
  ({ type: 'conditional', condition: { kind: 'enemyHasStatus', status: 'bleed' }, then });
const first = (...then: CardEffect[]): CardEffect =>
  ({ type: 'conditional', condition: { kind: 'firstAttackThisTurn' }, then });
const pack: CardEffect = { type: 'packDiscount' };
const covered = (amount: number, max: number): CardEffect =>
  ({ type: 'damage', amount, scaling: { per: 'playerBlock', amount: 1, max } });

type Paths = { force: string; instinct: string; alternative: CardEffect[]; primary?: CardEffect[] };
function paths(force: string, instinct: string, alternative: CardEffect[], primary?: CardEffect[]): Paths {
  return { force, instinct, alternative, primary };
}

// Force normally retains the original upgrade. Instinct rewards a different play order or synergy.
const pathsByCard: Record<string, Paths> = {
  'coil-jet': paths('Glutstrahl','Leuchtspur',[hit(5),draw()]),
  'shell-hide': paths('Stachelhaus','Perlmuttglanz',[guard(5),draw()]),
  'hunt-cut': paths('Blutklaue','Mondjagd',[hit(5),bleeding(draw()),status('bleed',1)]),
  'hunt-stalk': paths('Lauerblick','Nebelpirsch',[guard(5),bleeding(status('weak',1))]),
  'herd-rush': paths('Stampede','Flussansturm',[covered(4,9)]),
  'herd-stand': paths('Nestwache','Blattschutz',[guard(6),riposte(3)]),
  eoraptor: paths('Sprungbiss', 'Flankenjagd', [hit(5), pack]),
  proganochelys: paths('Felspanzer', 'Stachelpanzer', [guard(5), riposte(4)]),
  tanystropheus: paths('Fangstoß', 'Würgegriff', [hit(8), status('weak', 2), draw()]),
  'reed-cut': paths('Sichelhalm', 'Dornenhagel', [covered(5, 6)]),
  seed: paths('Samenhagel', 'Keimkraft', [hit(5), guard(4), draw()]),
  bark: paths('Eisenborke', 'Dornenrinde', [guard(5), riposte(4)]),
  equisetites: paths('Schilfwall', 'Sporennebel', [guard(4), status('weak', 1), draw()]),
  hoof: paths('Geweihstoß', 'Treibjagd', [hit(5), pack], [covered(5, 6)]),
  hide: paths('Winterpelz', 'Herdenwacht', [guard(5), riposte(3)], [guard(9)]),
  coelodonta: paths('Eisbrecher', 'Herdenansturm', [hit(10), guard(7)]),
  fin: paths('Flossenklinge', 'Strudel', [hit(5), bleeding(hit(4), draw())]),
  nothosaurus: paths('Sägebiss', 'Lauerjagd', [hit(4), bleeding({ type: 'energy', amount: 1 }), status('bleed', 2)]),
  tuck: paths('Tiefentauchgang', 'Luftreserve', [guard(5), draw()]),
  'tide-wall': paths('Brandungsmauer', 'Korallenriff', [guard(5), bleeding(guard(5))]),
  wing: paths('Sichelflügel', 'Sturzstoß', [{type:'damage',amount:6,pierce:true}, first(status('vulnerable', 1))]),
  gust: paths('Orkanstoß', 'Wirbelwind', [hit(5), first(draw(2))]),
  glide: paths('Segelflug', 'Federkleid', [guard(4), draw(2)]),
  dimorphodon: paths('Klippensturz', 'Wendeflug', [hit(5), first(guard(5))]),
  'pack-call': paths('Alpharuf', 'Blutjagd', [hit(6), status('bleed', 3), hit(5), draw()]),
  'root-net': paths('Urwald', 'Würgewurzeln', [guard(5), status('weak', 2)]),
  coelophysis: paths('Hetzlauf', 'Schilfsprung', [hit(5), first(pack, draw())]),
  'ice-hunt': paths('Eishetze', 'Blutfährte', [hit(5), bleeding(status('bleed', 2), draw())]),
  velociraptor: paths('Sichelklaue', 'Zangenangriff', [hit(3, 2), pack]),
  'crocuta-spelaea': paths('Leitruf', 'Knochenbiss', [hit(5), status('bleed', 2)]),
};

export const hasEvolution = (id: string) => Object.prototype.hasOwnProperty.call(pathsByCard, id);
export function validEvolution(id: string, branch: unknown): branch is Evolution {
  return (branch === 'force' || branch === 'instinct') && hasEvolution(id);
}

export function evolve(def: CardDef, branch: Evolution): CardDef {
  const paths = pathsByCard[def.id];
  if (!paths || !hasEvolution(def.id)) return def;
  const effects = branch === 'instinct' ? paths.alternative : paths.primary;
  return { ...def, name: paths[branch], scene: def.id + '-' + branch,
    upgrade: effects ? { ...def.upgrade, effects } : def.upgrade };
}

export function instanceDef(db: ContentDB, card: CardInstance, turn?: CombatState): CardDef | undefined {
  const base = db.cards[card.defId];
  if (!base) return undefined;
  const def = card.upgraded && card.evolution ? evolve(base, card.evolution) : base;
  const amount = turn?.packDiscount;
  if (!amount || !def.tags.includes('pack')) return def;
  const discount = (cost: number) => Math.max(0, cost - amount);
  return { ...def, cost: discount(def.cost), upgrade: { ...def.upgrade, cost: discount(def.upgrade.cost ?? def.cost) } };
}
