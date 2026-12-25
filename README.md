# School Manager Pro — plateforme multi-établissements

Next.js 15 · React 19 · PostgreSQL 16 · Prisma 5. Montants en FCFA (entiers). Le détail des modules scolaires est dans
[docs/HISTORIQUE_PHASES.md](docs/HISTORIQUE_PHASES.md) (ses consignes d'installation sont remplacées par celles-ci).

Prérequis hors Docker : Node.js 22.9 ou plus récent.

## Installation avec Docker
```bash
cp .env.example .env     # renseigner les secrets et les quatre mots de passe
docker compose up -d --build
```
L'application écoute sur `127.0.0.1:3000` : placez un proxy HTTPS devant (le cookie de session l'exige en production).

## Production avec HTTPS (Caddy)
```bash
# .env : renseigner aussi DOMAIN et BACKUP_PASSPHRASE
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
./scripts/docker-backup.sh            # sauvegarde chiffrée (à planifier chaque nuit)
./scripts/docker-restore-check.sh     # preuve de restauration (chaque mois)
```
Procédure complète (serveur, DNS, pare-feu, sauvegardes, mises à jour) : [docs/GUIDE_INSTALLATION_DEPLOIEMENT.md](docs/GUIDE_INSTALLATION_DEPLOIEMENT.md).

## Installation sans Docker
```bash
cp .env.example .env
createdb -O smp_owner smp                      # smp_owner : superutilisateur ou rôle pouvant créer un rôle BYPASSRLS
PGUSER=smp_owner PGDATABASE=smp APP_DB_PASSWORD=... PLATFORM_DB_PASSWORD=... sh scripts/db-roles.sh
npm ci && npx prisma generate
npx prisma migrate deploy
npm run db:seed            # ou db:seed:demo (établissements FICTIFS)
npm run build && npm start
```

## Mettre à niveau une base existante (mono-établissement)
1. **Sauvegardez** la base et le dossier `storage`.
2. Créez les rôles (`scripts/db-roles.sh`), renseignez `MIGRATION_DATABASE_URL`.
3. `npx prisma migrate resolve --applied 0_init` (vos tables existent déjà).
4. `npx prisma migrate deploy` puis `npm run db:seed` (crée le super administrateur).
5. `npm run files:migrate` pour ranger les fichiers dans le dossier du premier établissement.

Vos données deviennent l'établissement `ECOLE-1` (forfait Premium, 90 jours). Les comptes et mots de passe sont conservés.

## Première utilisation
Connectez-vous avec `PLATFORM_ADMIN_EMAIL`, changez le mot de passe, puis créez un établissement depuis `/plateforme`.
Son administrateur reçoit un mot de passe temporaire, affiché une seule fois. L'adresse e-mail est unique sur toute la plateforme.

## Isolation des établissements
1. `schoolId` vient de la session relue en base. 2. Extension Prisma (`src/lib/db.ts`). 3. Clés étrangères composites.
4. Row-Level Security. L'application refuse de fonctionner si `DATABASE_URL` peut contourner la RLS.

**Ajout d'une table** : champ `schoolId` comme les autres, puis, dans la migration, clé composite, RLS, politique et droits
(modèle : `prisma/migrations/2_isolation`). **Attention** : les clés composites ne sont pas décrites dans `schema.prisma` ;
relisez tout SQL produit par `prisma migrate dev` et retirez les `DROP CONSTRAINT ..._tenant_fkey` / `..._school_fkey`.
`npm run test:db` détecte une table sans RLS ou une clé disparue.

## Tests
```bash
npm test              # logique métier (base simulée)
npm run check:schema  # cohérence schéma / requêtes
npm run test:db       # isolation, limites de connexion, paiements — sur une base de TEST uniquement
```

## Exploitation
- Sonde : `GET /api/sante`.
- Chaque jour : `npm run subscriptions:notify` (rappels J-15, J-7, J-1) et `sh scripts/backup.sh`.
- Chaque mois : `sh scripts/restore-check.sh` sur une base vide, pour prouver que la sauvegarde se restaure.
- Sauvegarde sous Docker : lancez les scripts depuis un conteneur `postgres:16` relié au réseau de compose.

## Paiement des abonnements
Aucun fournisseur n'est encore choisi. Le super administrateur peut valider un règlement reçu hors ligne.
`POST /api/paiements/webhook` attend `{eventId, reference, amount, status:"PAID"}` avec les en-têtes `x-timestamp`
(secondes) et `x-signature` = HMAC-SHA256 hexadécimal de `horodatage.corps`. À adapter au format réel du fournisseur.

## Ce qui reste à faire avant la production
- Brancher un fournisseur de paiement et un fournisseur de SMS ; envoi d'e-mails.
- Antivirus sur les fichiers téléversés (seuls le type réel, la taille et le nom sont contrôlés).
- Supervision des erreurs, limitation de débit au niveau du proxy.
- CSP plus stricte (`script-src` autorise encore `'unsafe-inline'`).
- `npm audit` : examiner les alertes restantes, et prévoir la montée vers une version majeure récente de Next.js.
