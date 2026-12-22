import { StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, colors, radii, spacing } from '@/ui';

const LESSONS = [
  ['01', 'Lies die Absicht', 'Über dem Gegner siehst du seinen nächsten Zug. Bereite Block vor, wenn ein Angriff droht, und nutze ruhige Züge für deine Strategie.'],
  ['02', 'Drei Energie. Fünf Karten.', 'Im Normalfall hast du 3 Energie und ziehst 5 Karten. Tippe für die Vorschau. Tippe erneut oder wische nach oben, um zu spielen.'],
  ['03', 'Schütze deine Lebenspunkte', 'Block fängt Angriffe ab und verfällt zu Beginn deines nächsten Zugs. Blutung ignoriert Block. Lange auf eine Karte drücken erklärt ihre Effekte.'],
  ['04', 'Baue dein Deck bewusst', 'Nach einem Sieg wählst du eine von drei Karten – oder überspringst die Belohnung. Spezialdecks bekommen zwei passende Angebote und eine neutrale Karte. Rudelkarten sind neutral und behalten weitere Eigenschaften wie Säuger.'],
  ['05', 'Plane deinen Weg', 'Rastplätze heilen dich oder verbessern eine Karte. ◆ markiert zwei mögliche Entwicklungen pro Exemplar. Vor Bosskämpfen siehst du die besondere Fähigkeit des Gegners auf der Karte. Elite-Gegner sind gefährlicher, bieten aber bessere Belohnungen. Ein Boss beendet jedes Zeitalter.'],
  ['06', 'Wähle deine erste Spur', 'Jeder Startort tauscht eine deiner zehn Karten aus. Vergleiche die Wege, bevor du dich entscheidest. Die neue Karte bleibt bis zum Ende der Expedition.'],
  ['07', 'Lies das Gelände', 'Jeder Kampf hat eine eigene Regel. Tippe unter den Kartenstapeln auf den Namen des Geländes. Bosse aktivieren ihre Regel erst, wenn sie einen Zug mit höchstens der Hälfte ihrer LP beginnen.'],
  ['08', 'Relikte bergen', 'Wähle ein Relikt. Eliten bieten eine sichere Option, Bosse zwei. Risiko-Relikte haben einen Nachteil und sind nie vorausgewählt. Auch wenn du die Karte überspringst, erhältst du das markierte Relikt. Das Reliktbuch auf der Karte zeigt deine Funde.'],
  ['09', 'Bernstein und Fundorte', 'Nach Etage 2 und 4 kannst du den Fundort über die goldene Schaltfläche auf der Karte besuchen. Auf Etage 3 handelt ein Händler mit Karten und Relikten oder entfernt eine Karte. Du startest mit 12 Bernstein. Siege bringen 10, Eliten 18 und Bosse 25. Rote Naturgefahren bringen 6 extra.'],
  ['10', 'Meistere jedes Deck', 'Siege zählen pro Deck getrennt für Normal und Einschlag. Bei Einschlag gewinnt der Gegner in Zug 4, 7, 10 und danach alle drei Züge erneut 1 Stärke.'],
  ['11', 'Ruf deinen Begleiter', 'Wähle vor dem ersten Schritt ein Jungtier auf der Karte. Tippe im Kampf neben deinen LP auf sein Bild. Du kannst es einmal pro Kampf rufen. Jeder Sieg mit Einsatz stärkt eure Bindung. Nach 3 und 7 gemeinsamen Siegen wächst dein Begleiter. Die Bindung gilt für diese Expedition.'],
  ['12', 'Jeder Fund bleibt', 'Eine Niederlage beendet die Expedition. Dein Fossilienbuch und entdeckte Karten bleiben erhalten. Zurück zum Lager pausiert nur: Du kannst später weiterspielen.'],
  ['13', 'Jenseits der Eiszeit', 'Nach Akt 4 ist dein Sieg sicher. Folge einer geheimen Spur für ein weiteres Ende. Zwei besiegte Eliten öffnen einen zweiten Weg. Im Endlosmodus zählt jeder weitere Wellenboss für deinen Rekord. Deine Enden findest du im Lager in der Expeditionschronik.'],
  ['14', 'Mutproben', 'Vor einem normalen Kampf kannst du 6 Bernstein setzen. Schaffst du das Ziel und gewinnst, erhältst du zusätzlich zur Beute 18 Bernstein. Sonst ist der Einsatz verloren. Die Wahl ist freiwillig.'],
] as const;

export function GuideLessons() {
  return (
    <>
      {LESSONS.map(([number, title, body]) => (
        <View key={number} style={styles.lesson}>
          <AppText variant="overline" tone="accent" style={styles.number}>{number}</AppText>
          <View style={styles.copy}>
            <AppText variant="subheading" accessibilityRole="header">{title}</AppText>
            <AppText variant="body" tone="secondary">{body}</AppText>
          </View>
        </View>
      ))}
    </>
  );
}

export function FieldGuideSheet({ visible, onClose, reducedMotion }: { visible: boolean; onClose: () => void; reducedMotion: boolean }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Dein Expeditionshandbuch" reducedMotion={reducedMotion} testID="field-guide">
      <AppText tone="secondary">Alles, was du für deinen ersten Aufbruch wissen musst.</AppText>
      <GuideLessons />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  lesson: { flexDirection: 'row', gap: spacing.md, backgroundColor: colors.surfaceRaised, borderRadius: radii.lg, padding: spacing.lg },
  number: { paddingTop: spacing.xs },
  copy: { flex: 1, gap: spacing.xs },
});
