#!/usr/bin/env node
// Vérifie prisma/schema.prisma SANS Prisma : syntaxe, relations, puis cohérence avec tout le code de src/.
// Usage : node scripts/check-schema.js [schema.prisma] [--no-code]      (« npm run check:schema »)
const fs = require("fs"), path = require("path");
const SCALARS = new Set(["String", "Int", "Float", "Boolean", "DateTime", "Decimal", "Json", "BigInt", "Bytes"]);

/* ------------------------------ 1. lecture ------------------------------ */
function parse(text) {
  const issues = [], blocks = [], lines = text.split(/\r?\n/);
  let cur = null;
  lines.forEach((raw, i) => {
    const ln = i + 1, line = raw.replace(/\/\/.*$/, "").trim();
    if (!cur) {
      if (!line) return;
      const m = line.match(/^(model|enum|generator|datasource|type)\s+(\w+)\s*\{(.*)$/);
      if (!m) { issues.push({ ln, msg: `Ligne inattendue hors d'un bloc : « ${raw.trim().slice(0, 60)} »` }); return; }
      cur = { kind: m[1], name: m[2], ln, body: [], inline: false };
      const rest = m[3].trim();
      if (rest.endsWith("}")) { cur.inline = true; const inner = rest.slice(0, -1).trim(); issues.push({ ln, msg: `${m[1]} ${m[2]} : bloc écrit sur UNE ligne (Prisma exige une valeur ou un champ par ligne, accolade fermante seule sur sa ligne)` }); if (inner) cur.body.push({ ln, text: inner, inlineParts: true }); blocks.push(cur); cur = null; return; }
      if (rest) { issues.push({ ln, msg: `${m[1]} ${m[2]} : du contenu suit l'accolade ouvrante « { ${rest} »` }); cur.body.push({ ln, text: rest }); }
      return;
    }
    if (line === "}") { blocks.push(cur); cur = null; return; }
    if (line.endsWith("}") && !line.includes("{") && !line.includes("(")) { issues.push({ ln, msg: `${cur.kind} ${cur.name} : l'accolade fermante est sur la même ligne que « ${line.slice(0, -1).trim()} »` }); cur.body.push({ ln, text: line.slice(0, -1).trim() }); blocks.push(cur); cur = null; return; }
    if (line) cur.body.push({ ln, text: line });
  });
  if (cur) issues.push({ ln: cur.ln, msg: `Bloc ${cur.name} jamais fermé` });
  const enums = {}, models = {};
  for (const b of blocks) {
    if (b.kind === "enum") {
      const vals = [];
      for (const e of b.body) { if (e.inlineParts || (b.inline)) { for (const v of e.text.split(/\s+/).filter(Boolean)) vals.push(v); } else { const t = e.text.split(/\s+/); if (t.length > 1 && !t[1].startsWith("@")) issues.push({ ln: e.ln, msg: `enum ${b.name} : plusieurs valeurs sur la même ligne : « ${e.text} »` }); vals.push(t[0]); } }
      if (new Set(vals).size !== vals.length) issues.push({ ln: b.ln, msg: `enum ${b.name} : valeur en double` });
      enums[b.name] = vals;
    } else if (b.kind === "datasource" || b.kind === "generator") {
      if (b.body.some((e) => e.text.includes(";"))) issues.push({ ln: b.ln, msg: `${b.kind} ${b.name} : le « ; » n'existe pas en Prisma (une propriété par ligne)` });
      b.cfg = Object.fromEntries(b.body.flatMap((e) => e.text.split(";")).map((s) => s.match(/^\s*(\w+)\s*=\s*(.+?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
    } else if (b.kind === "model") {
      const fields = {}, attrs = [];
      for (const e of b.body) {
        if (e.text.startsWith("@@")) { attrs.push({ ln: e.ln, text: e.text }); continue; }
        const m = e.text.match(/^(\w+)\s+(\w+)(\[\]|\?)?\s*(.*)$/);
        if (!m) { issues.push({ ln: e.ln, msg: `model ${b.name} : ligne illisible « ${e.text.slice(0, 60)} »` }); continue; }
        const [, name, type, mod, rest] = m;
        if (fields[name]) issues.push({ ln: e.ln, msg: `model ${b.name} : champ « ${name} » défini deux fois` });
        const rel = rest.match(/@relation\(([^)]*)\)/), list = (s) => (s || "").replace(/[\[\]\s]/g, "").split(",").filter(Boolean);
        fields[name] = { name, type, optional: mod === "?", list: mod === "[]", attrs: rest, ln: e.ln, id: /@id\b/.test(rest), unique: /@unique\b/.test(rest), hasDefault: /@default\(/.test(rest) || /@updatedAt/.test(rest),
          rel: rel ? { fields: list((rel[1].match(/fields:\s*(\[[^\]]*\])/) || [])[1]), refs: list((rel[1].match(/references:\s*(\[[^\]]*\])/) || [])[1]), name: (rel[1].match(/(?:name:\s*)?"([^"]+)"/) || [])[1] } : null };
      }
      models[b.name] = { name: b.name, ln: b.ln, fields, attrs };
    }
  }
  const names = [...blocks.filter((b) => ["model", "enum"].includes(b.kind)).map((b) => b.name)];
  for (const n of new Set(names.filter((x, i) => names.indexOf(x) !== i))) issues.push({ ln: 0, msg: `Nom « ${n} » défini deux fois` });
  return { issues, enums, models, blocks };
}

/* ------------------------------ 2. intégrité ------------------------------ */
function lint({ enums, models, blocks }) {
  const out = [], E = (ln, msg) => out.push({ ln, msg });
  const ds = blocks.find((b) => b.kind === "datasource"), gen = blocks.find((b) => b.kind === "generator");
  if (!ds) E(0, "datasource manquant"); else { if (!/postgresql/.test(ds.cfg?.provider ?? "")) E(ds.ln, "datasource : provider « postgresql » attendu"); if (!/env\("DATABASE_URL"\)/.test(ds.cfg?.url ?? "")) E(ds.ln, "datasource : url = env(\"DATABASE_URL\") attendu"); }
  if (!gen) E(0, "generator manquant");
  const isModel = (t) => t in models, isEnum = (t) => t in enums;
  for (const m of Object.values(models)) {
    if (!Object.values(m.fields).some((f) => f.id) && !m.attrs.some((a) => /@@id/.test(a.text))) E(m.ln, `model ${m.name} : aucun identifiant (@id)`);
    for (const f of Object.values(m.fields)) {
      if (!SCALARS.has(f.type) && !isModel(f.type) && !isEnum(f.type)) { E(f.ln, `${m.name}.${f.name} : type inconnu « ${f.type} »`); continue; }
      const dflt = f.attrs.match(/@default\(\s*([A-Z_]+)\s*\)/); if (dflt && isEnum(f.type) && !enums[f.type].includes(dflt[1])) E(f.ln, `${m.name}.${f.name} : valeur par défaut « ${dflt[1]} » absente de l'enum ${f.type}`);
      if (!isModel(f.type)) { if (f.rel) E(f.ln, `${m.name}.${f.name} : @relation sur un champ qui n'est pas une relation`); continue; }
      const T = models[f.type], back = Object.values(T.fields).filter((x) => x.type === m.name && x !== f);
      const cand = back.filter((x) => (!f.rel?.name && !x.rel?.name) || f.rel?.name === x.rel?.name);
      if (!cand.length) E(f.ln, `${m.name}.${f.name} → ${f.type} : pas de champ opposé dans ${f.type} (relation à double sens obligatoire)`);
      else if (cand.length > 1 && !f.rel?.name) E(f.ln, `${m.name}.${f.name} : plusieurs relations avec ${f.type} : nommez-les (@relation("nom"))`);
      if (f.rel && f.rel.fields.length) {
        if (f.rel.fields.length !== f.rel.refs.length) E(f.ln, `${m.name}.${f.name} : fields et references de longueurs différentes`);
        f.rel.fields.forEach((fk, i) => {
          const a = m.fields[fk], b = T.fields[f.rel.refs[i]];
          if (!a) return E(f.ln, `${m.name}.${f.name} : le champ FK « ${fk} » n'existe pas`);
          if (!b) return E(f.ln, `${m.name}.${f.name} : le champ référencé « ${f.type}.${f.rel.refs[i]} » n'existe pas`);
          if (a.type !== b.type) E(f.ln, `${m.name}.${fk} (${a.type}) et ${f.type}.${b.name} (${b.type}) n'ont pas le même type`);
          if (a.optional !== f.optional) E(f.ln, `${m.name}.${f.name} : relation ${f.optional ? "optionnelle" : "obligatoire"} mais clé « ${fk} » ${a.optional ? "optionnelle" : "obligatoire"}`);
          if (!b.id && !b.unique) E(f.ln, `${m.name}.${f.name} : « ${f.type}.${b.name} » doit être unique`);
        });
        if (!f.list && f.rel.fields.length === 1 && cand[0] && !cand[0].list) { const fk = m.fields[f.rel.fields[0]]; if (fk && !fk.unique && !m.attrs.some((a) => new RegExp(`@@unique\\(\\[\\s*${fk.name}\\s*\\]`).test(a.text))) E(f.ln, `${m.name}.${f.name} : relation 1-1 : « ${fk.name} » doit être @unique`); }
      } else if (!f.list && !f.optional && cand[0] && !cand[0].rel?.fields.length) E(f.ln, `${m.name}.${f.name} : relation sans clé (fields/references) des deux côtés`);
      if (f.list && f.optional) E(f.ln, `${m.name}.${f.name} : une liste ne peut pas être optionnelle`);
    }
    for (const a of m.attrs) {
      const mm = a.text.match(/^@@(unique|index|id)\(\s*\[([^\]]*)\]/); if (!mm) { if (!/^@@(map|schema)/.test(a.text)) E(a.ln, `${m.name} : attribut illisible « ${a.text} »`); continue; }
      for (const n of mm[2].split(",").map((s) => s.trim().replace(/\(.*$/, "")).filter(Boolean)) if (!m.fields[n] || isModel(m.fields[n].type)) E(a.ln, `${m.name} ${a.text.slice(0, 40)} : « ${n} » n'est pas un champ simple du modèle`);
    }
  }
  return out;
}

/* ------------------------------ 3. cohérence avec le code ------------------------------ */
function checkCode(schema, srcDir) {
  const ts = require("typescript"), { enums, models } = schema, out = [], lc = (s) => s[0].toLowerCase() + s.slice(1);
  const byLc = Object.fromEntries(Object.keys(models).map((n) => [lc(n), n]));
  const files = []; (function w(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (f === "node_modules") continue; fs.statSync(p).isDirectory() ? w(p) : /\.(ts|tsx)$/.test(f) && files.push(p); } })(srcDir);
  const OPS = new Set(["equals", "in", "notIn", "lt", "lte", "gt", "gte", "contains", "startsWith", "endsWith", "not", "mode", "has", "hasSome", "hasEvery", "isEmpty", "search"]);
  const REL = new Set(["some", "every", "none", "is", "isNot"]), LOGIC = new Set(["AND", "OR", "NOT"]);
  let calls = 0;
  for (const file of files) {
    const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const rep = (node, msg) => out.push({ file: path.relative(path.dirname(srcDir), file), ln: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, msg });
    const consts = new Map();   // « const x = { ... } » du fichier : les filtres construits avant l'appel Prisma sont vérifiés aussi
    (function scan(n) { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) consts.set(n.name.text, n.initializer); ts.forEachChild(n, scan); })(sf);
    const keyName = (p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null;
    const strs = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? [n.text] : ts.isArrayLiteralExpression(n) ? n.elements.flatMap(strs) : ts.isAsExpression(n) ? strs(n.expression) : [];
    const objOf = (n, d = 0) => (d > 5 ? null : ts.isParenthesizedExpression(n) ? objOf(n.expression, d + 1) : ts.isAsExpression(n) ? objOf(n.expression, d + 1) : ts.isObjectLiteralExpression(n) ? n : ts.isIdentifier(n) && consts.has(n.text) ? objOf(consts.get(n.text), d + 1) : null);
    const resolveAll = (n, d = 0) => (d > 5 ? [] : ts.isParenthesizedExpression(n) || ts.isAsExpression(n) ? resolveAll(n.expression, d + 1) : ts.isObjectLiteralExpression(n) ? [n] : ts.isIdentifier(n) && consts.has(n.text) ? resolveAll(consts.get(n.text), d + 1) : ts.isConditionalExpression(n) ? [...resolveAll(n.whenTrue, d + 1), ...resolveAll(n.whenFalse, d + 1)] : []);
    const flat = (o, d = 0) => o.properties.flatMap((p) => { if (ts.isSpreadAssignment(p) && d < 5) { const rs = resolveAll(p.expression); if (rs.length) return rs.flatMap((r) => flat(r, d + 1)); } return [p]; });
    const fieldCheck = (node, M, key, valNode, mode) => {
      const f = models[M].fields[key]; if (!f) return rep(node, `${M} : champ « ${key} » inexistant`), null;
      if (enums[f.type]) { for (const v of strs(valNode)) if (/^[A-Z][A-Z_]+$/.test(v) && !enums[f.type].includes(v)) rep(valNode, `${M}.${key} : « ${v} » n'est pas une valeur de l'enum ${f.type}`); const o = objOf(valNode); if (o) for (const p of flat(o)) { const k = keyName(p); if (k && ["equals", "in", "notIn", "not"].includes(k)) for (const v of strs(p.initializer ?? p.name)) if (!enums[f.type].includes(v)) rep(p, `${M}.${key} : « ${v} » n'est pas une valeur de l'enum ${f.type}`); } }
      return f;
    };
    const where = (M, n, uniq) => {
      const o = objOf(n); if (!o) return;
      for (const p of flat(o)) {
        if (ts.isSpreadAssignment(p)) continue;
        const k = keyName(p); if (!k) continue; const v = p.initializer ?? p.name;
        if (LOGIC.has(k)) { const arr = ts.isArrayLiteralExpression(v) ? v.elements : [v]; arr.forEach((e) => where(M, e, uniq)); continue; }
        const fm = models[M].fields[k];
        if (!fm) { const parts = k.split("_"); if (uniq && parts.length > 1 && parts.every((x) => models[M].fields[x])) { where(M, v, false); continue; } rep(p, `${M} : champ « ${k} » inexistant dans un filtre`); continue; }
        if (models[fm.type]) { const oo = objOf(v); if (!oo) continue; let rel = oo; const sub = flat(oo).find((q) => REL.has(keyName(q) ?? "")); if (sub) rel = objOf(sub.initializer); if (rel) where(fm.type, rel, false); }
        else fieldCheck(p, M, k, v);
      }
    };
    const shape = (M, n, kind) => {   // include | select
      const o = objOf(n); if (!o) return;
      for (const p of flat(o)) {
        if (ts.isSpreadAssignment(p)) continue; const k = keyName(p); if (!k) continue; const v = p.initializer ?? p.name;
        if (k === "_count") continue;
        const f = models[M].fields[k]; if (!f) { rep(p, `${M} : « ${k} » inexistant dans ${kind}`); continue; }
        const oo = objOf(v); if (oo && models[f.type]) for (const q of flat(oo)) { const kk = keyName(q); if (kk === "include" || kk === "select") shape(f.type, q.initializer, kk); else if (kk === "where") where(f.type, q.initializer, false); else if (kk === "orderBy") order(f.type, q.initializer); }
      }
    };
    const order = (M, n) => { const arr = ts.isArrayLiteralExpression(n) ? n.elements : [n]; for (const e of arr) { const o = objOf(e); if (!o) continue; for (const p of flat(o)) { const k = keyName(p); if (!k || k === "_count") continue; const f = models[M].fields[k]; if (!f) { rep(p, `${M} : « ${k} » inexistant dans orderBy`); continue; } if (models[f.type]) order(f.type, p.initializer); } } };
    const required = (M) => Object.values(models[M].fields).filter((f) => !f.optional && !f.list && !f.hasDefault && !models[f.type]);
    const dataCheck = (M, n, create, parent) => {
      const o = objOf(n); if (!o) return; const present = new Set(), spread = flat(o).some(ts.isSpreadAssignment);
      if (parent) for (const f of Object.values(models[M].fields)) if (f.type === parent) for (const fk of f.rel?.fields ?? []) present.add(fk);   // création imbriquée : la clé vers le parent est implicite
      for (const p of flat(o)) {
        if (ts.isSpreadAssignment(p)) continue; const k = keyName(p); if (!k) continue; const f = models[M].fields[k]; if (!f) { rep(p, `${M} : champ « ${k} » inexistant dans data`); continue; }
        present.add(k); if (models[f.type]) for (const fk of f.rel?.fields ?? []) present.add(fk);
        if (!models[f.type]) { fieldCheck(p, M, k, p.initializer ?? p.name); const oo = objOf(p.initializer ?? p.name); if (oo && f.type !== "Json" && !f.attrs.includes("Decimal")) for (const q of flat(oo)) { const kk = keyName(q); if (kk && !["set", "increment", "decrement", "multiply", "divide"].includes(kk)) rep(q, `${M}.${k} : opérateur « ${kk} » inattendu`); } }
        else { const oo = objOf(p.initializer ?? p.name); if (oo) for (const q of flat(oo)) { const kk = keyName(q); if (kk === "create" || kk === "connectOrCreate") { const inner = objOf(q.initializer); if (inner && kk === "create") dataCheck(f.type, q.initializer, true, M); } } }
      }
      if (create && !spread) for (const f of required(M)) if (!present.has(f.name)) rep(n, `${M} : création sans le champ obligatoire « ${f.name} »`);
    };
    const visit = (n) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isPropertyAccessExpression(n.expression.expression)) {
        const obj = n.expression.expression.expression, model = n.expression.expression.name.text, method = n.expression.name.text;
        if (ts.isIdentifier(obj) && ["db", "tx"].includes(obj.text) && !["$transaction"].includes(model)) {
          const M = byLc[model]; calls++;
          if (!M) rep(n, `db.${model} : ce modèle n'existe pas dans le schéma`);
          else { const arg = n.arguments[0] && objOf(n.arguments[0]);
            if (arg) for (const p of flat(arg)) { if (ts.isSpreadAssignment(p)) continue; const k = keyName(p); if (!k) continue; const v = p.initializer ?? p.name;
              if (k === "where") where(M, v, /^(findUnique|findUniqueOrThrow|update|delete|upsert)$/.test(method));
              else if (k === "include" || k === "select") shape(M, v, k);
              else if (k === "orderBy") order(M, v);
              else if (k === "data") { if (/^createMany$/.test(method)) { const arr = ts.isArrayLiteralExpression(v) ? v.elements : []; arr.forEach((e) => dataCheck(M, e, true)); } else dataCheck(M, v, method === "create"); }
              else if (k === "create") dataCheck(M, v, true); else if (k === "update") dataCheck(M, v, false);
              else if (k === "by") { for (const s of strs(v)) { if (!models[M].fields[s]) rep(p, `${M} : groupBy « ${s} » inexistant`); } }
              else if (["_sum", "_count", "_avg", "_min", "_max"].includes(k)) { const oo = objOf(v); if (oo) for (const q of flat(oo)) { const kk = keyName(q); if (kk && kk !== "_all" && !models[M].fields[kk]) rep(q, `${M} : « ${kk} » inexistant dans ${k}`); } }
              else if (!["take", "skip", "distinct", "cursor", "skipDuplicates", "_all"].includes(k)) rep(p, `${M}.${method} : option « ${k} » inconnue`); } }
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return { issues: out, files: files.length, calls };
}

/* ------------------------------ exécution ------------------------------ */
if (require.main === module) {
  const arg = process.argv.slice(2), schemaPath = arg.find((a) => !a.startsWith("--")) ?? path.join(__dirname, "../prisma/schema.prisma");
  const text = fs.readFileSync(schemaPath, "utf8"), P = parse(text);
  const lintIssues = lint(P), all = [...P.issues.map((i) => ({ ...i, k: "syntaxe" })), ...lintIssues.map((i) => ({ ...i, k: "relations" }))];
  console.log(`Schéma : ${Object.keys(P.models).length} modèles, ${Object.keys(P.enums).length} énumérations`);
  for (const i of all) console.log(`  [${i.k}] ligne ${i.ln} : ${i.msg}`);
  let codeIssues = [];
  if (!arg.includes("--no-code")) { const r = checkCode(P, path.join(__dirname, "../src")); codeIssues = r.issues; console.log(`Code : ${r.files} fichiers, ${r.calls} appels Prisma vérifiés`); for (const i of codeIssues) console.log(`  [code] ${i.file}:${i.ln} : ${i.msg}`); }
  const n = all.length + codeIssues.length; console.log(n ? `\n${n} PROBLÈME(S)` : "\nAucun problème détecté."); process.exit(n ? 1 : 0);
}
module.exports = { parse, lint, checkCode };
