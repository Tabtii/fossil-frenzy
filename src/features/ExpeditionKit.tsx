import { mastery, modes } from '@/engine/mastery';
import { useMeta } from '@/state/selectors';
import { instanceDef } from '@/engine/evolution';
import { affinityOf, polarity } from '@/engine/affinity';
import type { CardInstance } from '@/engine/types';
import newRelics from '@/ui/illustrations/relics4.json';
import extra from '@/ui/illustrations/relics3.json';
import original from '@/ui/illustrations/relics.json';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { CONTENT } from '@/data';
import { isRisk, DECKS, deckIds, RELICS, relicIds, type DeckId, type Relic } from '@/engine/expedition';
import { AppText, BottomSheet, colors } from '@/ui';
import { FossilArtwork } from '@/ui/components/FossilArtwork';

const relicArt = { ...original, ...extra, ...newRelics };

export function DeckPicker({ visible, active, pick, reduce, difficulty, change, wins }: {
  wins: DeckId[]; difficulty: number; change: (index: number) => void;
  visible: boolean; active: DeckId; pick: (id: DeckId) => void; reduce: boolean;
}) {
  const meta = useMeta();
  const mode = modes[difficulty]!;
  return (
    <BottomSheet title="Wähle dein Startdeck" visible={visible} onClose={() => pick(active)} reducedMotion={reduce}>
      <AppText variant="label" tone="accent">Schwierigkeit</AppText>
      <View style={styles.modes}>
        {modes.map((item, index) => (
          <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: difficulty === index }}
            testID={['normal-mode','impact-mode','extinction-mode'][index]} onPress={() => change(index)}
            style={[styles.mode, difficulty === index && styles.chosen]}>
            <AppText variant="caption" align="center" tone={difficulty === index ? 'accent' : 'secondary'}>{item.title}</AppText>
          </Pressable>
        ))}
      </View>
      <AppText variant="caption">{mode.hint}</AppText>
      <AppText variant="caption" tone="secondary">{wins.length}/{deckIds.length} Decks mit Sieg auf {mode.title}. Gewinne mit einem Deck auf allen drei Stufen für seinen Meistertitel.</AppText>
      <AppText variant="caption" tone="secondary">Spezialdecks bieten zwei passende Karten und eine neutrale Karte an. Rudel ist neutral.</AppText>
      {deckIds.map(id => {
        const d = DECKS[id];
        const rank = mastery(meta, id);
        return (
          <Pressable key={id} onPress={() => pick(id)} accessibilityRole="button"
            accessibilityState={{ selected: active === id }} testID={`starter-${id}`}
            style={({ pressed }) => [styles.row, active === id && styles.chosen, pressed && styles.pressed]}>
            <View style={styles.portrait}><FossilArtwork fossilId={d.art} emoji="◆" /></View>
            <View style={styles.text}>
              <AppText variant="subheading" tone="accent">{d.name}{wins.includes(id) ? ' · ✓ Sieg' : ''}</AppText>
              <AppText variant="caption" tone="accent">{rank.title ?? 'Meisterschaft · ' + rank.count + '/3'}</AppText>
              <AppText variant="caption">{d.hint}</AppText>
              {d.cards.length > 0 && <AppText variant="caption" tone="secondary">
                {[...new Set<string>(d.cards)].map(key => {
                  const n = d.cards.filter(k => k === key).length;
                  return (n > 1 ? n + '× ' : '') + CONTENT.cards[key]?.name;
                }).join(' · ')}
              </AppText>}
            </View>
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

export function RelicRow({ id, selected, pick, deck }: { deck?: readonly CardInstance[]; id: Relic; selected?: boolean; pick?: (id: Relic) => void }) {
  const [name, rule] = RELICS[id];
  const cards = deck && affinityOf(id) ? deck.map(c => instanceDef(CONTENT, c)!).filter(Boolean) : null;
  const affected = (sign: number) => {
    const names = cards?.filter(c => polarity(id, c) === sign).map(c => c.name) ?? [];
    return names.length === 1 ? names[0] : names.length ? `${names.length} Karten · ${[...new Set(names)].join(', ')}` : 'Keine Karten';
  };
  const content = (
    <>
      <Image accessible={false} source={{ uri: relicArt[id] }} style={styles.relic} />
      <View style={styles.text}>
        {isRisk(id) && <AppText variant="overline" color={colors.danger}>{affinityOf(id) ? 'Typabhängig' : 'Risiko · mit Nachteil'}</AppText>}
        <AppText variant="bodyStrong" tone="accent">{selected ? '✓ ' : ''}{name}</AppText>
        <AppText variant="caption">{rule}</AppText>
        {cards && <>
          <AppText variant="caption" tone="accent">+ {affected(1)}</AppText>
          <AppText variant="caption" color={colors.danger}>− {affected(-1)}</AppText>
        </>}
      </View>
    </>
  );
  return pick ? (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: !!selected }} testID={`relic-${id}`}
      style={[styles.row, selected && styles.chosen]} onPress={() => pick(id)}>{content}</Pressable>
  ) : <View style={styles.row}>{content}</View>;
}

export function RelicBook({ active, seen, visible, close, reduce }: {
  active: readonly Relic[]; seen: readonly Relic[]; visible: boolean; close: () => void; reduce: boolean;
}) {
  const previous = seen.filter(id => !active.includes(id));
  return (
    <BottomSheet title={`Reliktbuch · ${seen.length}/${relicIds.length}`} visible={visible} onClose={close} reducedMotion={reduce}>
      <AppText variant="overline" tone="accent">Aktive Relikte · {active.length}</AppText>
      {active.map(id => <RelicRow key={id} id={id} />)}
      <AppText tone="secondary">Wähle ein Relikt. Eliten bieten eine sichere Option, Bosse zwei. Risiko-Relikte sind freiwillig. Die Wirkung endet mit der Expedition, der Eintrag bleibt.</AppText>
      {previous.length > 0 && <AppText variant="overline" tone="accent">Frühere Funde</AppText>}
      {previous.map(id => <RelicRow key={id} id={id} />)}
      {(['elite', 'boss'] as const).map(tier => {
        const count = relicIds.filter(id => RELICS[id][2] === tier && !seen.includes(id)).length;
        return <AppText key={tier} tone="secondary">{tier === 'boss' ? 'Boss' : 'Elite'} · {count} unentdeckt</AppText>;
      })}
    </BottomSheet>
  );
}
const styles = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 5 },
  mode: { flex: 1, minHeight: 46, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12,
    backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderStrong },
  relic: { width: 52, height: 52, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong },
  portrait: { width: 58, height: 72, borderRadius: 8, overflow: 'hidden' },
  text: { flex: 1, gap: 3 },
  chosen: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  pressed: { backgroundColor: colors.surfacePressed },
});
