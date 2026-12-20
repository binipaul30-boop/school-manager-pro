# SCHOOL MANAGER PRO — Phases 1 à 9

Next.js 14 · Tailwind · PostgreSQL · Prisma. Monnaie : FCFA (entiers).

## Premier lancement (ordre recommandé)
```bash
cp .env.example .env              # renseigner SESSION_SECRET (openssl rand -base64 48) et DATABASE_URL
docker compose up -d              # PostgreSQL local (ou votre propre serveur)
npm ci                            # installe exactement les versions du package-lock.json
npx prisma validate               # contrôle officiel du schéma
npm run check:schema              # contrôle complémentaire : schéma ↔ tout le code (voir plus bas)
npx prisma migrate dev --name init   # UNE seule migration initiale couvre toutes les phases
npm run db:seed                   # compte administrateur, niveaux, matières, salles, trimestres
npm test                          # 314 vérifications automatiques (base en mémoire)
npm run dev                       # http://localhost:3000
```
**Important** : les sections de phases ci-dessous disent « créez une migration » pour chaque phase. C'était pensé pour une adoption progressive. Si vous partez de zéro, **ignorez ces mentions** : la migration `init` ci-dessus contient déjà toutes les tables.

## Corrections issues du premier lancement réel
Ce projet a été écrit sans pouvoir être exécuté. Le premier lancement a révélé trois défauts, tous corrigés :
1. **`prisma/schema.prisma` invalide** : blocs `generator`, `datasource` et `enum` écrits sur une seule ligne (avec des `;`). Prisma exige une propriété ou une valeur par ligne. Le schéma est maintenant au format officiel.
2. **`@types/react-dom` manquant** dans `devDependencies` (erreur de compilation TypeScript des composants clients).
3. **Erreur TypeScript** dans `src/app/(app)/personnel/actions.ts` : `{ ...(data as never) }` (étaler un type `never` est interdit) remplacé par `{ ...data, matricule } as never`.
Le `package-lock.json` produit lors de ce lancement est conservé : `npm ci` reproduit exactement les mêmes versions.

## Vérificateur de schéma (`npm run check:schema`)
`scripts/check-schema.js` complète `prisma validate` en **vérifiant le code contre le schéma** : chaque appel `db.xxx` / `tx.xxx` (403 aujourd'hui) est analysé : modèle existant, champs des filtres (`where`, y compris ceux construits dans une variable), `include`, `select`, `orderBy`, `groupBy`, `data`, clés uniques composées, valeurs d'énumération, champs obligatoires à la création. Il contrôle aussi la syntaxe du schéma, les relations à double sens, les types et l'optionnalité des clés étrangères. **À lancer après chaque modification du schéma ou d'une requête.** Il a lui-même été validé par 21 modifications volontairement erronées, toutes détectées. Limite : il n'exécute rien et ne vérifie pas les types TypeScript au-delà des requêtes Prisma ; `npx tsc --noEmit` et `npm run build` restent nécessaires.

## Démarrage
```bash
cp .env.example .env          # renseigner SESSION_SECRET (openssl rand -base64 48)
docker compose up -d          # PostgreSQL local
npm install
npx prisma migrate dev --name init
npm run db:seed               # ou db:seed:demo pour des données FICTIVES de test
npm run dev                   # http://localhost:3000
```
Compte initial : `admin@school.local` / valeur de `SEED_ADMIN_PASSWORD`. **Changez-le dès la première connexion.**

## Contenu de cette phase
- `prisma/schema.prisma` : modèle relationnel (années, niveaux, classes, élèves, tuteurs, inscriptions, enseignants, personnel, matières, évaluations, notes, verrouillage, bulletins, absences, barème, charges, tranches, remises, paiements numérotés, dépenses, audit).
- Authentification : mots de passe bcrypt (coût 12), session JWT en cookie httpOnly, verrouillage 15 min après 5 échecs, message d'erreur unique, journal des connexions.
- Permissions : `src/lib/permissions.ts` (rôle × ressource × action) appliquées par `authorize()` dans chaque page/action serveur, + `enrollmentScope()` (enseignant → ses classes, parent → ses enfants, élève → lui-même).
- Tableau de bord : tous les chiffres viennent de la base ; les montants ne sont visibles que d'Admin, Directeur et Comptable.

## Phase 2 : élèves et inscriptions
- `/eleves` : liste filtrable (nom, matricule, classe, statut), pagination, export CSV protégé contre l'injection de formules, filtré par les droits de l'utilisateur.
- `/eleves/nouveau` : inscription individuelle. Matricule attribué par compteur atomique (`Sequence`), détection de doublons (nom + prénoms + naissance) avec confirmation explicite, contrôle de capacité de la classe, validation Zod (téléphone, âge plausible). Les profils sans droit de validation créent des inscriptions « en attente ».
- `/eleves/[id]` : fiche imprimable (photo, identité, parents, historique des inscriptions, situation financière réservée aux profils autorisés), validation d'une inscription en attente (génère les frais du barème), archivage (suppression logique).
- Photos : contrôle du contenu réel (JPG/PNG/WebP), 2 Mo max, stockage hors dossier public (`UPLOAD_DIR`), servies par `/api/photos/[id]` après contrôle d'accès par ligne.
- `/eleves/passage` : décisions de fin d'année (admis, redouble, exclu), réinscription dans l'année cible, report des arriérés, contrôle de capacité, le tout dans une transaction. Prérequis : créer l'année suivante et ses classes.
- Toutes les opérations sensibles écrivent dans `AuditLog`.

## Vérifications effectuées sur cette phase
Syntaxe de tous les fichiers TypeScript contrôlée ; schéma de validation et format des matricules testés. **Non exécuté** : le projet n'a jamais été lancé (installation des dépendances impossible dans l'environnement de génération). Prévoyez `npm install`, la migration, puis la correction d'éventuelles erreurs de typage Next/Prisma.

## Limites connues de la phase 2
- Les contrôles de capacité et de doublon ne verrouillent pas les lignes : deux inscriptions simultanées dans la dernière place peuvent la dépasser. À durcir (verrou ou contrainte) avant une forte charge.
- Pas encore d'écran de création des années, classes et barèmes : ils se créent par le seed ou la base. C'est le prochain module (classes, enseignants, personnel).
- Pas d'import Excel ni d'inscription en masse (phase 7).

## Phase 3 : années, classes, barèmes, enseignants, personnel
- `/annees` : création d'une année (3 trimestres créés automatiquement, copie facultative des classes et du barème d'une année précédente), changement d'année courante en une transaction, archivage (l'année courante ne peut pas être archivée).
- `/classes` : classes par année, effectifs (alerte en cas de dépassement), création avec niveau, série, capacité, salle et professeur principal. `/classes/[id]` : effectifs filles/garçons, matières avec coefficient, volume horaire et enseignant, transfert d'élèves entre classes du même niveau (capacité contrôlée, tracé). Une matière déjà évaluée ne peut plus être retirée.
- `/bareme` : lignes de frais par année et par niveau (inscription, scolarité, cantine, transport…), en FCFA entiers. Elles alimentent les charges des nouvelles inscriptions validées.
- `/enseignants` et `/personnel` : fiches, matricules automatiques (ENS0001, PER0001), statut et contrat, volume horaire et classes attribuées pour les enseignants. Le salaire n'est visible et modifiable que par l'administrateur et le chef d'établissement. Pas de suppression : un départ se note par le statut « Parti ».

## Vérifications effectuées (phase 3)
Syntaxe des 43 fichiers TypeScript ; 19 cas de test des schémas de validation. **Toujours jamais exécuté** (voir plus haut).

## Limites connues (phase 3)
- Les droits sur les années et le barème sont réservés à l'administrateur (lecture pour le chef d'établissement). À élargir selon votre organisation.
- Les comptes utilisateurs (liaison enseignant/parent/élève, création, mots de passe) ne sont pas encore gérés par l'interface : le seed ne crée que l'administrateur.
- Certains messages d'erreur de valeurs interdites (énumérations) restent en anglais ; ils n'apparaissent qu'en cas de formulaire falsifié.
- Les conflits d'horaires et de volumes horaires ne sont pas encore contrôlés (module emploi du temps).

## Phase 3bis : comptes utilisateurs et journal d'audit
**Si vous aviez déjà migré la base, créez une nouvelle migration** (`npx prisma migrate dev --name user-password-date`) : le modèle `User` reçoit le champ `passwordChangedAt`.
- `/utilisateurs` (administrateur) : création d'un compte avec un mot de passe temporaire aléatoire (12 caractères, sans caractères ambigus), affiché une seule fois et jamais enregistré en clair ni dans le journal. Les rôles Enseignant, Élève et Parent d'élève exigent un lien avec la fiche correspondante (un compte par personne) ; les autres rôles n'en ont pas.
- `/utilisateurs/[id]` : modification (nom, e-mail, rôle, lien), réinitialisation du mot de passe, désactivation/réactivation. Pas de suppression. Garde-fous : on ne peut ni désactiver ni changer le rôle de son propre compte, ni retirer le dernier administrateur actif.
- `/mot-de-passe` : changement par l'utilisateur (ancien mot de passe exigé), obligatoire à la première connexion ou après une réinitialisation. Politique : 10 caractères minimum avec majuscule, minuscule et chiffre.
- Sessions : un changement ou une réinitialisation de mot de passe, ou une désactivation, ferme les sessions déjà ouvertes du compte (comparaison de la date d'émission du jeton). Fenêtre résiduelle d'une seconde.
- `/audit` : journal en lecture seule (filtres par utilisateur, action, entité ; avant/après des modifications), réservé à l'administrateur et au chef d'établissement.

## Vérifications effectuées (phase 3bis)
Syntaxe des 53 fichiers ; génération de 2000 mots de passe temporaires (conformité, unicité, absence de caractères ambigus) ; politique de mot de passe ; validation des comptes ; logique d'invalidation des sessions. **Jamais exécuté** : les parcours avec base de données (garde-fous du dernier administrateur, unicité des liens, connexion forcée au changement de mot de passe) restent à tester.

## Limites connues (phase 3bis)
- Pas de réinitialisation par e-mail ni de double authentification : un administrateur transmet le mot de passe temporaire.
- Le verrouillage de compte (5 échecs, 15 min) protège un compte, pas une adresse IP : un limiteur de débit par IP reste à ajouter avant mise en ligne.
- Les listes de choix (enseignants, élèves, parents) sont plafonnées à 1000 entrées sans recherche.

## Phase 4 : notes, bulletins, règles de calcul
**Le schéma change : créez une migration** (`npx prisma migrate dev --name grades`). Nouveautés : coefficient, validation et motif de déverrouillage sur `Evaluation` (intitulé obligatoire et unique par matière et trimestre), types d'évaluation étendus, tables `SubjectAppreciation`, `GradeChange` (historique) et `Setting` (règles).
- `src/lib/grades.ts` : moteur de calcul pur, partagé par le serveur et le tableau de saisie. Notes ramenées à /20 quel que soit le barème, moyenne pondérée ou simple, absence exclue ou comptée 0, moyenne générale par coefficients de matières, rangs avec ex æquo au centième (1,1,3 ou 1,1,2), statistiques.
- `/notes` : tableau collectif (N°, matricule, nom, une colonne par évaluation, moyenne, rang, appréciation de l'enseignant), calcul instantané, enregistrement automatique cellule par cellule (brouillon), statistiques de classe et répartition, progression de saisie. Création, modification et suppression d'évaluations (doublons refusés, barème contrôlé). « Valider définitivement » verrouille l'évaluation ; le déverrouillage exige l'autorisation de validation (chef, censeur, administrateur) et un motif ; toute modification d'une évaluation déjà validée est consignée dans `GradeChange`. L'enseignant ne saisit que ses classes et matières, contrôlé côté serveur.
- `/bulletins` : classement de la classe, verrouillage du trimestre (fige moyennes et rangs, publie aux familles ; refusé tant qu'une évaluation n'est pas validée), déverrouillage motivé, export CSV, vue annuelle. `/bulletins/[id]` : bulletin trimestriel ou annuel imprimable (identité, notes, coefficients, moyennes, rang, moyenne de classe, appréciations, conseil de classe, décision, signatures). Le conseil de classe est saisi par le professeur principal, le censeur ou l'administrateur. Les parents et élèves ne voient que les trimestres verrouillés.
- `/regles` : règles de calcul de l'établissement (administrateur).

## Vérifications effectuées (phase 4)
Syntaxe des 66 fichiers ; 19 tests du moteur de calcul (barèmes différents, absences, ex æquo, saisies invalides, statistiques) ; 10 tests du calcul des bulletins sur une base simulée (moyennes, rangs généraux et par matière, règle d'absence, moyenne annuelle). **Jamais exécuté** avec la vraie base : verrouillages, droits par rôle et transactions restent à tester.

## Limites connues (phase 4)
- Export PDF : impression navigateur (« Enregistrer au format PDF »), pas de génération PDF côté serveur.
- Pas encore : gestion des examens et import des sujets, tableau de bord enseignant, relevé individuel par matière, export Excel (CSV seulement), classement par matière en page dédiée (le rang par matière figure sur le bulletin).
- La moyenne annuelle est la moyenne simple des trimestres notés ; une pondération par trimestre n'est pas configurable.
- Les rangs ne sont figés qu'au verrouillage ; avant, ils sont recalculés à l'affichage.

## Phase 5 : examens et sujets
**Le schéma change : créez une migration** (`npx prisma migrate dev --name exams`) puis `npm install` (nouvelles dépendances : `jszip`, `pdf-lib`). Nouveaux modèles `Exam` et `ExamDocument`, nouvelles ressources de droits `exams` (calendrier) et `examDocs` (fichiers, confidentiels).
- `/examens` : calendrier filtrable (période, classe, matière, statut, recherche) avec examen, classe, matière, date et heure, durée, salle, responsable, formats du sujet et statut. Programmer une épreuve (examen trimestriel, composition, examen blanc, fin d'année, spécial) **crée automatiquement l'évaluation** correspondante dans la saisie des notes (coefficient, barème, trimestre) ; la date reste synchronisée. Refus des chevauchements de classe et de salle, des doublons d'intitulé et des trimestres verrouillés.
- `/examens/[id]` : fiche de l'épreuve, import des sujets, cycle de vie **en préparation → sujet importé → en attente de validation → validé → archivé** (« examen terminé » est déduit de la date), rejet motivé, publication programmable aux élèves et parents, journal des accès au sujet. Lien direct vers la saisie des résultats.
- Import : bouton « Importer », glisser-déposer, sélection multiple depuis ordinateur ou téléphone, aperçu avant envoi (images et PDF), contrôle de l'extension, de la taille (15 Mo) et **de la signature réelle du fichier** (un exécutable renommé en .pdf est refusé). Tout est validé avant la première écriture ; doublons détectés par empreinte SHA-256.
- Stockage : hors dossier public (`UPLOAD_DIR/exams/<épreuve>/<nom aléatoire>`), nom d'origine assaini conservé pour l'affichage, jamais utilisé comme chemin. Accès par `/api/exams/documents/[id]` après contrôle des droits (réponse 404 identique si le document n'existe pas ou n'est pas autorisé), en-têtes `nosniff` et CSP `sandbox`, affichage direct limité à PDF/JPG/PNG.
- `/examens/bibliotheque` : recherche, filtres (année, classe, matière, type, archives), ouverture, téléchargement, sélection multiple → **archive ZIP** ou **fusion en un seul PDF** (PDF, JPG et PNG), conversion d'une image en PDF. Les fichiers Word, Excel et PowerPoint se téléchargent dans leur format d'origine mais **ne sont pas convertis**.
- Droits : l'enseignant importe et gère ses propres épreuves ; chef d'établissement, censeur et administrateur valident et supervisent ; seul l'administrateur supprime un fichier validé ; secrétaire, comptable et éducateur voient le calendrier mais jamais les fichiers ; élèves et parents n'accèdent qu'aux sujets **publiés** de leur classe. Chaque import, consultation, téléchargement, validation et publication est écrit dans le journal d'audit avec l'utilisateur.

## Vérifications effectuées (phase 5)
Syntaxe des 79 fichiers ; 24 tests des règles de fichiers (signatures, formats refusés, noms dangereux, en-têtes de téléchargement, chevauchements, statuts) ; fusion PDF (pages, fichiers ignorés, document vide) et ZIP ; 24 tests du contrôle d'accès avec une base simulée (qui voit les fichiers, qui gère, familles avant/après publication). Ces tests ont révélé et fait corriger deux défauts : fusion vide produisant une page blanche, et affichage du format des sujets non publiés aux familles. **Jamais exécuté** avec la vraie base ni avec de vrais fichiers de bout en bout.

## Mise en production (phase 5)
- `UPLOAD_DIR` doit être un volume **persistant et sauvegardé** : les fichiers ne sont pas dans la base PostgreSQL.
- Pas d'antivirus intégré. Les anciens formats `.doc`, `.xls`, `.ppt` peuvent contenir des macros (les formats avec macros `.docm` etc. sont refusés) : prévoyez une analyse antivirale du dossier de stockage ou en amont.
- Limite d'envoi des actions serveur relevée à 70 Mo (`next.config.js`) ; derrière un proxy (nginx…), relever aussi sa limite de corps de requête.
- La fusion et le ZIP se font en mémoire (150 Mo maximum par export).

## Limites connues (phase 5)
- Pas de conversion Word/Excel/PowerPoint vers PDF, pas d'aperçu intégré de ces formats.
- Une épreuve concerne une seule classe : pour plusieurs classes, programmer une épreuve par classe.
- Pas de gestion des surveillants d'examen ni de publication des résultats par épreuve (les résultats passent par les notes et bulletins).
- Le calendrier ne détecte pas les conflits d'enseignant (surveillance) : module emploi du temps à venir.

## Phase 6 : scolarité et finances
**Le schéma change : créez une migration** (`npx prisma migrate dev --name finance`). Nouveautés : annulation tracée des remises et des dépenses, mode de paiement des dépenses, tables `CashClosure` (clôture de caisse) et `Invoice` (factures).
- `/finances` : tableau de bord (à encaisser, encaissé, reste, taux de recouvrement, dépenses, solde, élèves en impayé, tranches en retard), situation par classe, liste des impayés filtrable avec contact du parent, export CSV. Les parents ne voient que leurs enfants.
- `/finances/eleve/[id]` : situation de l'élève (frais, remises, échéancier avec statut soldée / partielle / en retard / à venir, paiements), encaissement, remise, échéancier, facture, impression.
- **Encaissement** : montant entier en FCFA, plafonné au reste dû du type de frais (inscription, scolarité, cantine, transport, autres), date jamais future, **reçu numéroté `REC-AAAA-NNNNNN` sans trou** (compteur incrémenté dans la même transaction que l'écriture, après toutes les validations), transaction sérialisable contre les encaissements simultanés, bouton à envoi unique contre le double clic.
- **Annulation, jamais suppression** : un paiement, une remise ou une dépense annulé reste visible (barré), avec motif, auteur et date ; le numéro de reçu annulé n'est pas réutilisé. Motif obligatoire, autorisation de validation requise (comptable, chef d'établissement, administrateur).
- **Remises et exonérations** : en pourcentage ou en montant, motif obligatoire, plafonnées à la scolarité restante ; au-delà de 50 % cumulés de la scolarité, approbation du chef d'établissement ou de l'administrateur.
- **Échéancier** : le reste dû est réparti en 1 à 10 tranches mensuelles (le reste du franc va à la dernière) ; les paiements couvrent les tranches dans l'ordre.
- **Facture** `FAC-AAAA-NNNNNN` : instantané figé des frais et remises à l'émission ; **reçu** imprimable avec montant en lettres et mention « ANNULÉ » le cas échéant.
- `/finances/caisse` : journal par période et par mode de paiement, solde d'ouverture et de clôture, export CSV, impression. **Clôture de caisse** : espèces attendues contre espèces comptées (écart affiché) ; après clôture, plus aucune écriture ni annulation à cette date ou avant.
- `/finances/depenses` : dépenses par catégorie, annulation motivée (réservé à la comptabilité et à la direction).
- Droits : le secrétaire encaisse mais n'annule pas, n'accorde pas de remise et ne saisit pas de dépense.

## Vérifications effectuées (phase 6)
Syntaxe des 91 fichiers ; 41 tests de calcul (montants en lettres de 0 à 999 999 999, remises, soldes par type de frais, échéanciers, statuts de tranches) ; 41 tests des actions sur une base en mémoire (encaissement, plafond, numérotation sans trou, annulations, remises et seuil de 50 %, droits par rôle, échéancier, facture, dépenses, clôture et verrouillage, audit). **Jamais exécuté** avec PostgreSQL : l'isolation sérialisable et les contraintes réelles restent à éprouver.

## Limites connues (phase 6)
- Une clôture fige tout ce qui précède sa date ; il n'y a pas de réouverture de caisse dans l'interface (à ajouter avec une procédure d'exception tracée).
- Reçu et facture : impression navigateur (« Enregistrer au format PDF »), pas de PDF généré côté serveur ; pas d'export Excel (CSV seulement).
- Pas de passerelle de paiement en ligne (mobile money automatique), pas de relances automatiques par SMS ni de rapprochement bancaire.
- Les remises portent uniquement sur la scolarité ; pas de remise par type de frais.
- Les dépenses ne gèrent ni budgets, ni fournisseurs, ni pièces justificatives jointes.

## Phase 7 : absences et discipline
**Le schéma change : créez une migration** (`npx prisma migrate dev --name discipline`). Nouveautés : champs de justification, de notification et d'annulation sur `Absence`, tables `Notification` et `SmsOutbox`.
- `/vie-scolaire` : tableau de bord (taux d'absentéisme indicatif, part des absences justifiées, retards, avertissements, sanctions, distinctions, élèves concernés), statistiques par classe, évolution mensuelle, élèves les plus souvent absents, **élèves à surveiller** (3 absences non justifiées ou 5 retards sur 30 jours).
- `/vie-scolaire/appel` : appel en classe (présent / absent / retard avec minutes). Réenregistrer un appel corrige sans doublon ni double notification ; une erreur est annulée avec la mention « Correction d'appel ». L'enseignant ne fait l'appel que dans ses classes.
- `/vie-scolaire/registre` : registre filtrable (élève, classe, type, non justifiées, annulées, dates), justification avec justificatif, annulation motivée, export CSV.
- `/vie-scolaire/eleve/[id]` : fiche de vie scolaire imprimable ; avertissement, sanction ou distinction. L'enseignant peut signaler un avertissement ou une distinction ; une sanction relève de la vie scolaire ou de la direction ; **exclusions réservées au censeur et à l'administrateur** (y compris pour les annuler).
- **Jamais de suppression** : une saisie erronée est annulée avec motif, auteur et date, et reste visible.
- **Prévenir les parents** : à chaque absence, retard, avertissement, sanction ou distinction, une notification interne (parents ayant un compte) et un message sont créés. Le texte ne contient ni note ni information financière.
- `/vie-scolaire/sms` : file des messages. **Aucun SMS ne part automatiquement** (aucun fournisseur branché) : l'établissement les envoie depuis un téléphone puis les marque envoyés. `/notifications` : notifications de l'utilisateur, avec compteur dans le menu.
- Les familles ne voient que leurs enfants ; l'enseignant ne voit que ses classes.

## Vérifications effectuées (phase 7)
Syntaxe des 103 fichiers ; 23 tests des règles (jours ouvrés, taux, seuils d'alerte et fenêtre glissante, tri, messages) ; 43 tests des actions sur une base en mémoire (appel idempotent, corrections, notifications et SMS, habilitations par rôle, exclusions, justification, annulation, file SMS, audit). **Jamais exécuté** avec PostgreSQL.

## Limites connues (phase 7)
- Pas d'envoi SMS automatique : brancher un fournisseur (module communication). Les messages accentués dépassent souvent 70 caractères et peuvent compter pour plusieurs SMS.
- Le taux d'absentéisme ne déduit ni vacances ni jours fériés (indicatif). Une absence compte pour un jour ; les heures manquées ne sont pas pondérées.
- Les parents ne peuvent pas déposer eux-mêmes un justificatif : la vie scolaire le saisit.
- Pas de convocation des parents ni de conseil de discipline ; pas de lien automatique avec le bulletin.

## Phase 7 : absences et discipline
**Le schéma change : créez une migration** (`npx prisma migrate dev --name discipline`). `Absence` reçoit minutes de retard, justification (motif, auteur, date), suivi de notification et annulation tracée ; nouvelles tables `Notification` et `SmsOutbox`.
- `/vie-scolaire` : tableau de bord (absences, part non justifiée, retards, avertissements, sanctions, distinctions, **taux d'absentéisme indicatif**), **élèves à surveiller** (3 absences non justifiées ou 5 retards sur 30 jours), statistiques par classe, évolution mensuelle, sanctions par type, dernières saisies. Les enseignants ne voient que leurs classes ; parents et élèves, leur propre dossier.
- `/vie-scolaire/appel` : appel par classe et par date (présent / absent / retard + minutes). **Ré-enregistrer corrige sans doublon ni nouvelle notification** ; passer un élève à « présent » annule sa saisie avec la mention « Correction d'appel ». Dates futures refusées. Un enseignant ne fait l'appel que dans ses classes.
- `/vie-scolaire/registre` : liste filtrable (classe, type, à justifier, période, élève), justification motivée (motif, auteur et date conservés), annulation motivée (**jamais de suppression**), export CSV.
- `/vie-scolaire/eleve/[id]` : relevé de vie scolaire de l'élève (toutes années), imprimable ; saisie d'avertissements, sanctions et distinctions avec motif.
- **Habilitations** : l'enseignant saisit absences, retards, avertissements et distinctions pour ses classes ; une sanction exige la vie scolaire (éducateur, censeur) ou l'administrateur ; **les exclusions exigent le censeur ou l'administrateur** (saisie comme annulation) ; seuls censeur, éducateur et administrateur justifient.
- **Prévenir les parents** : à chaque absence, retard, avertissement, sanction ou distinction, une **notification interne** est créée pour les parents qui ont un compte (`/notifications`, compteur dans le menu) et un **SMS est placé dans la file** (`/vie-scolaire/sms`). Les messages ne contiennent ni note ni information financière.

## Vérifications effectuées (phase 7)
Syntaxe des 103 fichiers ; 23 tests des règles (jours ouvrés, taux, seuils d'alerte et fenêtre glissante, annulations exclues, messages aux parents) ; 43 tests des actions sur une base en mémoire (appel idempotent, corrections, notifications et SMS créés une seule fois, habilitations par rôle, exclusions réservées, justification, annulation sans suppression, file SMS, audit). **Jamais exécuté** avec PostgreSQL.

## Limites connues (phase 7)
- **Aucun SMS ne part automatiquement** : il n'y a pas de fournisseur branché. La file est prête (statuts en attente / envoyé / échec) ; le branchement d'un fournisseur se fera avec le module de communication. Les accents (ç, ê, ô…) peuvent faire passer un SMS en codage Unicode (70 caractères par segment) : comptez 2 segments.
- L'appel est **par classe et par jour**, pas par cours ni par heure ; l'absence partielle (`missedHours`) existe dans le modèle mais n'a pas d'écran de saisie.
- Les parents **consultent** mais ne soumettent pas de justificatif en ligne : le personnel justifie à réception du document.
- Les alertes sont affichées mais ne déclenchent pas de message automatique (convocation, courrier).
- Les exclusions n'ont pas de durée enregistrée ; pas de lien automatique avec les bulletins (nombre d'absences, distinctions) ni avec le conseil de classe.
- **Données sensibles concernant des mineurs** : définissez une durée de conservation et les personnes habilitées avant la mise en production, et vérifiez la conformité avec la réglementation locale de protection des données.

## Phase 8 : import Excel / CSV avec rapport d'erreurs
**Le schéma change : créez une migration** (`npx prisma migrate dev --name import`) puis `npm install` (nouvelle dépendance : `exceljs`). Nouvelle table `ImportJob`.
- `/import` : import des **élèves** (avec parents et inscription), des **enseignants** et du **personnel** depuis un fichier **.xlsx** ou **.csv** (5 Mo et 5 000 lignes maximum). Modèles CSV téléchargeables. L'ancien format `.xls` est refusé avec explication.
- **En trois temps** : 1) analyse du fichier, **rien n'est écrit** ; 2) rapport détaillé (lignes lues, valides, en erreur, doublons, avertissements, avec le **numéro de ligne Excel**, la colonne et le message), téléchargeable en CSV pour corriger le fichier ; 3) validation, **atomique (tout ou rien)**. Le fichier d'origine n'est pas conservé, seulement les lignes valides normalisées.
- **Colonnes tolérantes** : accents, casse, ponctuation et synonymes courants (« Date de naissance », « Né le », « Tuteur », « Contact parent »…) ; les colonnes obligatoires manquantes sont listées avec les colonnes trouvées ; les colonnes inconnues sont signalées et ignorées.
- **Contrôles** : sexe (M/F, masculin, fille…), dates lues en **JJ/MM/AAAA** (jamais MM/JJ), numéros de série Excel, âge plausible (4 à 30 ans), téléphones (zéro initial perdu par Excel restauré avec avertissement), e-mail, contrat et statut, longueurs. **Doublons** : déjà inscrit (même nom, prénoms, date de naissance), répété dans le fichier, même e-mail ; ignorés et rapportés, jamais écrasés. **Classes** : inconnue (avec la liste des classes), **complète** (les erreurs et doublons ne consomment pas de place). Matricules : fournis ou générés dans l'ordre, jamais en double.
- **Validation** : contrôle de dernière minute (doublon apparu ou classe remplie depuis l'aperçu : lignes ignorées et comptées), **verrou anti-double import**, parents partagés entre frères et sœurs (un seul enregistrement par parent, ce qui permettra un seul compte), inscriptions validées avec frais du barème si l'utilisateur a le droit de valider (sinon « en attente »). Aucun salaire n'est importé.
- Droits : élèves = secrétariat et administration ; enseignants = administration et secrétariat ; personnel = administration. Chaque aperçu, validation et annulation est dans le journal d'audit (sans données personnelles).

## Tests automatiques (`npm test`)
314 vérifications dans `tests/` : import (logique pure 117, flux complet 36), finances (41), vie scolaire (43), emploi du temps (règles 36, flux 41). Elles utilisent une base **en mémoire** et ne remplacent pas un test sur PostgreSQL. Les contrôles des phases précédentes (calcul des notes, sujets d'examen, montants en lettres) ont été exécutés lors de leur livraison mais ne sont pas inclus ici.

## Vérifications effectuées (phase 8)
Syntaxe des 115 fichiers ; 117 tests de la logique (colonnes, valeurs, CSV, en-têtes, cellules Excel, refus de fichiers, 16 cas élèves de bout en bout, enseignants, personnel, 5 000 lignes en moins de 2 s) ; 36 tests du flux (aperçu sans écriture, droits, double validation refusée, doublons entre-temps, parents partagés, statuts et frais, annulation, audit). **Non testé : la lecture réelle d'un fichier .xlsx** (ExcelJS n'a pas pu être installé ici) : seule la conversion des cellules a été vérifiée. **Essayez avec vos propres fichiers Excel et LibreOffice avant la mise en service.**

## Limites connues (phase 8)
- Lecture `.xlsx` : première feuille visible uniquement ; un classeur protégé par mot de passe est refusé ; un fichier .xlsx malveillant (« bombe de décompression ») est limité par les 5 Mo mais pas par une analyse du contenu décompressé.
- Les doublons sont **ignorés, pas fusionnés** : pas de mise à jour en masse des fiches existantes.
- Pas d'import des notes, paiements, absences, classes ou barèmes (créés dans l'application) ; pas de création automatique des classes manquantes.
- Une ligne sans date de naissance dont le nom existe déjà est traitée comme doublon (prudence) : ajoutez la date pour la distinguer d'un homonyme.

## Phase 9 : emploi du temps
**Le schéma change : créez une migration** (`npx prisma migrate dev --name timetable`). Nouvelles tables `TimeSlot` (créneaux) et `Lesson` (séances).
- `/emploi-du-temps` : grille hebdomadaire **par classe, par enseignant ou par salle**, impression / PDF (navigateur), export CSV. Parents et élèves ne voient que la classe de leur enfant ; un enseignant arrive sur son propre emploi du temps.
- `/emploi-du-temps/edition` : ajout et retrait de séances. **Refus expliqués** : classe déjà occupée (avec la matière en cause), enseignant déjà occupé (avec sa classe), salle déjà occupée, salle indisponible (travaux, réservée, hors service), pause, jour non travaillé, **dépassement du volume horaire**. Tous les motifs de refus sont listés ensemble.
- **La base de données interdit elle-même les doubles réservations** (contraintes d'unicité sur classe, enseignant et salle par jour et créneau) : même deux saisies simultanées ne peuvent pas créer de conflit ; la seconde reçoit un message clair.
- `/emploi-du-temps/generer` : **génération automatique** qui complète l'existant sans jamais déplacer une séance saisie. Simulation d'abord (séances à créer, heures impossibles à placer, séances sans salle), puis application en une transaction. Déterministe : mêmes données, même résultat. Les matières des enseignants les plus chargés sont placées en premier, les cours répartis sur la semaine, jamais plus de 2 séances d'une même matière le même jour quand c'est évitable. Ce qui ne peut pas être placé est **signalé, jamais forcé**.
- `/emploi-du-temps/controles` : conflits, volumes manquants ou en dépassement, séances dont l'enseignant a changé, séances hors jours ou créneaux de cours, salles indisponibles ou trop petites, séances sans salle, charge hebdomadaire des enseignants.
- `/emploi-du-temps/creneaux` : créneaux de la journée (cours ou pause, numérotés automatiquement dans l'ordre horaire, sans chevauchement), créneaux par défaut, jours de cours (lundi-vendredi par défaut ; un jour ne peut être retiré s'il a des séances).
- Interactions : changer l'enseignant d'une matière (fiche de la classe) **met à jour ses séances** et est refusé si l'enseignant a déjà cours à ces créneaux ; une matière qui a des séances ne peut plus être retirée de la classe.
- Droits : censeur et administrateur modifient ; le chef d'établissement, l'éducateur, le secrétaire et les enseignants consultent et impriment ; le chef et l'administrateur exportent.

## Vérifications effectuées (phase 9)
Syntaxe des 125 fichiers ; 36 tests des règles et du générateur (conflits, volumes, placement, instances infaisables, absence de salle, déterminisme, 20 classes en moins de 3 s) ; 41 tests des actions sur une base en mémoire qui reproduit les contraintes d'unicité (refus expliqués, course entre deux saisies, droits, jours, créneaux et renumérotation, génération, vidage d'une classe, audit). `npm test` lance les six suites (314 vérifications). **Jamais exécuté** avec PostgreSQL.

## Limites connues (phase 9)
- Le volume horaire se compte en **créneaux de cours** (une « heure » = un créneau), pas en minutes réelles.
- Pas de contraintes de **disponibilité des enseignants** (jours libres, temps partiel), pas de plafond d'heures par enseignant, pas de séances sur plusieurs créneaux consécutifs (doubles heures) ni de cours alternés une semaine sur deux, pas de remplacements ponctuels ni de semaines particulières.
- Le générateur est **glouton** : il peut laisser des heures non placées là où un meilleur agencement existerait ; il ne réorganise pas l'existant. Aucun cas particulier n'est prévu pour l'EPS (terrain) ou les laboratoires : l'attribution de ces salles se fait à la main.
- Les salles sont attribuées automatiquement seulement parmi les salles de classe ; les séances sans salle sont comptées et à traiter à la main.
- Impression = fenêtre d'impression du navigateur (« Enregistrer au format PDF »), pas de PDF généré côté serveur.

## Principes à respecter dans les modules suivants
- Appeler `authorize(ressource, action)` au début de chaque page **et** de chaque server action.
- Ne jamais supprimer paiements, notes validées ni élèves : annulation tracée (`voidedAt`) ou suppression logique (`deletedAt`).
- Numéroter les reçus/matricules dans une transaction via la table `Sequence`.
- Écrire dans `AuditLog` (avant/après) pour toute opération sensible.

## Feuille de route
2. ✔ Élèves + inscriptions · 3. ✔ Années, classes, barèmes, enseignants, personnel · 3bis. ✔ Comptes utilisateurs et journal d'audit · 4. ✔ Notes, verrouillage, bulletins (PDF par impression) · 4bis. ✔ Examens et sujets · 5. ✔ Finances (barème, tranches, remises, reçus, factures, journal et clôture de caisse) · 6. ✔ Absences et discipline · 7. ✔ Import Excel avec rapport d'erreurs · 8. ✔ Emploi du temps · 9. Bibliothèque, cantine, transport, agenda, SMS · 10. Espaces parents/élèves, graphiques, sauvegardes.

## Limites actuelles
Non exécuté ni testé dans l'environnement de génération (pas d'accès réseau pour installer les dépendances) : première étape = `npm install`, migration, puis corriger d'éventuelles erreurs de typage.
