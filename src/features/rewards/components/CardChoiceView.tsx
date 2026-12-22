import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { FieldMark } from '@/ui/components/FieldMark';
import { StyleSheet, View } from 'react-native';

import { CONTENT } from '@/data';
import type { CardDef, CardInstance } from '@/engine/types';
import { DeckSheet } from '@/features/map/components/DeckSheet';
import { usePressGuard } from '@/features/shell/hooks';
import * as haptics from '@/lib/haptics';
import { useMeta, useSettings } from '@/state/selectors';
import { AppText, Button, CardDetailSheet, colors, getCardView, Screen, spacing, useLayout, useReduceMotion } from '@/ui';

import { choiceDefs } from '../rewardModel';
import { CardChoiceCarousel } from './CardChoiceCarousel';

export interface CardChoiceViewProps {
  /** Brass emblem above the title. */
  icon: 'boss' | 'fight' | 'dig';
  title: string;
  subtitle: string;
  /** Extra content between title and cards (fossil finds, banners …). */
  intro?: ReactNode;
  choices: readonly string[];
  /** Current expedition deck, available while comparing the offered cards. */
  deck: readonly CardInstance[];
  /** Called once with the chosen card id, or null to skip. */
  onChoose: (defId: string | null) => void;
  /** Screen background (theme token value). */
  backgroundColor?: string;
  /** Colour of the title (theme token value). */
  titleColor?: string;
  testID?: string;
}

/**
 * Shared "pick 1 of 3" layout of the reward and dig screens: title, intro,
 * card carousel (tap = select, long press = details) and the thumb-zone
 * buttons "Karte nehmen" / "Überspringen".
 */
export function CardChoiceView({
  icon,
  title,
  subtitle,
  intro,
  choices,
  deck,
  onChoose,
  backgroundColor,
  titleColor,
  testID,
}: CardChoiceViewProps) {
  const settings = useSettings();
  const { fossils } = useMeta();
  const reduceMotion = useReduceMotion(settings.reducedMotion);
  const { contentWidth, gutter, height } = useLayout();
  const guard = usePressGuard();

  const defs = useMemo(() => choiceDefs(CONTENT, choices), [choices]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CardDef | null>(null);
  const [deckOpen, setDeckOpen] = useState(false);
  const selected = defs.find((def) => def.id === selectedId) ?? null;

  const onSelect = useCallback((def: CardDef) => {
    haptics.selection();
    setSelectedId(def.id);
  }, []);
  const onDetails = useCallback((def: CardDef) => {
    haptics.tapLight();
    setDetail(def);
  }, []);
  const closeDetail = useCallback(() => setDetail(null), []);
  const openDeck = useCallback(() => {
    haptics.tapLight();
    setDeckOpen(true);
  }, []);
  const closeDeck = useCallback(() => setDeckOpen(false), []);

  const choose = useCallback(
    (defId: string | null) => {
      guard(() => {
        if (defId === null) haptics.tapLight();
        else haptics.cardPlayed();
        setDetail(null);
        setDeckOpen(false);
        onChoose(defId);
      });
    },
    [guard, onChoose],
  );
  const takeSelected = useCallback(() => {
    if (selectedId !== null) choose(selectedId);
  }, [choose, selectedId]);
  const skip = useCallback(() => choose(null), [choose]);
  const takeDetail = useCallback(() => {
    if (detail) choose(detail.id);
  }, [choose, detail]);
  const inspectSelected = useCallback(() => {
    if (selected) onDetails(selected);
  }, [selected, onDetails]);

  const selectedName = selected ? getCardView(selected, false).name : null;
  const hasChoices = defs.length > 0;

  return (
    <Screen
      scroll
      backgroundColor={backgroundColor}
      contentStyle={styles.body}
      testID={testID}
      footer={
        <>
          {hasChoices ? (
            <Button
              label="Karte nehmen"
              accessibilityLabel={selectedName ? `${selectedName} nehmen` : 'Karte nehmen'}
              icon={<FieldMark name="deck" ink={colors.onAccent} />}
              size="lg"
              fullWidth
              disabled={selected === null}
              onPress={takeSelected}
              accessibilityHint={selected ? 'Fügt die Karte deinem Deck hinzu.' : 'Wähle zuerst eine Karte aus.'}
              testID="choice-take"
            />
          ) : null}
          {hasChoices ? (
            <View style={styles.footerRow}>
              <Button label="Details" variant="secondary" disabled={selected === null} onPress={inspectSelected}
                accessibilityLabel={selectedName ? `Details zu ${selectedName}` : 'Kartendetails'}
                accessibilityHint="Zeigt Kartentext, Kartengruppen und das zugehörige Fossil."
                style={styles.footerAction} testID="choice-details" />
              <Button label="Überspringen" variant="ghost" onPress={skip} accessibilityHint="Du nimmst keine Karte mit."
                style={styles.footerAction} testID="choice-skip" />
            </View>
          ) : <Button label="Weiter" size="lg" fullWidth onPress={skip} testID="choice-skip" />}
        </>
      }
    >
      <View style={styles.hero}>
        <FieldMark name={icon} size={36} />
        <AppText variant="title" align="center" accessibilityRole="header" color={titleColor}>
          {title}
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          {subtitle}
        </AppText>
      </View>

      {intro}

      <Button
        label={`Deck ansehen · ${deck.length} Karten`}
        icon={<FieldMark name="deck" />}
        variant="secondary"
        onPress={openDeck}
        accessibilityHint="Zeigt deine Karten, Energiekurve und Kartengruppen, ohne die Auswahl zu ändern."
        testID="choice-deck"
      />

      {hasChoices ? (
        <View style={[styles.choices, { marginHorizontal: -gutter }]}>
          <CardChoiceCarousel
            defs={defs}
            selectedId={selectedId}
            onSelect={onSelect}
            onDetails={onDetails}
            viewportWidth={contentWidth}
            windowHeight={height}
            reduceMotion={reduceMotion}
          />
          <AppText variant="caption" tone="muted" align="center" style={{ paddingHorizontal: gutter }}>
            Wischen zum Vergleichen · Tippen zum Wählen · Lange drücken für Details
          </AppText>
        </View>
      ) : (
        <AppText variant="body" tone="muted" align="center">
          Diesmal ist nichts Brauchbares dabei.
        </AppText>
      )}

      <DeckSheet
        visible={deckOpen}
        deck={deck}
        fossils={fossils}
        onClose={closeDeck}
        reducedMotion={settings.reducedMotion}
        testID="choice-deck-sheet"
      />
      <CardDetailSheet
        def={detail}
        fossil={detail ? CONTENT.fossils[detail.fossilId] : undefined}
        fossilDiscovered={detail ? fossils[detail.fossilId] !== undefined : false}
        visible={detail !== null}
        onClose={closeDetail}
        primaryAction={detail ? { label: 'Karte nehmen', onPress: takeDetail } : undefined}
        reducedMotion={settings.reducedMotion}
        testID="choice-detail"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg, paddingTop: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.xs },
  icon: { fontSize: 44, lineHeight: 54, textAlign: 'center', color: colors.accent },
  // The carousel spans the full content column (it bleeds into the gutter).
  choices: { alignItems: 'center', gap: spacing.xs },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
  footerAction: { flex: 1 },
});
