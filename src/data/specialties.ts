import type { CardDef, CardEffect, CardTag, Era, Rarity, StatusId } from '@/engine/types';

const counter = (amount: number): CardEffect => ({ type: 'riposte', amount });
const hit = (amount: number, hits = 1): CardEffect => ({ type: 'damage', amount, hits });
const guard = (amount: number): CardEffect => ({ type: 'block', amount });
const draw = (amount: number): CardEffect => ({ type: 'draw', amount });
const energy = (amount: number): CardEffect => ({ type: 'energy', amount });
const heal = (amount: number): CardEffect => ({ type: 'heal', amount });
const status = (status: StatusId, amount: number): CardEffect =>
  ({ type: 'status', status, amount, target: status === 'strength' ? 'self' : 'enemy' });
const ifBleeding = (effect: CardEffect): CardEffect =>
  ({ type: 'conditional', condition: { kind: 'enemyHasStatus', status: 'bleed' }, then: [effect] });
const ifGuarded = (effect: CardEffect): CardEffect =>
  ({ type: 'conditional', condition: { kind: 'playerBlockAtLeast', value: 5 }, then: [effect] });
const chain = (amount: number): CardEffect =>
  ({ type: 'damage', amount, scaling: { per: 'cardsPlayedThisTurn', amount: 2, max: 6 } });
const dive = (amount: number): CardEffect => ({ type: 'damage', amount, pierce: true });
const first = (effect: CardEffect): CardEffect =>
  ({ type: 'conditional', condition: { kind: 'firstAttackThisTurn' }, then: [effect] });

function card(era: Era, rarity: Rarity, id: string, name: string, fossilId: string, tag: CardTag,
  type: CardDef['type'], cost: number, effects: CardEffect[], upgrade: CardEffect[], exhaust = false): CardDef {
  const tags: CardTag[] = [tag];
  if (tag === 'pack') {
    tags.push('carnivore');
    if (era === 'eiszeit') tags.push('mammal');
  }
  const specialist = tag === 'carnivore' || tag === 'herbivore' || tag === 'invertebrate' ? tag : undefined;
  return { specialist, id, name, fossilId, era, type, cost, tags, rarity, effects, upgrade: { effects: upgrade }, exhaust,
    emoji: tag === 'invertebrate' ? '🐚' : tag === 'plant' ? '🌿' : tag === 'marine' ? '🌊' : tag === 'flyer' ? '🪽' : '🐾' };
}

export const SPECIALTIES: CardDef[] = [
  card('trias','rare','thermal','Thermik','eudimorphodon','flyer','support',1,[energy(2),draw(2)],[energy(2),draw(3)],true),
  card('jura','rare','abyss','Tiefseebiss','liopleurodon','marine','attack',2,[dive(10),ifBleeding(hit(8))],[dive(13),ifBleeding(hit(9))]),
  card('kreide','rare','ambush','Rudelfalle','velociraptor','pack','attack',2,[hit(5,3),ifBleeding(heal(4))],[hit(6,3),ifBleeding(heal(5))]),
  card('eiszeit','rare','frost','Frostpanzer','glyptodon','mammal','defense',2,[guard(13),draw(2)],[guard(17),draw(2)]),
  card('trias','common','reed-cut','Klingenhalm','equisetites','plant','attack',1,[hit(6)],[hit(9)]),
  card('trias','common','bark','Borkenschild','dicroidium','plant','defense',1,[guard(5)],[guard(8)]),
  card('trias','common','flank','Flankenschutz','coelophysis','pack','defense',1,[guard(5),ifBleeding(guard(3))],[guard(7),ifBleeding(guard(4))]),
  card('trias','uncommon','tide-wall','Wellenbrecher','placodus','marine','defense',1,[guard(4),ifBleeding(draw(1))],[guard(6),ifBleeding(draw(1))]),
  card('trias','uncommon','updraft','Aufwind','eudimorphodon','flyer','support',1,[draw(2),energy(1)],[draw(3),energy(1)],true),
  card('trias','uncommon','spores','Sporenwolke','equisetites','plant','support',1,[status('weak',2),draw(1)],[status('weak',2),draw(2)],true),
  card('trias','rare','canopy','Blätterdach','dicroidium','plant','defense',2,[guard(12),heal(4)],[guard(15),heal(6)],true),
  card('trias','rare','encircle','Kesseljagd','coelophysis','pack','attack',2,[chain(10),status('vulnerable',2)],[chain(13),status('vulnerable',2)]),

  card('jura','common','fin','Flossenschlag','stenopterygius','marine','attack',1,[hit(5)],[hit(8)]),
  card('jura','common','glide','Gleitflug','archaeopteryx','flyer','defense',1,[guard(5)],[guard(8)]),
  card('jura','common','tuck','Abtauchen','plesiosaurus','marine','defense',1,[guard(5)],[guard(8)]),
  card('jura','uncommon','jet','Düsenstoß','dactylioceras','marine','attack',1,[hit(3),ifBleeding(energy(1))],[hit(5),ifBleeding(energy(1))]),
  card('jura','uncommon','seed','Ginkgosaat','ginkgo','plant','attack',1,[hit(5),ifGuarded(hit(5))],[hit(7),ifGuarded(hit(6))]),
  card('jura','uncommon','bank','Steilkurve','dimorphodon','flyer','defense',1,[guard(4),draw(1)],[guard(6),draw(1)]),
  card('jura','rare','roots','Tiefwurzeln','ginkgo','plant','attack',2,[{type:'damage',amount:11,scaling:{per:'playerBlock',amount:1,max:12}}],[{type:'damage',amount:14,scaling:{per:'playerBlock',amount:1,max:14}}]),
  card('jura','rare','swoop','Sturzflug','dimorphodon','flyer','attack',2,[dive(12),first(guard(4))],[dive(16),first(guard(6))]),

  card('kreide','common','wing','Flügelschlag','pteranodon','flyer','attack',1,[dive(6)],[dive(9)]),
  card('kreide','common','snap','Raptorbiss','velociraptor','pack','attack',1,[hit(5),status('bleed',1)],[hit(8),status('bleed',1)]),
  card('kreide','common','wind','Formationsflug','quetzalcoatlus','flyer','defense',1,[guard(5),ifGuarded(draw(1))],[guard(7),ifGuarded(draw(1))]),
  card('kreide','uncommon','chase','Hetzjagd','velociraptor','pack','attack',1,[hit(4),status('bleed',2)],[hit(7),status('bleed',2)]),
  card('kreide','uncommon','signal','Warnruf','velociraptor','pack','defense',1,[guard(5),draw(1),ifBleeding(heal(1))],[guard(7),draw(1),ifBleeding(heal(2))]),
  card('kreide','uncommon','gust','Windstoß','pteranodon','flyer','attack',1,[hit(5),first(status('weak',1))],[hit(7),first(status('weak',1))]),
  card('kreide','rare','bloom','Wasserblüte','archaefructus','plant','support',1,[guard(6),energy(2),draw(2)],[guard(8),energy(2),draw(3)],true),
  card('kreide','rare','storm','Sturmfront','quetzalcoatlus','flyer','attack',2,[hit(5,3),ifGuarded(energy(1))],[hit(6,3),ifGuarded(energy(1))]),

  card('eiszeit','common','hoof','Hirschtritt','megaloceros','mammal','attack',1,[hit(5)],[hit(8)]),
  card('eiszeit','common','hide','Winterfell','ovibos','mammal','defense',1,[guard(5)],[guard(8)]),
  card('eiszeit','common','pounce','Hyänensprung','crocuta-spelaea','pack','attack',1,[hit(4),ifBleeding(draw(1))],[hit(7),ifBleeding(draw(1))]),
  card('eiszeit','uncommon','tusk','Stoßzahnhieb','mammuthus','mammal','attack',2,[hit(10),ifGuarded(hit(5))],[hit(13),ifGuarded(hit(6))]),
  card('eiszeit','uncommon','winter','Winterruhe','ursus-spelaeus','mammal','support',1,[heal(4),guard(4)],[heal(6),guard(6)],true),
  card('eiszeit','uncommon','sentinel','Rudelwache','crocuta-spelaea','pack','defense',1,[guard(4),ifBleeding(guard(4))],[guard(5),ifBleeding(guard(6))]),
  card('eiszeit','rare','avalanche','Lawinenstoß','coelodonta','mammal','attack',2,[hit(12),status('weak',2)],[hit(16),status('weak',2)]),
  card('eiszeit','rare','alpha','Leithyäne','crocuta-spelaea','pack','support',1,[status('strength',1),draw(2)],[status('strength',2),draw(2)],true),
  card('trias','common','hunt-cut','Reißklaue','coelophysis','carnivore','attack',1,[hit(4),status('bleed',1)],[hit(6),status('bleed',2)]),
  card('trias','common','hunt-stalk','Anpirschen','herrerasaurus','carnivore','defense',1,[guard(5),ifBleeding(guard(2))],[guard(7),ifBleeding(guard(3))]),
  card('jura','uncommon','hunt-leap','Jagdsprung','allosaurus','carnivore','attack',1,[hit(6),ifBleeding(hit(4))],[hit(8),ifBleeding(hit(6))]),
  card('jura','uncommon','hunt-cry','Kammruf','dilophosaurus','carnivore','support',1,[status('weak',1),ifBleeding(draw(2))],[status('weak',2),ifBleeding(draw(2))]),
  card('kreide','rare','hunt-bite','Knochenbrecher','tyrannosaurus','carnivore','attack',2,[hit(13),ifBleeding(status('vulnerable',2))],[hit(17),ifBleeding(status('vulnerable',2))]),
  card('kreide','rare','hunt-fish','Flussjagd','spinosaurus','carnivore','attack',1,[dive(7),ifBleeding(energy(1))],[dive(10),ifBleeding(energy(1))]),
  card('trias','common','herd-rush','Ansturm','plateosaurus','herbivore','attack',1,[hit(5),ifGuarded(hit(3))],[hit(7),ifGuarded(hit(4))]),
  card('trias','common','herd-stand','Breiter Stand','plateosaurus','herbivore','defense',1,[guard(6)],[guard(9)]),
  card('jura','uncommon','herd-tail','Stachelpendel','kentrosaurus','herbivore','attack',1,[hit(6),ifGuarded(status('weak',1))],[hit(9),ifGuarded(status('weak',1))]),
  card('jura','uncommon','herd-sun','Sonnenplatten','stegosaurus','herbivore','defense',1,[ifGuarded(draw(1)),guard(7)],[ifGuarded(draw(2)),guard(8)]),
  card('kreide','rare','herd-horn','Dreihornstoß','triceratops','herbivore','attack',2,[hit(11),ifGuarded(hit(4,2))],[hit(14),ifGuarded(hit(5,2))]),
  card('kreide','rare','herd-wall','Panzerkeule','ankylosaurus','herbivore','defense',2,[guard(13),{type:'riposte',amount:6}],[guard(16),{type:'riposte',amount:9}]),

  // Ammoniten – erst die Schale schließen, dann aus der Deckung beschleunigen.
  card('jura','common','coil-jet','Rückstoß','dactylioceras','invertebrate','attack',1,[chain(4)],[chain(7)]),
  card('jura','common','shell-hide','Schalenwehr','dactylioceras','invertebrate','defense',1,[guard(4),counter(2)],[guard(6),counter(3)]),
  card('jura','uncommon','ink-cloud','Tintenwolke','dactylioceras','invertebrate','support',1,[status('weak',1),draw(1)],[status('weak',1),draw(2)]),
  card('jura','common','ram-shell','Rammspirale','dactylioceras','invertebrate','attack',1,[hit(5),ifGuarded(counter(4))],[hit(7),ifGuarded(counter(5))]),
  card('jura','uncommon','sun-drift','Auftrieb','dactylioceras','invertebrate','support',0,[draw(2)],[draw(3)],true),
  card('jura','uncommon','kelp-veil','Tangschleier','dactylioceras','invertebrate','defense',0,[guard(3),counter(1)],[guard(4),counter(2)]),
  card('jura','rare','spiral','Strudelstoß','dactylioceras','invertebrate','attack',2,[chain(5),chain(5)],[chain(7),chain(7)]),
  card('jura','rare','deep-rise','Tiefendruck','dactylioceras','invertebrate','defense',2,[guard(10),counter(8),draw(1)],[guard(13),counter(10),draw(1)]),

  card('jura','common','hunt-gap','Kluftsprung','allosaurus','carnivore','attack',1,[hit(5),first(status('bleed',2))],[hit(7),first(status('bleed',3))]),
  card('kreide','uncommon','hunt-rain','Regenbrüllen','spinosaurus','carnivore','support',1,[status('bleed',2),status('weak',1)],[status('bleed',3),status('weak',2)]),
  card('jura','common','herd-nest','Brutschutz','stegosaurus','herbivore','defense',1,[guard(5),counter(2)],[guard(7),counter(3)]),
  card('kreide','uncommon','herd-plow','Bahnbrecher','triceratops','herbivore','attack',1,[dive(6),ifGuarded(draw(1))],[dive(9),ifGuarded(draw(1))]),

  card('trias','common','shoot','Halmstoß','equisetites','plant','attack',1,[hit(4),guard(3)],[hit(6),guard(4)]),
  card('trias','uncommon','tendril','Farnschlinge','dicroidium','plant','defense',1,[guard(5),status('weak',1)],[guard(8),status('weak',1)]),
  card('jura','uncommon','gold-leaf','Goldlaub','ginkgo','plant','support',0,[ifGuarded(draw(2))],[ifGuarded(draw(3))],true),
  card('kreide','rare','lake-bloom','Seeblüte','archaefructus','plant','support',1,[heal(4),ifGuarded(energy(2))],[heal(6),ifGuarded(energy(2))],true),
  card('trias','common','foam','Gischtbiss','nothosaurus','marine','attack',1,[dive(5),status('bleed',1)],[dive(7),status('bleed',2)]),
  card('jura','common','reef','Riffdeckung','plesiosaurus','marine','defense',1,[guard(6),ifBleeding(draw(1))],[guard(9),ifBleeding(draw(1))]),
  card('jura','uncommon','trench','Grabenjagd','liopleurodon','marine','attack',2,[hit(6,2),ifBleeding(status('weak',2))],[hit(8,2),ifBleeding(status('weak',2))]),
  card('kreide','rare','breaker','Brandungsbruch','mosasaurus','marine','attack',2,[dive(12),ifBleeding(dive(8))],[dive(16),ifBleeding(dive(9))]),
  card('trias','common','skim','Tiefflug','eudimorphodon','flyer','attack',1,[hit(5),first(draw(1))],[hit(8),first(draw(1))]),
  card('jura','uncommon','cliff','Klippensprung','dimorphodon','flyer','attack',1,[dive(5),first(status('vulnerable',1))],[dive(8),first(status('vulnerable',1))]),
  card('kreide','uncommon','storm-ride','Sturmritt','pteranodon','flyer','defense',1,[guard(5),draw(1)],[guard(8),draw(1)]),
  card('kreide','rare','sunrise','Morgenrot','quetzalcoatlus','flyer','attack',2,[dive(12),first(energy(1))],[dive(16),first(energy(1))]),
  card('eiszeit','common','snow-paw','Schneepfote','smilodon','mammal','attack',1,[hit(5),status('bleed',1)],[hit(8),status('bleed',1)]),
  card('eiszeit','rare','ice-march','Mammuttreck','mammuthus','mammal','attack',2,[chain(11),guard(5)],[chain(14),guard(7)]),
  card('eiszeit','uncommon','ice-pick','Eisbrecher','coelodonta','mammal','attack',1,[dive(6),ifBleeding(draw(1))],[dive(9),ifBleeding(draw(1))]),
  card('eiszeit','common','pass','Passwache','megaloceros','mammal','defense',1,[guard(5),ifGuarded(counter(4))],[guard(7),ifGuarded(counter(6))]),
];
