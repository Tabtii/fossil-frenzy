import { describe, expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { startCombat, playCard, endTurn } from '../combat';
import { DECKS, deckIds, drops, isRisk, RELICS, relicIds, setDeck, type Relic } from '../expedition';
import { availableNodes, chooseCardReward, createRun, enterNode, resolveCombat } from '../run';
import type { CombatState, RunState } from '../types';

const base = createRun(db, 42);
function fight(relics: Relic[], defId = 'eoraptor', impact = false) {
  return startCombat(db, { playerHp: 80, playerMaxHp: 80, seed: 1, enemyId: 'postosuchus', relics, impact,
    deck: base.deck.map(c => ({ ...c, defId })) });
}
function play(c: CombatState) {
  return playCard(db, c, c.hand[0]!.uid);
}

describe('expedition loadout', () => {
  it.each(deckIds)('applies %s before the trail trade and locks it once the run starts', id => {
    const run = setDeck(db, base, id, true);
    expect(run.deck).toHaveLength(10);
    expect(run.deck.map(c => c.uid)).toEqual(base.deck.map(c => c.uid));
    for (const card of DECKS[id].cards) expect(run.deck.some(c => c.defId === card)).toBe(true);
    expect(setDeck(db, run, 'classic').deck).toEqual(base.deck);
    const next = enterNode(db, run, availableNodes(run)[0]!.id);
    expect(next.deck.filter((c,i) => c.defId !== run.deck[i]?.defId)).toHaveLength(1);
    expect(setDeck(db, next, 'plant')).toBe(next);
    expect(next.screen).toMatchObject({ type: 'combat', combat: { impact: true } });
  });

  it('can award every possible elite and boss without repeats or consuming run RNG', () => {
    const run: RunState = { ...base, relics: [] };
    expect(drops(run, 'normal')).toEqual([]);
    for (const tier of ['elite', 'boss'] as const) {
      for (let i = 0; i < (tier === 'boss' ? 4 : 12); i++) {
        const picks = drops(run, tier);
        expect(picks).toEqual(drops(run, tier));
        expect(picks.filter(id => !isRisk(id))).toHaveLength(tier === 'boss' ? 2 : 1);
        expect(isRisk(picks[0]!)).toBe(false);
        expect(picks.filter(isRisk)).toHaveLength(1);
        for (const id of picks) {
          expect(RELICS[id][2]).toBe(tier);
          expect(run.relics).not.toContain(id);
        }
        run.relics!.push(picks[0]!);
      }
    }
    expect(run.rngState).toBe(base.rngState);
  });

  it.each(['elite', 'boss'] as const)('awards the %s relic exactly once even if skipping the card', tier => {
    const node = availableNodes(base)[0]!;
    const combat = fight([]);
    const run = resolveCombat(db, { ...base, map: [{ ...node, type: tier }], currentNodeId: node.id,
      screen: { type: 'combat', nodeId: node.id, combat: { ...combat, phase: 'won' } } });
    if (run.screen.type !== 'reward') throw Error('missing reward');
    const options = run.screen.reward.relicChoices!;
    expect(options).toHaveLength(tier === 'boss' ? 3 : 2);
    expect(chooseCardReward(db, run, null, relicIds.find(id => !options.includes(id)))).toBe(run);
    const next = chooseCardReward(db, run, null, options.at(-1));
    expect(next.relics).toEqual([options.at(-1)]);
    expect(chooseCardReward(db, next, null)).toBe(next);
  });

  it('resolves opening bonuses, card thresholds and one-shot bleed without mutating earlier turns', () => {
    const a = fight(['shell','shale','sun','claw','tooth','plume','ember','reed']);
    expect([a.player.block, a.hand.length, a.energy]).toEqual([5,7,4]);
    const b = play(play(play(a)));
    expect(b.player.block).toBe(10);
    expect(b.enemy.statuses.bleed).toBe(4);
    expect(play(b).hand.length).toBe(b.hand.length);
    expect(a.enemy.statuses).toEqual({});
    expect(a.clawUsed).toBeUndefined();
    expect(play(fight(['sap'], 'proganochelys')).player.block).toBe(7);
    expect(play(fight(['fern'], 'dicroidium')).hand).toHaveLength(7);
  });

  it('stacks turn effects and adds enemy strength only at the specified turn boundaries', () => {
    const a = fight(['heart','jaw','eye','pearl','flint','fang','horn','egg'], 'eoraptor', true);
    const b = endTurn(db, a);
    expect([b.energy, b.hand.length, b.player.block]).toEqual([4,6,4]);
    expect(b.enemy.statuses).toMatchObject({ vulnerable: 1, bleed: 2 });
    const c = endTurn(db, b);
    expect([c.energy, c.player.block, c.player.statuses.strength]).toEqual([4,10,1]);
    const d = endTurn(db, c);
    const normal = endTurn(db, { ...c, impact: false });
    expect(d.enemy.statuses.strength).toBe((normal.enemy.statuses.strength ?? 0) + 1);
    expect(d.energy).toBe(3);
    expect(d.player.statuses.strength).toBe(1);
  });
});
