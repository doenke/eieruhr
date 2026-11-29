# Eieruhr 🥚 – Plan

Stand: 28.11.2026 – abgestimmt.

## 1. PWA oder APK?

**Empfehlung: PWA**, statisch auf dem Webspace (Muster `games`/`zollstock`).

Der einzige echte Knackpunkt: Ein Timer im Browser läuft auf Android nicht
zuverlässig weiter, wenn der Bildschirm ausgeht oder die App im Hintergrund
liegt. Eine APK könnte über den `AlarmManager` auch bei gesperrtem Handy
klingeln; eine PWA kann das nicht sicher (die „Notification Triggers“ aus
Chrome wurden eingestellt, Web-Push bräuchte einen Server).

Für das Eierkochen ist das aber kein Problem:

- **Bildschirm bleibt an** (Screen Wake Lock API, in Chrome für Android
  seit Langem verfügbar), solange ein Timer läuft. Man steht ohnehin in der
  Küche, 4–12 Minuten Display kosten kaum Akku.
- **Endzeit statt Countdown:** Gespeichert wird der Zeitpunkt, an dem die
  Eier fertig sind (`localStorage`). Wird die App neu geladen oder kurz
  weggewischt, stimmt die Restzeit trotzdem; ist sie schon abgelaufen,
  meldet sich die App sofort beim Zurückkommen.
- **Alarm:** Ton über Web Audio (wird beim Tippen auf „Start“
  freigeschaltet), Vibration (`navigator.vibrate`) und eine Benachrichtigung,
  falls erlaubt.
- Ehrlich in README und App: „Lass die Eieruhr im Vordergrund. Sperrst du
  das Handy, kann der Alarm ausbleiben.“

Vorteile gegenüber APK: kein Build, kein Signieren, kein Sideloading,
Updates still per Push auf `main`, läuft nebenbei auch auf dem iPhone und
am Rechner.

## 2. Rahmen (Annahmen – bitte bestätigen)

| Punkt | Annahme |
| --- | --- |
| Name | `eieruhr`, Anzeige „Eieruhr“ |
| Adresse | `eieruhr.kanonenwiese.de` |
| Deployment | Webspace (hosting.de) per SFTP, Workflow aus `doenke/games` |
| Benutzer | keine – kein Login, keine Daten auf dem Server |
| Stack | Vanilla HTML/CSS/JS ohne Build. Die App ist ein Formular plus Timer, ein Framework brächte nur Ballast. |
| Sprache | UI und README Deutsch, Code und Kommentare Englisch |
| Version | x.yy.zzz über `versions.json` + `scripts/version.mjs`, in der Fußzeile sichtbar |

## 3. Bedienung

Ein Bildschirm, drei Schritte von oben nach unten:

### Schritt 1 – Eier einstellen

- **Größe:** S · M · L · XL (große Tipp-Knöpfe, mit Gewicht darunter:
  < 53 g, 53–63 g, 63–73 g, > 73 g). Standard: M.
- **Wie hättest du sie gern?** Weich (flüssiges Eigelb) · Wachsweich
  (cremiges Eigelb) · Hart. Mit kleinem Bild des aufgeschnittenen Eis.
- **Wie viele?** 1–10 per Plus/Minus. Standard: 2.
- **Woher kommen die Eier?** Kühlschrank · Vorrat (Zimmertemperatur). Standard:
  Vorrat.

Die berechnete Zeit steht groß darunter und ändert sich sofort mit
(„6:30 Minuten“). Die letzte Auswahl wird gemerkt (`eieruhr:`-Präfix).

### Schritt 2 – Kurze Anleitung

Passend zur Auswahl, als kurze Checkliste:

1. Topf mit so viel Wasser füllen, dass die Eier bedeckt sind, und zum
   **sprudelnden Kochen** bringen.
2. Eier am stumpfen Ende anpiksen (optional, platzen seltener).
3. Wenn das Wasser sprudelt: Eier **mit einem Löffel vorsichtig
   hineinlegen** und **sofort auf „Start“ tippen**.
4. Hitze etwas reduzieren, sodass es nur noch leicht sprudelt.
5. Wenn der Wecker klingelt: Eier rausnehmen und **kalt abschrecken**
   (bei weichen Eiern sofort, sonst garen sie nach).

Wir arbeiten bewusst nur mit „ins kochende Wasser“: Das ist der einzige
Startpunkt, den man zuverlässig treffen kann. Beim Kaltstart hängt alles
vom Herd und vom Topf ab.

### Schritt 3 – Timer

- Großer Countdown (Kreis, der sich leert), Knopf „Abbrechen“, ±30 s.
- Bildschirm bleibt an. Kurz vorher (30 s) optional ein leiser Hinweis
  „Gleich fertig – Schüssel mit kaltem Wasser bereitstellen“.
- Bei Ablauf: Ton in Schleife + Vibration, bildschirmfüllend „Eier
  raus!“, Knopf „Aus“. Danach Hinweis „Kalt abschrecken“.

## 4. Berechnung der Kochzeit

Grundlage ist die physikalische Formel von Charles Williams für die
Wärmeleitung ins Ei:

```
t ∝ M^(2/3) · ln( 0,76 · (T_ei − T_wasser) / (T_eigelb − T_wasser) )
```

- `M`: Gewicht aus der Größe (S 50 g, M 58 g, L 68 g, XL 76 g)
- `T_ei`: 7 °C (Kühlschrank) oder 20 °C (Zimmer)
- `T_wasser`: 100 °C
- `T_eigelb`: Ziel im Kern – weich ≈ 62 °C, wachsweich ≈ 67 °C, hart ≈ 77 °C

Die reine Formel liefert erfahrungsgemäß etwas zu kurze Zeiten (Ei ist
keine Kugel, Wasser kühlt beim Hineinlegen ab). Deshalb wird sie mit einem
Faktor so **kalibriert**, dass ein M-Ei aus dem Kühlschrank die bekannten
Küchenwerte trifft: **weich 5:00, wachsweich 6:30, hart 9:30**. Größe und
Starttemperatur verschieben die Zeit dann physikalisch plausibel.

**Anzahl:** Viele kalte Eier kühlen das Wasser spürbar ab. Zuschlag:
1–4 Eier +0 s, 5–7 Eier +30 s, 8–10 Eier +60 s. Ist eine Faustregel und
wird in der App so benannt.

Ergebnis wird auf 10 s gerundet. Die Werte stehen zentral in einer
Konstante, damit wir nach den ersten Frühstücken nachjustieren können.

*Später denkbar:* Höhe über dem Meer (Siedepunkt), eigene Korrektur
„meine Eier werden immer zu weich: +30 s“.

## 4b. Steak-Timer

Zweiter Reiter neben den Eiern: **🥚 Eier | 🥩 Steak**. Methode:
in der Pfanne scharf anbraten, beide Seiten, dann im Ofen fertig garen.

**Auswahl:**

- **Dicke:** 2 · 3 · 4 · 5 cm. Standard: 3 cm.
- **Garstufe:** Blutig (50 °C) · Medium rare (54 °C) · Medium (57 °C) ·
  Medium well (62 °C) · Durch (68 °C), jeweils mit Kerntemperatur.
- **Ofen:** 100 · 120 · 140 °C Ober-/Unterhitze. Standard: 120 °C.

**Ablauf mit drei Phasen:**

1. **Seite 1 anbraten:** 1:30 bis 2:30 je nach Dicke. Danach ein kurzes
   Signal „Wenden!“, und **Seite 2 läuft sofort weiter**, ohne Tippen,
   weil man gerade die Zange in der Hand hat.
2. **Seite 2 anbraten:** gleiche Zeit. Danach Alarm „Ab in den Ofen!“
   in Schleife, bis du auf **„Steak ist im Ofen“** tippst. Erst dann
   startet die Ofenzeit, denn das Umlegen dauert unterschiedlich lange.
3. **Ofen:** berechnete Zeit, danach Alarm „Steak raus!“ mit dem
   Hinweis, 2–3 Minuten ruhen zu lassen.

**Ofenzeit:** Vergleichswert 3 cm, Medium rare, 120 °C = 10 Minuten.
Die Dicke geht mit Exponent 1,7 ein (Wärmeleitung, etwas gedämpft); Garstufe
und Ofentemperatur gehen als `ln((T_ofen − 20) / (T_ofen − T_kern))` ein.
Gerundet wird auf 30 s. Die App sagt deutlich: Das ist ein Richtwert, ein
Fleischthermometer ist genauer. Die Kerntemperatur steht deshalb immer
mit dabei.

**Anleitung:** Steak 30 Minuten vorher aus dem Kühlschrank nehmen, Ofen
vorheizen, trocken tupfen, Pfanne mit hitzefestem Öl sehr heiß werden lassen,
beim Einlegen Start tippen, beim Signal wenden, danach ab in die ofenfeste Form
und auf den Rost, zum Schluss ruhen lassen, salzen, pfeffern.

Es läuft immer nur **ein** Timer gleichzeitig.

## 5. Dateien

```
index.html            App (ein Bildschirm)
app.js                Auswahl, Berechnung, Timer, Alarm
eggs.js               Kochzeit-Berechnung Eier (getrennt, gut testbar)
steak.js              Brat- und Ofenzeiten Steak
style.css
sw.js                 Service Worker, Netz zuerst, Cache-Name eieruhr-<VERSION>
manifest.webmanifest
icon.svg + icon-192/512/maskable-512.png + apple-touch-icon.png
alarm.(ogg|mp3)       oder per Web Audio erzeugt (dann keine Datei nötig)
kontakt.html          Kontakt & Datenschutz
robots.txt, .htaccess noindex, no-cache
README.md             im bekannten Stil (Muster zollstock)
CLAUDE.md, DEPLOYMENT.md, LICENSE (MIT)
versions.json, scripts/version.mjs
.github/workflows/deploy.yml   SFTP-Spiegelung wie bei games
tests/*.test.mjs      Plausibilität der Zeiten (node --test)
```

## 6. Umsetzung in Etappen (je ein Commit auf `main`)

1. Grundgerüst: README-Skelett, CLAUDE.md, LICENSE, .gitignore,
   versions.json, scripts/version.mjs.
2. Berechnung `eggs.js` + `steak.js` + Tests.
3. Oberfläche: Auswahl + Anleitung + Zeit-Anzeige.
4. Timer mit Phasen (Steak): Endzeit, Wake Lock, Ton, Vibration, Benachrichtigung,
   Wiederaufnahme nach Neuladen.
5. PWA: Manifest, Icons, Service Worker, offline.
6. Deploy-Workflow + DEPLOYMENT.md, .htaccess, robots.txt, kontakt.html.
7. README fertig, Screenshots (per Playwright in Handygröße) unter `docs/`.

## 7. Entschieden

- Name `eieruhr`, Adresse `eieruhr.kanonenwiese.de`.
- Startwerte Eier (M, Kühlschrank): weich 5:00, wachsweich 6:30, hart 9:30.
- Drei Stufen bei den Eiern.
- Einfacher, erzeugter Alarmton.
- Steak-Timer als zweiter Reiter (siehe 4b).
