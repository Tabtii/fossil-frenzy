import { trialFor } from '@/engine/trials';
import { isSecret, routeSeed, waveAct } from '@/engine/endgame';
import { companionIds, maxBond, recruit } from '@/engine/companions';
import { validEvolution } from '@/engine/evolution';
import { disasterFor } from '@/engine/disasters';
import { deckIds, setDeck, validRelics } from '@/engine/expedition';
import { services, visitSite } from '@/engine/sites';
import { TERRAINS } from '@/engine/terrain';
import { trailCard } from '@/engine/run/trail';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StoreApi } from 'zustand';
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware';

import { CONTENT } from '@/data';
import {
  ACT_COUNT,
  chooseCardReward as engineChooseCardReward,
  digDeeper as engineDigDeeper,
  chooseDig as engineChooseDig,
  chooseRest as engineChooseRest,
  continueExpedition,
  createRun,
  currentNode,
  deckFossils,
  enterNode as engineEnterNode,
  generateActMap,
  mapSeed,
  resolveCombat as engineResolveCombat,
  runEndTurn,
  runCallCompanion,
  runPlayCard,
  startNextAct as engineStartNextAct,
} from '@/engine/run';
import type {
  CardInstance,
  CombatState,
  ContentDB,
  MapNode,
  MetaState,
  RunScreen,
  RunState,
  RunStats,
} from '@/engine/types';
import {
  discoverFossils,
  initialMeta,
  markCardsSeen,
  recordRunFinished,
  recordRunProgress,
  recordRunStarted,
  resetMeta,
  sanitizeMeta,
  updateSettings as updateMetaSettings,
} from './meta';
import type { GameStore } from './types';
import { reportSaveIssue, reportSaveRecovery, type SaveRecovery, useSaveStatus } from './saveStatus';

// App state: the current run (driven by the pure engine in src/engine/run.ts)
// plus the meta progression, persisted to AsyncStorage. Store actions never
// throw: invalid actions are no-ops and unexpected engine errors are logged.

export const STORAGE_KEY = 'fossil-frenzy/v2';
/** Bump when the persisted shape changes and extend `migratePersisted`. */
export const STORAGE_VERSION = 2;

export type PersistedGame = Pick<GameStore, 'run' | 'meta'>;

/** Time-based run seed (the engine itself never reads the clock). */
export function makeSeed(): number {
  return Date.now() >>> 0;
}

function nowIso(): string {
  return new Date().toISOString();
}

function reportError(action: string, error: unknown): void {
  console.error(`[store] action "${action}" failed:`, error);
}

/** Fossil find + "cards seen" for one card def gained during a run. */
function discoverCard(meta: MetaState, defId: string): MetaState {
  const def = CONTENT.cards[defId];
  const withFossil = def ? discoverFossils(meta, [def.fossilId], nowIso()) : meta;
  return markCardsSeen(withFossil, [defId]);
}

// ---------------------------------------------------------------------------
// Persistence: sanitising and migration
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNatural(value: unknown): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0;
}

function hasContent(registry: object, id: string): boolean {
  return Object.prototype.hasOwnProperty.call(registry, id);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

const NODE_TYPES = new Set(['fight', 'elite', 'rest', 'dig', 'boss']);
const PHASES = new Set(['player', 'won', 'lost']);
const STATUSES = new Set(['strength', 'vulnerable', 'weak', 'bleed', 'confused']);

function isCardList(value: unknown, db: ContentDB): value is CardInstance[] {
  return (
    Array.isArray(value) &&
    value.every(
      (card) =>
        isRecord(card) &&
        typeof card.uid === 'string' && card.uid.length > 0 &&
        typeof card.defId === 'string' &&
        typeof card.upgraded === 'boolean' &&
        (card.evolution === undefined || (card.upgraded && validEvolution(card.defId, card.evolution))) &&
        hasContent(db.cards, card.defId),
    ) && new Set(value.map((card) => card.uid)).size === value.length
  );
}

function isCardChoices(value: unknown, db: ContentDB): value is string[] {
  return isStringArray(value) && value.every((id) => hasContent(db.cards, id));
}

function isMap(value: unknown, db: ContentDB): value is MapNode[] {
  const valid = (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (node) =>
        isRecord(node) &&
        typeof node.id === 'string' && node.id.length > 0 &&
        isNatural(node.floor) &&
        isNatural(node.lane) &&
        typeof node.type === 'string' &&
        NODE_TYPES.has(node.type) &&
        isStringArray(node.next) &&
        (node.enemyId === undefined ||
          (typeof node.enemyId === 'string' && hasContent(db.enemies, node.enemyId))),
    )
  );
  if (!valid) return false;
  const nodes = value as MapNode[];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return byId.size === nodes.length && nodes.every((node) =>
    node.next.every((id) => byId.get(id)?.floor === node.floor + 1) &&
    (!['fight', 'elite', 'boss'].includes(node.type) || node.enemyId !== undefined),
  );
}

function isCombatant(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNatural(value.hp) &&
    isNatural(value.maxHp) && value.maxHp > 0 && value.hp <= value.maxHp &&
    isNatural(value.block) &&
    isRecord(value.statuses) &&
    Object.entries(value.statuses).every(([key, amount]) => STATUSES.has(key) && isNatural(amount))
  );
}

function isCombat(value: unknown, db: ContentDB): value is CombatState {
  if (!isRecord(value)) return false;
  for (const key of ['terrain', 'pendingTerrain'] as const) {
    const field = value[key];
    if (field !== undefined && !TERRAINS.some((item) => item === field)) return false;
  }
  if (value.extinction !== undefined && (typeof value.extinction !== 'boolean' || (value.extinction && !value.impact))) return false;
  if (value.impact !== undefined && typeof value.impact !== 'boolean') return false;
  if (value.relics !== undefined && !validRelics(value.relics)) return false;
  if (value.companionUsed !== undefined && typeof value.companionUsed !== 'boolean') return false;
  if (value.overLimit !== undefined && typeof value.overLimit !== 'boolean') return false;
  if (value.clawUsed !== undefined && typeof value.clawUsed !== 'boolean') return false;
  if (value.terrain && value.pendingTerrain) return false;
  const { enemy } = value;
  const valid = (
    isCombatant(value.player) &&
    isCombatant(enemy) &&
    isRecord(enemy) &&
    typeof enemy.defId === 'string' &&
    hasContent(db.enemies, enemy.defId) &&
    typeof enemy.nextMoveId === 'string' &&
    isStringArray(enemy.history) &&
    isCardList(value.drawPile, db) &&
    isCardList(value.hand, db) &&
    isCardList(value.discardPile, db) &&
    isCardList(value.exhaustPile, db) &&
    (value.packDiscount === undefined || isNatural(value.packDiscount)) &&
    (value.riposte === undefined || isNatural(value.riposte)) &&
    isNatural(value.energy) &&
    isNatural(value.maxEnergy) && value.maxEnergy > 0 &&
    isNatural(value.turn) && value.turn > 0 &&
    isNatural(value.cardsPlayedThisTurn) &&
    isNatural(value.attacksPlayedThisTurn) &&
    typeof value.phase === 'string' &&
    PHASES.has(value.phase) &&
    isNatural(value.rngState) && value.rngState <= 0xffffffff &&
    Array.isArray(value.events)
  );
  if (!valid) return false;
  const combat = value as unknown as CombatState;
  const def = db.enemies[combat.enemy.defId]!;
  if (!def.moves.some((move) => move.id === combat.enemy.nextMoveId)) return false;
  const cards = [...combat.hand, ...combat.drawPile, ...combat.discardPile, ...combat.exhaustPile];
  return new Set(cards.map((card) => card.uid)).size === cards.length;
}

function isScreen(value: unknown, db: ContentDB, nodeIds: Set<string>): value is RunScreen {
  if (!isRecord(value)) return false;
  const hasNode = typeof value.nodeId === 'string' && nodeIds.has(value.nodeId);
  switch (value.type) {
    case 'map':
    case 'victory':
      return true;
    case 'actComplete':
      return isNatural(value.act) && value.act < ACT_COUNT;
    case 'rest':
    case 'defeat':
      return hasNode;
    case 'combat':
      return hasNode && isCombat(value.combat, db);
    case 'dig':
      return hasNode && isCardChoices(value.choices, db) &&
        (value.deep === undefined || typeof value.deep === 'boolean');
    case 'reward': {
      const { reward } = value;
      return (
        hasNode &&
        isRecord(reward) &&
        (reward.bondGained === undefined || typeof reward.bondGained === 'boolean') &&
        (reward.trialWon === undefined || typeof reward.trialWon === 'boolean') &&
        (reward.amberGain === undefined || isNatural(reward.amberGain)) &&
        (reward.hatched === undefined || (typeof reward.hatched === 'string' && hasContent(db.cards, reward.hatched))) &&
        (reward.relicChoices === undefined || validRelics(reward.relicChoices)) &&
        isCardChoices(reward.choices, db) &&
        isStringArray(reward.fossilsFound) &&
        isNumber(reward.maxHpGain)
      );
    }
    default:
      return false;
  }
}

function sanitizeStats(raw: unknown): RunStats {
  const stats = isRecord(raw) ? raw : {};
  const read = (key: keyof RunStats): number => {
    const value = stats[key];
    return isNumber(value) && value > 0 ? Math.floor(value) : 0;
  };
  return {
    enemiesDefeated: read('enemiesDefeated'),
    elitesDefeated: read('elitesDefeated'),
    bossesDefeated: read('bossesDefeated'),
    cardsPlayed: read('cardsPlayed'),
    damageDealt: read('damageDealt'),
    floorsCleared: read('floorsCleared'),
  };
}

/**
 * Validates a run loaded from storage. Returns null when the run is broken or
 * references content that no longer exists (e.g. a removed card), so a
 * content update can never crash the app on launch.
 */
export function sanitizeRun(raw: unknown, db: ContentDB = CONTENT): RunState | null {
  if (!isRecord(raw)) return null;
  const { seed, rngState, act, hp, maxHp, nextUid, map, currentNodeId, visited, deck, screen } = raw;
  if (!isNatural(seed) || seed > 0xffffffff || !isNatural(rngState) || rngState > 0xffffffff || !isNatural(nextUid)) return null;
  if (!isNatural(act) || act >= ACT_COUNT) return null;
  if (!isNatural(hp) || !isNatural(maxHp) || maxHp <= 0 || hp > maxHp) return null;
  if (raw.relics !== undefined && !validRelics(raw.relics)) return null;
  const wave = raw.wave;
  const secret = raw.secret;
  if (wave !== undefined && (!isNatural(wave) || wave < 1 || waveAct(wave) !== act)) return null;
  if (secret !== undefined && (!isSecret(secret) || wave || act !== (secret === 'ember' ? 2 : 3))) return null;
  const pet = raw.companion;
  const petId = isRecord(pet) && companionIds.find(id => id === pet.id);
  const companion = petId && isRecord(pet) && isNatural(pet.bond) && pet.bond <= maxBond
    ? { id: petId, bond: pet.bond } : undefined;
  const deckId = raw.deckId === 'pack' ? 'classic' : deckIds.find(id => id === raw.deckId);
  if (!isMap(map, db) || !isStringArray(visited) || !isCardList(deck, db)) return null;
  if (wave && map.some(node => !node.id.startsWith('w' + wave + '-'))) return null;
  if (secret && (map.length !== 1 || map[0]?.enemyId !== secret || map[0]?.id !== currentNodeId)) return null;
  if (!secret && map.some(n => n.enemyId && db.enemies[n.enemyId]?.secret)) return null;
  const nodeIds = new Set(map.map((node) => node.id));
  // The path spans all acts, but only the current map is saved. Rebuild the
  // earlier maps for history checks only. Active positions must stay on this map.
  const historyIds = new Set(nodeIds);
  for (let previous = 0; !wave && !secret && previous < act; previous++) {
    for (const node of generateActMap(db, previous, mapSeed(seed, previous))) {
      historyIds.add(node.id);
    }
  }
  if (!visited.every((id) => historyIds.has(id))) return null;
  if (currentNodeId !== null && !(typeof currentNodeId === 'string' && nodeIds.has(currentNodeId))) {
    return null;
  }
  if (raw.extinction !== undefined && (typeof raw.extinction !== 'boolean' || (raw.extinction && raw.impact !== true))) return null;
  if (raw.fused !== undefined && typeof raw.fused !== 'boolean') return null;
  if (!isScreen(screen, db, nodeIds)) return null;
  if (screen.type === 'reward' && screen.reward.relicChoices?.some(id => raw.relics && validRelics(raw.relics) && raw.relics.includes(id))) return null;
  if (screen.type === 'combat') {
    if (!!screen.combat.extinction !== !!raw.extinction) return null;
    if (screen.combat.disaster !== undefined) {
      const node = map.find(n => n.id === screen.nodeId);
      if (!node || secret || disasterFor(routeSeed({ seed, wave }), act, node) !== screen.combat.disaster) return null;
    }
    if (screen.combat.trial !== undefined) {
      const node = map.find(n => n.id === screen.nodeId);
      if (!node || trialFor(routeSeed({ seed, wave }), act, node) !== screen.combat.trial) return null;
    }
    if ((screen.combat.relics ?? []).join() !== (raw.relics ?? []).join() || !!screen.combat.impact !== !!raw.impact) return null;
    const cards = [...screen.combat.hand, ...screen.combat.drawPile, ...screen.combat.discardPile, ...screen.combat.exhaustPile];
    const owned = new Map(deck.map((card) => [card.uid, card]));
    if (cards.length !== deck.length || cards.some((card) => {
      const original = owned.get(card.uid);
      return !original || original.defId !== card.defId || original.upgraded !== card.upgraded || original.evolution !== card.evolution;
    })) return null;
  }
  // Events only describe the last action before saving; never replay them.
  const loadedScreen: RunScreen =
    screen.type === 'combat' ? { ...screen, combat: { ...screen.combat, events: [] } } : screen;
  const newFossils = isStringArray(raw.newFossils)
    ? [...new Set(raw.newFossils.filter((id) => hasContent(db.fossils, id)))]
    : undefined;
  return {
    ...(wave ? { wave } : {}),
    ...(secret ? { secret } : {}),
    ...(wave || secret || (raw.victoryBanked === true && screen.type === 'victory') ? { victoryBanked: true } : {}),
    ...(companion ? { companion } : {}),
    ...(isNatural(raw.amber) && Number.isSafeInteger(raw.amber) ? {amber:raw.amber} : {}),
    ...(isStringArray(raw.bought) ? {bought: services.filter(k => (raw.bought as string[]).includes(k))} : {}),
    ...(isRecord(raw.egg) && typeof raw.egg.id === 'string' && hasContent(db.cards,raw.egg.id) &&
      isNatural(raw.egg.wins) && raw.egg.wins >= 1 && raw.egg.wins <= 3 ?
      {egg:{id:raw.egg.id,wins:raw.egg.wins}} : {}),
    ...(raw.fused ? { fused: true } : {}),
    ...(raw.extinction ? { extinction: true } : {}),
    ...(typeof raw.impact === 'boolean' ? { impact: raw.impact } : {}),
    ...(deckId ? { deckId } : {}),
    ...(raw.relics ? { relics: raw.relics } : {}),
    seed,
    rngState,
    act,
    map,
    currentNodeId,
    visited,
    deck,
    hp,
    maxHp,
    nextUid,
    screen: loadedScreen,
    stats: sanitizeStats(raw.stats),
    ...(newFossils !== undefined ? { newFossils } : {}),
  };
}

/** Turns anything loaded from storage into a valid persisted state. */
export function sanitizePersisted(raw: unknown, db: ContentDB = CONTENT): PersistedGame {
  if (!isRecord(raw)) return { run: null, meta: initialMeta() };
  return { run: sanitizeRun(raw.run, db), meta: sanitizeMeta(raw.meta) };
}

/**
 * Migrates a persisted state written with an older (or unknown) version.
 * Version 2 tracks first discoveries within newly started expeditions.
 * Older expeditions retain the legacy summary fallback; their valid run and
 * meta progress are sanitised and kept.
 */
export function migratePersisted(persisted: unknown, version: number): PersistedGame {
  if (version !== STORAGE_VERSION) {
    console.warn(`[store] migrating saved state from version ${version} to ${STORAGE_VERSION}`);
  }
  return sanitizePersisted(persisted);
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

/** Set when the save could not be read; blocks writes so it is never overwritten. */
let writesBlocked = false;
let latestWrite = 0;
let lastSuccessfulWrite = 0;

/** Keep the last rejected save locally before allowing any replacement writes. */
async function backupRejectedSave(name: string, raw: string, recovery: NonNullable<SaveRecovery>): Promise<void> {
  try {
    await AsyncStorage.setItem(`${name}/corrupt`, raw);
    reportSaveRecovery(recovery);
  } catch {
    writesBlocked = true;
    reportSaveIssue('read');
  }
}

/**
 * JSON storage that preserves unreadable files and rejected expeditions before
 * defaults are written. A failed read or backup blocks replacement writes for
 * this session (the next launch tries again).
 */
const safeStorage: PersistStorage<PersistedGame> = {
  getItem: async (name) => {
    let raw: string | null;
    try {
      raw = await AsyncStorage.getItem(name);
    } catch (error) {
      writesBlocked = true;
      reportSaveIssue('read');
      console.warn('[store] could not read saved state; saving is disabled for this session:', error);
      return null;
    }
    if (raw === null) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
      if (!isRecord(parsed) || !isRecord(parsed.state)) throw new Error('saved state has no valid state object');
    } catch (error) {
      console.warn('[store] saved state is corrupt; keeping a backup:', error);
      await backupRejectedSave(name, raw, 'file');
      return null;
    }
    // A valid JSON file may still contain an expedition from removed content or
    // damaged card/map data. Preserve the original and explain the discarded run.
    const saved = parsed as StorageValue<PersistedGame>;
    if (saved.state.run != null && sanitizeRun(saved.state.run) === null) await backupRejectedSave(name, raw, 'run');
    return saved;
  },
  setItem: async (name, value) => {
    if (writesBlocked) return;
    const write = ++latestWrite;
    try {
      await AsyncStorage.setItem(name, JSON.stringify(value));
      lastSuccessfulWrite = Math.max(lastSuccessfulWrite, write);
      if (write === latestWrite && useSaveStatus.getState().issue === 'write') reportSaveIssue(null);
    } catch (error) {
      if (write > lastSuccessfulWrite) reportSaveIssue('write');
      console.warn('[store] could not save the current expedition:', error);
    }
  },
  removeItem: async (name) => {
    if (writesBlocked) return;
    await AsyncStorage.removeItem(name);
  },
};

/** Test hook: re-enables writes after a simulated read failure. */
export function resetStorageGuard(): void {
  writesBlocked = false;
  reportSaveIssue(null);
  reportSaveRecovery(null);
}

/** Retry the current in-memory state, without loading an older save over it. */
export async function retrySave(): Promise<boolean> {
  if (writesBlocked || !useGameStore.getState().hydrated) return false;
  const { run, meta } = useGameStore.getState();
  await safeStorage.setItem(STORAGE_KEY, { state: { run, meta }, version: STORAGE_VERSION });
  return useSaveStatus.getState().issue === null;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

type MetaSync = (meta: MetaState, next: RunState, previous: RunState) => MetaState;

let storeApi: StoreApi<GameStore> | null = null;

export const useGameStore = create<GameStore>()(
  persist(
    (set, get, api) => {
      storeApi = api;

      /** Runs one engine step on the current run; no-op without a run or change. */
      // Actions before hydration would write defaults over the save; ignore them.
      const ready = (action: string): boolean => {
        if (get().hydrated) return true;
        console.warn(`[store] ${action} ignored: saved state not loaded yet`);
        return false;
      };

      const applyRun = (action: string, step: (run: RunState) => RunState, sync?: MetaSync): void => {
        if (!ready(action)) return;
        const { run, meta } = get();
        if (!run) return;
        let next: RunState;
        try {
          next = step(run);
        } catch (error) {
          reportError(action, error);
          return;
        }
        if (next === run) return;
        const nextMeta = sync ? sync(meta, next, run) : meta;
        if (nextMeta !== meta && next.newFossils !== undefined) {
          const discovered = Object.keys(nextMeta.fossils).filter((id) => meta.fossils[id] === undefined);
          if (discovered.length > 0) next = { ...next, newFossils: [...new Set([...next.newFossils, ...discovered])] };
        }
        set({ run: next, meta: nextMeta });
      };

      return {
        hydrated: false,
        run: null,
        meta: initialMeta(),

        newRun: (seed) => {
          if (!ready('newRun')) return;
          let run: RunState;
          try {
            run = createRun(CONTENT, seed ?? makeSeed());
          } catch (error) {
            reportError('newRun', error);
            return;
          }
          const previous = get().run;
          let meta = get().meta;
          // A finished run that was never closed still counts.
          if (previous && !previous.victoryBanked && (previous.screen.type === 'victory' || previous.screen.type === 'defeat')) {
            meta = recordRunFinished(meta, previous.screen.type === 'victory');
          }
          meta = recordRunStarted(meta);
          const fossils = deckFossils(CONTENT, run);
          run = { ...run, newFossils: fossils.filter((id) => meta.fossils[id] === undefined) };
          meta = discoverFossils(meta, fossils, nowIso());
          meta = markCardsSeen(meta, run.deck.map((card) => card.defId));
          set({ run, meta });
        },

        abandonRun: () => {
          if (!ready('abandonRun')) return;
          if (get().run !== null) set({ run: null });
        },

        recruit: id => applyRun('recruit', run => recruit(run, id)),
        callCompanion: () => applyRun('callCompanion', runCallCompanion),

        selectDeck: (id, impact, extinction) => applyRun('selectDeck', run => setDeck(CONTENT, run, id, impact, extinction)),

        enterNode: (nodeId, acceptTrial) =>
          applyRun(
            'enterNode',
            (run) => engineEnterNode(CONTENT, run, nodeId, acceptTrial),
            (meta, next) => {
              const node = currentNode(next);
              if (!node) return meta;
              if (next.wave) return meta;
              let progress = recordRunProgress(meta, next.act, node.floor);
              if (next.visited.length === 1 && next.deckId && next.deckId !== 'classic') {
                const starters = next.deck.filter(c => !CONTENT.starterDeck.includes(c.defId));
                progress = markCardsSeen(discoverFossils(progress, starters.map(c => CONTENT.cards[c.defId]!.fossilId), nowIso()), starters.map(c => c.defId));
                return progress;
              }
              const trail = trailCard(CONTENT, next.seed, next.act, node, next.deckId);
              return trail && next.deck.some((c) => c.defId === trail.card.id)
                ? discoverCard(progress, trail.card.id)
                : progress;
            },
          ),

        visit: (choice) => applyRun('visit', run => visitSite(CONTENT,run,choice), (meta,next) => {
          if (choice.service === 'card') return discoverCard(meta,next.deck[next.deck.length-1]!.defId);
          if (choice.service === 'relic') return {...meta, relicsSeen:[...new Set([...(meta.relicsSeen ?? []),...(next.relics ?? [])])]};
          return meta;
        }),

        playCard: (uid) => applyRun('playCard', (run) => runPlayCard(CONTENT, run, uid)),

        endTurn: () => applyRun('endTurn', (run) => runEndTurn(CONTENT, run)),

        resolveCombat: () =>
          applyRun(
            'resolveCombat',
            (run) => engineResolveCombat(CONTENT, run),
            (meta, next) => {
              if (next.screen.type !== 'reward') return meta;
              const reward = next.screen.reward;
              const progress = discoverFossils(meta,reward.fossilsFound,nowIso());
              return reward.hatched ? discoverCard(progress,reward.hatched) : progress;
            },
          ),

        chooseCardReward: (defId, choice) =>
          applyRun(
            'chooseCardReward',
            (run) => engineChooseCardReward(CONTENT, run, defId, choice),
            (meta, next, previous) => {
              let progress = defId === null ? meta : discoverCard(meta, defId);
              if (next.screen.type === 'victory') {
                // Bank the campaign before optional challenges, including when the app is closed on this screen.
                if (!previous.victoryBanked) progress = recordRunFinished(progress, true);
                if (next.wave) {
                  progress = { ...progress, bestWave: Math.max(progress.bestWave ?? 0, next.wave) };
                } else {
                  const found = new Set(progress.endings);
                  found.add(next.secret ?? 'valley');
                  progress = { ...progress, endings: [...found] };
                }
                const key = next.extinction ? 'extinctionWins' : next.impact ? 'impactWins' : 'deckWins';
                progress = { ...progress, [key]: [...new Set([...(progress[key] ?? []), next.deckId ?? 'classic'])] };
              }
              if (!next.relics?.length) return progress;
              return { ...progress, relicsSeen: [...new Set([...(progress.relicsSeen ?? []), ...next.relics])] };
            },
          ),

        digDeeper: () => applyRun('digDeeper', (run) => engineDigDeeper(CONTENT, run)),

        chooseDig: (defId) =>
          applyRun(
            'chooseDig',
            (run) => engineChooseDig(CONTENT, run, defId),
            (meta) => (defId === null ? meta : discoverCard(meta, defId)),
          ),

        chooseRest: (choice) => applyRun('chooseRest', (run) => engineChooseRest(CONTENT, run, choice),
          meta => choice.type === 'fusion' ? discoverCard(meta, choice.result) : meta),

        continueExpedition: path => applyRun('continueExpedition', run => continueExpedition(CONTENT, run, path),
          (meta, next, previous) => {
            if (previous.victoryBanked) return meta;
            // A 2.7 save on the victory screen still has an uncounted victory.
            const found = new Set(meta.endings);
            found.add('valley');
            return { ...recordRunFinished(meta, true), endings: [...found] };
          }),

        startNextAct: () => applyRun('startNextAct', (run) => engineStartNextAct(CONTENT, run)),

        finishRun: () => {
          if (!ready('finishRun')) return;
          const { run, meta } = get();
          if (!run) return;
          const { type } = run.screen;
          if (type !== 'victory' && type !== 'defeat') return;
          set({ run: null, meta: recordRunFinished(meta, type === 'victory' && !run.victoryBanked) });
        },

        updateSettings: (patch) => {
          if (!ready('updateSettings')) return;
          const { meta } = get();
          const next = updateMetaSettings(meta, patch);
          if (next !== meta) set({ meta: next });
        },

        resetProgress: () => {
          if (!ready('resetProgress')) return;
          set({ run: null, meta: resetMeta(get().meta) });
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: safeStorage,
      partialize: (state): PersistedGame => ({ run: state.run, meta: state.meta }),
      migrate: migratePersisted,
      merge: (persisted, current): GameStore =>
        persisted === undefined
          ? { ...current, hydrated: true }
          : { ...current, ...sanitizePersisted(persisted), hydrated: true },
      onRehydrateStorage: () => (_state, error) => {
        if (error !== undefined) {
          console.warn('[store] could not load saved state:', error);
        }
        // `merge` already flags success; this covers read/parse errors.
        if (storeApi && !storeApi.getState().hydrated) {
          storeApi.setState({ hydrated: true });
        }
      },
    },
  ),
);

// Without a usable storage the persist middleware never hydrates (and does not
// attach `persist`); flag hydration anyway so the UI does not wait forever.
if ((useGameStore as { persist?: unknown }).persist === undefined) {
  useGameStore.setState({ hydrated: true });
}

/** Resolves once persisted state has been loaded (immediately if it already was). */
export function waitForHydration(): Promise<void> {
  if (useGameStore.getState().hydrated) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useGameStore.subscribe((state) => {
      if (state.hydrated) {
        unsubscribe();
        resolve();
      }
    });
  });
}
