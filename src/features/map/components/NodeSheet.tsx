import { payout, stake, trialFor, trials } from '@/engine/trials';
import { waveBonus } from '@/engine/endgame';
import { disasterFor, disasters, disasterRule } from '@/engine/disasters';
import { bossTrait } from '@/engine/bosses';
import type { DeckId } from '@/engine/expedition';
import { FieldMark } from '@/ui/components/FieldMark';
import { FossilArtwork } from '@/ui/components/FossilArtwork';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeCard } from '@/engine/describe';
import { trailCard } from '@/engine/run/trail';
import { sites, siteFor } from '@/engine/sites';
import { hazard, terrainFor } from '@/engine/terrain';
import { regions } from '@/features/terrain';
import { CONTENT } from '@/data';
import type { MapNode } from '@/engine/types';
import { AppText, BottomSheet, Button, colors, Pill, radii, spacing } from '@/ui';

import { nodeSheetInfo, type NodeState } from '../mapModel';

export interface NodeSheetProps {
  /** Tapped node; null closes the sheet. */
  deckId?: DeckId;
  seed: number;
  wave?: number;
  act: number;
  node: MapNode | null;
  state: NodeState;
  onClose: () => void;
  amber?: number;
  onEnter: (node: MapNode, trial?: boolean) => void;
  reducedMotion: boolean;
}

/** Small confirm sheet: node type, enemy preview for fights and "Betreten". */
export const NodeSheet = memo(function NodeSheet({ amber = 0, wave, deckId, seed, act, node, state, onClose, onEnter, reducedMotion }: NodeSheetProps) {
  // Keep the last node visible while the sheet slides closed.
  const [shown, setShown] = useState<{ node: MapNode; state: NodeState } | null>(null);
  if (node !== null && (shown === null || shown.node !== node || shown.state !== state)) {
    setShown({ node, state });
  }
  const info = shown ? nodeSheetInfo(CONTENT, shown.node, shown.state, wave) : null;
  const site = shown && siteFor(seed,act,shown.node);
  const trait = bossTrait(shown?.node.enemyId);
  const event = shown && disasterFor(seed, act, shown.node);
  const terrain = shown && terrainFor(seed, act, shown.node);
  const enemy = shown?.node.enemyId && CONTENT.enemies[shown.node.enemyId];
  const bonus = wave && enemy ? waveBonus(wave, enemy) : null;
  const trail = !wave && shown && trailCard(CONTENT, seed, act, shown.node, deckId);
  const canEnter = shown !== null && shown.state === 'available';

  const [accepted, setAccepted] = useState<string>();
  if (accepted && node?.id !== accepted) setAccepted(undefined);
  const trial = shown && trialFor(seed, act, shown.node);
  const wager = !!trial && accepted === node?.id && !!node && amber >= stake;
  const footer =
    shown !== null && canEnter ? (
      <Button
        label={wager ? 'Mit Mutprobe · −' + stake + ' Bernstein' : 'Betreten'}
        icon={<FieldMark name="compass" ink={colors.onAccent} />}
        size="lg"
        fullWidth
        onPress={() => onEnter(shown.node, wager)}
        accessibilityHint={info ? `Betritt den Ort ${info.label}.` : undefined}
        testID="map-node-enter"
      />
    ) : undefined;

  return (
    <BottomSheet
      visible={node !== null}
      onClose={onClose}
      title={info?.label}
      footer={footer}
      reducedMotion={reducedMotion}
      testID="map-node-sheet"
    >
      {info ? (
        <>
          <AppText variant="caption" tone="secondary">
            {info.floorText}
          </AppText>
          {info.enemy ? (
            <View
              style={styles.enemy}
              accessible
              accessibilityLabel={`Gegner: ${info.enemy.name}, ${info.enemy.tierLabel}, ${info.enemy.hpText}`}
            >
              <View style={styles.enemyEmoji}>
                <FossilArtwork fossilId={shown?.node.enemyId ? CONTENT.enemies[shown.node.enemyId]?.fossilId : undefined} emoji={info.enemy.emoji} />
              </View>
              <View style={styles.enemyText}>
                <AppText variant="subheading" numberOfLines={2}>
                  {info.enemy.name}
                </AppText>
                <View style={styles.pills}>
                  <Pill
                    size="sm"
                    label={info.enemy.tierLabel}
                    tone={shown?.node.type === 'fight' ? 'neutral' : 'danger'}
                  />
                  <Pill size="sm" label={info.enemy.hpText} icon="♥" />
                </View>
              </View>
            </View>
          ) : null}
          {trial && canEnter && (
            <Pressable testID="accept-trial" accessibilityRole="switch"
              accessibilityState={{ checked: wager, disabled: amber < stake }} disabled={amber < stake}
              style={[styles.trial, wager && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}
              onPress={() => setAccepted(wager ? undefined : node?.id)}>
              <AppText variant="bodyStrong" tone="accent">{trials[trial][0]} · {wager ? '✓ Aktiv' : 'Mutprobe aus'}</AppText>
              <AppText>{trials[trial][1]}</AppText>
              <AppText variant="caption" tone="secondary">
                {stake} Bernstein Einsatz · {payout} bei Erfolg · Vorrat {amber}
              </AppText>
              {amber < stake && <AppText variant="caption">Zu wenig Bernstein</AppText>}
            </Pressable>
          )}
          {bonus && <AppText tone="accent">Welle {wave} · +{bonus.strength} Stärke · +{bonus.hp} LP bereits eingerechnet</AppText>}
          {!wave && canEnter && (shown?.node.type === 'boss' || shown?.node.type === 'elite') && (
            <AppText tone="accent">{shown.node.type === 'boss' ? 'Sieg · Wähle ein Bossrelikt' : 'Sieg · Ein neues Eliterelikt'}</AppText>
          )}
          {trait && (
            <View style={styles.enemyText} testID="node-trait">
              <AppText variant="bodyStrong" tone="accent">{trait.name} · ab Zug 1</AppText>
              <AppText>{trait.rule}</AppText>
            </View>
          )}
          {site && <View style={styles.enemyText}>
            <AppText tone="accent" variant="bodyStrong">Danach · {sites[site][0]}</AppText>
            <AppText variant="caption">{sites[site][2]}</AppText>
          </View>}
          {event && <View style={styles.enemyText} testID="node-disaster">
            <AppText variant="bodyStrong" tone="accent">{disasters[event].name} · {disasters[event].task}</AppText>
            <AppText>{disasterRule(event)}</AppText>
          </View>}
          {terrain && hazard(terrain) && <AppText color={colors.danger}>Naturgefahr · +6 Bernstein bei Sieg</AppText>}
          {terrain ? (
            <View style={styles.enemyText} testID="node-terrain">
              <AppText variant="subheading" tone="accent">
                {shown?.node.type === 'boss' ? 'Ab halben LP im nächsten Zug · ' : ''}{regions[terrain].name}
              </AppText>
              <AppText>{regions[terrain].rule}</AppText>
            </View>
          ) : <AppText tone="secondary">{info.hint}</AppText>}
          {trail && canEnter ? (
            <View style={styles.enemy} testID="trail-card">
              <View style={styles.trailArt}>
                <FossilArtwork cardId={trail.card.id} fossilId={trail.card.fossilId} emoji={trail.card.emoji} />
              </View>
              <View style={styles.enemyText}>
                <AppText variant="overline" tone="accent">Startdeck · {trail.card.cost} Energie</AppText>
                <AppText variant="subheading">{trail.card.name}</AppText>
                <AppText variant="label">{describeCard(trail.card, false)}</AppText>
                <AppText variant="caption" tone="secondary">Ersetzt eine Karte „{trail.original.name}“ für diesen Lauf.</AppText>
              </View>
            </View>
          ) : null}
          {info.maxHpGain > 0 ? <Pill label={`Sieg: +${info.maxHpGain} Max-LP`} icon="♥" tone="success" /> : null}
          {info.lockedReason ? (
            <AppText variant="bodyStrong" tone="muted">
              {info.lockedReason}
            </AppText>
          ) : null}
        </>
      ) : null}
    </BottomSheet>
  );
});

const styles = StyleSheet.create({
  trial: { padding: 12, gap: 5, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 10, backgroundColor: colors.surfaceRaised },
  enemy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
  },
  trailArt: { width: 60, height: 80, overflow: 'hidden', borderRadius: radii.sm, borderWidth: 1, borderColor: colors.cardFrame },
  enemyEmoji: { width: 78, height: 78, overflow: 'hidden', borderRadius: 39, borderWidth: 2, borderColor: colors.borderStrong },
  enemyText: { flex: 1, minWidth: 0, gap: spacing.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
