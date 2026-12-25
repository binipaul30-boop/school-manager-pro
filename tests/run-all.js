// Lance toutes les suites : node tests/run-all.js   (nécessite « npm install » pour typescript et zod)
const { spawnSync } = require("node:child_process"), path = require("node:path");
const suites = ["import-logic", "import-flow", "finance", "discipline", "timetable", "timetable-flow", "platform-usage", "migrations", "page-guards"];
let failed = 0;
for (const s of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, s + ".test.js")], { encoding: "utf8" }), out = (r.stdout || "") + (r.stderr || "");
  const ok = r.status === 0 && /Tous les tests passent/.test(out);
  console.log((ok ? "OK    " : "ÉCHEC ") + s + " — " + (out.trim().split("\n").pop() || ""));
  if (!ok) { failed++; console.log(out); }
}
process.exit(failed ? 1 : 0);
