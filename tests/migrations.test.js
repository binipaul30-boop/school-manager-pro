// Garde-fous sur prisma/migrations : Prisma applique les migrations dans l'ordre ALPHABÉTIQUE des noms de dossier.
// Cause d'un incident réel : « 20261219161859_local_sync » passait avant « 2_isolation » et bloquait tout le déploiement.
const fs = require("fs"), path = require("path");
const dir = path.resolve(__dirname, "../prisma/migrations");
const names = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const fails = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) fails.push(msg); };

// 1. Nom « <numéro>_<description> » et ordre alphabétique = ordre numérique.
const bad = names.filter((n) => !/^\d{1,6}_[a-z0-9_]+$/.test(n));
check(!bad.length, "Noms de migration invalides (attendu : <numéro>_<description>, ex. 5_ma_migration) : " + bad.join(", "));
const byName = [...names].sort(), byNumber = [...names].sort((a, b) => parseInt(a) - parseInt(b));
check(byName.join() === byNumber.join(),
  "L'ordre alphabétique des migrations (" + byName.join(" < ") + ") ne suit pas l'ordre numérique : Prisma les appliquerait dans le mauvais ordre sur une base neuve. " +
  "Rappel : « 10_x » passe AVANT « 2_x ». Choisissez un nom qui trie après la dernière migration existante.");
check(new Set(names.map((n) => parseInt(n))).size === names.length, "Deux migrations portent le même numéro.");

// 2. Aucune migration ne doit supprimer les clés étrangères de cloisonnement entre établissements.
//    (prisma migrate dev les propose à tort : le schéma Prisma ne les décrit pas, elles sont créées en SQL à la main.)
for (const n of names) {
  const sql = fs.readFileSync(path.join(dir, n, "migration.sql"), "utf8");
  check(!/DROP\s+CONSTRAINT\s+(IF\s+EXISTS\s+)?"?\w+_(tenant|school)_fkey/i.test(sql),
    n + " supprime une clé étrangère « _tenant_fkey » ou « _school_fkey » : cela casse l'isolation entre établissements. Écrivez la migration à la main.");
  check(!/DISABLE\s+ROW\s+LEVEL\s+SECURITY|DROP\s+POLICY/i.test(sql), n + " désactive la Row-Level Security ou supprime une politique.");
}

// 3. Verrou du fournisseur.
check(/provider\s*=\s*"postgresql"/.test(fs.readFileSync(path.join(dir, "migration_lock.toml"), "utf8")), "migration_lock.toml : fournisseur postgresql attendu.");

if (fails.length) { fails.forEach((f) => console.error("FAIL " + f)); process.exit(1); }
console.log(`Tous les tests passent (${checks} vérifications)`);
