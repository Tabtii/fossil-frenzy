# Fossil Frenzy Wild — Anleitung für Agents

Diese Datei gilt für das gesamte Repository. Lies zuerst die [README](README.md) für den Spielablauf und dann nur die für deinen Auftrag relevanten Module und Tests. Die Spieltexte sind deutsch. Schreibe Bezeichner, Kommentare und Testnamen auf Englisch.

## Einstieg ohne verlorene Arbeit

1. Prüfe `git status --short --branch`, `git log -3 --oneline` und die Version in `app.json`. Vergleiche bei einem PR den aktuellen Head mit deinem Checkout. Ein älterer Workspace kann eine andere Spielversion enthalten. Übernimm keine fremden lokalen Änderungen in deinen Commit.
2. Prüfe Node und npm. Die CI nutzt Node 24 und `npm ci`. Verwende die vorhandene Lockdatei. Für Expo-Abhängigkeiten gelten die SDK-Hinweise weiter unten.
3. Reproduziere den Fehler oder beschreibe das erwartete Verhalten mit einem konkreten Beispiel. Halte bei Balance- und Speicherproblemen Version, Expeditionscode, Startdeck, Modus, Akt, Knoten und Zug fest. Ergänze einen Test für den Grenzfall.
4. Bearbeite die Regel an ihrer Quelle. Leite Vorhersage, Beschreibung und Anzeige daraus ab. Prüfe den Diff vor der Übergabe.

## Wo eine Änderung hingehört

| Aufgabe | Einstieg | Relevante Tests |
| --- | --- | --- |
| Neue Karte, Art oder Gegner | `src/data/index.ts`, `cards.ts`, `specialties.ts`, `enemies.ts`, `fossils.ts` im selben Ordner | `content.test.ts`, `balance.test.ts`, `illustrations.test.ts` |
| Decks, Belohnungen und Relikte | `src/engine/expedition.ts`, `affinity.ts`, `run/rewards.ts`, `run/trail.ts` | `specialties.test.ts`, `expedition.test.ts` |
| Kampf, Vorschau und Bossverhalten | `src/engine/combat.ts`, `combat/`, `bosses.ts`, `describe.ts` | `combat.test.ts`, `combat.property.test.ts`, `expansion.test.ts` |
| Karte, Fundorte und Gefahren | `src/engine/run.ts`, `run/map.ts`, `sites.ts`, `terrain.ts`, `disasters.ts`, `trials.ts` | `map.test.ts`, `sites.test.ts`, `terrain.test.ts`, `trials.test.ts` |
| Fusion, Evolution, Meisterschaft und Endspiel | `src/engine/fusion.ts`, `evolution.ts`, `mastery.ts`, `endgame.ts` | `expansion.test.ts`, `evolution.test.ts`, `endgame.test.ts` |
| Speichern und Meta-Fortschritt | `src/state/store.ts`, `meta.ts`, `selectors.ts`, `types.ts`, `saveStatus.ts` | `store.test.ts` und betroffene Bildschirmtests |
| Mobile UI | `src/features/` für Bildschirme, `src/ui/` für gemeinsame Komponenten, `src/app/` für Routen | `MapScreen.test.tsx`, `BattleScreen.test.tsx`, `src/features/rewards/__tests__/screens.test.tsx` |

## Regeln, die leicht kaputtgehen

- **Reproduzierbarkeit.** Die Engine bekommt den Inhalt als `ContentDB`. Keine Uhrzeit, kein `Math.random()`, keine UI-Imports in der Spiellogik. Nutze `rng.ts` und für unabhängige Ereignisse einen abgeleiteten Seed. Eine geöffnete Vorschau darf den nächsten Kartenstapel oder Beutezug nicht ändern.
- **Kampf.** Änderungen an Schaden und Bossboni mit `getIntent`, `previewDamage` und dem aufgelösten Zug vergleichen. Prüfe Mehrfachtreffer, Block und das Ende des Kampfes mitten im Effekt. Gefahren vor dem Gegnerzug auswerten, die Folge erst nach dem Ziehen im nächsten Zug anwenden.
- **Decks.** Rudel bleibt bei Angeboten neutral. Biologische Tags wirken weiterhin im Kampf. Bei einem neuen Deck Startkarten, Routentausch, zwei Evolutionen pro Starter, seltene Belohnungen, Fusion, Meistertitel und Speicherung gemeinsam prüfen. Risikorelikte dürfen nie die automatische erste Wahl sein.
- **Fusion.** Kosten und zulässige Zutaten in der Engine prüfen. Ungültige, doppelte oder zu teure Aktionen geben den unveränderten Run zurück. Nur ein erfolgreicher Tausch darf Bernstein abbuchen, die Rast beenden und Fortschritt verbuchen.
- **Speichern.** Karten- und Gegner-IDs sind Teil des Speicherformats. Derzeit gelten `fossil-frenzy/v2` und Schema 2 unabhängig von der App-Version. Bei neuen Feldern Typen, Initialisierung, `sanitizeRun` bzw. `sanitizeMeta` und alte Spielstände prüfen. Inkompatible Änderungen brauchen eine Migration samt Test. Beim Laden dürfen vergangene Kampfevents nicht nochmals abgespielt werden.
- **Grafiken.** Nutze lokale Motive und die vorhandene Zuordnung in `src/ui/components/FossilArtwork.tsx` bzw. `src/features/ExpeditionKit.tsx`. Prüfe, dass Karten, Evolutionen und Relikte auf eigene gültige Bildschlüssel verweisen. Die Engine verarbeitet keine Bilddaten.
- **Bedienung.** Prüfe schmale Hochformat-Displays, lange deutsche Texte, große Schrift, reduzierte Bewegung und Screenreader-Beschriftungen. Auf 320 dp müssen Bestätigung und Abbruch erreichbar bleiben. Bestehende Test-IDs bei Layoutänderungen erhalten.

## Tests und Übergabe

Beispiele für gezielte Tests aus dem Projektverzeichnis.

```bash
npm test -- --runInBand src/engine/__tests__/expansion.test.ts
npm test -- --runInBand src/state/__tests__/store.test.ts
npm test -- --runInBand src/features/rewards/__tests__/screens.test.tsx
```

Vor der Übergabe Typecheck und Lint ausführen. Für Regeländerungen auch die komplette Suite inklusive Simulationen laufen lassen. Der [Workflow](.github/workflows/quality.yml) enthält den Export für alle Plattformen. Beim Ändern der Balance die Auswirkungen beschreiben und keine fehlschlagenden Grenzwerte ohne begründete neue Zielwerte lockern.

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
git diff --check
git diff --cached --check
```

Für mobile Änderungen die [Gerätechecks](docs/TESTING.md) nutzen. Ein Export, ein signiertes Paket und ein erfolgreicher Gerätetest sind drei getrennte Ergebnisse. Keine Signierschlüssel, Zugangsdaten, privaten Spielstände oder Build-Artefakte committen.

Bei paralleler Arbeit die betroffenen Dateien und geteilten Typen vorher abstimmen. In der Übergabe festhalten, was sich geändert hat, wie man es reproduziert, welche Prüfungen liefen, was offen ist und auf welchem Branch und Commit die Arbeit liegt. Nach einem Push den tatsächlichen PR-Head und die Checks für genau diesen Commit prüfen. Ein Git-Commit kann existieren, bevor ein Branch auf ihn zeigt.

## Expo and native project conventions

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
