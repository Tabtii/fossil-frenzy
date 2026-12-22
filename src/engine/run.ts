import { meetsTrial, payout, stake, trialFor } from './trials';
import { canContinue, departureHp, routeSeed, scaleWaveCombat, waveAct, type Path } from './endgame';
import { callCompanion, maxBond } from './companions';
import { validEvolution } from './evolution';
import { drops, isNeutral, type Relic } from './expedition';
import { disasterFor } from './disasters';
import { fuse } from './fusion';
import { canPlay, endTurn, playCard, startCombat } from './combat';
import { trailCard } from './run/trail';
import { addCard } from './sites';
import { hazard, terrainFor } from './terrain';
import { deriveSeed, nextFloat, shuffle } from './rng';
import { BOSS_FLOOR, BOSS_LANE, eraForAct, generateActMap } from './run/map';
import { MAX_HP_GAIN, REWARD_CHOICES, rewardPool, rollCardChoices } from './run/rewards';
import type {
  CardInstance,
  CombatState,
  ContentDB,
  EnemyTier,
  MapNode,
  RestChoice,
  RunScreen,
  RunState,
  RunStats,
} from './types';

// Expedition / run progression. Every function is pure: it never mutates its
// input and returns the input unchanged for invalid actions.

export const ACT_COUNT = 4;
export const STARTING_HP = 60;
/** Rest site heals this percentage of max HP (rounded up). */
export const REST_HEAL_PERCENT = 30;
/** Starting a new act heals this percentage of the missing HP (rounded up). */
export const ACT_HEAL_PERCENT = 50;

export {
  BOSS_FLOOR,
  BOSS_LANE,
  FLOORS_PER_ACT,
  MAP_LANES,
  MIN_ELITE_REST_FLOOR,
  eraForAct,
  generateActMap,
} from './run/map';
export { MAX_HP_GAIN, RARITY_ODDS, REWARD_CHOICES, rollCardChoices } from './run/rewards';

// Salts for deriveSeed; arbitrary but fixed so saved runs stay reproducible.
const RUN_SALT = 0x52554e; // "RUN"
const MAP_SALT = 0x4d4150; // "MAP"
const COMBAT_SALT = 0x434f4d; // "COM"

const ZERO_STATS: RunStats = {
  enemiesDefeated: 0,
  elitesDefeated: 0,
  bossesDefeated: 0,
  cardsPlayed: 0,
  damageDealt: 0,
  floorsCleared: 0,
};

/** Map seed of an act: depends only on the run seed, not on the player's choices. */
export function mapSeed(seed: number, act: number): number {
  return deriveSeed(seed, MAP_SALT + act);
}

export function getNode(run: RunState, nodeId: string | null): MapNode | undefined {
  if (nodeId === null) return undefined;
  return run.map.find((node) => node.id === nodeId);
}

/** The node the player stands on (or is resolving), if any. */
export function currentNode(run: RunState): MapNode | undefined {
  return getNode(run, run.currentNodeId);
}

function tierOfNode(node: MapNode | undefined): EnemyTier {
  if (node?.type === 'boss') return 'boss';
  if (node?.type === 'elite') return 'elite';
  return 'normal';
}

/**
 * Enemy HP removed by one action: replays the action's events against the
 * enemy's HP before the action, so overkill is not counted and `execute`
 * counts the HP it removed. Bleed and confused self-hits count as well.
 */
function damageToEnemy(before: CombatState, after: CombatState): number {
  let hp = Math.max(0, before.enemy.hp);
  let total = 0;
  for (const event of after.events) {
    if (event.type === 'damage' && event.target === 'enemy') {
      const dealt = Math.min(hp, Math.max(0, event.amount));
      total += dealt;
      hp -= dealt;
    } else if (event.type === 'heal' && event.target === 'enemy') {
      hp = Math.min(before.enemy.maxHp, hp + Math.max(0, event.amount));
    } else if (event.type === 'execute') {
      total += hp;
      hp = 0;
    }
  }
  return total;
}

export function createRun(db: ContentDB, seed: number): RunState {
  const runSeed = seed >>> 0;
  const deck: CardInstance[] = db.starterDeck.map((defId, index) => ({
    uid: `c${index}`,
    defId,
    upgraded: false,
  }));
  return {
    amber: 12,
    seed: runSeed,
    rngState: deriveSeed(runSeed, RUN_SALT),
    act: 0,
    map: generateActMap(db, 0, mapSeed(runSeed, 0)),
    currentNodeId: null,
    visited: [],
    deck,
    hp: STARTING_HP,
    maxHp: STARTING_HP,
    nextUid: deck.length,
    screen: { type: 'map' },
    stats: { ...ZERO_STATS },
  };
}

/** Nodes the player may enter from the current position. */
export function availableNodes(run: RunState): MapNode[] {
  if (run.screen.type !== 'map') return [];
  if (run.currentNodeId === null) return run.map.filter((node) => node.floor === 0);
  const current = currentNode(run);
  if (!current) return [];
  return current.next
    .map((id) => getNode(run, id))
    .filter((node): node is MapNode => node !== undefined);
}

/** Moves onto a node and opens its screen (combat, rest, dig). */
export function enterNode(db: ContentDB, run: RunState, nodeId: string, acceptTrial = false): RunState {
  const node = availableNodes(run).find((candidate) => candidate.id === nodeId);
  if (!node) return run;
  const trial = acceptTrial ? trialFor(routeSeed(run), run.act, node) : undefined;
  if (acceptTrial && (!trial || (run.amber ?? 0) < stake)) return run;
  const moved = { ...run, bought: [], currentNodeId: node.id, visited: [...run.visited, node.id] };

  switch (node.type) {
    case 'fight':
    case 'elite':
    case 'boss': {
      if (node.enemyId === undefined || !db.enemies[node.enemyId]) return run;
      const trail = !run.wave && trailCard(db, run.seed, run.act, node, run.deckId);
      const replace = trail && run.visited.length === 0
        ? run.deck.findIndex((c) => c.defId === trail.original.id && !c.upgraded)
        : -1;
      const deck = trail && replace >= 0
        ? run.deck.map((c, i) => i === replace ? { ...c, defId: trail.card.id } : c)
        : run.deck;
      const combat = startCombat(db, {
        impact: run.impact, extinction: run.extinction,
        relics: run.relics,
        terrain: terrainFor(routeSeed(run), run.act, node),
        deck: [...deck],
        playerHp: run.hp,
        playerMaxHp: run.maxHp,
        enemyId: node.enemyId,
        seed: deriveSeed(run.rngState, COMBAT_SALT),
      });
      const disaster = disasterFor(routeSeed(run), run.act, node);
      if (disaster) combat.disaster = disaster;
      if (trial) combat.trial = trial;
      if (run.wave) scaleWaveCombat(combat, run.wave, db.enemies[node.enemyId]!);
      return {
        ...moved,
        ...(trial ? { amber: (run.amber ?? 0) - stake } : {}),
        deck,
        rngState: nextFloat(run.rngState).state,
        screen: { type: 'combat', nodeId: node.id, combat },
      };
    }
    case 'rest':
      return { ...moved, screen: { type: 'rest', nodeId: node.id } };
    case 'dig': {
      const roll = rollCardChoices(db, eraForAct(run.act), 'normal', run.rngState, REWARD_CHOICES, run.deckId);
      return {
        ...moved,
        rngState: roll.state,
        screen: { type: 'dig', nodeId: node.id, choices: roll.value },
      };
    }
    default:
      return run;
  }
}

function withCombat(
  run: RunState,
  screen: Extract<RunScreen, { type: 'combat' }>,
  combat: CombatState,
  cardsPlayed: number,
): RunState {
  return {
    ...run,
    screen: { ...screen, combat },
    stats: {
      ...run.stats,
      cardsPlayed: run.stats.cardsPlayed + cardsPlayed,
      damageDealt: run.stats.damageDealt + damageToEnemy(screen.combat, combat),
    },
  };
}

export function runCallCompanion(run: RunState): RunState {
  if (!run.companion || run.screen.type !== 'combat') return run;
  const combat = callCompanion(run.screen.combat, run.companion);
  return combat === run.screen.combat ? run : withCombat(run, run.screen, combat, 0);
}

/** Play a card in the active combat (no-op outside combat). */
export function runPlayCard(db: ContentDB, run: RunState, uid: string): RunState {
  const { screen } = run;
  if (screen.type !== 'combat') return run;
  if (!canPlay(db, screen.combat, uid).ok) return run;
  return withCombat(run, screen, playCard(db, screen.combat, uid), 1);
}

/** End the turn in the active combat (no-op outside combat). */
export function runEndTurn(db: ContentDB, run: RunState): RunState {
  const { screen } = run;
  if (screen.type !== 'combat' || screen.combat.phase !== 'player') return run;
  return withCombat(run, screen, endTurn(db, screen.combat), 0);
}

/**
 * Called once the combat phase is 'won' or 'lost': syncs HP and stats and
 * moves to the reward / defeat / victory screen.
 */
export function resolveCombat(db: ContentDB, run: RunState): RunState {
  const { screen } = run;
  if (screen.type !== 'combat') return run;
  const { combat, nodeId } = screen;
  if (combat.phase === 'player') return run;

  if (combat.phase === 'lost') {
    return { ...run, hp: 0, screen: { type: 'defeat', nodeId } };
  }

  const tier = tierOfNode(getNode(run, nodeId));
  const relicChoices = drops(run, tier, db);
  const maxHpGain = run.wave ? 0 : MAX_HP_GAIN[tier];
  const bondGained = run.companion && combat.companionUsed && run.companion.bond < maxBond;
  const trialWon = meetsTrial(combat, run.hp);
  const amberGain = ({normal:10, elite:18, boss:25})[tier] + (hazard(combat.terrain) ? 6 : 0) + (trialWon ? payout : 0);
  const hatched = run.egg?.wins === 1 ? run.egg.id : undefined;
  const maxHp = run.maxHp + maxHpGain;
  const hp = Math.max(1, Math.min(maxHp, combat.player.hp + maxHpGain));
  const enemy = db.enemies[combat.enemy.defId];
  const roll = rollCardChoices(db, eraForAct(run.act), tier, run.rngState, REWARD_CHOICES, run.deckId);

  return {
    ...run,
    rngState: roll.state,
    hp,
    maxHp,
    ...(bondGained && run.companion ? { companion: { ...run.companion, bond: run.companion.bond + 1 } } : {}),
    amber: (run.amber ?? 0) + amberGain,
    ...(run.egg ? {egg: hatched ? undefined : {...run.egg, wins: run.egg.wins - 1}} : {}),
    ...(hatched ? addCard(run, hatched) : {}),
    screen: {
      type: 'reward',
      nodeId,
      reward: {
        ...(bondGained ? { bondGained: true } : {}),
        ...(combat.trial ? { trialWon } : {}),
        amberGain,
        ...(hatched ? {hatched} : {}),
        ...(relicChoices.length ? { relicChoices } : {}),
        choices: roll.value,
        fossilsFound: enemy ? [enemy.fossilId] : [],
        maxHpGain,
      },
    },
    stats: {
      ...run.stats,
      enemiesDefeated: run.stats.enemiesDefeated + 1,
      elitesDefeated: run.stats.elitesDefeated + (tier === 'elite' ? 1 : 0),
      bossesDefeated: run.stats.bossesDefeated + (tier === 'boss' ? 1 : 0),
      floorsCleared: run.stats.floorsCleared + 1,
    },
  };
}

/** Pick a reward card (or null to skip) and return to the map / act end. */
export function chooseCardReward(db: ContentDB, run: RunState, defId: string | null, choice?: Relic): RunState {
  const { screen } = run;
  if (screen.type !== 'reward') return run;
  if (defId !== null && !screen.reward.choices.includes(defId)) return run;

  const options = screen.reward.relicChoices ?? [];
  const relic = choice ?? options[0];
  if (relic && (!options.includes(relic) || run.relics?.includes(relic))) return run;
  const relics = relic ? { relics: [...(run.relics ?? []), relic] } : {};
  const added = defId === null ? {} : addCard(run, defId);
  let next: RunScreen = { type: 'map' };
  if (getNode(run, screen.nodeId)?.type === 'boss') {
    next = run.wave || run.secret || run.act >= ACT_COUNT - 1 ? { type: 'victory' } : { type: 'actComplete', act: run.act };
  }
  return { ...run, ...added, ...relics, ...(next.type === 'victory' ? { victoryBanked: true } : {}), screen: next };
}

export function continueExpedition(db: ContentDB, run: RunState, path: Path): RunState {
  if (!canContinue(run, path)) return run;
  const hp = departureHp(run, path);
  const base = { ...run, hp, victoryBanked: true, bought: [], visited: [] };
  if (path === 'endless') {
    const wave = (run.wave ?? 0) + 1;
    const act = waveAct(wave);
    const seed = routeSeed({ seed: run.seed, wave });
    const map = generateActMap(db, act, mapSeed(seed, act)).map(n => ({
      ...n, id: 'w' + wave + '-' + n.id, next: n.next.map(id => 'w' + wave + '-' + id),
    }));
    return { ...base, wave, act, secret: undefined, map, currentNodeId: null, screen: { type: 'map' } };
  }
  if (!db.enemies[path]?.secret) return run;
  const id = 'secret-' + path;
  const node: MapNode = { id, floor: BOSS_FLOOR, lane: BOSS_LANE, type: 'boss', enemyId: path, next: [] };
  const combat = startCombat(db, {
    enemyId: path, playerHp: hp, playerMaxHp: run.maxHp, deck: [...run.deck],
    relics: run.relics, impact: run.impact, extinction: run.extinction, seed: deriveSeed(run.rngState, COMBAT_SALT),
    terrain: path === 'frostfang' ? 'freeze' : 'ash',
  });
  return { ...base, secret: path, act: path === 'frostfang' ? 3 : 2, map: [node], currentNodeId: id,
    visited: [id], rngState: nextFloat(run.rngState).state, screen: { type: 'combat', nodeId: id, combat } };
}

export const DEEP_DIG_COST = 6;

/** Trade the exposed cards for one rare and two other finds. No extra RNG
 * consumption for later encounters, even after saving and resuming. */
export function digDeeper(db: ContentDB, run: RunState): RunState {
  const { screen } = run;
  if (screen.type !== 'dig' || screen.deep || run.hp <= DEEP_DIG_COST) return run;
  const pool = rewardPool(db, run.deckId).filter(card => !screen.choices.includes(card.id));
  const order = shuffle(deriveSeed(run.rngState, 0x444947), pool);
  const era = eraForAct(run.act);
  const special = run.deckId && run.deckId !== 'classic';
  const theme = special ? order.value.filter(c => !isNeutral(c)) : order.value;
  const rare = theme.find(card => card.rarity === 'rare' && card.era === era)
    ?? theme.find(card => card.rarity === 'rare');
  if (!rare) return run;
  const neutral = order.value.find(c => isNeutral(c) && c.rarity !== 'rare');
  const others = theme.filter(card => card !== neutral && card.rarity !== 'rare');
  const picks = [
    ...others.filter(card => card.era === era),
    ...others.filter(card => card.era !== era),
  ].slice(0, REWARD_CHOICES - (neutral ? 2 : 1));
  if (neutral) picks.push(neutral);
  if (picks.length !== REWARD_CHOICES - 1) return run;
  const choices = shuffle(order.state, [rare, ...picks].map(card => card.id)).value;
  return { ...run, hp: run.hp - DEEP_DIG_COST, screen: { ...screen, choices, deep: true } };
}

export function chooseDig(db: ContentDB, run: RunState, defId: string | null): RunState {
  const { screen } = run;
  if (screen.type !== 'dig') return run;
  if (defId !== null && !screen.choices.includes(defId)) return run;

  const added = defId === null ? {} : addCard(run, defId);
  return {
    ...run,
    ...added,
    screen: { type: 'map' },
    stats: { ...run.stats, floorsCleared: run.stats.floorsCleared + 1 },
  };
}

export function chooseRest(db: ContentDB, run: RunState, choice: RestChoice): RunState {
  if (run.screen.type !== 'rest') return run;
  const done = {
    screen: { type: 'map' } as const,
    stats: { ...run.stats, floorsCleared: run.stats.floorsCleared + 1 },
  };

  if (choice.type === 'fusion') {
    const next = fuse(db, run, choice.result);
    return next === run ? run : { ...next, ...done };
  }
  if (choice.type === 'heal') {
    const heal = Math.ceil((run.maxHp * REST_HEAL_PERCENT) / 100);
    return { ...run, ...done, hp: Math.min(run.maxHp, run.hp + heal) };
  }
  if (choice.type === 'upgrade') {
    const target = run.deck.find((card) => card.uid === choice.uid);
    if (!target || target.upgraded) return run;
    const { evolution } = choice;
    if (evolution !== undefined && !validEvolution(target.defId, evolution)) return run;
    return {
      ...run,
      ...done,
      deck: run.deck.map((card) => (card.uid === choice.uid ? { ...card, upgraded: true, ...(evolution ? { evolution } : {}) } : card)),
    };
  }
  return run;
}

/** From 'actComplete': generate the next act's map. */
export function startNextAct(db: ContentDB, run: RunState): RunState {
  if (run.screen.type !== 'actComplete') return run;
  const act = run.act + 1;
  if (act >= ACT_COUNT) return run;
  const missing = Math.max(0, run.maxHp - run.hp);
  return {
    ...run,
    act,
    hp: Math.min(run.maxHp, run.hp + Math.ceil((missing * ACT_HEAL_PERCENT) / 100)),
    map: generateActMap(db, act, mapSeed(run.seed, act)),
    currentNodeId: null,
    screen: { type: 'map' },
  };
}

/** Fossil ids discovered by everything currently in the deck (for meta sync). */
export function deckFossils(db: ContentDB, run: RunState): string[] {
  const fossils = new Set<string>();
  for (const card of run.deck) {
    const def = db.cards[card.defId];
    if (def) fossils.add(def.fossilId);
  }
  return [...fossils];
}
