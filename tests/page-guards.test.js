// Une page qui autorise une ressource lisible par PARENT ou STUDENT doit restreindre ces rôles :
// soit en les écartant explicitement, soit par une portée par ligne (enrollmentScope, canSeeStudent...).
// Cause d'un incident réel : /notes et /finances/caisse affichaient les données de toute l'école aux parents.
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const perms = fs.readFileSync(path.join(root, "src/lib/permissions.ts"), "utf8");
const readable = [...perms.matchAll(/^\s{2}(\w+):\s*\{(.*)\},?\s*$/gm)]
  .filter((m) => /(PARENT|STUDENT): (R|\[[^\]]*"read")/.test(m[2])).map((m) => m[1]);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
// Garde reconnue : rôle écarté ou portée par ligne. (Un simple can(...) qui masque un bouton n'est PAS une garde.)
const GUARD = /PARENT|STUDENT|enrollmentScope|canSeeStudent|studentScope/;
// Pages protégées autrement : leur contrôle est vérifié ci-dessous.
const OTHER = { "src/app/(app)/finances/depenses/page.tsx": /can\(user\.role, "finance", "validate"\)/ };

const fails = [];
let checks = 0;
checks++; if (!readable.length) fails.push("Aucune ressource lisible par PARENT/STUDENT détectée : le test ne lit plus permissions.ts correctement.");
for (const f of walk(path.join(root, "src/app/(app)")).filter((f) => /page\.tsx$/.test(f))) {
  const src = fs.readFileSync(f, "utf8");
  const reads = [...src.matchAll(/authorize\("(\w+)",\s*"read"\)/g)].filter((m) => readable.includes(m[1]));
  if (!reads.length) continue;
  const rel = path.relative(root, f).replace(/\\/g, "/");
  checks++;
  if (OTHER[rel]) { if (!OTHER[rel].test(src)) fails.push(rel + " : sa garde (action validate) a disparu."); continue; }
  if (!GUARD.test(src)) fails.push(path.relative(root, f).replace(/\\/g, "/") + " : lisible par PARENT/STUDENT (" + reads.map((m) => m[1]).join(", ") + ") sans garde de rôle ni portée par ligne.");
}
// Les deux pages corrigées doivent garder leur garde explicite.
for (const [file, label] of [["src/app/(app)/notes/page.tsx", "notes"], ["src/app/(app)/finances/caisse/page.tsx", "caisse"]]) {
  checks++;
  if (!/user\.role === "PARENT"/.test(fs.readFileSync(path.join(root, file), "utf8"))) fails.push(label + " : la garde PARENT a disparu.");
}

if (fails.length) { fails.forEach((x) => console.error("FAIL " + x)); process.exit(1); }
console.log(`Tous les tests passent (${checks} vérifications)`);
