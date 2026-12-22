import { describe, expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { endTurn, startCombat } from '../combat';
import { callCompanion, previewCall, recruit, stage, type Companion } from '../companions';
import {
  availableNodes, chooseCardReward, createRun, enterNode, resolveCombat, runCallCompanion,
} from '../run';
import type { RunState } from '../types';

const kiro: Companion = { id: 'kiro', bond: 0 };
function deal() {
  const { deck } = createRun(db, 10);
  return startCombat(db, { playerHp: 60, playerMaxHp: 60, deck, seed: 10, enemyId: 'coelophysis' });
}

function fighting(bond: number) {
  const run = recruit(createRun(db, 10), 'kiro');
  const fight = enterNode(db, run, availableNodes(run)[0]!.id);
  if (fight.screen.type !== 'combat') throw new Error('Expected fight');
  fight.companion = { ...kiro, bond };
  fight.screen.combat.enemy.hp = 4;
  return fight;
}

describe('expedition companions', () => {
  it('lets the player change their mind only before leaving camp', () => {
    const run = createRun(db, 10);
    expect(runCallCompanion(run)).toBe(run);
    const chosen = recruit(run, 'maja');
    expect(recruit(chosen, 'kiro').companion).toEqual(kiro);
    expect(recruit(chosen).companion).toBeUndefined();
    const fight = enterNode(db, chosen, availableNodes(run)[0]!.id);
    expect(recruit(fight, 'taro')).toBe(fight);
    const map: RunState = { ...fight, screen: { type: 'map' } };
    expect(recruit(map)).toBe(map);
  });

  it('uses the previewed piercing damage without affecting card counters', () => {
    const c = deal();
    c.enemy.block = 20;
    c.attacksPlayedThisTurn = c.cardsPlayedThisTurn = 1;
    const before = JSON.stringify(c);
    expect(previewCall(c, kiro)).toMatchObject({ power: 9, cost: 1, blocked: null });
    const after = callCompanion(c, kiro);
    expect(after.enemy.hp).toBe(c.enemy.hp - 9);
    expect(after.enemy.block).toBe(20);
    expect(after.energy).toBe(c.energy - 1);
    expect(after.cardsPlayedThisTurn).toBe(1);
    expect(after.attacksPlayedThisTurn).toBe(1);
    expect(JSON.stringify(c)).toBe(before);
    expect(callCompanion(after, kiro)).toBe(after);
    const next = endTurn(db, after);
    expect(callCompanion(next, kiro)).toBe(next);
  });

  it('adds bonus block only to existing protection', () => {
    const c = deal();
    const taro = { id: 'taro', bond: 3 } as const;
    expect(callCompanion(c, taro).player.block).toBe(7);
    c.player.block = 3;
    expect(callCompanion(c, taro).player.block).toBe(12);
  });

  it('weakens a shielded enemy without piercing its block', () => {
    const c = deal();
    c.enemy.block = 12;
    const after = callCompanion(c, { id: 'maja', bond: 7 });
    expect(after.enemy.block).toBe(4);
    expect(after.enemy.hp).toBe(c.enemy.hp);
    expect(after.enemy.statuses.weak).toBe(1);
    expect(endTurn(db, after).enemy.statuses.weak ?? 0).toBe(0);
  });

  it('allows free flight after two cards, respecting the available cards and hand limit', () => {
    const c = deal();
    const zefi = { id: 'zefi', bond: 7 } as const;
    c.energy = 0;
    c.cardsPlayedThisTurn = 1;
    expect(callCompanion(c, zefi)).toBe(c);
    c.cardsPlayedThisTurn = 2;
    expect(callCompanion(c, zefi).hand).toHaveLength(9);
    c.hand.push(...c.drawPile.splice(0, 4));
    expect(previewCall(c, zefi)).toMatchObject({ cost: 0, power: 1 });
    expect(callCompanion(c, zefi).hand).toHaveLength(10);
    c.hand.push(...c.drawPile);
    c.drawPile = [];
    expect(callCompanion(c, zefi)).toBe(c);
  });

  it('counts lethal damage only up to remaining HP and evolves once per assisted win', () => {
    expect([0, 2, 3, 6, 7].map(stage)).toEqual([0, 0, 1, 1, 2]);
    for (const bond of [0, 2, 6, 7]) {
      const won = runCallCompanion(fighting(bond));
      expect(won.screen).toMatchObject({ combat: { phase: 'won' } });
      expect(won.stats).toMatchObject({ cardsPlayed: 0, damageDealt: 4 });
      expect(runCallCompanion(won)).toBe(won);
      const reward = resolveCombat(db, won);
      expect(reward.companion?.bond).toBe(Math.min(7, bond + 1));
      expect(resolveCombat(db, reward)).toBe(reward);
      const map = chooseCardReward(db, reward, null);
      const next = enterNode(db, map, availableNodes(map)[0]!.id);
      expect(next.companion).toEqual(reward.companion);
      if (next.screen.type === 'combat') expect(next.screen.combat.companionUsed).toBeUndefined();
    }
  });

  it('does not increase bond on defeat or an unused call', () => {
    for (const phase of ['lost', 'won'] as const) {
      const run = fighting(2);
      if (run.screen.type !== 'combat') throw new Error('Expected combat');
      run.screen.combat.phase = phase;
      run.screen.combat.companionUsed = phase === 'lost';
      expect(resolveCombat(db, run).companion?.bond).toBe(2);
    }
  });
});
