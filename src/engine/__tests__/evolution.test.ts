import { expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { createRun } from '../run';
import { bossBonus } from '../bosses';
import { startCombat, canPlay, endTurn, getIntent, playCard, previewDamage } from '../combat';
import { evolve, hasEvolution } from '../evolution';
import { DECKS } from '../expedition';
import { buildHandEntries } from '@/features/battle/hand';
import { summarizePile } from '@/features/battle/piles';
import fourth from '@/ui/illustrations/paths4.json';
import third from '@/ui/illustrations/paths3.json';
import scenes from '@/ui/illustrations/evolution.json';
import more from '@/ui/illustrations/evolution2.json';

const bosses = ['postosuchus', 'allosaurus', 'tyrannosaurus', 'mammuthus'] as const;
function battle(enemyId: string, seed: number) {
  return startCombat(db, { deck: createRun(db, seed).deck, playerHp: 68, playerMaxHp: 68, enemyId, seed });
}

it('has two illustrated paths for all starters without adding reward cards', () => {
  const keys = [...db.starterDeck, ...Object.values(DECKS).flatMap(d=>d.cards)];
  expect(keys.every(hasEvolution)).toBe(true);
  const defs = Object.values(db.cards).filter(d=>hasEvolution(d.id));
  expect(defs).toHaveLength(30);
  const ids = defs.flatMap(d=>[evolve(d,'force').scene,evolve(d,'instinct').scene]);
  expect(ids.sort()).toEqual(Object.keys({...scenes,...more,...third,...fourth}).sort());
});

it.each(bosses)('keeps %s damage preview and enemy turn consistent',enemy=>{
  const c=battle(enemy,12);
  c.enemy.hp=Math.floor(c.enemy.maxHp*0.49);
  c.enemy.statuses.bleed=1;
  c.enemy.nextMoveId=db.enemies[enemy]!.moves[0]!.id;
  expect(bossBonus(c)).toBe(({postosuchus:0,allosaurus:3,tyrannosaurus:3,mammuthus:2})[enemy]);
  const intent=getIntent(db,c);
  const damage = endTurn(db,c).events.reduce((sum,e)=>sum+(e.type==='damage' && e.source==='enemy' ? e.amount : 0),0);
  expect(damage).toBe(intent.damage! * intent.hits!);
});

it('separates evolved copies, previews block damage and spends a pack discount once',()=>{
  const c=battle('allosaurus',1);
  c.hand=[
    {uid:'a',defId:'hoof',upgraded:true,evolution:'force'},
    {uid:'b',defId:'hoof',upgraded:true,evolution:'instinct'},
    {uid:'c',defId:'snap',upgraded:false},
    {uid:'d',defId:'snap',upgraded:false},
  ];
  c.player.block=10;
  c.energy=1;
  expect(previewDamage(db,c,'a')).toBe(11);
  expect(summarizePile(c.hand,db)).toHaveLength(3);
  const after=playCard(db,c,'b');
  expect(bossBonus(after)).toBe(0);
  expect(buildHandEntries(db,after).find(h=>h.uid==='c')?.cost).toBe(0);
  expect(canPlay(db,after,'c').ok).toBe(true);
  expect(canPlay(db,playCard(db,after,'c'),'d').ok).toBe(false);
  expect(endTurn(db,after).packDiscount).toBeUndefined();
});

it('counters a multi-hit attack once',()=>{
  const c=battle('postosuchus',4);
  c.hand=[{uid:'a',defId:'hide',upgraded:true,evolution:'instinct'}];
  c.enemy.nextMoveId='prankenhiebe';
  const after=endTurn(db,playCard(db,c,'a'));
  expect(c.enemy.hp-after.enemy.hp).toBe(3);
  expect(after.riposte).toBeUndefined();
});
