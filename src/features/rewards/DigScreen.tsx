import { useState } from 'react';
import { CONTENT } from '@/data';
import { DEEP_DIG_COST } from '@/engine/run';
import type { RunState } from '@/engine/types';
import { useSticky } from '@/features/shell/hooks';
import { useGameActions, useRun, useSettings } from '@/state/selectors';
import { AppText, BottomSheet, Button, colors, Screen } from '@/ui';

import { CardChoiceView } from './components/CardChoiceView';
import { DigSite } from './components/DigSite';

function isDig(run: RunState): boolean {
  return run.screen.type === 'dig';
}

/** Dig site: no fight, take 1 of 3 cards for free (or skip). */
export function DigScreen() {
  // Keep showing the dig while the store already moved on (route change pending).
  const run = useSticky(useRun(), isDig);
  const { chooseDig, digDeeper } = useGameActions();
  const { reducedMotion } = useSettings();
  const [confirm, setConfirm] = useState(false);

  if (run === null || run.screen.type !== 'dig') return <Screen />;

  const { deep } = run.screen;
  const rare = run.screen.choices.map(id => CONTENT.cards[id]).find(card => card?.rarity === 'rare');
  const canPay = run.hp > DEEP_DIG_COST;
  return (
    <CardChoiceView
      key={deep ? 'deep' : 'surface'}
      icon="dig"
      title={deep ? 'Tiefe Schicht' : 'Ausgrabung'}
      subtitle={deep
        ? `${run.hp} LP übrig · Seltener Fund · ${rare?.name ?? 'unbekannt'}`
        : `${run.hp} LP · Nimm einen Fund gratis mit oder grabe für drei neue Karten tiefer. Eine davon ist selten.`}
      intro={
        <>
          <DigSite />
          {!deep && (
            <>
              <Button
                variant="secondary"
                label={canPay ? `Tiefer graben · −${DEEP_DIG_COST} LP` : `Tiefer graben ab ${DEEP_DIG_COST + 1} LP`}
                disabled={!canPay}
                onPress={() => setConfirm(true)}
                testID="dig-deeper"
              />
              <BottomSheet
                visible={confirm}
                reducedMotion={reducedMotion}
                onClose={() => setConfirm(false)}
                title="Die nächste Schicht freilegen?"
                footer={
                  <>
                    <Button label={`Graben · ${run.hp} → ${run.hp - DEEP_DIG_COST} LP`} onPress={() => {
                      setConfirm(false);
                      digDeeper();
                    }} testID="dig-confirm" />
                    <Button label="Zurück zu den Funden" variant="ghost" onPress={() => setConfirm(false)} testID="dig-cancel" />
                  </>
                }
              >
                <AppText>Die drei sichtbaren Karten gehen verloren. Du erhältst drei neue zur Auswahl, darunter eine seltene. Die LP sind auch beim Überspringen verbraucht.</AppText>
              </BottomSheet>
            </>
          )}
        </>
      }
      choices={run.screen.choices}
      deck={run.deck}
      onChoose={chooseDig}
      titleColor={colors.warning}
      testID="dig-screen"
    />
  );
}
