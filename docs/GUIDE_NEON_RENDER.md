# Neon + Render : déblocage et déploiement

Aucun mot de passe ni aucune URL complète ne doit être collé dans un chat, un ticket ou un fichier du dépôt.
Les valeurs se tapent uniquement dans : le terminal de votre poste, l’éditeur SQL de Neon, le tableau de bord Render.

## 0. Ce qui s’est passé

Prisma applique les migrations dans l’ordre **alphabétique** des noms de dossier.
`20261219161859_local_sync` passait donc avant `2_isolation` et plantait (ses clés étrangères n’existaient pas encore).
Cette migration est **supprimée** du dépôt : elle ne contenait que (a) des `SET DEFAULT` déjà présents dans les migrations 1 et 3,
et (b) la suppression de 99 clés étrangères de cloisonnement entre établissements, ce qu’il ne faut jamais appliquer.

Rôles créés par `2_isolation` : `smp_app` (soumis à la RLS) et `smp_platform` (contourne la RLS). Il n’y a pas de `smp_admin`.

## 1. Réparer Neon (une seule fois)

1. Neon → branche **Production** → **SQL Editor** → exécuter `scripts/reparation/reparer-neon.sql` (contrôles, puis suppression des 2 tentatives échouées).
2. Dans le terminal de votre poste, avec `MIGRATION_DATABASE_URL` = URL **directe** (sans `-pooler`) du propriétaire `neondb_owner` :
   `npx prisma migrate status` (doit annoncer 2 migrations en attente : `2_isolation`, `3_services`), puis `npx prisma migrate deploy`.
3. Neon → SQL Editor : poser les mots de passe des deux rôles (choisissez-les, par exemple avec
   `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`) :
   ```sql
   ALTER ROLE smp_app      LOGIN PASSWORD '<à choisir>' NOBYPASSRLS;
   ALTER ROLE smp_platform LOGIN PASSWORD '<à choisir>' BYPASSRLS;
   ```
   **Ne créez pas ces rôles dans la console Neon** : les rôles de la console reçoivent `neon_superuser` (donc `BYPASSRLS`)
   et l’application refuserait de démarrer (garde-fou de `src/lib/db.ts`).
4. Construire les deux URL à partir de celle du propriétaire (même hôte, même base) en changeant seulement l’utilisateur et le mot de passe :
   `postgresql://smp_app:<mot de passe>@<hôte>/neondb?sslmode=require` et idem avec `smp_platform`.
   Pour Render, l’hôte « pooled » (`-pooler`) convient : ajoutez `&pgbouncer=true&connect_timeout=15`.
   La RLS fonctionne en pooling car `app.school_id` est fixé par transaction (`set_config(..., true)`).
5. Créer le super administrateur : dans le terminal, définir pour cette seule commande `DATABASE_PLATFORM_URL`,
   `PLATFORM_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD`, puis `npm run db:seed`.

Contrôle à faire vous-même dans le SQL Editor (résultats attendus entre parenthèses) :

```sql
SELECT rolname, rolcanlogin, rolbypassrls, rolsuper FROM pg_roles WHERE rolname LIKE 'smp\_%';  -- smp_app (t,f,f) / smp_platform (t,t,f)
SELECT count(*) FROM pg_constraint WHERE conname ~ '_(tenant|school)_fkey$';                      -- 99
SELECT count(*) FROM pg_class WHERE relrowsecurity AND relkind = 'r';                              -- 47
SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY started_at;                 -- 4 lignes, toutes terminées
```

## 2. Réparer la base locale

La base locale a déjà appliqué `20261219161859_local_sync` : elle a perdu ses 99 clés de cloisonnement.
Deux options :
- **Repartir de zéro** (le plus simple, si les données locales sont du test) : recréer la base, `npm run db:deploy`,
  `sh scripts/db-roles.sh`, `npm run db:seed`.
- **Garder les données** : exécuter `scripts/reparation/reparer-base-locale.sql` avec le propriétaire des tables. Il recrée les 99 clés et retire la ligne
  fautive de `_prisma_migrations`, dans une seule transaction. S’il s’arrête sur une erreur de clé étrangère, c’est que des données
  incohérentes (une ligne qui référence un élément d’un autre établissement) ont été créées pendant que les clés manquaient : corrigez-les, puis relancez.

## 3. Render

- Créer le service depuis le dépôt (Blueprint `render.yaml`, ou « New Web Service » en mode Docker).
- Variables à renseigner (noms seulement) : `DATABASE_URL`, `DATABASE_PLATFORM_URL`, `SESSION_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `UPLOAD_DIR`, `TRUSTED_PROXY_HOPS`.
- À ne **pas** mettre sur Render : `MIGRATION_DATABASE_URL`, `OWNER_DB_PASSWORD`, `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `PLATFORM_DB_PASSWORD`,
  `SEED_ADMIN_PASSWORD`, `PLATFORM_ADMIN_EMAIL`, `BACKUP_PASSPHRASE`, `BACKUP_KEEP_DAYS`, `DOMAIN` (outils locaux ou Docker Compose uniquement).
  Si les journaux réclament `MIGRATION_DATABASE_URL` au démarrage, mettez-y la même valeur que `DATABASE_URL` (jamais l’URL du propriétaire).
- Health check : `/api/sante`.
- `TRUSTED_PROXY_HOPS` : après le premier déploiement, connectez-vous, puis dans Neon :
  `SELECT ip, action, "createdAt" FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 3;`
  L’adresse affichée doit être la vôtre. Si c’est une adresse interne ou vide, ajustez la valeur (1, puis 2).
- Fichiers téléversés (photos, sujets d’examen) : ils sont écrits dans `UPLOAD_DIR`. Sans disque persistant, ils disparaissent à chaque déploiement.
  Si un téléversement échoue avec une erreur de permission (`EACCES`), le disque est monté en root alors que l’image tourne en utilisateur `node` : signalez-le.
- Les migrations futures se font depuis votre poste (`npm run db:deploy` avec l’URL du propriétaire), jamais depuis Render.

## 4. Règle pour les futures migrations

Ne pas utiliser `npm run db:migrate` (`prisma migrate dev`) : le schéma Prisma ne décrit pas les clés `*_tenant_fkey` / `*_school_fkey`
ni la RLS, il propose donc de les supprimer. Écrire la migration SQL à la main (comme `2_isolation` et `3_services`), avec un nom qui trie
**après** la dernière (`5_…`, `6_…`) ; ajouter les `GRANT` pour `smp_app` / `smp_platform` ; puis `npx prisma generate`.
`npm test` vérifie l’ordre des noms et refuse toute suppression de clé de cloisonnement ou de politique RLS.
