#!/usr/bin/env bash
# Sauvegarde chiffrée d'une installation Docker : base de données + fichiers (photos, sujets d'examen).
# Format identique à scripts/backup.sh (AES-256, même phrase secrète). À planifier chaque nuit (guide, partie E).
# Variables lues dans .env : BACKUP_PASSPHRASE (obligatoire), BACKUP_DIR (défaut ./backups), BACKUP_KEEP_DAYS (défaut 14).
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
[ -f .env ] && . ./.env
set +a
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE doit être défini dans .env}"
DC=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
OUT="${BACKUP_DIR:-./backups}"; KEEP="${BACKUP_KEEP_DAYS:-14}"; STAMP="$(date +%Y%m%d-%H%M%S)"
umask 077; mkdir -p "$OUT"; chmod 700 "$OUT"
enc() { openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE; }
dec() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE; }
DB="$OUT/db-$STAMP.dump.enc"; FILES="$OUT/files-$STAMP.tar.gz.enc"
CHK="$OUT/.verif.$$"
trap 'rm -f "$DB.part" "$FILES.part" "$CHK"' EXIT   # jamais de sauvegarde à moitié écrite, jamais de copie en clair qui traîne

"${DC[@]}" exec -T db pg_dump -U smp_owner -d smp -Fc | enc > "$DB.part"
dec < "$DB.part" > "$CHK"                                                  # se déchiffre jusqu'au bout (sinon : arrêt)
"${DC[@]}" exec -T db pg_restore --list < "$CHK" > /dev/null                # et PostgreSQL sait la lire
mv "$DB.part" "$DB"

"${DC[@]}" exec -T app tar -C /data/storage -czf - . | enc > "$FILES.part"
dec < "$FILES.part" | tar -tz > /dev/null                                   # l'archive est lisible
mv "$FILES.part" "$FILES"

find "$OUT" -type f \( -name 'db-*.enc' -o -name 'files-*.enc' \) -mtime +"$KEEP" -delete
echo "$(date '+%F %T') OK sauvegarde $STAMP ($(du -sh "$OUT" | cut -f1) au total dans $OUT)"
