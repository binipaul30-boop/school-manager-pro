-- RÉPARATION DE NEON (branche Production) : à exécuter dans le SQL Editor de Neon, une seule fois.
-- Contexte : 2 tentatives de « 20261219161859_local_sync » ont échoué et bloquent « prisma migrate deploy ».
-- Chaque migration est atomique : un échec n'a laissé aucune modification dans les tables.

-- ÉTAPE 1 : état avant (lecture seule). Attendu : 0_init et 1_multi_etablissements terminées,
--           local_sync avec finished_at vide (2 lignes), 0 politique RLS, 0 rôle smp_*.
SELECT migration_name, started_at, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at;
SELECT count(*) AS politiques_rls FROM pg_policies;
SELECT count(*) AS roles_smp FROM pg_roles WHERE rolname LIKE 'smp\_%';

-- ÉTAPE 2 : ne continuer QUE si l'étape 1 correspond. Supprime uniquement les tentatives ÉCHOUÉES (finished_at vide).
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261219161859_local_sync' AND finished_at IS NULL;

-- ÉTAPE 3 : état après. Attendu : exactement 2 lignes, 0_init et 1_multi_etablissements, toutes deux terminées.
SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY started_at;
