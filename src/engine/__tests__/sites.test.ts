import { describe, expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { deckIds, fitsDeck, isRisk, setDeck, type DeckId } from '../expedition';
import { availableNodes, createRun, enterNode, resolveCombat } from '../run';
import { offers, siteFor, visitSite, type Site } from '../sites';
import type { RunState } from '../types';

function at(site: Site, deckId: DeckId = 'mammal'): RunState {
  for (let seed = 0; seed < 32; seed++) {
    const run = setDeck(db, createRun(db, seed), deckId);
    const node = run.map.find(n => siteFor(seed, 0, n) === site);
    if (node) return { ...run, amber: 100, currentNodeId: node.id, visited: [node.id] };
  }
  throw new Error('Missing site ' + site);
}

describe('expedition stops', () => {
  it('guarantees a trader on floor three and avoids late nests', () => {
    for (let seed = 0; seed < 24; seed++) {
      for (const n of createRun(db, seed).map) {
        for (let act = 0; act < 4; act++) {
          const site = siteFor(seed, act, n);
          expect(site === 'market').toBe(n.floor === 2);
          if (act >= 2) expect(site).not.toBe('nest');
        }
      }
    }
  });

  it('keeps offers deterministic, on theme and independent of combat draws', () => {
    for (const deckId of deckIds) {
      for (const place of ['market', 'nest', 'shrine'] as const) {
        const run = at(place, deckId);
        const stock = offers(db, run);
        expect(offers(db, { ...run, rngState: 42 })).toEqual(stock);
        const def = db.cards[stock[0]!.card!]!;
        expect(fitsDeck(def, deckId)).toBe(true);
        expect(def.rarity).toBe(place === 'market' ? 'uncommon' : 'rare');
      }
    }
  });

  it('sells each service once and rejects stale and unaffordable purchases', () => {
    const run = at('market');
    const nodeId = run.currentNodeId!;
    const buy = { nodeId, service: 'card' } as const;
    const poor = { ...run, amber: 15 };
    expect(visitSite(db, poor, buy)).toBe(poor);
    expect(visitSite(db, run, { ...buy, nodeId: 'stale' })).toBe(run);
    const first = visitSite(db, run, buy);
    expect(first.amber).toBe(84);
    expect(first.deck).toHaveLength(11);
    expect(visitSite(db, first, buy)).toBe(first);
    const second = visitSite(db, first, { nodeId, service: 'relic' });
    expect(second.amber).toBe(42);
    expect(second.relics).toEqual([offers(db, run)[1]!.relic]);
    expect(isRisk(second.relics![0]!)).toBe(false);
    const cut = { nodeId, service: 'remove', uid: 'c0' } as const;
    expect(visitSite(db, second, { ...cut, uid: 'unknown' })).toBe(second);
    const done = visitSite(db, second, cut);
    expect(done.amber).toBe(22);
    expect(done.deck.map(c => c.uid)).not.toContain('c0');
    expect(done.deck).toHaveLength(10);
    expect(offers(db, done)).toEqual([]);
    const next = enterNode(db, done, availableNodes(done)[0]!.id);
    expect(next.bought).toEqual([]);
    expect(visitSite(db, next, buy)).toBe(next);
    expect(run.amber).toBe(100);
  });

  it('never spends the last HP or lets players claim both event outcomes', () => {
    for (const site of ['crater', 'shrine', 'cave', 'spring', 'nest'] as const) {
      const run = { ...at(site), hp: 59 };
      const offer = offers(db, run)[0]!;
      const action = { nodeId: run.currentNodeId!, service: offer.service, uid: 'c0' };
      if (offer.hp < 0) {
        const low = { ...run, hp: -offer.hp };
        expect(visitSite(db, low, action)).toBe(low);
      }
      const result = visitSite(db, run, action);
      expect(result.hp).toBe(Math.min(run.maxHp, run.hp + offer.hp));
      if (site === 'cave') expect(isRisk(result.relics![0]!)).toBe(true);
      expect(offers(db, result)).toEqual([]);
      const gather = { ...action, service: 'gather' } as const;
      expect(visitSite(db, result, gather)).toBe(result);
      const collected = visitSite(db, run, gather);
      expect(collected.amber).toBe(112);
      expect(visitSite(db, collected, action)).toBe(collected);
    }
  });

  it('awards hazard amber and hatches the promised card only on win three', () => {
    const nest = at('nest');
    const egg = visitSite(db, nest, { nodeId: nest.currentNodeId!, service: 'egg' }).egg!;
    const initial = createRun(db, 10);
    const fight = enterNode(db, initial, availableNodes(initial)[0]!.id);
    if (fight.screen.type !== 'combat') throw new Error('Expected combat');
    const combat = { ...fight.screen.combat, phase: 'won', terrain: 'ash' } as const;
    const screen = { ...fight.screen, combat };
    let run: RunState = { ...fight, egg };
    for (let i = 1; i <= 4; i++) {
      run = resolveCombat(db, { ...run, screen });
      expect(run.amber).toBe(12 + i * 16);
      expect(run.egg?.wins).toBe(i < 3 ? 3 - i : undefined);
      expect(run.deck.length).toBe(i < 3 ? 10 : 11);
      expect(resolveCombat(db, run)).toBe(run);
      if (i === 3) expect(run.screen).toMatchObject({ reward: { hatched: egg.id } });
    }
    expect(run.deck[10]?.defId).toBe(egg.id);
  });
});
