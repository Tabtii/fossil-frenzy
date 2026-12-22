import { expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { sanitizeRun } from '@/state/store';
import { sanitizeMeta } from '@/state/meta';
import { bossBonus, bossTrait } from '../bosses';
import { endTurn, getIntent, startCombat } from '../combat';
import { disasterFor, disasterHint, type Disaster } from '../disasters';
import { deckIds, fitsDeck, setDeck } from '../expedition';
import { fusionCost, fusionOffer } from '../fusion';
import { mastery } from '../mastery';
import { chooseRest, createRun, enterNode } from '../run';
import { generateActMap } from '../run/map';
import type { RunState } from '../types';

const base = createRun(db, 77);
const battle = (enemyId = 'coelophysis') => startCombat(db, {
  enemyId, seed: 33, deck: base.deck, playerHp: 80, playerMaxHp: 80,
});

it.each(deckIds)('offers two rare, matching fusions exactly once for %s', id => {
  const camp: RunState = { ...setDeck(db, base, id), amber: fusionCost, screen: { type: 'rest', nodeId: base.map[0]!.id } };
  const offer = fusionOffer(db, camp)!;
  expect(new Set(offer.results.map(c => c.id)).size).toBe(2);
  for (const card of offer.results) {
    expect(card.rarity).toBe('rare');
    expect(fitsDeck(card, id)).toBe(true);
    const action = { type: 'fusion', result: card.id } as const;
    const next = chooseRest(db, camp, action);
    expect(next.deck).toHaveLength(9);
    expect(next.deck.some(c => c.defId === card.id)).toBe(true);
    expect(next.amber).toBe(0);
    expect(next.stats.floorsCleared).toBe(1);
    expect(sanitizeRun(JSON.parse(JSON.stringify(next)))?.fused).toBe(true);
    const again = { ...next, screen: camp.screen, amber: 90 };
    expect(chooseRest(db, again, action)).toBe(again);
    const poor = { ...camp, amber: fusionCost - 1 };
    expect(chooseRest(db, poor, action)).toBe(poor);
    const improved = { ...camp, deck: camp.deck.map(c => ({ ...c, upgraded: true })) };
    expect(chooseRest(db, improved, action)).toBe(improved);
  }
  expect(chooseRest(db, camp, {type:'fusion', result:'not-a-card'})).toBe(camp);
});

it.each([0,1,2,3])('rolls two repeatable campaign bosses in act %i without secret fights', act => {
  const bosses = new Set<string>();
  for (let seed = 0; seed < 80; seed++) {
    const node = generateActMap(db, act, seed).find(n => n.type === 'boss')!;
    expect(generateActMap(db, act, seed).find(n => n.type === 'boss')).toEqual(node);
    expect(db.enemies[node.enemyId!]!.secret).toBeFalsy();
    expect(bossTrait(node.enemyId)).toBeDefined();
    bosses.add(node.enemyId!);
  }
  expect(bosses.size).toBe(2);
});

it.each(['plateosaurus','diplodocus','mosasaurus','megatherium'])('matches %s preview and actual damage with the trait active', id => {
  const c = battle(id);
  c.enemy.nextMoveId = db.enemies[id]!.moves.find(m=>m.effects.some(e=>e.type === 'attack'))!.id;
  c.enemy.block = 4;
  c.attacksPlayedThisTurn = 2;
  expect(bossBonus(c)).toBeGreaterThan(0);
  const intent = getIntent(db,c);
  expect(c.player.hp - endTurn(db,c).player.hp).toBe(intent.damage! * (intent.hits ?? 1));
  c.energy = 0;
  c.enemy.block = 0;
  c.player.block = 1;
  c.attacksPlayedThisTurn = 1;
  expect(bossBonus(c)).toBe(0);
});

it.each<Disaster>(['quake','flood','ashfall','avalanche'])('resolves %s on the boundary, once per three turns', disaster => {
  const c = battle();
  c.disaster = disaster;
  expect(disasterHint(c)).toContain('Zug 3');
  c.turn = 3;
  c.cardsPlayedThisTurn = 2;
  c.attacksPlayedThisTurn = 1;
  expect(disasterHint(c)).toContain('✓');
  const next = endTurn(db, c);
  expect(next.turn).toBe(4);
  expect(disasterHint(next)).toContain('Zug 6');
  if (disaster === 'quake') expect(next.player.block).toBe(6);
  else if (disaster === 'flood') expect(next.hand).toHaveLength(7);
  else expect(next.energy).toBe(4);
  c.energy = 0;
  c.cardsPlayedThisTurn = c.attacksPlayedThisTurn = disaster === 'flood' ? 2 : 0;
  expect(disasterHint(c)).not.toContain('✓');
  const failed = endTurn(db,c);
  if (disaster === 'ashfall') expect(failed.player.statuses.weak).toBe(1);
  else expect(failed.enemy.block).toBe(7);
});

it('restores old saves and validates the new mode and hazard against the map', () => {
  expect(sanitizeRun(JSON.parse(JSON.stringify(base)))?.deck).toEqual(base.deck);
  const boss = base.map.find(n => n.type === 'boss')!;
  const prev = base.map.find(n => n.next.includes(boss.id))!;
  const run = enterNode(db, { ...setDeck(db,base,'sea',true,true), currentNodeId: prev.id }, boss.id);
  if (run.screen.type !== 'combat') throw Error('missing boss');
  const c = run.screen.combat;
  expect(c.disaster).toBe(disasterFor(run.seed,0,boss));
  expect(sanitizeRun(JSON.parse(JSON.stringify(run)))?.extinction).toBe(true);
  expect(endTurn(db,endTurn(db,c)).enemy.statuses.strength).toBeGreaterThanOrEqual(1);
  expect(sanitizeRun({...run, extinction:false})).toBeNull();
  expect(sanitizeRun({...run, screen:{...run.screen,combat:{...c,disaster:'bogus'}}})).toBeNull();
});

it('earns titles per deck and deduplicates persisted victories', () => {
  const meta = sanitizeMeta({deckWins:['sea','sea','plant'],impactWins:['sea'],extinctionWins:['sea','missing']});
  expect(mastery(meta,'plant')).toEqual({count:1});
  expect(mastery(meta,'sea')).toEqual({count:3,title:'Herr der Gezeiten'});
  expect(meta.extinctionWins).toEqual(['sea']);
});
