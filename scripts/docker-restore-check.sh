#!/usr/bin/env bash
# Prouve qu'une sauvegarde se restaure : la charge dans une base TEMPORAIRE et compare avec la base en service.
# Usage : ./scripts/docker-restore-check.sh [backups/db-XXXX.dump.enc]    (par défaut : la plus récente). À faire chaque mois.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
[ -f .env ] && . ./.env
set +a
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE doit être défini dans .env}"
DC=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
SRC="${1:-$(ls -1t "${BACKUP_DIR:-./backups}"/db-*.dump.enc 2>/dev/null | head -1)}"
[ -n "$SRC" ] && [ -f "$SRC" ] || { echo "ÉCHEC : aucune sauvegarde trouvée" >&2; exit 1; }
TMP="smp_restore_check"
psqlq() { "${DC[@]}" exec -T db psql -U smp_owner -d "$1" -tAc "$2"; }
cleanup() { "${DC[@]}" exec -T db dropdb -U smp_owner --if-exists "$TMP" > /dev/null 2>&1 || true; }
trap cleanup EXIT; cleanup
"${DC[@]}" exec -T db createdb -U smp_owner "$TMP"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$SRC" \
  | "${DC[@]}" exec -T db pg_restore --exit-on-error --no-owner -U smp_owner -d "$TMP"
bad=0
for t in School User Student Payment; do
  live="$(psqlq smp "SELECT count(*) FROM \"$t\"")"; back="$(psqlq "$TMP" "SELECT count(*) FROM \"$t\"")"
  # une sauvegarde plus ancienne que la base en service ne peut pas contenir PLUS de lignes
  if [ "$back" -le "$live" ]; then echo "OK    $t : $back ligne(s) restaurée(s) (base en service : $live)"; else echo "ÉCHEC $t : $back > $live" >&2; bad=1; fi
done
[ "$bad" -eq 0 ] || { echo "ÉCHEC de la vérification" >&2; exit 1; }
echo "RESTAURATION VÉRIFIÉE : $SRC"
