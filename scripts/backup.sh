#!/bin/sh
# Sauvegarde chiffrée de la base et des fichiers. Variables : MIGRATION_DATABASE_URL (sans ?schema=), BACKUP_PASSPHRASE,
# UPLOAD_DIR (défaut ./storage), BACKUP_DIR (défaut ./backups). Cron conseillé : chaque nuit, copie hors du serveur.
set -eu
: "${MIGRATION_DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
out="${BACKUP_DIR:-./backups}"; stamp=$(date +%Y%m%d-%H%M%S); umask 077; mkdir -p "$out"
enc() { openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
pg_dump -Fc "${MIGRATION_DATABASE_URL%%\?*}" -f "$tmp/db"          # échoue ici si la base est injoignable
enc < "$tmp/db" > "$out/db-$stamp.dump.enc"
if [ -d "${UPLOAD_DIR:-./storage}" ]; then
  tar -C "${UPLOAD_DIR:-./storage}" -czf "$tmp/files" .
  enc < "$tmp/files" > "$out/files-$stamp.tar.gz.enc"
fi
echo "Sauvegarde : $out/db-$stamp.dump.enc"
