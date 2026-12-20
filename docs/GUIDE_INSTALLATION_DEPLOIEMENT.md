# School Manager Pro : guide de A à Z
Configuration, installation, déploiement et exploitation

---

## Partie 0. À lire d'abord : l'état réel du projet

**Vérifié avant la rédaction de ce guide** (sur un serveur PostgreSQL 16 réel, avec Next.js 15.5.29 et React 19) :
la vérification des types (`tsc`) et la compilation (`next build`) sans erreur, les 7 suites de tests, le contrôle du schéma,
l'application des 4 migrations sur une base vide, **17 contrôles d'isolation entre établissements directement dans PostgreSQL**
(lecture, modification, suppression et création chez un autre établissement refusées, clés composites, impossibilité pour
l'application de désactiver la sécurité), et les scripts de sauvegarde et de restauration avec un vrai `pg_dump` et `pg_restore`
(sauvegarde, vérification, restauration complète après destruction de données, refus d'une mauvaise phrase secrète).

**Jamais exécuté dans cet environnement** : `npm run test:db` (le moteur Prisma n'y est pas disponible), la construction de l'image
Docker, l'obtention réelle d'un certificat HTTPS par Caddy, l'affichage des écrans dans un navigateur, et tout fournisseur réel
de SMS ou de paiement. **Vos premières exécutions (partie C) peuvent donc révéler des erreurs** : copiez-les-moi, je les corrige.

> **Restes connus des audits de dépendances.** Les failles propres à Next.js sont corrigées par la version 15.5.29. Restent des avis sur
> `exceljs`, `unzipper`, `uuid` (lecture de fichiers Excel importés, sans extraction d'archive sur le disque) et `zod` 3 (le correctif n'existe
> que dans la version majeure 4). À refaire à chaque mise à jour : `npm audit --omit=dev`.

---

## Partie A. Ce dont vous avez besoin

**Sur votre ordinateur (développement)**
- Windows 10/11, macOS ou Linux.
- **Node.js 22.9 ou plus récent** (https://nodejs.org) ; **Git** ; **Docker Desktop** (avec Docker Compose v2) ; un éditeur comme VS Code.
- Sous Windows, installez aussi **Git Bash** (fourni avec Git) : les scripts `.sh` s'y lancent.

**Sur le serveur (production)**
- Un serveur privé virtuel (VPS) **Ubuntu 24.04 LTS** (ou 22.04) : 2 processeurs, 4 Go de mémoire, 40 Go de disque (davantage si vous stockez
  beaucoup de photos et de sujets d'examen), une adresse IPv4 publique.
- Un **nom de domaine** (ex. `gestion.votre-domaine.ci`) dont vous pouvez modifier la zone DNS.

**Vérifier l'installation sur votre ordinateur** (chaque commande doit afficher un numéro de version) :
```
node -v            # v22.9 ou plus
npm -v
git --version
docker --version
docker compose version
```

---

## Partie B. Récupérer le code

1. Décompressez `school-manager-pro-next15.zip`. Vous obtenez le dossier `school-manager-pro`.
2. Ouvrez un terminal dans ce dossier, puis :
```
git init
git add .
git commit -m "Version multi-établissements"
```
Les secrets (`.env`), les données et les sauvegardes ne doivent **jamais** être dans Git : vérifiez que `.gitignore` les exclut avant de publier le dépôt.

---

## Partie C. Installation sur votre ordinateur

Deux façons de faire. Commencez par l'**option 1**, la plus simple : tout tourne dans Docker. L'**option 2** sert à développer (rechargement automatique).

### C1. Créer le fichier de configuration (les deux options)
Copiez `.env.example` vers `.env` :
- Mac/Linux/Git Bash : `cp .env.example .env`
- Windows (invite de commandes) : `copy .env.example .env`

Générez les secrets. Avec Git Bash, Mac ou Linux :
```
openssl rand -hex 24         # à lancer 3 fois : un mot de passe par rôle de base de données
openssl rand -base64 48      # pour SESSION_SECRET
```
Sans `openssl` (Windows) : `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"` pour les mots de passe, et
`node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` pour `SESSION_SECRET`.

Remplissez dans `.env` :
| Variable | Quoi mettre |
|---|---|
| `OWNER_DB_PASSWORD` | un mot de passe hexadécimal : propriétaire des tables (migrations et sauvegardes uniquement) |
| `APP_DB_PASSWORD` | un **autre** mot de passe : rôle de l'application, soumis à la Row-Level Security |
| `PLATFORM_DB_PASSWORD` | un **troisième** mot de passe : rôle de la plateforme (connexion, abonnements) |
| `SESSION_SECRET` | le secret en base64 |
| `PLATFORM_ADMIN_EMAIL` | **votre** adresse e-mail : c'est le compte propriétaire de la plateforme |
| `SEED_ADMIN_PASSWORD` | mot de passe temporaire : 10 caractères minimum, avec majuscule, minuscule et chiffre |
| `TRUSTED_PROXY_HOPS` | `0` en local (aucun relais devant l'application) |

Les trois mots de passe de base ne sont utilisés qu'à la **première** création de la base : changer `.env` plus tard ne change pas les mots de passe déjà
créés dans PostgreSQL (voir la partie F).

### Option 1. Tout dans Docker (essai rapide)
```
docker compose up -d --build
docker compose ps
docker compose logs migrate        # doit se terminer sans erreur
```
Trois services démarrent : `db` (PostgreSQL 16, sans port publié), `migrate` (applique les migrations et crée les données de départ, puis s'arrête) et `app`.
Ouvrez http://localhost:3000.

> Le cookie de session est « sécurisé » en production. Chrome et Firefox l'acceptent sur `localhost` ; **Safari non** : utilisez alors l'option 2.

### Option 2. Développement avec `npm run dev`
1. Démarrer **seulement la base**, publiée sur votre ordinateur :
```
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
```
2. Dans `.env`, remplacez `CHANGER` par les mots de passe correspondants dans les trois adresses de connexion (`DATABASE_URL`,
   `DATABASE_PLATFORM_URL`, `MIGRATION_DATABASE_URL`) : l'hôte reste `localhost`.
3. Installer, préparer la base et contrôler :
```
npm ci
npx prisma generate
npx prisma migrate deploy      # applique les 4 migrations
npm run db:seed                # forfaits + compte propriétaire (ou db:seed:demo : 2 établissements FICTIFS)
npm run check:schema           # attendu : « Aucun problème détecté »
npm test                       # attendu : toutes les suites « OK »
npm run build                  # attendu : compilation réussie
```
4. Lancer : `npm run dev`, puis ouvrir http://localhost:3000.

**Test d'isolation sur vraie base** : `npm run test:db` crée des établissements fictifs dans la base désignée par `.env`. Ne le lancez que sur une base de **test** jetable,
jamais sur la production ni sur une base dont vous voulez garder les données. Il vérifie notamment qu'aucune table n'a perdu sa Row-Level Security.

**En cas d'erreur** pendant ces étapes, copiez le message complet et envoyez-le-moi. Ne modifiez pas les fichiers à la main pour « faire passer ».

---

## Partie D. Prise en main (premier tour guidé)

1. **Connexion du propriétaire.** Page de connexion : saisissez `PLATFORM_ADMIN_EMAIL` et `SEED_ADMIN_PASSWORD`. L'adresse e-mail est **unique sur toute la plateforme** :
   il n'y a pas de code d'établissement. Le logiciel vous demande de changer le mot de passe.
2. **Forfaits.** Dans l'espace plateforme (`/plateforme`), page *Forfaits* : trois forfaits existent au départ (Starter 15 000, Pro 30 000, Premium 50 000 FCFA par mois, tarifs
   d'exemple). Ajustez-les à votre offre.
3. **Créer un établissement client.** Dans `/plateforme`, créez l'établissement (code, nom, forfait, période d'essai) et son premier administrateur. Un **mot de passe temporaire s'affiche une seule fois** :
   notez-le et transmettez-le à l'administrateur.
4. **Connexion d'un établissement.** Déconnectez-vous, connectez-vous avec l'e-mail de l'administrateur et le mot de passe temporaire, puis changez-le.
5. **Paramétrage de l'établissement**, dans cet ordre : fiche de l'établissement (logo, coordonnées) > année scolaire et trimestres > niveaux et salles > classes >
   matières et enseignants > barème des frais > comptes utilisateurs > élèves (inscription ou import Excel/CSV, avec aperçu et détection de doublons).
6. **Abonnement.** L'établissement voit son abonnement dans sa page *Abonnement*. Le propriétaire valide un règlement reçu hors ligne dans la fiche de l'établissement.
   À l'échéance, l'accès reste ouvert pendant la période de grâce, puis il est suspendu ; **les données ne sont jamais supprimées**.

`npm run db:seed:demo` crée deux établissements **fictifs** (`DEMO-A` et `DEMO-B`, administrateurs `admin@demo-a.local` et `admin@demo-b.local`, mot de passe `SEED_ADMIN_PASSWORD`) pour tester l'isolation à la main.
Ne l'utilisez jamais en production.

---

## Partie E. Déploiement en production

### E1. Louer et préparer le serveur
Commandez un VPS Ubuntu 24.04 LTS. Connectez-vous : `ssh root@ADRESSE_IP`.

### E2. Sécuriser l'accès
```
adduser deploy                       # choisissez un mot de passe fort
usermod -aG sudo deploy
```
Copiez votre clé SSH publique pour `deploy` (depuis votre ordinateur : `ssh-copy-id deploy@ADRESSE_IP`), testez `ssh deploy@ADRESSE_IP`, puis, **seulement après ce test** :
```
sudo nano /etc/ssh/sshd_config       # PermitRootLogin no   et   PasswordAuthentication no
sudo systemctl restart ssh
sudo apt update && sudo apt -y upgrade
sudo apt -y install ufw unattended-upgrades
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443
sudo ufw enable
```
Le pare-feu n'ouvre que SSH, HTTP (80) et HTTPS (443). Le port de la base de données n'est jamais publié.

### E3. Installer Docker
```
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker deploy
```
Déconnectez-vous puis reconnectez-vous, et vérifiez : `docker compose version`.

### E4. Pointer le domaine vers le serveur
Chez votre registraire, créez un enregistrement DNS **A** : `gestion.votre-domaine.ci` > adresse IP du serveur. Attendez la propagation et vérifiez : `nslookup gestion.votre-domaine.ci`.

### E5. Envoyer le code sur le serveur
Le plus simple : un dépôt Git **privé** (GitHub, GitLab), puis sur le serveur :
```
sudo mkdir -p /opt/school-manager-pro && sudo chown deploy:deploy /opt/school-manager-pro
git clone URL_DE_VOTRE_DEPOT /opt/school-manager-pro
cd /opt/school-manager-pro
```
Sans Git : copiez le dossier avec `scp -r` (sans `node_modules`).

### E6. Configurer la production
```
cp .env.example .env
chmod 600 .env
nano .env
```
Remplissez avec de **nouveaux** secrets (ne réutilisez pas ceux de l'ordinateur de développement) :
| Variable | Valeur en production |
|---|---|
| `OWNER_DB_PASSWORD`, `APP_DB_PASSWORD`, `PLATFORM_DB_PASSWORD` | trois mots de passe hexadécimaux distincts (`openssl rand -hex 24`) |
| `SESSION_SECRET` | `openssl rand -base64 48` |
| `PLATFORM_ADMIN_EMAIL` | votre adresse réelle |
| `SEED_ADMIN_PASSWORD` | mot de passe temporaire solide (10 caractères, majuscule, minuscule, chiffre) |
| `DOMAIN` | `gestion.votre-domaine.ci` |
| `BACKUP_PASSPHRASE` | une longue phrase secrète. **Notez-la ailleurs** : sans elle, les sauvegardes sont illisibles |
| `PAYMENT_WEBHOOK_SECRET` | 32 caractères minimum, seulement si vous branchez un fournisseur de paiement |
| `SMS_API_URL`, `SMS_API_TOKEN` | seulement si vous avez une passerelle SMS : sinon les SMS restent en file |

Pour Docker, les adresses `DATABASE_URL`, `DATABASE_PLATFORM_URL` et `MIGRATION_DATABASE_URL` du fichier sont ignorées : Compose les construit lui-même.
`TRUSTED_PROXY_HOPS` est fixé à `1` par `docker-compose.prod.yml` (Caddy est le seul relais). Cette valeur est importante : elle permet de lire la vraie adresse IP du visiteur pour limiter les tentatives de connexion.

### E7. Construire et démarrer
```
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f migrate app
```
Les migrations s'appliquent d'abord (service `migrate`), puis l'application démarre, puis Caddy. Quitter l'affichage des journaux : Ctrl+C.
Vérifiez l'état : `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` : `db` et `app` doivent être *healthy*, `caddy` en marche, `migrate` terminé (code 0).

> Astuce : ajoutez dans `~/.bashrc` l'alias
> `alias smp='docker compose -f /opt/school-manager-pro/docker-compose.yml -f /opt/school-manager-pro/docker-compose.prod.yml'`
> puis utilisez `smp ps`, `smp logs -f app`, etc.

### E8. Vérifier le HTTPS
Caddy obtient seul le certificat (domaine bien pointé, ports 80 et 443 ouverts). Depuis votre ordinateur :
```
curl -I https://gestion.votre-domaine.ci
curl https://gestion.votre-domaine.ci/api/sante      # attendu : {"ok":true}
```
Puis ouvrez le site et connectez-vous comme en partie D. **Changez le mot de passe temporaire du propriétaire.**
Le mot `SEED_ADMIN_PASSWORD` reste dans `.env` (Compose l'exige à chaque démarrage mais ne s'en sert que si le compte n'existe pas) : gardez ce fichier en droits 600 et hors de Git.

### E9. Sauvegardes automatiques
Premier essai à la main :
```
./scripts/docker-backup.sh
ls -lh backups/
```
Le script sauvegarde la base et les fichiers (photos, sujets d'examen), les **chiffre** (AES-256, avec `BACKUP_PASSPHRASE`), vérifie qu'ils sont lisibles, ne laisse jamais de fichier partiel
et supprime les copies de plus de `BACKUP_KEEP_DAYS` jours (14 par défaut).

Planification chaque nuit à 2 h (`crontab -e`) :
```
0 2 * * * cd /opt/school-manager-pro && ./scripts/docker-backup.sh >> backups/sauvegarde.log 2>&1
```
**Copie hors du serveur (indispensable)** : une sauvegarde sur le même disque ne protège pas d'une panne du serveur. Exemple vers un second serveur, chaque nuit à 3 h :
```
0 3 * * * rsync -a /opt/school-manager-pro/backups/ utilisateur@autre-serveur:/sauvegardes/smp/
```
**Prouver que la restauration fonctionne (à refaire chaque mois)** :
```
./scripts/docker-restore-check.sh
```
Ce script restaure la dernière sauvegarde dans une base temporaire, compare le nombre de lignes avec la base en service, puis la supprime.
Tant que ce test n'a pas réussi une fois, vous n'avez pas de sauvegarde, vous avez un fichier.

### E10. Tâches quotidiennes
Rappels d'expiration d'abonnement (à J-15, J-7 et J-1) chaque jour à 8 h, et envoi des SMS en file toutes les 10 minutes si vous avez une passerelle SMS :
```
0 8 * * * cd /opt/school-manager-pro && docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T app npm run subscriptions:notify >> backups/notify.log 2>&1
*/10 * * * * cd /opt/school-manager-pro && docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T app npm run sms:send >> backups/sms.log 2>&1
```

### E11. Surveillance
- Un service gratuit de supervision (UptimeRobot, par exemple) qui interroge `https://gestion.votre-domaine.ci/api/sante` toutes les 5 minutes et vous alerte.
- De temps en temps : `df -h` (espace disque), `docker stats --no-stream` (mémoire).

---

## Partie F. Exploitation courante

**Mettre à jour l'application**
```
cd /opt/school-manager-pro
./scripts/docker-backup.sh                           # toujours d'abord
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```
Les nouvelles migrations s'appliquent au démarrage (service `migrate`). Vérifiez ensuite `/api/sante`. Pour revenir en arrière : `git checkout <version précédente>`, reconstruire, et au besoin restaurer la sauvegarde faite juste avant.

**Restaurer une sauvegarde** (destructif : demande de taper `RESTAURER`) :
```
./scripts/docker-restore.sh backups/db-AAAAMMJJ-HHMMSS.dump.enc backups/files-AAAAMMJJ-HHMMSS.tar.gz.enc
```
Le script contrôle d'abord que la sauvegarde est lisible (mauvaise phrase secrète : refus, rien n'est modifié), fait une sauvegarde de sécurité de l'état actuel, arrête l'application, restaure la base puis les fichiers, et redémarre. Le second fichier (fichiers) est facultatif.

**Journaux** : `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=200 app`

**Un utilisateur n'arrive plus à se connecter**
- Après 5 échecs en 15 minutes depuis la même adresse sur un même compte, cette adresse est bloquée pour ce compte (30 échecs par adresse et 50 par compte au total). Attendre 15 minutes.
- Mot de passe oublié : l'administrateur de l'établissement réinitialise le mot de passe (mot de passe temporaire affiché une fois).
- Connexion impossible alors que le mot de passe est bon : vérifier l'état de l'abonnement et l'adresse e-mail (unique sur toute la plateforme).

**Changer un secret**
- `SESSION_SECRET` : le changer déconnecte tout le monde, sans autre conséquence.
- Mots de passe de base de données : `.env` ne suffit pas. Ils ont été créés dans PostgreSQL à la première initialisation ; il faut aussi `ALTER ROLE … PASSWORD …` dans la base, puis mettre `.env` à jour et redémarrer. Demandez-moi la procédure avant de le faire.

---

## Partie G. Checklist avant d'ouvrir à de vrais clients

- [ ] `npm test`, `npm run check:schema` et `npm run build` réussissent chez vous, et `npm run test:db` réussit sur une base de test (partie C).
- [ ] `https://…/api/sante` répond `{"ok":true}`, le certificat HTTPS est valide.
- [ ] Mot de passe du propriétaire changé ; aucun établissement de démonstration en production.
- [ ] `.env` en droits 600 et absent de Git ; connexion SSH par clé uniquement ; pare-feu actif.
- [ ] Le port 5432 n'est **pas** joignable depuis Internet (depuis votre ordinateur : `nc -zv ADRESSE_IP 5432` doit échouer).
- [ ] Sauvegarde automatique active, **copie hors serveur active**, `docker-restore-check.sh` réussi.
- [ ] Test à la main avec deux établissements : aucune donnée ne passe de l'un à l'autre (élèves, reçus, sujets d'examen, journal d'audit).
- [ ] Un téléversement de sujet d'examen, un bulletin et un export fonctionnent dans un navigateur (la politique de sécurité du contenu doit rester sans erreur dans la console, touche F12).
- [ ] Tarifs, conditions d'utilisation et politique de confidentialité rédigés. Les données d'élèves, souvent mineurs, sont des données personnelles : renseignez-vous auprès d'un juriste et de l'autorité de
      protection des données de votre pays (en Côte d'Ivoire, l'ARTCI) sur les formalités à accomplir.

---

## Partie H. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `à définir dans .env` au démarrage de Docker | une variable obligatoire est vide | remplir la variable indiquée dans `.env` |
| `DATABASE_URL doit utiliser le rôle smp_app` | l'application est connectée avec un rôle qui contournerait la sécurité | utiliser l'adresse du rôle `smp_app` dans `DATABASE_URL` |
| `prisma generate` : erreur réseau `binaries.prisma.sh` | pare-feu ou proxy | autoriser ce domaine |
| `P1001 Can't reach database server` | base arrêtée ou mauvais mot de passe | `docker compose ps` ; vérifier les trois mots de passe et les adresses (option 2 : hôte `localhost`) |
| Le service `migrate` s'arrête en erreur | migration impossible ou mot de passe propriétaire erroné | `docker compose logs migrate` |
| Connexion impossible sur `localhost` avec Safari | le cookie sécurisé n'est pas accepté en HTTP | utiliser Chrome ou Firefox, ou l'option 2 |
| Caddy n'obtient pas de certificat | DNS pas encore propagé, ou ports 80/443 fermés | `nslookup`, `sudo ufw status`, `docker compose … logs caddy` |
| `/api/sante` répond 503 | base inaccessible | `docker compose … ps` puis `logs db` |
| Retour immédiat à la page de connexion | abonnement expiré (grâce dépassée) ou établissement suspendu | fiche de l'établissement dans `/plateforme` : valider le règlement ou réactiver |
| Téléversement refusé | fichier trop gros ou type refusé | limites : 15 Mo par fichier, 10 fichiers et 60 Mo par envoi pour les sujets d'examen ; 5 Mo et 5 000 lignes pour un import |
| `docker-backup.sh` : « BACKUP_PASSPHRASE doit être défini » | variable absente de `.env` | la renseigner |
| `docker-restore.sh` : « sauvegarde illisible » | mauvaise phrase secrète ou fichier abîmé | vérifier `BACKUP_PASSPHRASE` ; essayer une sauvegarde plus ancienne |

---

## Partie I. Ce qui n'est pas encore fait (liste honnête)

1. **Fournisseur de paiement en ligne** : aucun n'est choisi. L'entrée `POST /api/paiements/webhook` vérifie une signature, mais son format est à adapter à celui du fournisseur ; en attendant, le propriétaire valide les règlements reçus hors ligne.
2. **Passerelle SMS et envoi d'e-mails** : les SMS restent en file tant que `SMS_API_URL` n'est pas renseigné ; les e-mails ne sont pas envoyés.
3. **Antivirus sur les fichiers téléversés** : seuls le type réel, la taille et le nom sont contrôlés.
4. **Limitation de débit au niveau du proxy** et **supervision des erreurs** : à ajouter (Caddy ne limite pas le débit sans module supplémentaire).
5. **Politique de sécurité du contenu (CSP)** : `script-src` autorise encore `'unsafe-inline'`.
6. **Premières exécutions chez vous** : `npm run test:db`, construction de l'image Docker, certificat HTTPS réel, parcours dans un navigateur.
7. **Dépendances** : `zod` 4 (version majeure) et les avis restants sur `exceljs`, `unzipper` et `uuid`.
8. Rapports d'audit finaux, documentation utilisateur par rôle et conditions légales : à finaliser en conditions réelles.

---

## Annexe. Aide-mémoire des commandes

| Action | Commande |
|---|---|
| Essai complet en Docker | `docker compose up -d --build` |
| Base seule pour le développement | `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db` |
| Lancer en développement | `npm run dev` |
| Contrôler schéma / tests / build | `npm run check:schema` · `npm test` · `npm run build` |
| Appliquer les migrations (hors Docker) | `npx prisma migrate deploy` |
| Créer les données de départ | `npm run db:seed` |
| Démarrer la production | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` |
| Sauvegarder | `./scripts/docker-backup.sh` |
| Vérifier une restauration | `./scripts/docker-restore-check.sh` |
| Restaurer | `./scripts/docker-restore.sh <sauvegarde base> [<sauvegarde fichiers>]` |
| État de santé | `curl https://gestion.votre-domaine.ci/api/sante` |
