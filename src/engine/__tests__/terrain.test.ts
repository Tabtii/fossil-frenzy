import { describe, expect, it } from '@jest/globals';
import { CONTENT } from '@/data';
import { endTurn, playCard, startCombat } from '../combat';
import { availableNodes, createRun, enterNode } from '../run';
import { trailCard } from '../run/trail';
import { terrainFor, type Terrain } from '../terrain';
import type { CombatState } from '../types';

function deal(terrain: Terrain, defId = 'eoraptor', enemyId = 'coelophysis') {
  const deck = Array.from({ length: 10 }, (_, i) => ({ uid: String(i), defId, upgraded: false }));
  return startCombat(CONTENT, { deck, terrain, enemyId, seed: 42, playerHp: 60, playerMaxHp: 60 });
}
function play(state: CombatState) {
  const first = state.hand[0];
  if (!first) throw new Error('Empty hand');
  return playCard(CONTENT, state, first.uid);
}

describe('expedition terrain', () => {
  it('offers distinct starts and applies the map preview without mutating the original run', () => {
    for (let seed = 0; seed < 32; seed++) {
      const run = createRun(CONTENT, seed);
      const nodes = availableNodes(run).filter(n => n.type === 'fight');
      const initial = run.deck.map(c => c.defId);
      const rules = new Set();
      const cards = new Set();
      for (const n of nodes) {
        const rule = terrainFor(seed, 0, n);
        const trail = trailCard(CONTENT, seed, 0, n);
        if (!rule || !trail) throw new Error('Missing opening preview');
        rules.add(rule);
        cards.add(trail.card.id);
        const next = enterNode(CONTENT, run, n.id);
        expect(next.screen).toMatchObject({ type: 'combat', combat: { terrain: rule } });
        expect(next.deck).toHaveLength(10);
        expect(next.deck.filter((c, i) => c.defId !== initial[i]).map(c => c.defId)).toEqual([trail.card.id]);
        expect(trail.card.type).toBe(trail.original.type);
        expect(run.deck.map(c => c.defId)).toEqual(initial);
      }
      expect(rules.size).toBe(nodes.length);
      expect(cards.size).toBe(nodes.length);
    }
  });

  it('alternates energy without drifting', () => {
    const a = deal('tide');
    const b = endTurn(CONTENT, a);
    expect([a.energy, b.energy, endTurn(CONTENT, b).energy]).toEqual([2, 4, 2]);
  });

  it('rewards only a non-attack opener in mist', () => {
    const a = deal('mist', 'proganochelys');
    expect([a.hand.length, play(a).hand.length, play(play(a)).hand.length]).toEqual([4, 5, 4]);
    expect(play(deal('mist')).hand).toHaveLength(3);
  });

  it('removes only the extra fern cover on an opening defense', () => {
    const a = deal('ferns', 'proganochelys');
    expect(a.enemy.block).toBe(5);
    a.enemy.block += 3;
    expect(play(a).enemy.block).toBe(3);
    expect(play(play(a)).enemy.block).toBe(3);
  });

  it('grants ridge cover after the first attack only', () => {
    const a = play(deal('ridge'));
    expect(a.enemy.block).toBe(4);
    expect(play(a).enemy.block).toBe(0);
  });

  it('honours the announced damage before granting hunt strength', () => {
    const a = play(deal('hunt'));
    const b = endTurn(CONTENT, play(a));
    expect(b.player.hp).toBe(52);
    expect(b.enemy.statuses.strength).toBe(1);
    expect(endTurn(CONTENT, a).enemy.statuses.strength ?? 0).toBe(0);
  });

  it('starts the boss phase on the next turn at half health', () => {
    const boss = deal('tide', 'eoraptor', 'postosuchus');
    expect(boss.pendingTerrain).toBe('tide');
    expect(boss.terrain).toBeUndefined();
    boss.enemy.hp = Math.floor(boss.enemy.maxHp / 2);
    const next = endTurn(CONTENT, boss);
    expect(next.pendingTerrain).toBeUndefined();
    expect(next.terrain).toBe('tide');
    expect(next.energy).toBe(4);
    expect(endTurn(CONTENT, next).energy).toBe(2);
  });
});
