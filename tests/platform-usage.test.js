// Le client « plateforme » ignore la Row-Level Security : son usage est limité à une liste explicite.
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "../src");
const ALLOWED = [/^lib\/(platformDb|auth|session|login)\.ts$/, /^app\/(plateforme|abonnement)\//, /^app\/api\/(paiements\/webhook|sante)\//,
  /^app\/mot-de-passe\/actions\.ts$/, /^app\/\(app\)\/(etablissement\/page\.tsx|utilisateurs\/actions\.ts)$/];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const bad = walk(root).filter((f) => /from "(@\/lib|\.)\/platformDb"/.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(root, f).replace(/\\/g, "/")).filter((f) => !ALLOWED.some((r) => r.test(f)));
if (bad.length) { console.error("FAIL platformDb utilisé hors liste : " + bad.join(", ")); process.exit(1); }
console.log("Tous les tests passent (1 vérifications)");
