# Fossil Frenzy Wild

Ein deutschsprachiger Roguelike-Deckbuilder im Hochformat. Führe eine Expedition durch Trias, Jura, Kreide und Eiszeit. Wähle deinen Weg, lies die nächste Gegneraktion und entscheide, welche Karten und Relikte deine Strategie ergänzen.

**Spielstand 3.2.0** · 8 Startdecks · 131 Karten · 60 Relikte · 34 Gegner · 50 Fossilien

Die Angaben beschreiben den Quellstand dieses Branches. Die Android-App heißt `Fossil Frenzy Wild`. Eine Preview-APK ist ein Testbuild. Ein erfolgreicher Bundle-Export allein bestätigt noch keine Installation auf einem Gerät.

[Entwicklung](#entwicklung) · [Anleitung für Agents](AGENTS.md) · [Architektur](docs/ARCHITECTURE.md) · [Tests und Android-Build](docs/TESTING.md) · [Grafiken](docs/ARTWORK.md)

## Deine erste Expedition

1. Starte im Lager eine neue Expedition. Wähle zuerst die Schwierigkeit und dann dein Deck. Die erste Route tauscht eine Startkarte aus. Lies den Tausch vor dem Betreten.
2. Tippe eine Handkarte an, um sie anzuheben. Tippe erneut oder wische nach oben, um sie auszuspielen. Prüfe vor dem Zugende die gegnerische Absicht. Manche Bosse reagieren auf die Reihenfolge deiner Karten.
3. Nach einem Sieg kannst du eine Karte nehmen oder überspringen. Spezialdecks erhalten normalerweise zwei passende Angebote und eine neutrale Karte. Rudelkarten sind neutral, ihre biologischen Merkmale zählen weiterhin für Relikte.
4. Eliten und Bosse bieten Relikte an. Prüfe bei Risikorelikten beide Effekte. Bei typabhängigen Relikten entscheidet die **erste Karte des Zuges** über Bonus oder Nachteil.
5. An einer Rast kannst du heilen, eine Karte verbessern oder eine Fossilfusion durchführen. Einmal pro Expedition tauschst du zwei vorgegebene, unveränderte Karten und **35 Bernstein** gegen eine von zwei seltenen Karten. Der Tausch beendet die Rast.
6. Nach dem Sieg in der Eiszeit kannst du den Lauf beenden, einen verfügbaren Geheimboss herausfordern oder im Endlosmodus weiterspielen.

## Welches Deck passt zu mir?

| Deck | Spielweise |
| --- | --- |
| Klassisch | Freie Kartenwahl für Experimente mit mehreren Kartentypen |
| Fleischfresser | Blutung auslösen und mit Folgeangriffen ausnutzen |
| Pflanzenfresser | Erst Block aufbauen, dann mit Ansturm doppelt treffen |
| Pflanzen | Block und Wurzeleffekte kombinieren |
| Säugetiere | Eiszeitkarten und Herdeneffekte verbinden |
| Meerestiere | Blutung und Angriffe durch gegnerischen Block kombinieren |
| Flieger | Den ersten Angriff gezielt wählen und Block durchdringen |
| Ammoniten | Mit Schalenwehr kontern und Rückstoß spät im Zug spielen |

## Was sich in 3.2 ändert

Pro Epoche erscheint einer von zwei regulären Bossen. Der Expeditionscode bestimmt die Auswahl. Elite- und Bossknoten zeigen außerdem eine Naturgefahr an. Erfülle die Bedingung in Zug 3, 6, 9 und so weiter. Die Folge tritt beim Start des nächsten Zuges ein.

| Gefahr | Ziel im angekündigten Zug | Erfüllt | Verfehlt |
| --- | --- | --- | --- |
| Erdbeben | Mindestens zwei Karten spielen | +6 Block | Gegner +7 Block |
| Sturzflut | Höchstens einen Angriff spielen | Zwei Karten ziehen | Gegner +7 Block |
| Ascheregen | Mindestens eine Energie behalten | +1 Energie | 1 Schwäche |
| Lawine | Eine Verteidigung oder Unterstützung spielen | +1 Energie | Gegner +7 Block |

**Deckmeisterschaft** zählt pro Deck einen Sieg je Schwierigkeit. Drei unterschiedliche Siege schalten den individuellen Titel frei. Auf **Normal** gibt es keine zusätzliche Stärke durch die Schwierigkeit. Auf **Einschlag** erhalten Gegner in Zug 4, 7, 10 … je eine Stärke, auf **Aussterben** in Zug 3, 5, 7 …

## Lager, Spielstände und Expeditionscodes

- Das Dino-Wiki ist frei lesbar. Die Sammlung zeigt den erspielten Fortschritt. Lesen allein schaltet keine Funde frei.
- Die Deckansicht zeigt die Energiekurve und fasst Kopien zusammen. Du kannst sie bei einer Auswahl öffnen und zur Entscheidung zurückkehren.
- Das Spiel speichert lokal. Bei einem Schreibfehler sichert „Erneut speichern“ den aktuellen Stand. Bei einem Lesefehler zuerst die Speicherhilfe prüfen. Eine Deinstallation kann den lokalen Fortschritt löschen.
- Unter „Mit Code“ kannst du eine Ausgangslage mit `FF-XXXXXXXX` wiederholen. Die Tagesexpedition wechselt um 00:00 UTC. Für einen Vergleich auch Spielversion, Deck, Schwierigkeit und Entscheidungen festhalten. Der Code enthält keinen Spielstand.

## Entwicklung

Expo SDK 57 · React Native 0.86 · Expo Router · TypeScript · Zustand · AsyncStorage · Jest

Verwende wie die [CI](.github/workflows/quality.yml) Node.js 24 und npm. Im Projektverzeichnis ausführen.

```bash
npm ci
npm start
```

Alternativ starten `npm run android`, `npm run ios` oder `npm run web` die jeweilige Entwicklungsumgebung. Die Routen liegen in [src/app](src/app), die Spielregeln in [src/engine](src/engine) und der Inhaltskatalog in [src/data](src/data).

### Lokale Prüfung

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo export --platform all --max-workers 2 --output-dir build/bundles
```

### Android-Testversion

Die App-Version steht in [app.json](app.json). Für 3.2.0 gelten Android-Paket `com.tabtii.fossilfrenzy.wild` und `versionCode` 16. Die npm-Paketversion ist separat. Für ein Update über eine vorhandene Installation müssen Paket und Signatur passen.

Nach der [EAS-Einrichtung](docs/TESTING.md) baut das Profil `preview` aus [eas.json](eas.json) eine intern verteilbare APK. Der folgende Befehl startet einen Cloud-Build.

```bash
npx eas-cli@latest build --platform android --profile preview
```

Prüfe anschließend auf Android den Offline-Start und das Fortsetzen einer früheren Expedition. Das Profil `production` ist für Store-Builds vorgesehen.

## Lizenz

[MIT](LICENSE)
