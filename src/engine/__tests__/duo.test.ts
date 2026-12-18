import { expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { beginDuo, bosses, duoPlay, passDevice } from '../coop';
import { bossBonus } from '../bosses';
import { canPlay, endTurn, getIntent, playCard, previewDamage } from '../combat';
import { evolve, hasEvolution } from '../evolution';
import { DECKS } from '../expedition';
import { buildHandEntries } from '@/features/battle/hand';
import { summarizePile } from '@/features/battle/piles';
import scenes from '@/ui/illustrations/evolution.json';
import more from '@/ui/illustrations/evolution2.json';

it('has two illustrated paths for all starters without adding reward cards', () => {
  const keys = [...db.starterDeck, ...Object.values(DECKS).flatMap(d=>d.cards)];
  expect(keys.every(hasEvolution)).toBe(true);
  const defs = Object.values(db.cards).filter(d=>hasEvolution(d.id));
  expect(defs).toHaveLength(24);
  const ids = defs.flatMap(d=>[evolve(d,'force').scene,evolve(d,'instinct').scene]);
  expect(ids.sort()).toEqual(Object.keys({...scenes,...more}).sort());
});

it('passes shared guard, one spare energy and no cards, then resolves the enemy once',()=>{
  const a=beginDuo(db,'plant','mammal','postosuchus',7);
  const shield=a.combat.hand.find(c=>c.defId==='bark')!;
  const b=duoPlay(db,a,shield.uid);
  expect(b.combat.enemy.block).toBe(0);
  expect(a.combat.enemy.block).toBe(5);
  const p=passDevice(db,b);
  expect(p.combat.player.block).toBe(b.combat.player.block);
  expect(p.combat.energy).toBe(3);
  expect(p.combat.enemy.history).toHaveLength(0);
  expect(p.combat.hand.every(c=>c.uid.startsWith('p1-'))).toBe(true);
  expect(duoPlay(db,p,p.combat.hand[0]!.uid)).toBe(p);
  expect(passDevice(db,p)).toBe(p);
  const r=passDevice(db,{...p,passing:false});
  expect(r.combat.enemy.history).toHaveLength(1);
  expect(r.combat.turn).toBe(2);
  expect(r.combat.energy).toBe(2);
  expect(r.combat.hand.every(c=>c.uid.startsWith('p0-'))).toBe(true);
  expect(a.combat.discardPile).toHaveLength(0);
});

it.each(bosses)('keeps %s damage preview and team turn consistent',enemy=>{
  const c=beginDuo(db,'classic','sea',enemy,12).combat;
  c.enemy.hp=Math.floor(c.enemy.maxHp*0.49);
  c.enemy.statuses.bleed=1;
  c.enemy.nextMoveId=db.enemies[enemy]!.moves[0]!.id;
  expect(bossBonus(c)).toBe(({postosuchus:0,allosaurus:3,tyrannosaurus:3,mammuthus:2})[enemy]);
  const intent=getIntent(db,c);
  const damage = endTurn(db,c).events.reduce((sum,e)=>sum+(e.type==='damage' && e.source==='enemy' ? e.amount : 0),0);
  expect(damage).toBe(intent.damage! * intent.hits!);
});

it('separates evolved copies, previews block damage and spends a pack discount once',()=>{
  const c=beginDuo(db,'classic','sea','allosaurus',1).combat;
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
  const c=beginDuo(db,'classic','sea','postosuchus',4).combat;
  c.hand=[{uid:'a',defId:'hide',upgraded:true,evolution:'instinct'}];
  c.enemy.nextMoveId='prankenhiebe';
  const after=endTurn(db,playCard(db,c,'a'));
  expect(c.enemy.hp-after.enemy.hp).toBe(3);
  expect(after.riposte).toBeUndefined();
});

it.each(bosses)('runs a full fight against %s without duplicate or crossed piles', enemy => {
  let game = beginDuo(db,'sea','flyer',enemy,25);
  for(let turn=0;turn<100 && game.combat.phase==='player';turn++){
    game = {...game,passing:false};
    for (const card of game.combat.hand) game = duoPlay(db,game,card.uid);
    const {hand,drawPile,discardPile,exhaustPile}=game.combat;
    const ids=[...hand,...drawPile,...discardPile,...exhaustPile].map(c=>c.uid);
    expect(new Set(ids).size).toBe(11);
    expect(ids.every(id=>id.startsWith('p'+game.seat+'-'))).toBe(true);
    game=passDevice(db,game);
  }
  expect(game.combat.phase).not.toBe('player');
  expect(passDevice(db,game)).toBe(game);
});
