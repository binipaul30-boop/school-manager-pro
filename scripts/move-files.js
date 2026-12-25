// Une seule fois après la migration : déplace storage/{students,exams} dans le dossier du premier établissement.
const fs = require("fs"), path = require("path");
const root = process.env.UPLOAD_DIR || "./storage";
for (const d of ["students", "exams"]) {
  const from = path.join(root, d), to = path.join(root, "school_initial", d);
  if (!fs.existsSync(from)) continue;
  if (fs.existsSync(to)) { console.log(`${to} existe déjà : rien fait.`); continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
  console.log(`${from} -> ${to}`);
}
