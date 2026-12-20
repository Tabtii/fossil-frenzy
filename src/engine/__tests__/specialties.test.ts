import { describe, expect, it } from '@jest/globals';
import { CONTENT as db } from '@/data';
import { affinities, affinityPreview, polarity } from '../affinity';
import { endTurn, getIntent, playCard, startCombat } from '../combat';
import { deckIds, drops, fitsDeck, isNeutral, isRisk, setDeck, type Relic } from '../expedition';
import { availableNodes, createRun, digDeeper, enterNode, rollCardChoices } from '../run';
import { rewardPool } from '../run/rewards';
import { ERAS, type CombatState, type RunState } from '../types';

const base = createRun(db, 42);
const special = deckIds.filter(id => id !== 'classic');

describe('specialist pools', () => {
  it.each(special)('%s keeps starters, each path, rewards and both dig layers in theme', id => {
    const matches = (key: string) => {
      const c = db.cards[key]!;
      if (id === 'mammal') return c.era === 'eiszeit' && c.tags.includes('mammal');
      return c.tags.includes(id === 'sea' ? 'marine' : id);
    };
    expect(rewardPool(db, id).every(c => matches(c.id) || isNeutral(c))).toBe(true);
    for (let seed = 0; seed < 24; seed++) {
      const run = setDeck(db, createRun(db, seed), id);
      expect(run.deck.every(c => matches(c.defId))).toBe(true);
      for (const n of availableNodes(run)) {
        const entered = enterNode(db, run, n.id);
        expect(entered.deck.every(c => matches(c.defId))).toBe(true);
        expect(entered.deck.filter((c, i) => c.defId !== run.deck[i]?.defId)).toHaveLength(1);
      }
      for (const era of ERAS) {
        for (const tier of ['normal', 'elite', 'boss'] as const) {
          const choices = rollCardChoices(db, era, tier, seed, 3, id).value;
          expect(new Set(choices).size).toBe(3);
          expect(choices.filter(k => isNeutral(db.cards[k]!))).toHaveLength(1);
          expect(choices.filter(k => !isNeutral(db.cards[k]!) && matches(k))).toHaveLength(2);
          if (tier === 'boss') expect(choices.every(k => db.cards[k]?.rarity === 'rare')).toBe(true);
          if (tier !== 'normal') continue;
          const site: RunState = { ...run, act: ERAS.indexOf(era), screen: { type: 'dig', nodeId: 'site', choices } };
          const deep = digDeeper(db, site);
          if (deep.screen.type !== 'dig') throw new Error('left site');
          expect(new Set([...choices,...deep.screen.choices]).size).toBe(6);
          expect(deep.screen.choices.filter(k => isNeutral(db.cards[k]!))).toHaveLength(1);
          expect(deep.screen.choices.filter(k => !isNeutral(db.cards[k]!) && matches(k))).toHaveLength(2);
          expect(deep.screen.choices.filter(k => db.cards[k]?.rarity === 'rare')).toHaveLength(1);
        }
      }
    }
  });

  it('keeps classic open and filters special relics with no upside', () => {
    expect(Object.values(db.cards).every(c => fitsDeck(c, 'classic'))).toBe(true);
    for (const id of special) {
      const run = setDeck(db, base, id);
      for (let rngState = 0; rngState < 50; rngState++) {
        for (const tier of ['boss','elite'] as const) {
          const options = drops({ ...run, rngState }, tier, db);
          expect(isRisk(options[0]!)).toBe(false);
          for (const r of options) {
            if (r in affinities) expect(run.deck.some(c => polarity(r, db.cards[c.defId]!) === 1)).toBe(true);
          }
        }
      }
    }
  });
});

function fight(relics: Relic[], defId = 'hoof') {
  return startCombat(db, { playerHp: 80, playerMaxHp: 80, seed: 42, enemyId: 'coelophysis', relics,
    deck: base.deck.map(c => ({ ...c, defId })) });
}
function play(c: CombatState) { return playCard(db, c, c.hand[0]!.uid); }

describe('risk relics', () => {
  it('gives opposite outcomes for the same relic and only applies it to the opener', () => {
    const a = fight(['crown']);
    expect(play(a).player.block).toBe(3);
    expect(play(play(a)).player.block).toBe(3);
    expect(play(fight(['crown'], 'reed-cut')).enemy.block).toBe(4);
    expect(play(fight(['crown'], 'wing')).player.block).toBe(0);
    expect(affinityPreview(['crown','pollen'], db.cards.hoof!).mark).toBe('+−');
    expect(a.player.block).toBe(0);
  });
  it('shows both sides of each affinity in the preview', () => {
    for (const id of Object.keys(affinities)) {
      const marks = Object.values(db.cards).map(c => affinityPreview([id], c).mark);
      expect(marks).toContain('+');
      expect(marks).toContain('−');
      expect(marks).toContain('');
    }
  });
  it('keeps the downside real through intent calculation and resets temporary energy', () => {
    const a = fight(['amber']);
    expect(a.energy).toBe(5);
    expect(getIntent(db,a).damage).toBeGreaterThan(getIntent(db,fight([])).damage!);
    expect(endTurn(db,a).energy).toBe(3);
    const b = fight(['salt','fossil','sunken']);
    expect([b.energy,b.hand.length,b.player.block]).toEqual([3,4,10]);
    expect(endTurn(db,b).energy).toBe(5);
    const c = fight(['fire','scent','spark','mist']);
    expect(c.player.statuses).toMatchObject({ strength: 2, weak: 1 });
    expect(c.enemy.statuses).toMatchObject({ strength: 3, bleed: 4 });
    expect([c.enemy.block,c.energy,c.hand.length]).toEqual([6,4,8]);
  });
});

describe('dinosaur openers', () => {
  it('uses the first cut to strengthen the next defensive card', () => {
    const c = fight([], 'hunt-cut');
    c.hand[1]!.defId = 'hunt-stalk';
    expect(play(play(c)).player.block).toBe(7);
    expect(play(fight([], 'hunt-stalk')).player.block).toBe(5);
  });
  it('adds a second hit after building block', () => {
    const c = fight([], 'herd-stand');
    c.hand[1]!.defId = 'herd-rush';
    expect(play(play(c)).enemy.hp).toBe(play(fight([], 'herd-rush')).enemy.hp - 3);
  });
  it('applies both sides of the obsidian tooth to the correct opener', () => {
    expect(play(fight(['obsidian'], 'hunt-cut')).energy).toBe(3);
    expect(play(fight(['obsidian'], 'herd-stand')).enemy.statuses.strength).toBe(1);
  });
});
