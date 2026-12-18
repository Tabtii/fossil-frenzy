import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CONTENT as db } from '@/data';
import { bossHint, bossTrait } from '@/engine/bosses';
import { getIntent } from '@/engine/combat';
import { beginDuo, bosses, duoPlay, passDevice, type Duo } from '@/engine/coop';
import { DECKS, deckIds, type DeckId } from '@/engine/expedition';
import { buildHandEntries } from '@/features/battle/hand';
import { confirmAction } from '@/features/shell/confirm';
import { AppText, Button, colors, GameCard, getCardView, Header, IntentBadge, Screen, StatBar, StatusChips, useLayout } from '@/ui';
import { FossilArtwork } from '@/ui/components/FossilArtwork';

function Portrait({ id, size }: {id: string; size: number}) {
  return <View style={[styles.photo,{width:size,height:size}]}><FossilArtwork fossilId={id} emoji="◆" /></View>;
}

function PickDeck({seat, id, pick}: {seat: number; id: DeckId; pick: (id: DeckId) => void}) {
  return <View style={styles.box}>
    <AppText variant="bodyStrong">Spieler {seat} · {DECKS[id].name}</AppText>
    <View style={styles.row}>
      {deckIds.map(k => <Pressable key={k} testID={`duo-${seat}-${k}`} accessibilityRole="radio"
        accessibilityLabel={DECKS[k].name} accessibilityState={{checked:id===k}}
        onPress={()=>pick(k)} style={[styles.tile, id===k && styles.chosen]}>
        <FossilArtwork fossilId={DECKS[k].art} emoji="◆" />
      </Pressable>)}
    </View>
    <AppText variant="caption" tone="secondary">{DECKS[id].hint}</AppText>
  </View>;
}

export default function Coop() {
  const [first, setFirst] = useState<DeckId>('plant');
  const [second, setSecond] = useState<DeckId>('mammal');
  const [boss, setBoss] = useState<typeof bosses[number]>('postosuchus');
  const [game, setGame] = useState<Duo | null>(null);
  const [uid, select] = useState('');
  const {contentWidth} = useLayout();
  const enemy = db.enemies[boss]!;
  const start = () => { select(''); setGame(beginDuo(db, first, second, boss, Date.now())); };
  const home = () => router.canGoBack() ? router.back() : router.replace('/');
  const reset = () => { select(''); setGame(null); };
  const quit = () => confirmAction({title:'Bossjagd beenden?',message:'Dieser lokale Kampf wird nicht gespeichert.',confirmLabel:'Beenden',onConfirm:reset});

  if (!game) return <Screen scroll testID="duo-setup" header={<Header title="Koop · Bossjagd" onBack={home} />}
    footer={<Button fullWidth label="Gemeinsam antreten" onPress={start} testID="duo-start" />} contentStyle={styles.body}>
    <AppText tone="secondary">Ein Gerät, zwei Decks. Ihr teilt 68 LP und Block. Pro Runde spielt ihr nacheinander mit je 2 Energie. Danach handelt der Boss.</AppText>
    <PickDeck seat={1} id={first} pick={setFirst} />
    <PickDeck seat={2} id={second} pick={setSecond} />
    <View style={styles.box}>
      <AppText variant="bodyStrong">Boss · {enemy.name}</AppText>
      <View style={styles.row}>
        {bosses.map(k => <Pressable key={k} testID={`duo-boss-${k}`} accessibilityRole="radio"
          accessibilityLabel={db.enemies[k]!.name} accessibilityState={{checked:k===boss}}
          onPress={()=>setBoss(k)} style={[styles.tile,k===boss && styles.chosen]}>
          <FossilArtwork fossilId={db.enemies[k]!.fossilId} emoji="◆" />
        </Pressable>)}
      </View>
      <AppText tone="accent" variant="caption">{bossTrait(boss)?.rule}</AppText>
    </View>
    <AppText variant="caption" tone="secondary">Jedes Deck enthält zwei entwickelte Karten und Rudelruf. Die Bossjagd wird nicht gespeichert. Deine Expedition bleibt erhalten.</AppText>
  </Screen>;

  const {combat:c, seat, passing} = game;
  const deck = DECKS[seat === 0 ? first : second];
  const title = `Spieler ${seat+1} · ${deck.name}`;
  if(c.phase !== 'player') return <Screen scroll header={<Header title="Bossjagd" onBack={reset}/>} contentStyle={styles.center}>
    <Portrait id={enemy.fossilId} size={160}/>
    <AppText variant="title" align="center">{c.phase === 'won' ? 'Gemeinsam gesiegt!' : 'Die Jagd ist vorbei'}</AppText>
    <AppText>{enemy.name} · Runde {c.turn}</AppText>
    <AppText tone="secondary">Team {c.player.hp} LP · Boss {c.enemy.hp} LP</AppText>
    <Button label="Revanche" onPress={start} fullWidth testID="duo-replay"/>
    <Button label="Neu zusammenstellen" onPress={reset} variant="secondary" fullWidth/>
  </Screen>;
  if(passing) return <Screen scroll header={<Header title={`Runde ${c.turn}`} onBack={quit}/>} contentStyle={styles.center}>
    <Portrait id={deck.art} size={140}/>
    <AppText tone="accent" variant="overline">Gerät weitergeben</AppText>
    <AppText variant="heading" align="center">{title}</AppText>
    <AppText>{c.player.hp} LP · {c.player.block} Block · {c.energy} Energie</AppText>
    <AppText align="center" tone="secondary">{seat ? 'Dein Partner hat vorgelegt. Nach deinem Zug handelt der Boss.' : 'Der Boss hat gehandelt. Ihr beginnt eine neue Runde.'}</AppText>
    <Button fullWidth label="Hand aufdecken" testID="duo-ready" onPress={()=>setGame({...game,passing:false})}/>
  </Screen>;

  const hand = buildHandEntries(db,c);
  const card = hand.find(x=>x.uid===uid);
  const play = () => { if(card?.affordable) {setGame(duoPlay(db,game,card.uid)); select('');} };
  const pass = () => {setGame(passDevice(db,game));select('');};
  const intent = getIntent(db,c);
  return <Screen scroll testID="duo-fight" header={<Header title={title} subtitle={`Runde ${c.turn} · ${c.energy} Energie`} onBack={quit}/>}
    contentStyle={styles.body} footer={<View style={styles.row}>
      <Button style={styles.flex} disabled={!card?.affordable} label="Spielen" onPress={play} testID="duo-play"/>
      <Button style={styles.flex} variant="secondary" label={seat ? 'Boss am Zug' : 'Weitergeben'} onPress={pass} testID="duo-pass"/>
    </View>}>
    <View style={styles.box}>
      <View style={styles.row}>
        <Portrait id={enemy.fossilId} size={68}/>
        <View style={styles.flex}><AppText variant="bodyStrong">{enemy.name}</AppText><IntentBadge intent={intent}/></View>
      </View>
      <StatBar value={c.enemy.hp} max={c.enemy.maxHp} block={c.enemy.block}/>
      <StatusChips statuses={c.enemy.statuses}/>
      <AppText variant="caption" tone="accent">{bossTrait(boss)?.name} · {bossHint(c)}</AppText>
    </View>
    <View style={styles.box}>
      <AppText variant="label">Team · {c.energy} Energie</AppText>
      <StatBar value={c.player.hp} max={c.player.maxHp} block={c.player.block}/>
      <StatusChips statuses={c.player.statuses}/>
    </View>
    <ScrollView horizontal key={seat} contentContainerStyle={styles.row} showsHorizontalScrollIndicator>
      {hand.map((h,i)=><GameCard key={h.uid} testID={`duo-card-${i}`} def={h.def} upgraded={h.upgraded}
        size="hand" compactRules width={Math.min(112,Math.floor(contentWidth/3.2))} selected={uid===h.uid} unaffordable={!h.affordable}
        previewDamage={h.previewDamage} onPress={()=>select(h.uid)} />)}
    </ScrollView>
    {card ? <AppText variant="caption">{card.def.name} · {getCardView(card.def,card.upgraded).text}</AppText> :
      <AppText variant="caption" tone="secondary">{seat ? 'Nach deinem Zug handelt der Boss.' : 'Bis zu 1 übrige Energie geht an Spieler 2.'} Wische seitlich für weitere Karten.</AppText>}
  </Screen>;
}
const styles = StyleSheet.create({
  body:{gap:10}, center:{flexGrow:1,justifyContent:'center',alignItems:'center',gap:16},
  row:{flexDirection:'row',gap:7,alignItems:'center'}, flex:{flex:1},
  box:{backgroundColor:colors.surfaceRaised,padding:10,borderWidth:1,borderColor:colors.borderStrong,borderRadius:12,gap:6},
  photo:{borderRadius:12,overflow:'hidden'},
  tile:{flex:1,aspectRatio:0.9,overflow:'hidden',borderRadius:8,borderColor:colors.border,borderWidth:2},
  chosen:{borderColor:colors.accent,borderWidth:3},
});
