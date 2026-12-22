import { routeSeed } from '@/engine/endgame';
import { TravelCompanion } from '@/features/Companion';
import { currentSite, sites } from '@/engine/sites';
import { SiteSheet } from './components/SiteSheet';
import { DECKS } from '@/engine/expedition';
import { DeckPicker, RelicBook } from '@/features/ExpeditionKit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Image, type LayoutChangeEvent, ScrollView, StyleSheet, View } from 'react-native';

import { eraForAct } from '@/engine/run';
import type { MapNode } from '@/engine/types';
import { usePressGuard } from '@/features/shell/hooks';
import { useLeaveRun } from '@/features/shell/RunShell';
import * as haptics from '@/lib/haptics';
import { useAvailableNodes, useGameActions, useMeta, useRun, useSettings } from '@/state/selectors';
import { AppText, colors, Screen, spacing, useLayout, useReduceMotion } from '@/ui';

import { DeckSheet } from './components/DeckSheet';
import { ExpeditionMap } from './components/ExpeditionMap';
import { MapHeader } from './components/MapHeader';
import { MapLegend } from './components/MapLegend';
import { NodeSheet } from './components/NodeSheet';
import { computeMapLayout, mapWidth, scrollOffsetForFloor } from './mapLayout';
import { deriveMapState, floorProgressText, focusFloor, nodeState } from './mapModel';

const NO_NODES: readonly MapNode[] = [];
const NO_VISITED: readonly string[] = [];

/**
 * Expedition map of the current act: climb from floor 0 (bottom) to the boss
 * (top). Tapping a node opens a confirm sheet; "Betreten" calls enterNode and
 * the run layout follows `run.screen` to the next step.
 */
export function MapScreen() {
  const run = useRun();
  const settings = useSettings();
  const { fossils, relicsSeen = [], deckWins = [], impactWins = [], extinctionWins = [] } = useMeta();
  const available = useAvailableNodes();
  const { enterNode, selectDeck } = useGameActions();
  const leaveRun = useLeaveRun();
  const reduceMotion = useReduceMotion(settings.reducedMotion);
  const { contentWidth, gutter } = useLayout();
  const guard = usePressGuard();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<number>();
  const [choosing, setChoosing] = useState(false);
  const [visit, setVisit] = useState(false);
  const [book, setBook] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);

  const nodes = run?.map ?? NO_NODES;
  const visited = run?.visited ?? NO_VISITED;
  const currentNodeId = run?.currentNodeId ?? null;
  const act = run?.act ?? 0;
  const era = eraForAct(act);

  const width = mapWidth(contentWidth - 2 * gutter);
  const layout = useMemo(() => computeMapLayout(nodes, width), [nodes, width]);
  const mapState = useMemo(
    () =>
      deriveMapState(
        { map: nodes, visited, currentNodeId },
        available.map((node) => node.id),
      ),
    [nodes, visited, currentNodeId, available],
  );
  const focus = focusFloor({ map: nodes, currentNodeId });

  // Auto-scroll: centre the next floor to enter (instantly on first layout).
  const scrollRef = useRef<ScrollView>(null);
  const viewportRef = useRef(0);
  const onViewportLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const height = event.nativeEvent.layout.height;
      const first = viewportRef.current === 0;
      viewportRef.current = height;
      if (first) scrollRef.current?.scrollTo({ y: scrollOffsetForFloor(layout, focus, height), animated: false });
    },
    [layout, focus],
  );
  useEffect(() => {
    const height = viewportRef.current;
    if (height <= 0) return;
    scrollRef.current?.scrollTo({ y: scrollOffsetForFloor(layout, focus, height), animated: !reduceMotion });
  }, [layout, focus, reduceMotion]);

  const onNodePress = useCallback((node: MapNode) => {
    haptics.selection();
    setSelectedId(node.id);
  }, []);
  const closeNode = useCallback(() => setSelectedId(null), []);
  const onEnter = useCallback(
    (node: MapNode, trial?: boolean) => {
      guard(() => {
        haptics.tapLight();
        setSelectedId(null);
        enterNode(node.id, trial);
      });
    },
    [guard, enterNode],
  );
  const openDeck = useCallback(() => {
    haptics.tapLight();
    setDeckOpen(true);
  }, []);
  const closeDeck = useCallback(() => setDeckOpen(false), []);
  const onHome = useCallback(() => {
    haptics.tapLight();
    leaveRun();
  }, [leaveRun]);

  if (run === null) return <Screen />;

  const site = currentSite(run);
  const start = !run.wave && act === 0 && !run.visited.length && run.screen.type === 'map';
  const selectedNode = selectedId !== null ? (nodes.find((node) => node.id === selectedId) ?? null) : null;
  const selectedState = selectedNode ? nodeState(mapState, selectedNode.id) : 'unreachable';
  const difficulty = mode ?? (run.extinction ? 2 : run.impact ? 1 : 0);
  const hint = start
    ? 'Dein erster Weg bestimmt eine Karte im Startdeck.'
    : available.length > 0 ? 'Wähle eine goldene Wegmarke.' : 'Gleich geht es weiter …';

  return (
    <Screen
      padded={false}
      header={
        <View style={{ paddingHorizontal: gutter }}>
          <MapHeader
            wave={run.wave}
            act={run.act}
            era={era}
            floorText={floorProgressText(run)}
            hp={run.hp}
            maxHp={run.maxHp}
            deckSize={run.deck.length}
            reducedMotion={reduceMotion}
            onHome={onHome}
            onDeck={openDeck}
          />
        </View>
      }
      footer={
        <View style={[styles.footer, { paddingHorizontal: gutter }]}>
          <TravelCompanion pet={run.companion} start={start} reduce={reduceMotion} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!start && (site ? <Pressable accessibilityRole="button" onPress={()=>setVisit(true)} testID="open-site"
              style={[styles.kit,{borderColor:colors.accent,backgroundColor:colors.accentSoft}]}>
              <AppText variant="label" tone="accent">{sites[site][1]} · {run.amber??0} Bernstein ›</AppText>
            </Pressable> : <View style={styles.kit}><AppText variant="label" tone="accent">{run.amber??0} Bernstein</AppText></View>)}
            {start && <Pressable accessibilityRole="button" onPress={() => setChoosing(true)} testID="change-deck" style={styles.kit}>
              <AppText variant="label" tone="accent">Deck · {DECKS[run.deckId ?? 'classic'].name} ›</AppText>
            </Pressable>}
            <Pressable accessibilityRole="button" onPress={() => setBook(true)} testID="relic-book" style={styles.kit}>
              <AppText variant="label" tone="accent">Relikte · {run.relics?.length ?? 0} ›</AppText>
            </Pressable>
          </View>
          <AppText variant="caption" tone="secondary" align="center" accessibilityLiveRegion="polite">
            {run.egg ? `Ei · ${run.egg.wins === 1 ? '1 Sieg' : run.egg.wins+' Siege'} bis zum Schlüpfen · ` : run.extinction ? 'Aussterben · ' : run.impact ? 'Einschlag · ' : ''}
            {site && !run.bought?.length ? 'Besuche den Fundort vor dem Weiterziehen.' : hint}
          </AppText>
          <MapLegend />
        </View>
      }
      testID="map-screen"
    >
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        onLayout={onViewportLayout}
        showsVerticalScrollIndicator={false}
        accessibilityLabel="Expeditionskarte"
      >
        <View style={styles.panel}>
          <Image source={require('../../../assets/field/atlas.png')} style={styles.atlas} resizeMode="stretch" accessible={false} />
          <ExpeditionMap
            seed={routeSeed(run)}
            act={act}
            nodes={nodes}
            layout={layout}
            mapState={mapState}
            era={era}
            reduceMotion={reduceMotion}
            onNodePress={onNodePress}
          />
        </View>
      </ScrollView>

      <DeckPicker visible={start && (choosing || !run.deckId)} active={run.deckId ?? 'classic'} reduce={reduceMotion}
        wins={difficulty === 2 ? extinctionWins : difficulty === 1 ? impactWins : deckWins} difficulty={difficulty} change={setMode}
        pick={id => { selectDeck(id, difficulty > 0, difficulty === 2); setMode(undefined); setChoosing(false); }} />
      {visit && site && <SiteSheet run={run} close={()=>setVisit(false)} reduced={reduceMotion}/>}
      <RelicBook active={run.relics ?? []} seen={relicsSeen} visible={book} reduce={reduceMotion} close={() => setBook(false)} />
      <NodeSheet
        amber={run.amber ?? 0}
        deckId={run.deckId}
        wave={run.wave}
        seed={routeSeed(run)}
        act={act}
        node={selectedNode}
        state={selectedState}
        onClose={closeNode}
        onEnter={onEnter}
        reducedMotion={settings.reducedMotion}
      />
      <DeckSheet
        visible={deckOpen}
        seed={run.seed}
        deck={run.deck}
        fossils={fossils}
        onClose={closeDeck}
        reducedMotion={settings.reducedMotion}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center' },
  panel: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.borderStrong },
  atlas: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  kit: { flex: 1, minHeight: 44, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderStrong,
    borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: spacing.sm },
});
