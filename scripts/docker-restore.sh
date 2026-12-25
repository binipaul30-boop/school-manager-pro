#!/usr/bin/env bash
# Restaure une sauvegarde (base et, en option, fichiers). DESTRUCTIF : remplace les données actuelles.
# Usage : ./scripts/docker-restore.sh backups/db-XXXX.dump.enc [backups/files-XXXX.tar.gz.enc]
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -ge 1 ] || { echo "Usage : $0 <db-....dump.enc> [files-....tar.gz.enc]" >&2; exit 2; }
set -a
# shellcheck disable=SC1091
[ -f .env ] && . ./.env
set +a
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE doit être défini dans .env}"
DC=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
dec() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$1"; }
CHK="$(mktemp)"; trap 'rm -f "$CHK"' EXIT
dec "$1" > "$CHK" && "${DC[@]}" exec -T db pg_restore --list < "$CHK" > /dev/null || { echo "ÉCHEC : sauvegarde illisible (phrase secrète erronée ?)" >&2; exit 1; }
rm -f "$CHK"
echo "ATTENTION : les données actuelles seront REMPLACÉES par $1."
read -r -p "Tapez RESTAURER pour confirmer : " ans; [ "$ans" = "RESTAURER" ] || { echo "Annulé."; exit 1; }
echo "Sauvegarde de sécurité de l'état actuel…"; ./scripts/docker-backup.sh
"${DC[@]}" stop app
dec "$1" | "${DC[@]}" exec -T db pg_restore --clean --if-exists --no-owner --exit-on-error -U smp_owner -d smp
if [ $# -ge 2 ]; then
  dec "$2" | tar -tz > /dev/null || { echo "ÉCHEC : archive de fichiers illisible" >&2; exit 1; }
  "${DC[@]}" start app
  dec "$2" | "${DC[@]}" exec -T app sh -c 'cd /data/storage && tar -xz'
else
  "${DC[@]}" start app
fi
echo "Restauration terminée. Vérifiez l'application (connexion, un élève, un reçu)."
