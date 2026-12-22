import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { CONTENT } from '@/data';
import { instanceDef } from '@/engine/evolution';
import { RELICS } from '@/engine/expedition';
import { canAfford, currentSite, offers, sites, type Offer } from '@/engine/sites';
import type { RunState } from '@/engine/types';
import { RelicRow } from '@/features/ExpeditionKit';
import { useGameActions } from '@/state/selectors';
import { AppText, BottomSheet, Button, colors, getCardView } from '@/ui';
import { FossilArtwork } from '@/ui/components/FossilArtwork';
import art from '@/ui/illustrations/sites.json';

function label(o: Offer) {
  switch(o.service) {
    case 'rest': return 'Bis zu 12 LP heilen';
    case 'gather': return '12 Bernstein sammeln';
    case 'egg': return 'Ei mitnehmen';
    case 'card': return 'Karte nehmen';
    case 'relic': return 'Relikt nehmen';
    case 'remove': return 'Karte entfernen';
  }
}

export function SiteSheet({ run, close, reduced }: {run: RunState; close: () => void; reduced: boolean}) {
  const {visit} = useGameActions();
  const [picked, setPicked] = useState<Offer>();
  const [uid, select] = useState('');
  const [receipt, setReceipt] = useState('');
  const site = currentSite(run);
  if (!site || !run.currentNodeId) return null;
  const stock = offers(CONTENT,run);
  const target = run.deck.find(c=>c.uid===uid);
  const name = target && getCardView(instanceDef(CONTENT,target)!,target.upgraded).name;
  function confirm() {
    if (!picked || !run.currentNodeId) return;
    const result = picked.relic ? RELICS[picked.relic][0] : picked.service === 'egg' ? 'Ei · Noch drei Siege'
      : picked.card ? CONTENT.cards[picked.card]!.name : picked.service === 'remove' ? name+' entfernt'
      : picked.service === 'rest' ? '+'+Math.min(12,run.maxHp-run.hp)+' LP' : '+12 Bernstein';
    visit({nodeId:run.currentNodeId,service:picked.service,uid});
    setReceipt(result);
    setPicked(undefined);
    select('');
  }
  return <BottomSheet title={sites[site][0]} visible onClose={close} reducedMotion={reduced}
    footer={picked ? <>
      <Button fullWidth label={picked.service==='remove' ? (name ? name+' entfernen' : 'Karte wählen') : label(picked)}
        disabled={picked.service==='remove' && !target} onPress={confirm} testID="site-confirm"/>
      <Button fullWidth variant="ghost" label="Zurück" onPress={()=>{setPicked(undefined);select('');}}/>
    </> : <Button fullWidth label="Zur Karte" variant="secondary" onPress={close} testID="site-close"/>}>
    {!picked && <Image source={{uri:art[site]}} style={styles.scene} accessible={false}/>}
    <AppText variant="bodyStrong" tone="accent">{run.amber ?? 0} Bernstein · {run.hp}/{run.maxHp} LP</AppText>
    {!picked && <AppText tone="secondary">{sites[site][2]}</AppText>}
    {receipt && !picked && <AppText tone="success" accessibilityLiveRegion="polite" testID="site-receipt">✓ {receipt}</AppText>}
    {!stock.length && <AppText>Hier ist alles erledigt. Deine Expedition kann weitergehen.</AppText>}
    {(picked ? [picked] : stock).map(o=>{
      const def = o.card ? CONTENT.cards[o.card] : undefined;
      const price = o.cost>0 ? ` · ${o.cost} Bernstein` : o.hp<0 ? ` · −${-o.hp} LP` : '';
      return <View style={styles.offer} key={o.service}>
        {def && <View style={styles.row}>
          <View style={styles.photo}><FossilArtwork cardId={def.id} fossilId={def.fossilId} emoji={def.emoji}/></View>
          <View style={styles.text}>
            <AppText variant="bodyStrong" tone="accent">{def.name} · {def.cost} Energie</AppText>
            <AppText variant="caption">{getCardView(def,false).text}</AppText>
          </View>
        </View>}
        {o.relic && <RelicRow id={o.relic} deck={run.deck}/>}
        {picked ? <AppText tone="accent">{label(o)}{price}</AppText> :
          <Button fullWidth label={label(o)+price} testID={'site-'+o.service} disabled={!canAfford(run,o)}
            onPress={()=>setPicked(o)} variant={o.service==='gather' ? 'secondary':'primary'}/>}
        {!canAfford(run,o) && <AppText variant="caption" tone="secondary">{o.cost>(run.amber??0) ? 'Zu wenig Bernstein' :
          o.hp>0 ? 'Bereits volle LP' : o.hp+run.hp<=0 ? 'Zu wenig LP' : 'Mindestens fünf Karten benötigt'}</AppText>}
      </View>;
    })}
    {picked?.service==='remove' && <>
      <AppText tone="secondary">Wähle ein Exemplar. Mindestens fünf Karten und ein Angriff bleiben im Deck.</AppText>
      {run.deck.map(c=>{
        const def = instanceDef(CONTENT,c)!;
        const blocked = !run.deck.some(x=>x.uid!==c.uid && CONTENT.cards[x.defId]?.type==='attack');
        return <Pressable key={c.uid} onPress={()=>select(c.uid)} disabled={blocked}
          testID={'cut-'+c.uid} accessibilityRole="radio" accessibilityState={{checked:uid===c.uid,disabled:blocked}}
          style={[styles.offer,uid===c.uid && styles.chosen]}>
          <AppText variant="bodyStrong" tone={blocked?'muted':'accent'}>{uid===c.uid?'✓ ':''}{getCardView(def,c.upgraded).name}</AppText>
          <AppText variant="caption">{getCardView(def,c.upgraded).text}</AppText>
        </Pressable>;
      })}
    </>}
  </BottomSheet>;
}

const styles = StyleSheet.create({
  scene:{width:'100%',aspectRatio:2.3,borderRadius:12},
  offer:{padding:10,borderWidth:1,borderColor:colors.borderStrong,borderRadius:10,gap:8,backgroundColor:colors.surfaceRaised},
  chosen:{backgroundColor:colors.accentSoft,borderColor:colors.accent},
  row:{flexDirection:'row',gap:10,alignItems:'center'},
  photo:{width:62,height:74,borderRadius:8,overflow:'hidden'},
  text:{flex:1,gap:3},
});
