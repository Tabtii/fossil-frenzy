import { describe, expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { endTurn, getIntent } from '../combat';
import { recruit } from '../companions';
import { canContinue, routeSeed, secrets, waveBonus } from '../endgame';
import { drops, isRisk, relicIds, setDeck } from '../expedition';
import { availableNodes, chooseCardReward, continueExpedition, createRun, enterNode, resolveCombat } from '../run';
import { enemyPool } from '../run/map';
import { terrainFor } from '../terrain';
import { ERAS, type RunState } from '../types';

function victory(elitesDefeated = 2): RunState {
  const run = recruit(setDeck(db, createRun(db, 3), 'plant'), 'taro');
  return {
    ...run, act: 3, hp: 40, maxHp: 100, relics: ['shell'], amber: 90, companion: { id: 'taro', bond: 7 },
    stats: { ...run.stats, elitesDefeated }, screen: { type: 'victory' },
  };
}

describe('after the Ice Age', () => {
  it('reserves secret enemies for optional encounters and gates the second trail', () => {
    for (const era of ERAS) {
      const pool = enemyPool(db, era, 'boss');
      expect(pool).toHaveLength(2);
      expect(pool.some(e => e.secret)).toBe(false);
    }
    const early = createRun(db, 3);
    const locked = victory(1);
    expect(continueExpedition(db, early, 'endless')).toBe(early);
    expect(continueExpedition(db, locked, 'ember')).toBe(locked);
    expect(canContinue(locked, 'frostfang')).toBe(true);
    expect(canContinue(victory(), 'ember')).toBe(true);
  });

  it.each(secrets)('shows and deals the same conditional damage for %s', id => {
    const run = continueExpedition(db, victory(), id);
    if (run.screen.type !== 'combat') throw new Error('Expected secret battle');
    const c = run.screen.combat;
    expect(c.player.hp).toBe(76);
    expect(c.pendingTerrain).toBe(id === 'ember' ? 'ash' : 'freeze');
    const normal = getIntent(db, c);
    const triggered = { ...c, cardsPlayedThisTurn: 3, energy: 0 };
    const dangerous = getIntent(db, triggered);
    expect(dangerous.damage).toBe(normal.damage! + (id === 'ember' ? 4 : 3));
    const after = endTurn(db, triggered);
    expect(c.player.hp - after.player.hp).toBe(dangerous.damage! * (dangerous.hits ?? 1) - c.player.block);
    c.enemy.hp = 0;
    c.phase = 'won';
    const result = chooseCardReward(db, resolveCombat(db, run), null);
    expect(result.screen.type).toBe('victory');
    expect(continueExpedition(db, result, 'ember')).toBe(result);
    expect(continueExpedition(db, result, 'frostfang')).toBe(result);
    expect(continueExpedition(db, result, 'endless').wave).toBe(1);
  });

  it('cycles all eras using independent paths, keeping the deck, seed and companion locked', () => {
    const initial = victory();
    let run = initial;
    const ids = new Set<string>();
    for (let wave = 1; wave <= 12; wave++) {
      const before = run;
      run = continueExpedition(db, before, 'endless');
      expect(run).toEqual(continueExpedition(db, before, 'endless'));
      expect(run).toMatchObject({ wave, seed: 3, act: (wave - 1) % 4, amber: 90, deck: initial.deck,
        relics: initial.relics, companion: initial.companion, visited: [], currentNodeId: null });
      expect(recruit(run, 'kiro')).toBe(run);
      expect(setDeck(db, run, 'sea')).toBe(run);
      expect(continueExpedition(db, run, 'endless')).toBe(run);
      const n = availableNodes(run).find(x => x.type === 'fight')!;
      expect(ids.has(n.id)).toBe(false);
      ids.add(n.id);
      const fight = enterNode(db, run, n.id);
      expect(fight.deck).toEqual(initial.deck);
      if (fight.screen.type !== 'combat') throw new Error('Expected a fight');
      const c = fight.screen.combat;
      const enemy = db.enemies[c.enemy.defId]!;
      const bonus = waveBonus(wave, enemy);
      expect(c.enemy.hp).toBeGreaterThanOrEqual(enemy.hp[0] + bonus.hp);
      expect(c.enemy.hp).toBeLessThanOrEqual(enemy.hp[1] + bonus.hp);
      expect(c.enemy.statuses.strength).toBe(bonus.strength);
      expect(c.terrain).toBe(terrainFor(routeSeed(run), run.act, n));
      const boss = run.map.find(x => x.type === 'boss')!;
      const last = run.map.find(x => x.next.includes(boss.id))!;
      const final = enterNode(db, { ...run, currentNodeId: last.id }, boss.id);
      if (final.screen.type !== 'combat') throw new Error('Expected a boss');
      final.screen.combat.phase = 'won';
      const reward = resolveCombat(db, final);
      expect(reward.maxHp).toBe(100);
      run = chooseCardReward(db, reward, null);
      expect(run.screen.type).toBe('victory');
      run = { ...run, relics: initial.relics, amber: 90 };
    }
  });

  it('never forces a risk relic after exhausting the safe rewards', () => {
    const run = { ...victory(), relics: relicIds.filter(id => !isRisk(id)) };
    expect(drops(run, 'elite', db)).toEqual([]);
    expect(drops(run, 'boss', db)).toEqual([]);
  });
});
