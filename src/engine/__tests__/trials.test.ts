import { expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { availableNodes, createRun, enterNode, resolveCombat, runEndTurn, runPlayCard } from '../run';
import { meetsTrial, trialFor, type Trial } from '../trials';
import { sanitizeRun } from '@/state/store';

function attempt(id: Trial) {
  for (let seed = 0; seed < 100; seed++) {
    const run = createRun(db, seed);
    const node = availableNodes(run).find(n => trialFor(seed, 0, n) === id);
    if (node) return enterNode(db, run, node.id, true);
  }
  throw new Error('Missing trial');
}

it.each(['rush', 'guard', 'focus'] as const)('settles %s exactly once after a reload', id => {
  const run = sanitizeRun(JSON.parse(JSON.stringify(attempt(id))));
  if (run?.screen.type !== 'combat') throw new Error('Missing fight');
  expect(run.amber).toBe(6);
  const c = run.screen.combat;
  expect(c.trial).toBe(id);
  c.phase = 'won';
  c.turn = 3;
  c.cardsPlayedThisTurn = 2;
  c.player.hp = run.hp - 4;
  const victory = resolveCombat(db, run);
  expect(victory.amber).toBe(34);
  expect(victory.screen).toMatchObject({ reward: { trialWon: true, amberGain: 28 } });
  expect(resolveCombat(db, victory)).toBe(victory);
  c.turn++;
  c.cardsPlayedThisTurn++;
  c.player.hp--;
  const miss = resolveCombat(db, run);
  expect(miss.amber).toBe(16);
  expect(miss.screen).toMatchObject({ reward: { trialWon: false } });
  c.phase = 'lost';
  expect(resolveCombat(db, run).amber).toBe(6);
});

it('remembers a third card after the turn resets', () => {
  let run = attempt('focus');
  if (run.screen.type !== 'combat') throw new Error('Missing fight');
  run.screen.combat.cardsPlayedThisTurn = 2;
  run.screen.combat.energy = 10;
  run = runPlayCard(db, run, run.screen.combat.hand[0]!.uid);
  run = runEndTurn(db, run);
  if (run.screen.type !== 'combat') throw new Error('Missing fight');
  expect(run.screen.combat.cardsPlayedThisTurn).toBe(0);
  expect(meetsTrial(run.screen.combat, run.hp)).toBe(false);
  expect(sanitizeRun(run)?.screen).toMatchObject({ combat: { overLimit: true } });
});

it('leaves normal fights unchanged and rejects unpaid or ineligible entries', () => {
  const run = { ...createRun(db, 3), amber: 5 };
  const n = availableNodes(run)[0]!;
  expect(enterNode(db, run, n.id, true)).toBe(run);
  expect(enterNode(db, run, n.id).amber).toBe(5);
  expect(trialFor(3, 0, { ...n, type: 'elite' })).toBeUndefined();
  expect(trialFor(3, 0, { ...n, type: 'boss' })).toBeUndefined();
});
