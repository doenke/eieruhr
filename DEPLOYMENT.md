# Deployment per SFTP aus GitHub

`.github/workflows/deploy.yml` spiegelt den Stand des `main`-Branches per SFTP
auf den Webspace: neue und geänderte Dateien werden hochgeladen, entfernte auf
dem Server gelöscht. Gearbeitet wird mit `lftp` direkt im Runner – keine
Action aus dem Marketplace, der man Zugangsdaten anvertrauen müsste.

## Secrets anlegen – mit Skript

Am schnellsten geht es auf deinem Rechner mit der GitHub-CLI
([gh](https://cli.github.com), einmal `gh auth login`) und dem OpenSSH-Client:

```bash
scripts/set-sftp-secrets.sh            # im Repo-Ordner, Ziel = <Basis>/<Repo-Name>
scripts/set-sftp-secrets.sh --dry-run  # nur zeigen, was gesetzt würde
scripts/set-sftp-secrets.sh --repo doenke/andere-app --dir /www/andere
```

Das Skript fragt Host, Port, Benutzer, Schlüsseldatei und Basisverzeichnis
beim ersten Mal ab und merkt sie sich in `~/.config/sftp-deploy.env` –
außerhalb jedes Repos, ohne Passwort und ohne den Schlüssel selbst, nur mit
dem Pfad dazu. Bei der nächsten App fragt es nur noch nach dem Zielordner.
Dann holt es die Hostschlüssel per `ssh-keyscan`, zeigt die Fingerabdrücke
zum Abgleich mit den Angaben des Hosters, setzt alle Secrets (Werte gehen
über die Standardeingabe an `gh`, nicht über die Kommandozeile) und startet
auf Wunsch gleich den ersten Lauf als Trockenlauf.

Das Skript lässt sich in jedes Repo mit demselben Deploy-Workflow kopieren.
Unter Windows läuft es in Git Bash; liefert das dortige `ssh-keyscan` keine
Schlüssel (siehe unten), bricht es mit einem Hinweis ab.

## Secrets anlegen – von Hand

Repository → Settings → Secrets and variables → Actions:

| Secret | Pflicht | Inhalt |
| --- | --- | --- |
| `SFTP_HOST` | ja | Hostname des Webspace, z.B. `ssh.example-hoster.de` |
| `SFTP_USER` | ja | Benutzername |
| `SFTP_REMOTE_DIR` | ja | Zielverzeichnis, z.B. `/www/eieruhr` |
| `SFTP_KNOWN_HOSTS` | ja | Hostschlüssel des Servers (siehe unten) |
| `SFTP_KEY` | eins von beiden | privater SSH-Schlüssel, komplett inklusive der `-----BEGIN`-Zeile |
| `SFTP_PASSWORD` | eins von beiden | SFTP-Passwort, falls der Hoster keine Schlüssel anbietet |
| `SFTP_PORT` | nein | Standard 22 |

Ist `SFTP_KEY` gesetzt, wird der Schlüssel benutzt, sonst das Passwort.
Schlüssel sind vorzuziehen: sie lassen sich beim Hoster einzeln zurückziehen.

Beim Einfügen mitkopierte Leerzeichen und Zeilenumbrüche in `SFTP_HOST`,
`SFTP_USER`, `SFTP_PORT` und `SFTP_REMOTE_DIR` entfernt der Workflow selbst.
Enthält der Benutzername etwas anderes als Buchstaben, Ziffern und `. _ - @`,
bricht er mit einer verständlichen Meldung ab, statt ssh eine kaputte
Kommandozeile unterzuschieben.

**`SFTP_KNOWN_HOSTS`** verhindert, dass die Zugangsdaten an einen
untergeschobenen Server gehen. Ohne dieses Secret bricht der Workflow ab –
das ist Absicht.

Am einfachsten liefert der Workflow die Schlüssel selbst: Actions →
**Deploy per SFTP** → *Run workflow* → **Nur die Hostschlüssel des Servers
ausgeben** anhaken. Im Protokoll stehen dann die Fingerabdrücke zum Abgleich
mit den Angaben des Hosters und darunter die Zeilen, die vollständig in das
Secret gehören. Dafür genügt bereits ein gesetztes `SFTP_HOST`.

Lokal geht es auch mit

```bash
ssh-keyscan -p 2244 ssh.example-hoster.de
```

– aber Vorsicht: ältere `ssh-keyscan`-Versionen, etwa das mit Windows
gelieferte, scheitern an neueren Key-Exchange-Verfahren
(`choose_kex: unsupported KEX method …`) und geben dann **nur Kommentarzeilen
mit `#` aus, keinen einzigen Schlüssel**. Landet so etwas im Secret, meldet
ssh später „Host key verification failed". Der Workflow prüft deshalb vorab,
ob überhaupt eine Schlüsselzeile enthalten ist.

Bei einem abweichenden Port muss die Zeile mit `[host]:port` beginnen – genau
so, wie `ssh-keyscan -p` es ausgibt.
Fehlt das bei einem manuell gescannten Schlüssel (`ssh-keyscan` ohne `-p`),
ergänzt der Workflow die Schreibweise für genau diesen Host selbst. Findet ssh
trotzdem keinen passenden Eintrag, bricht der Workflow vor dem Upload ab und
zeigt, welche Hosts im Secret stehen und welche Fingerabdrücke der Server
anbietet.

## Erster Lauf

Actions → **Deploy per SFTP** → *Run workflow*, dabei **Nur anzeigen, was
hochgeladen und gelöscht würde** anhaken. Der Trockenlauf verändert nichts und
zeigt im Protokoll, welche Dateien angefasst würden – besonders die Zeilen
`Removing old file`. Erst wenn die Liste plausibel aussieht, ohne Haken
wiederholen.

Danach genügt ein Push auf `main`. Ein manueller Start funktioniert aus jedem
Branch.

## Wichtig zu wissen

- Der Workflow spiegelt **mit Löschen**. Zeigt `SFTP_REMOTE_DIR` versehentlich
  auf ein Verzeichnis mit anderen Inhalten, verschwinden diese. Deshalb ein
  eigenes Unterverzeichnis verwenden; das Wurzelverzeichnis lehnt der Workflow ab.
- Gespiegelt wird die App selbst: `index.html`, die Skripte, `style.css`,
  `icons/`, Manifest, Service Worker, Kontaktseite, `.htaccess` und
  `robots.txt`.
- Nicht übertragen werden `.git`, `.github`, `.gitignore`, `DEPLOYMENT.md`,
  `README.md`, `CLAUDE.md`, `PLAN.md`, `LICENSE`, `versions.json`,
  `package.json`, `scripts/`, `tests/`, `docs/`, `tools/` und `__pycache__/`.
- Vor dem Upload berechnet `scripts/version.mjs` die Version x.yy.zzz
  (siehe `versions.json`; der Checkout holt dafür die volle Historie) und
  stempelt sie in jede `.js`-Datei mit dem Platzhalter `__VERSION__`: in den
  Service Worker `sw.js` (Cache-Name) und in `app.js` (Fußzeile „Stand“).
  Dadurch erkennt die installierte App das Update und ersetzt den Cache
  still, ohne Meldung. Die Version steht am Ende des Laufs im Schritt
  „Ergebnis“ und in der Zusammenfassung.
- Außerdem schreibt der Workflow die Liste aller hochgeladenen Dateien in
  `sw.js` (Platzhalter `/*__FILES__*/`), damit die App offline vorgeladen
  wird.
- Weil ein frischer Checkout alle Zeitstempel auf „jetzt" setzt, lädt lftp
  jedes Mal alle Dateien neu hoch. Bei rund 100 kB fällt das nicht ins Gewicht.
- Zwei Deploys gleichzeitig verhindert die `concurrency`-Gruppe.
