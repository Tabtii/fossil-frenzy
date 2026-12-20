import { Archive } from '@/features/shell/Epilogue';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { CONTENT } from '@/data';
import { ROUTES, routeForScreen } from '@/features/navigation';
import { confirmAction } from '@/features/shell/confirm';
import { ContinueButton } from '@/features/shell/ContinueButton';
import { ExpeditionSetupSheet, type ExpeditionSetupMode } from '@/features/shell/ExpeditionSetupSheet';
import { FieldGuideSheet } from '@/features/shell/FieldGuideSheet';
import { usePressGuard } from '@/features/shell/hooks';
import { FieldMark } from '@/ui/components/FieldMark';
import {
  cardProgress,
  fossilProgress,
  homeStatsAccessibilityLabel,
  homeStatsText,
  progressText,
  runOverview,
  runOverviewAccessibilityLabel,
  runOverviewCaption,
} from '@/features/shell/model';
import * as haptics from '@/lib/haptics';
import { useGameActions, useHydrated, useMeta } from '@/state/selectors';
import { useGameStore } from '@/state/store';
import { AppText, Button, colors, ERA_ICONS, IconButton, Screen, useLayout } from '@/ui';

export default function HomeScreen() {
  const hydrated = useHydrated();
  const meta = useMeta();
  const overview = useGameStore(useShallow((state) => runOverview(state.run)));
  const { newRun, finishRun } = useGameActions();
  const { isCompact, fontScale: systemFontScale } = useLayout();
  // Two tiles side by side truncate their titles on small phones or large text.
  const stackTiles = isCompact || systemFontScale >= 1.3;
  const guard = usePressGuard();
  const [setupMode, setSetupMode] = useState<ExpeditionSetupMode>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const fossils = fossilProgress(meta.fossils, CONTENT);
  const cards = cardProgress(meta.cardsSeen, CONTENT);
  const activeRun = overview?.status === 'active';

  const startRun = useCallback((seed?: number) => {
    const previous = useGameStore.getState().run;
    // A finished but not yet closed run (e.g. app closed on the summary) still counts.
    if (previous && (previous.screen.type === 'victory' || previous.screen.type === 'defeat')) finishRun();
    newRun(seed);
    const run = useGameStore.getState().run;
    if (!run || run === previous) return;
    haptics.selection();
    router.push(routeForScreen(run.screen));
  }, [finishRun, newRun]);

  const requestRun = useCallback((seed?: number) => {
    const start = () => {
      setSetupMode(null);
      startRun(seed);
    };
    if (!activeRun || !overview) {
      guard(start);
      return;
    }
    confirmAction({
      title: 'Neue Expedition starten?',
      message: `Deine laufende Expedition (${runOverviewCaption(overview)}) wird abgebrochen und kann nicht fortgesetzt werden.`,
      confirmLabel: 'Neu starten',
      onConfirm: () => guard(start),
    });
  }, [activeRun, overview, guard, startRun]);
  const onNewRun = useCallback(() => requestRun(), [requestRun]);

  const onContinue = useCallback(() => {
    guard(() => {
      const run = useGameStore.getState().run;
      if (!run) return;
      haptics.tapLight();
      router.push(routeForScreen(run.screen));
    });
  }, [guard]);

  const open = useCallback(
    (route: typeof ROUTES.fossils | typeof ROUTES.collection | typeof ROUTES.settings) => {
      guard(() => {
        haptics.tapLight();
        router.push(route);
      });
    },
    [guard],
  );
  const onFossils = useCallback(() => open(ROUTES.fossils), [open]);
  const onCollection = useCallback(() => open(ROUTES.collection), [open]);
  const onSettings = useCallback(() => open(ROUTES.settings), [open]);

  const footer = (
    <>
      {overview ? (
        <ContinueButton
          title={activeRun ? 'Weiterspielen' : 'Ergebnis ansehen'}
          caption={runOverviewCaption(overview)}
          icon={activeRun ? ERA_ICONS[overview.era] : overview.status === 'victory' ? '🏆' : '🦴'}
          onPress={onContinue}
          disabled={!hydrated}
          accessibilityLabel={`${activeRun ? 'Weiterspielen' : 'Ergebnis ansehen'}: ${runOverviewAccessibilityLabel(overview)}`}
          testID="home-continue"
        />
      ) : null}
      <Button
        label="Neue Expedition"
        icon={<FieldMark name="compass" ink={activeRun ? undefined : colors.onAccent} size={27} />}
        size="lg"
        variant={activeRun ? 'secondary' : 'primary'}
        fullWidth
        disabled={!hydrated}
        onPress={onNewRun}
        accessibilityHint={activeRun ? 'Bricht die laufende Expedition nach einer Rückfrage ab.' : undefined}
        testID="home-new-run"
      />
    </>
  );

  return (
    <Screen scroll padded={false} contentStyle={styles.body}>
      <View style={styles.hero} accessible accessibilityRole="image" accessibilityLabel="Fossil Frenzy">
        <Image source={require('../../assets/field/valley.png')} style={styles.art} accessible={false} />
        <Image source={require('../../assets/field/fade.png')} resizeMode="stretch" style={styles.fade} accessible={false} />
      </View>
      <View style={styles.menu}>
        {footer}
        <View style={styles.row}>
          <Pressable style={styles.link} accessibilityRole="button" disabled={!hydrated} onPress={() => setSetupMode('daily')} testID="home-daily">
            <FieldMark name="sun" size={19} /><AppText variant="subheading">Heute spielen</AppText>
          </Pressable>
          <View style={styles.diamond} />
          <Pressable style={styles.link} accessibilityRole="button" disabled={!hydrated} accessibilityLabel="Expeditionscode eingeben" onPress={() => setSetupMode('code')} testID="home-code">
            <FieldMark name="code" size={17} /><AppText variant="subheading">Mit Code</AppText>
          </Pressable>
        </View>
        <Button label="Koop · Bossjagd zu zweit" icon={<FieldMark name="boss" />} variant="secondary" fullWidth onPress={() => guard(() => router.push(ROUTES.coop))} testID="home-coop" />
        <View style={stackTiles ? styles.stack : styles.row}>
          {([
            ['home-fossils', 'Dino-Wiki', `${fossils.total} Steckbriefe · ${fossils.found} Funde`, require('../../assets/art/creatures/triceratops.webp'), onFossils],
            ['home-collection', 'Sammlung', progressText(cards, 'Karten'), require('../../assets/art/creatures/smilodon.webp'), onCollection],
          ] as const).map(([id,title,caption,art,openPage]) => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${title}, ${caption}`} onPress={openPage} testID={id}
              style={({pressed}) => [styles.archive, !stackTiles && styles.flex, pressed && styles.pressed]}>
              <Image source={art} style={styles.portrait} accessible={false} />
              <Image source={require('../../assets/field/fade.png')} resizeMode="stretch" style={styles.veil} accessible={false} />
              <AppText variant="heading" align="center">{title}</AppText>
              <AppText variant="caption" tone="secondary" align="center">{caption}</AppText>
            </Pressable>
          ))}
        </View>
        <Archive reduce={meta.settings.reducedMotion} />
        <View style={styles.row}>
          <IconButton icon={<FieldMark name="book" />} accessibilityLabel="So spielst du Fossil Frenzy" onPress={() => setGuideOpen(true)} testID="home-guide" />
          <AppText variant="caption" tone="muted" align="center" style={styles.flex} accessibilityLabel={homeStatsAccessibilityLabel(meta)}>
            {homeStatsText(meta)}
          </AppText>
          <IconButton icon={<FieldMark name="gear" />} accessibilityLabel="Einstellungen" onPress={onSettings} testID="home-settings" />
        </View>
      </View>
      <ExpeditionSetupSheet mode={setupMode} onClose={() => setSetupMode(null)} onStart={requestRun} reducedMotion={meta.settings.reducedMotion} />
      <FieldGuideSheet visible={guideOpen} onClose={() => setGuideOpen(false)} reducedMotion={meta.settings.reducedMotion} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1 },
  hero: { width: '100%', aspectRatio: 0.8 },
  art: { width: '100%', height: '100%' },
  fade: { position: 'absolute', width: '100%', bottom: 0, height: '20%' },
  menu: { marginTop: -52, paddingHorizontal: 18, paddingBottom: 20, gap: 8, flexGrow: 1, justifyContent: 'space-evenly' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  link: { flex: 1, minHeight: 48, flexDirection: 'row', gap: 7, justifyContent: 'center', alignItems: 'center' },
  diamond: { width: 6, height: 6, transform: [{rotate: '45deg'}], backgroundColor: colors.borderStrong },
  stack: { gap: 10 },
  flex: { flex: 1 },
  archive: { overflow: 'hidden', minHeight: 136, justifyContent: 'flex-end', paddingVertical: 9, borderRadius: 6, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: colors.backgroundDeep },
  portrait: { position: 'absolute', width: '100%', height: '100%', top: 0 },
  veil: { position: 'absolute', bottom: 0, width: '100%', height: '66%', opacity: 1 },
  pressed: { opacity: 0.75 },
});
