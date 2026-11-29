# Eieruhr – Projektkontext

Statische PWA (Vanilla HTML/CSS/JS, ES-Module, kein Build) für Android:
Eier-Timer und Steak-Timer. Läuft auf dem Webspace unter
`eieruhr.kanonenwiese.de`, Deploy per SFTP bei jedem Push auf `main`
(`.github/workflows/deploy.yml`, siehe `DEPLOYMENT.md`). Kein Login, keine
Daten auf dem Server. Plan und Entscheidungen: `PLAN.md`.

## Aufbau

- `eggs.js`, `steak.js` – reine Berechnung, ohne DOM, getestet in `tests/`.
- `timer.js` – Ablauf aus Phasen, Endzeit in `localStorage`, Wake Lock,
  Ton (Web Audio), Vibration, Benachrichtigung.
- `app.js` – Oberfläche, Auswahl, Anleitung.
- `sw.js` – Service Worker, Netz zuerst, still aktualisierend.
- `scripts/make-icons.mjs` – erzeugt PNG-Icons aus `icons/icon.svg` (Playwright).
- `scripts/version.mjs` – Version x.yy.zzz.
- `scripts/set-sftp-secrets.sh` – setzt die Deploy-Secrets per `gh` (läuft beim Nutzer, nicht in der CI).

## Regeln

- UI-Texte, README, Fehlermeldungen: **Deutsch** (duzen, „–“, „…“).
  Code, Bezeichner, Kommentare: **Englisch**.
- Nichts von fremden Servern laden (keine CDNs, keine Webfonts).
- `localStorage`-Schlüssel immer mit Präfix `eieruhr:`.
- Kein Install-Banner, keine „Neue Version“-Meldung; Updates laufen still.
- Direkt auf `main` arbeiten, kleine Commits.
- **README bei jeder Funktionsänderung mitpflegen** (Stil wie
  `doenke/zollstock`).

## Versionierung x.yy.zzz

- `x` = `major` in `versions.json`, nur von Hand. Neue Hauptversion: `since`
  auf den Tag setzen.
- `yy` = Tage (Europe/Berlin) seit `since` mit Änderungen an den `paths` aus
  `versions.json`, gezählt von `scripts/version.mjs`. Neue App-Dateien dort
  in `paths` eintragen.
- `zzz` = `GITHUB_RUN_NUMBER`, lokal 0.
- Der Deploy stempelt die Version in alle `.js` mit `__VERSION__`
  (`sw.js` → Cache-Name, `app.js` → Fußzeile „Stand“).

## Verifikation

- `npm test` (node --test, keine Abhängigkeiten).
- `node scripts/version.mjs app` liefert eine plausible Version.
- Lokal: `python3 -m http.server` und im Handy-Format (Playwright) prüfen:
  Auswahl, Timer, Alarm, Wiederaufnahme nach Neuladen, Offline.
