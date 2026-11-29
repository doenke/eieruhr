#!/usr/bin/env bash
# Sets the GitHub Actions secrets for the SFTP deploy (see DEPLOYMENT.md).
#
# Usage (from inside a repository checkout, or with --repo):
#   scripts/set-sftp-secrets.sh                  # app name = repository name
#   scripts/set-sftp-secrets.sh --dir /www/foo   # explicit remote directory
#   scripts/set-sftp-secrets.sh --repo doenke/foo --dry-run
#
# Values that are the same for every app (host, user, port, key) come from a
# personal config file OUTSIDE any repository, so they are typed only once:
#   ${XDG_CONFIG_HOME:-~/.config}/sftp-deploy.env
# Example:
#   SFTP_HOST=ssh.example-hoster.de
#   SFTP_PORT=2244
#   SFTP_USER=web123
#   SFTP_KEY_FILE=~/.ssh/webspace_deploy     # or leave empty to use a password
#   SFTP_BASE_DIR=/www                       # remote dir becomes /www/<app>
# Missing values are asked for and can be saved to that file (never the
# password or the key itself – only the path to the key file).
#
# Needs: gh (logged in, `gh auth login`), ssh-keyscan, ssh-keygen.
set -euo pipefail

CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}/sftp-deploy.env"
REPO=""
REMOTE_DIR=""
DRY_RUN=0
RUN_WORKFLOW=""

say()  { printf '%s\n' "$*"; }
fail() { printf 'Fehler: %s\n' "$*" >&2; exit 1; }

ask() { # ask VAR "Frage" [default]
  local var=$1 prompt=$2 def=${3:-} answer
  if [ -n "$def" ]; then read -r -p "$prompt [$def]: " answer; else read -r -p "$prompt: " answer; fi
  printf -v "$var" '%s' "${answer:-$def}"
}

yes_no() { # yes_no "Frage" default(j|n)
  local answer def=${2:-n}
  read -r -p "$1 [$( [ "$def" = j ] && echo J/n || echo j/N )]: " answer
  answer=${answer:-$def}
  [[ $answer =~ ^[jJyY] ]]
}

while [ $# -gt 0 ]; do
  case $1 in
    --repo)     REPO=$2; shift 2 ;;
    --dir)      REMOTE_DIR=$2; shift 2 ;;
    --dry-run|-n) DRY_RUN=1; shift ;;
    --run)      RUN_WORKFLOW=1; shift ;;
    -h|--help)  sed -n '2,25p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) fail "Unbekannte Option: $1 (siehe --help)" ;;
  esac
done

command -v gh >/dev/null || fail "Die GitHub-CLI 'gh' fehlt: https://cli.github.com"
for tool in ssh-keyscan ssh-keygen; do
  command -v "$tool" >/dev/null || fail "$tool fehlt (OpenSSH-Client installieren)."
done
gh auth status >/dev/null 2>&1 || fail "Nicht bei GitHub angemeldet: gh auth login"

if [ -z "$REPO" ]; then
  REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null) \
    || fail "Kein Repository erkannt. Im Repo-Ordner starten oder --repo besitzer/name angeben."
fi
APP=${REPO#*/}
say "Repository: $REPO"

# --- Shared values from the personal config ----------------------------------
SFTP_HOST="" SFTP_PORT="" SFTP_USER="" SFTP_KEY_FILE="" SFTP_BASE_DIR=""
if [ -f "$CONFIG" ]; then
  # shellcheck disable=SC1090
  . "$CONFIG"
  say "Gemeinsame Werte aus $CONFIG"
fi
CHANGED=0
[ -n "$SFTP_HOST" ] || { ask SFTP_HOST "SFTP-Host"; CHANGED=1; }
[ -n "$SFTP_PORT" ] || { ask SFTP_PORT "SFTP-Port" 22; CHANGED=1; }
[ -n "$SFTP_USER" ] || { ask SFTP_USER "SFTP-Benutzer"; CHANGED=1; }
if [ -z "$SFTP_KEY_FILE" ] && [ ! -f "$CONFIG" ]; then
  ask SFTP_KEY_FILE "Privater SSH-Schlüssel (Pfad, leer = Passwort benutzen)" ""
  CHANGED=1
fi
[ -n "$SFTP_BASE_DIR" ] || { ask SFTP_BASE_DIR "Basisverzeichnis auf dem Webspace" /www; CHANGED=1; }
SFTP_KEY_FILE=${SFTP_KEY_FILE/#\~/$HOME}

[[ $SFTP_HOST =~ ^[A-Za-z0-9.-]+$ ]] || fail "SFTP_HOST enthält unerwartete Zeichen."
[[ $SFTP_USER =~ ^[A-Za-z0-9._@-]+$ ]] || fail "SFTP_USER enthält unerwartete Zeichen."
[[ $SFTP_PORT =~ ^[0-9]+$ ]] || fail "SFTP_PORT muss eine Zahl sein."

if [ "$CHANGED" = 1 ] && yes_no "Diese Werte in $CONFIG merken (ohne Passwort)?" j; then
  mkdir -p "$(dirname "$CONFIG")"
  umask 077
  cat > "$CONFIG" <<EOF
SFTP_HOST=$SFTP_HOST
SFTP_PORT=$SFTP_PORT
SFTP_USER=$SFTP_USER
SFTP_KEY_FILE=$SFTP_KEY_FILE
SFTP_BASE_DIR=$SFTP_BASE_DIR
EOF
  say "Gespeichert: $CONFIG"
fi

# --- Per-app value ---------------------------------------------------------------
[ -n "$REMOTE_DIR" ] || ask REMOTE_DIR "Zielverzeichnis für $APP" "${SFTP_BASE_DIR%/}/$APP"
case $REMOTE_DIR in
  /|.|"") fail "Das Zielverzeichnis darf nicht das Wurzelverzeichnis sein (der Deploy löscht dort)." ;;
esac

# --- Host keys -----------------------------------------------------------------
say "Frage die Hostschlüssel von $SFTP_HOST:$SFTP_PORT ab …"
KNOWN_HOSTS=$(ssh-keyscan -p "$SFTP_PORT" "$SFTP_HOST" 2>/dev/null | grep -v '^#' || true)
if [ -z "$KNOWN_HOSTS" ]; then
  fail "Keine Hostschlüssel erhalten. Ältere ssh-keyscan-Versionen (etwa unter Windows)
scheitern an neueren Verfahren. Dann den Workflow einmal mit
„Nur die Hostschlüssel ausgeben“ starten und SFTP_KNOWN_HOSTS von Hand setzen."
fi
say "Fingerabdrücke – bitte mit den Angaben des Hosters vergleichen:"
printf '%s\n' "$KNOWN_HOSTS" | ssh-keygen -lf - | sed 's/^/  /'
yes_no "Stimmen die Fingerabdrücke?" n || fail "Abgebrochen."

# --- Credentials -----------------------------------------------------------------
AUTH_NAME="" AUTH_VALUE=""
if [ -n "$SFTP_KEY_FILE" ]; then
  [ -r "$SFTP_KEY_FILE" ] || fail "Schlüsseldatei nicht lesbar: $SFTP_KEY_FILE"
  grep -q -- '-----BEGIN' "$SFTP_KEY_FILE" || fail "$SFTP_KEY_FILE sieht nicht wie ein privater Schlüssel aus."
  AUTH_NAME=SFTP_KEY
  AUTH_VALUE=$(cat "$SFTP_KEY_FILE")
else
  read -r -s -p "SFTP-Passwort: " AUTH_VALUE; echo
  [ -n "$AUTH_VALUE" ] || fail "Kein Passwort eingegeben."
  AUTH_NAME=SFTP_PASSWORD
fi

# --- Set secrets -----------------------------------------------------------------
set_secret() { # value via stdin, so it never shows up in the process list
  local name=$1 value=$2
  if [ "$DRY_RUN" = 1 ]; then
    say "  (Trockenlauf) $name"
  else
    printf '%s' "$value" | gh secret set "$name" --repo "$REPO" >/dev/null
    say "  ✓ $name"
  fi
}

say "Secrets für $REPO:"
set_secret SFTP_HOST "$SFTP_HOST"
set_secret SFTP_USER "$SFTP_USER"
set_secret SFTP_REMOTE_DIR "$REMOTE_DIR"
set_secret SFTP_KNOWN_HOSTS "$KNOWN_HOSTS"
set_secret "$AUTH_NAME" "$AUTH_VALUE"
if [ "$SFTP_PORT" != 22 ]; then
  set_secret SFTP_PORT "$SFTP_PORT"
fi
# Only one way to log in: the workflow prefers SFTP_KEY if both exist.
OTHER=$([ "$AUTH_NAME" = SFTP_KEY ] && echo SFTP_PASSWORD || echo SFTP_KEY)
if [ "$DRY_RUN" = 0 ] && gh secret list --repo "$REPO" | grep -q "^$OTHER[[:space:]]"; then
  yes_no "Altes Secret $OTHER entfernen?" j && gh secret delete "$OTHER" --repo "$REPO" && say "  ✗ $OTHER"
fi

# --- First run as dry run --------------------------------------------------------
[ "$DRY_RUN" = 1 ] && { say "Trockenlauf – nichts gesetzt."; exit 0; }
if [ -n "$RUN_WORKFLOW" ] || yes_no "Deploy jetzt als Trockenlauf starten?" j; then
  gh workflow run deploy.yml --repo "$REPO" -f dry_run=true
  say "Gestartet. Protokoll: gh run watch --repo $REPO  (oder im Browser unter Actions)"
  say "Zeilen „Removing old file“ prüfen, dann echten Lauf: gh workflow run deploy.yml --repo $REPO"
fi
