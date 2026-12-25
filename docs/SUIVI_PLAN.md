# Suivi de l'architecture cible (14/12/2026)

| Point du plan | État | Remarque |
|---|---|---|
| **Phase 1** — installer, migrer, seed | Fait | Migrations exécutées sur PostgreSQL 16 ; moteurs Prisma officiels non testés (voir plus bas) |
| Typage, build, tests existants | Fait | `tsc` et `next build` sans erreur ; suites existantes réussies (bouchons adaptés) |
| Docker sécurisé, Dockerfile | Écrit, non exécuté | Docker indisponible dans l'environnement de développement |
| **Phase 2** — School, schoolId, SUPER_ADMIN | Fait | E-mail unique sur toute la plateforme |
| Filtre Prisma, clés composites, RLS | Fait | Prouvé par `npm run test:db` |
| Fichiers par établissement | Fait | `npm run files:migrate` pour les anciens fichiers |
| **Phase 3** — forfaits, essai, grâce, suspension | Fait | Prix des forfaits indicatifs |
| Paiement en ligne | Partiel | Webhook signé générique ; fournisseur à choisir |
| Notifications avant expiration | Fait | Dans l'application ; pas d'e-mail ni de SMS |
| **Phase 4** — Argon2id, limites, sessions révocables, en-têtes | Fait | CSP avec `'unsafe-inline'` |
| Analyse des téléversements | Partiel | Type réel, taille, nom ; pas d'antivirus |
| Contrôle des dépendances | Partiel | Next.js 15.5.29 + React 19 (failles de Next.js corrigées, dont la critique) ; PostCSS 8.5.23 forcé. Restent `exceljs`/`unzipper`/`uuid` (lecture de fichiers Excel, zip non extrait sur disque) et `zod` 3 (correctif seulement en zod 4, version majeure) |
| **Phase 5** — tests A contre B, permissions | Fait | Exports et fichiers : contrôlés en partie (suspension, forfait), pas ressource par ressource |
| Sauvegarde et restauration | Fait | Base testée ; planification à faire sur le serveur |
| Journal, supervision | Partiel | Journal d'audit et `/api/sante` ; pas de collecte d'erreurs |
| Documentation | Fait / partiel | Installation et exploitation ; pas de guide utilisateur |

**Environnement de vérification :** les serveurs de binaires Prisma étaient inaccessibles. Les tests sur base et le parcours
de l'application ont utilisé le moteur WASM de Prisma 5.22 avec l'adaptateur `pg`, sur une copie du code où seul l'accès
au moteur différait. Le code livré utilise le moteur standard : lancez `npm run test:db` sur une base de test pour confirmer.

## Modules ajoutés
Bibliothèque et prêts, cantine, transport, agenda, salles (`/services/...`, migration `3_services`).
Cantine et transport : les frais récurrents restent gérés par le barème.
Ajouté ensuite : espace parents/élèves (`/mon-espace`), graphiques du tableau de bord, envoi des SMS (`npm run sms:send`,
passerelle HTTP à adapter au fournisseur, variables `SMS_API_URL` et `SMS_API_TOKEN`).

Modules « services » : modification des fiches, prolongation des prêts, facturation facultative à l’inscription (cantine, transport).
