import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeCard } from '@/engine/describe';
import { fusionCost, fusionOffer } from '@/engine/fusion';
import { FossilArtwork } from '@/ui/components/FossilArtwork';
import { CONTENT } from '@/data';
import { REST_HEAL_PERCENT } from '@/engine/run';
import type { Evolution, RunState } from '@/engine/types';
import { usePressGuard, useSticky } from '@/features/shell/hooks';
import * as haptics from '@/lib/haptics';
import { useGameActions, useRun, useSettings } from '@/state/selectors';
import { AppText, BottomSheet, Button, Pill, Screen, spacing, StatBar, Surface, useReduceMotion } from '@/ui';

import { Campfire } from './components/Campfire';
import { RestOption } from './components/RestOption';
import { UpgradeSheet } from './components/UpgradeSheet';
import { groupUpgradeOptions, restHealAmount, upgradableCards } from './rewardModel';

function isRest(run: RunState): boolean {
  return run.screen.type === 'rest';
}

/** Rest site: heal 30 % of max HP or upgrade one card. */
export function RestScreen() {
  // Keep showing the camp while the store already moved on (route change pending).
  const run = useSticky(useRun(), isRest);
  const settings = useSettings();
  const { chooseRest } = useGameActions();
  const reduceMotion = useReduceMotion(settings.reducedMotion);
  const guard = usePressGuard();
  const [forge, setForge] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const deck = run?.deck;
  const groups = useMemo(() => (deck ? groupUpgradeOptions(upgradableCards(CONTENT, deck)) : []), [deck]);

  const onHeal = useCallback(() => {
    guard(() => {
      haptics.selection();
      chooseRest({ type: 'heal' });
    });
  }, [guard, chooseRest]);
  const openUpgrade = useCallback(() => {
    haptics.tapLight();
    setUpgradeOpen(true);
  }, []);
  const closeUpgrade = useCallback(() => setUpgradeOpen(false), []);
  const onUpgrade = useCallback(
    (uid: string, evolution?: Evolution) => {
      guard(() => {
        haptics.cardPlayed();
        setUpgradeOpen(false);
        chooseRest({ type: 'upgrade', uid, evolution });
      });
    },
    [guard, chooseRest],
  );

  if (run === null) return <Screen />;

  const offer = fusionOffer(CONTENT, run);
  const affordable = (run.amber ?? 0) >= fusionCost;
  const heal = restHealAmount(run.hp, run.maxHp);
  const healText =
    heal > 0
      ? `+${heal} LP heilen (${REST_HEAL_PERCENT} % deiner Max-LP) · danach ${run.hp + heal}/${run.maxHp} LP`
      : 'Du hast bereits volle LP.';
  const upgradeText =
    groups.length > 0
      ? 'Eine Karte verbessern oder einen Evolutionsweg wählen.'
      : 'Alle Karten deines Decks sind schon verbessert.';

  return (
    <Screen
      scroll
      contentStyle={styles.body}
      testID="rest-screen"
      footer={
        <View style={styles.options}>
          <RestOption
            icon="rest"
            title="Ausruhen"
            description={healText}
            onPress={onHeal}
            accessibilityHint="Beendet die Rast und heilt dich."
            testID="rest-heal"
          />
          <RestOption
            icon="deck"
            title="Verbessern"
            description={upgradeText}
            onPress={openUpgrade}
            disabled={groups.length === 0}
            accessibilityHint="Öffnet die Auswahl der Karten."
            testID="rest-upgrade"
          />
        </View>
      }
    >
      <View style={styles.hero}>
        <AppText variant="title" align="center" accessibilityRole="header">
          Rast
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          Die Nacht ist ruhig, das Feuer knistert. Wie nutzt du die Pause?
        </AppText>
      </View>
      <Campfire reduceMotion={reduceMotion} />
      <Surface level="raised" style={styles.hp}>
        <View style={styles.hpHeader}>
          <AppText variant="label" style={styles.flex}>
            ♥ Lebenspunkte
          </AppText>
          {heal > 0 ? <Pill label={`+${heal} LP möglich`} tone="success" size="sm" /> : null}
        </View>
        <StatBar value={run.hp} max={run.maxHp} size="md" reducedMotion={reduceMotion} />
      </Surface>

      {offer && <>
        <RestOption icon="deck" title="Fossilfusion" testID="rest-fusion"
          description={`Einmal pro Expedition · ${run.amber ?? 0}/${fusionCost} Bernstein · Rezepte ansehen`}
          onPress={() => setForge(true)} />
        <BottomSheet title="Fossilfusion" visible={forge} onClose={() => setForge(false)} reducedMotion={reduceMotion}>
          <AppText tone="accent">{CONTENT.cards[offer.first.defId]!.name} + {CONTENT.cards[offer.second.defId]!.name}</AppText>
          <AppText>Beide Karten und {fusionCost} Bernstein gegen eine seltene Karte tauschen. Das beendet die Rast.</AppText>
          {!affordable && <AppText tone="danger">Es fehlen {fusionCost - (run.amber ?? 0)} Bernstein.</AppText>}
          {offer.results.map(def => <Surface key={def.id} level="raised" style={styles.hp}>
            <View style={styles.hpHeader}>
              <View style={styles.art}><FossilArtwork cardId={def.id} fossilId={def.fossilId} emoji={def.emoji} /></View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{def.name} · {def.cost} Energie</AppText>
                <AppText variant="caption">{describeCard(def, false)}</AppText>
              </View>
            </View>
            <Button fullWidth label={def.name + ' erschaffen'} disabled={!affordable} testID={'fuse-' + def.id}
              onPress={() => guard(() => {
                setForge(false);
                haptics.cardPlayed();
                chooseRest({ type: 'fusion', result: def.id });
              })} />
          </Surface>)}
        </BottomSheet>
      </>}
      <UpgradeSheet
        visible={upgradeOpen}
        groups={groups}
        onClose={closeUpgrade}
        onConfirm={onUpgrade}
        reducedMotion={settings.reducedMotion}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg, paddingTop: spacing.lg },
  art: { width: 68, height: 72, borderRadius: 10, overflow: 'hidden' },
  hero: { alignItems: 'center', gap: spacing.xs },
  hp: { gap: spacing.sm },
  hpHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  options: { gap: spacing.sm },
});
