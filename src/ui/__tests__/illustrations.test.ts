import { expect, it } from '@jest/globals';
import { CONTENT } from '@/data';
import { relicIds } from '@/engine/expedition';
import first from '../illustrations/actions.json';
import second from '../illustrations/actions2.json';
import newRelics from '../illustrations/relics4.json';
import fourth from '../illustrations/actions4.json';
import third from '../illustrations/actions3.json';
import extra from '../illustrations/relics3.json';
import original from '../illustrations/relics.json';

it('gives each action its own scene and leaves species portraits to the fossil atlas', () => {
  const actions = Object.values(CONTENT.cards).filter(c => c.id !== c.fossilId);
  const scenes = { ...first, ...second, ...third, ...fourth };
  expect(Object.keys(scenes).sort()).toEqual(actions.map(c => c.id).sort());
  expect(new Set(Object.values(scenes)).size).toBe(actions.length);
});

it('has one separate illustration for each relic', () => {
  const relics = { ...original, ...extra, ...newRelics };
  expect(Object.keys(relics).sort()).toEqual([...relicIds].sort());
  expect(new Set(Object.values(relics)).size).toBe(relicIds.length);
});
