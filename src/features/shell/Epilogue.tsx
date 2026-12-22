import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { CONTENT } from '@/data';
import { mastery } from '@/engine/mastery';
import { bossTrait } from '@/engine/bosses';
import { canContinue, departureHp, endings, type Path, type Ending } from '@/engine/endgame';
import type { RunState } from '@/engine/types';
import { useGameActions, useMeta } from '@/state/selectors';
import { AppText, BottomSheet, Button, colors } from '@/ui';
import scenes from '@/ui/illustrations/endgame.json';

const tales = {
  valley: ['Das letzte Tal', 'Hinter dem Gletscher weiden die letzten Herden. Du lässt den Pass auf deiner Karte unmarkiert. Ihr Geheimnis ist bei dir sicher.'],
  frostfang: ['Die weiße Spur', 'Frostzahn zieht sich ins Eis zurück. Am Morgen führen kleine Pfotenabdrücke neben seinen Spuren über den Pass. Jetzt weißt du, was er verteidigt hat.'],
  ember: ['Ein Meer aus Asche', 'Glutkamm weicht zurück. Du öffnest den alten Flusslauf und das Wasser kühlt die Lava. Die Herde schafft es ans andere Ufer.'],
} as const;

export function Archive({ reduce }: { reduce: boolean }) {
  const { endings: found = [], bestWave = 0 } = useMeta();
  const [open, setOpen] = useState(false);
  if (!found.length && !bestWave) return null;
  return <>
    <Pressable testID="archive-endings" accessibilityRole="button" style={styles.row} onPress={() => setOpen(true)}>
      <Image source={{ uri: scenes.valley }} style={styles.thumbnail} accessible={false} />
      <View style={styles.copy}>
        <AppText variant="bodyStrong" tone="accent">Expeditionschronik · {found.length}/3</AppText>
        <AppText variant="caption">Endlosrekord · {bestWave} {bestWave === 1 ? 'Welle' : 'Wellen'}</AppText>
      </View>
      <AppText tone="accent">›</AppText>
    </Pressable>
    {open && <BottomSheet title="Expeditionschronik" visible onClose={() => setOpen(false)} reducedMotion={reduce}>
      {endings.map(id => found.includes(id) ? <View key={id} style={styles.copy}>
        <Image source={{ uri: scenes[id] }} style={styles.scene} accessible={false} />
        <AppText variant="subheading" tone="accent">{tales[id][0]}</AppText>
        <AppText>{tales[id][1]}</AppText>
      </View> : <AppText key={id} tone="secondary">{id === 'ember'
        ? 'Versiegelt · Besiege vor dem Ende der Eiszeit mindestens zwei Eliten und folge der Aschespur.'
        : 'Versiegelt · Folge nach der Eiszeit den Spuren im Schnee.'}</AppText>)}
    </BottomSheet>}
  </>;
}

export function Epilogue({ run, reduce }: { run: RunState; reduce: boolean }) {
  const [pick, setPick] = useState<Path>();
  const { continueExpedition } = useGameActions();
  const meta = useMeta();
  const { bestWave = 0, endings: seen = [] } = meta;
  const rank = mastery(meta, run.deckId ?? 'classic');
  const won = run.screen.type === 'victory';
  const ending: Ending = run.secret ?? 'valley';
  const next = (run.wave ?? 0) + 1;
  const scene = run.wave ? 'endless' : ending;
  const name = run.secret && CONTENT.enemies[run.secret]?.name;
  const title = run.wave ? 'Welle ' + run.wave + (won ? ' geschafft' : ' beendet')
    : won ? tales[ending][0] : 'Rückzug vor ' + name;
  const message = run.wave
    ? 'Endlosrekord · ' + bestWave + (bestWave === 1 ? ' besiegter Wellenboss' : ' besiegte Wellenbosse')
    : won ? tales[ending][1] : 'Die Spur endet hier. Deine Expedition hat alle vier Zeitalter überstanden.';
  const paths: Path[] = run.wave || run.secret ? ['endless'] : ['frostfang', 'ember', 'endless'];
  const labels = { frostfang: 'Frostzahn', ember: 'Glutkamm', endless: 'Endlos · Welle ' + next };
  const hints = { frostfang: 'Geheimboss · Spuren im Schnee', ember: 'Geheimboss · Die Aschespur',
    endless: 'Sechs neue Etagen mit deinem Deck' };
  const close = () => setPick(undefined);
  return <>
    <View style={styles.copy}>
      <Image source={{ uri: scenes[scene] }} style={styles.scene} accessible={false} />
      <AppText variant="overline" tone="accent">{won ? 'Sieg!' : 'Kampagnensieg gesichert'} · {seen.length}/3 Enden</AppText>
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      <AppText tone="accent">{rank.title ?? 'Deckmeisterschaft · ' + rank.count + '/3'}</AppText>
      <AppText tone="secondary">{message}</AppText>
    </View>
    {won && <>
      <AppText variant="bodyStrong" tone="accent">Weiterziehen · Dein Sieg bleibt erhalten</AppText>
      {paths.map(path => {
        const locked = !canContinue(run, path);
        return <Pressable key={path} accessibilityRole="button" testID={'path-' + path}
          disabled={locked} accessibilityState={{ disabled: locked }} onPress={() => setPick(path)}
          style={({ pressed }) => [styles.row, pressed && styles.active]}>
          {locked ? <View style={[styles.thumbnail, styles.lock]}><AppText tone="muted">?</AppText></View>
            : <Image source={{ uri: scenes[path] }} style={styles.thumbnail} accessible={false} />}
          <View style={styles.copy}>
            <AppText variant="bodyStrong" tone={locked ? 'muted' : 'accent'}>
              {locked ? 'Versiegelte Spur' : labels[path]}
            </AppText>
            <AppText variant="caption" tone="secondary">{locked
              ? 'Besiege zwei Eliten in der Kampagne · ' + run.stats.elitesDefeated + '/2' : hints[path]}</AppText>
          </View>
          {!locked && <AppText tone="accent" variant="subheading">›</AppText>}
        </Pressable>;
      })}
    </>}
    {pick && <BottomSheet visible onClose={close} title={labels[pick]} reducedMotion={reduce}
      footer={<>
        <Button fullWidth label={pick === 'endless' ? 'Welle starten' : 'Herausfordern'} testID="path-start"
          onPress={() => { close(); continueExpedition(pick); }} />
        <Button fullWidth variant="ghost" label="Zurück" onPress={close} />
      </>}>
      <Image source={{ uri: scenes[pick] }} style={styles.scene} accessible={false} />
      <AppText variant="bodyStrong" tone="accent">Du startest mit {departureHp(run, pick)}/{run.maxHp} LP</AppText>
      {pick === 'endless' ? <>
        <AppText>Behalte Deck, Begleiter, Relikte und Bernstein. Jede Welle hat sechs Etagen. Die Zeitalter wechseln, die Gegner werden stärker und deine maximalen LP bleiben gleich.</AppText>
        <AppText tone="secondary">Nach jedem Wellenboss kannst du aufhören. Der Rekord zählt abgeschlossene Wellen. Die Geheimbosse bleiben hinter dir.</AppText>
      </> : <>
        <AppText variant="bodyStrong">{CONTENT.enemies[pick]?.hp[0]} LP · {bossTrait(pick)?.name}</AppText>
        <AppText>{bossTrait(pick)?.rule}</AppText>
        <AppText tone="accent">Ab halben LP · {pick === 'ember' ? 'Vulkan' : 'Frost'}</AppText>
        <AppText tone="secondary">Du kannst einen Geheimboss pro Expedition herausfordern. Gewinnst du, kannst du anschließend endlos weiterspielen.</AppText>
      </>}
    </BottomSheet>}
  </>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 12,
    backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderStrong },
  copy: { gap: 4, flexShrink: 1, flexGrow: 1 },
  thumbnail: { width: 58, height: 54, borderRadius: 8 },
  scene: { width: '100%', aspectRatio: 2, borderRadius: 12, marginBottom: 6 },
  lock: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundDeep },
  active: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
});
