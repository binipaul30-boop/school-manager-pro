#!/bin/sh
# Prouve qu'une sauvegarde est restaurable : la charge dans une base VIDE jetable et compte les lignes.
# Usage : RESTORE_URL=postgresql://proprietaire:...@hote/smp_restore sh scripts/restore-check.sh backups/db-XXXX.dump.enc
set -eu
: "${RESTORE_URL:?}" "${BACKUP_PASSPHRASE:?}"
tmp=$(mktemp); trap 'rm -f "$tmp"' EXIT
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$1" -out "$tmp"
pg_restore --exit-on-error --no-owner -d "$RESTORE_URL" "$tmp"
psql "$RESTORE_URL" -tA -c 'SELECT (SELECT count(*) FROM "School") AS etablissements, (SELECT count(*) FROM "User") AS comptes, (SELECT count(*) FROM "Student") AS eleves'
