#!/bin/sh
# Crée les rôles applicatifs (exécuté automatiquement au premier démarrage du conteneur PostgreSQL).
# Base existante sans Docker : PGHOST/PGUSER/PGDATABASE/APP_DB_PASSWORD/PLATFORM_DB_PASSWORD puis sh scripts/db-roles.sh
set -eu
: "${APP_DB_PASSWORD:?}" "${PLATFORM_DB_PASSWORD:?}"
psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-${PGUSER:-postgres}}" -d "${POSTGRES_DB:-${PGDATABASE:-smp}}" \
  -v app="$APP_DB_PASSWORD" -v plat="$PLATFORM_DB_PASSWORD" <<'SQL'
SELECT 'CREATE ROLE smp_app' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='smp_app') \gexec
SELECT 'CREATE ROLE smp_platform' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='smp_platform') \gexec
ALTER ROLE smp_app LOGIN PASSWORD :'app' NOBYPASSRLS;
ALTER ROLE smp_platform LOGIN PASSWORD :'plat' BYPASSRLS;
SQL
