import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import {
  companionIds, companions, effectText, maxBond, previewCall, stage, stages, thresholds,
  type Companion, type CompanionId,
} from '@/engine/companions';
import type { CombatState } from '@/engine/types';
import { useGameActions } from '@/state/selectors';
import { AppText, BottomSheet, Button, colors } from '@/ui';
import portraits from '@/ui/illustrations/companions.json';

function Portrait({ id, level, size = 46 }: { id: CompanionId; level: number; size?: number }) {
  const uri = portraits[(id + level) as keyof typeof portraits];
  return <Image source={{ uri }} accessible={false}
    style={{ width: size, height: size, borderRadius: size / 4, borderColor: colors.borderStrong, borderWidth: 1 }} />;
}

function progress(bond: number) {
  return bond === maxBond ? 'Volle Bindung' : 'Bindung ' + bond + '/' + thresholds[stage(bond) + 1];
}

function Growth({ pet }: { pet: Companion }) {
  const { id, bond } = pet;
  const d = companions[id];
  const level = stage(bond);
  return (
    <View style={styles.growth}>
      {thresholds.map((at, i) => (
        <View key={at} style={[styles.step, level === i && styles.active]}>
          <Portrait id={id} level={i} size={56} />
          <AppText variant="caption" tone={level === i ? 'accent' : 'secondary'}>{i ? at+' Siege' : 'Start'}</AppText>
          <AppText variant="label">{d.power[i]} {id === 'taro' ? 'Block' : id === 'zefi' ? 'Karten' : 'Schaden'}</AppText>
        </View>
      ))}
    </View>
  );
}

export function TravelCompanion({ pet, start, reduce }: { pet?: Companion; start: boolean; reduce: boolean }) {
  const { recruit } = useGameActions();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<CompanionId>('kiro');
  if (!start && !pet) return null;
  const d = companions[id];
  const bond = pet?.id === id ? pet.bond : 0;
  const close = () => setOpen(false);
  return <>
    <Pressable accessibilityRole="button" testID="companion-picker" style={[styles.row, !pet && styles.active]}
      onPress={() => { setId(pet?.id ?? 'kiro'); setOpen(true); }}>
      {pet ? <>
        <Portrait id={pet.id} level={stage(pet.bond)} size={36} />
        <View style={styles.fill}>
          <AppText variant="label" tone="accent">{companions[pet.id].name} · {stages[stage(pet.bond)]}</AppText>
          <AppText variant="caption">{companions[pet.id].skill} · {progress(pet.bond)}</AppText>
        </View>
      </> : <>
        <View style={styles.portraits}>{companionIds.map(key => <Portrait key={key} id={key} level={0} size={29} />)}</View>
        <AppText variant="label" style={styles.fill} tone="accent">Begleiter wählen</AppText>
      </>}
      <AppText tone="accent" variant="subheading">›</AppText>
    </Pressable>
    {open && <BottomSheet title={start ? 'Wähle deinen Begleiter' : 'Dein Begleiter'} visible
      onClose={close} reducedMotion={reduce} footer={start ? <>
        <Button fullWidth label={d.name+' mitnehmen'} testID="recruit" onPress={() => { recruit(id); close(); }} />
        <Button fullWidth label="Ohne Begleiter" testID="travel-alone" variant="ghost" onPress={() => { recruit(); close(); }} />
      </> : <Button fullWidth label="Zur Karte" onPress={close} />}>
      {start && <View style={styles.growth}>{companionIds.map(key =>
        <Pressable key={key} testID={'pet-'+key} accessibilityRole="radio" accessibilityState={{ checked: key === id }}
          style={[styles.step, key === id && styles.active]} onPress={() => setId(key)}>
          <Portrait id={key} level={0} size={48} />
          <AppText variant="label" tone={key === id ? 'accent' : 'secondary'}>{companions[key].name}</AppText>
        </Pressable>)}</View>}
      <View style={styles.hero}>
        <Portrait id={id} level={stage(bond)} size={92} />
        <View style={styles.fill}>
          <AppText variant="heading" tone="accent">{d.name}</AppText>
          <AppText variant="bodyStrong">{d.species}</AppText>
          <AppText variant="label" tone="accent">{effectText(id, d.power[stage(bond)])}</AppText>
          <AppText variant="caption" tone="secondary">{stages[stage(bond)]} · {progress(bond)}</AppText>
        </View>
      </View>
      <AppText variant="bodyStrong" tone="accent">{d.skill} · 1 Energie · einmal pro Kampf</AppText>
      <AppText>{d.rule}</AppText>
      <Growth pet={{ id, bond }} />
      <AppText variant="caption" tone="secondary">
        Tippe im Kampf neben deinen LP auf das Porträt. Siege mit Einsatz stärken eure Bindung für diese Expedition. Nach dem Aufbruch bleibt ihr zusammen.
      </AppText>
    </BottomSheet>}
  </>;
}

export function BondReward({ pet }: { pet: Companion }) {
  const { id, bond } = pet;
  const d = companions[id];
  const level = stage(bond);
  const grew = level > stage(bond - 1);
  return <View style={[styles.row, grew && styles.active]} testID="bond-gained">
    <Portrait id={id} level={level} size={grew ? 66 : 42} />
    <View style={styles.fill}>
      <AppText variant="bodyStrong" tone="accent">{grew ? d.name+' ist gewachsen!' : d.name+' · +1 Bindung'}</AppText>
      <AppText variant="caption">{grew ? stages[level]+' · '+effectText(id, d.power[level]) : progress(bond)}</AppText>
    </View>
  </View>;
}

export function BattleCompanion({ pet, combat, locked, call, reduce }: {
  pet: Companion; combat: CombatState; locked: boolean; call: (name: string) => void; reduce: boolean;
}) {
  const [open, setOpen] = useState(false);
  const d = companions[pet.id];
  const level = stage(pet.bond);
  const { cost, power, blocked } = previewCall(combat, pet);
  const close = () => setOpen(false);
  return <>
    <Pressable testID="battle-pet" accessibilityRole="button" accessibilityLabel={d.name+', '+(blocked ?? d.skill)}
      disabled={locked} style={[styles.slot, !blocked && styles.active, combat.companionUsed && styles.spent]}
      onPress={() => setOpen(true)}>
      <Portrait id={pet.id} level={level} size={43} />
      <AppText variant="caption" tone={blocked ? 'secondary' : 'accent'}>
        {combat.companionUsed ? 'Genutzt' : d.name}
      </AppText>
    </Pressable>
    {open && !locked && <BottomSheet title={d.name+' · '+d.skill} visible onClose={close} reducedMotion={reduce}
      footer={<>
        <Button fullWidth testID="call-pet" disabled={!!blocked} label={blocked ?? d.name+' rufen · '+cost+' Energie'}
          onPress={() => { close(); call(d.name+' · '+d.skill); }} />
        <Button fullWidth variant="ghost" testID="pet-close" onPress={close} label="Zurück" />
      </>}>
      <View style={styles.hero}>
        <Portrait id={pet.id} level={level} size={86} />
        <View style={styles.fill}>
          <AppText variant="caption" tone="secondary">{stages[level]} · {progress(pet.bond)}</AppText>
          <AppText variant="subheading" tone="accent">{effectText(pet.id, power)}</AppText>
        </View>
      </View>
      <AppText>{d.rule}</AppText>
      <AppText variant="caption" tone="secondary">Ein Einsatz pro Kampf. Der Ruf zählt nicht als gespielte Karte.</AppText>
    </BottomSheet>}
  </>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 5, minHeight: 46,
    backgroundColor: colors.surfaceRaised, borderRadius: 9, borderWidth: 1, borderColor: colors.borderStrong },
  portraits: { flexDirection: 'row', gap: 2 },
  growth: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 10, gap: 4, backgroundColor: colors.surfaceRaised,
    borderWidth: 1, borderColor: colors.borderStrong },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  fill: { flex: 1, gap: 2 },
  slot: { padding: 3, minWidth: 55, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong },
  active: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  spent: { opacity: 0.65 },
});
