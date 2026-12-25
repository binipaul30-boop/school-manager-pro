// Validation PURE d'un import : aucune base de données ici, le contexte (classes, doublons existants) est fourni par l'appelant.
import { norm, type ImportType } from "./columns";
import { ageYears, cleanText, isBlank, parseContract, parseDate, parsePhone, parseSex, parseWorkStatus } from "./values";

export type RawRow = { line: number; cells: unknown[] };
export type Issue = { line: number; field?: string; level: "error" | "warning" | "duplicate"; message: string };
export type ClassInfo = { id: string; name: string; capacity: number; used: number };
export type Ctx = { today: Date; classrooms: ClassInfo[]; studentKeys: Set<string>; matricules: Set<string>; personKeys: Set<string> };
export type StudentRow = { line: number; lastName: string; firstName: string; sex: "M" | "F"; birthDate: string | null; birthPlace: string | null; nationality: string; address: string | null; phone: string | null; previousSchool: string | null; lastClass: string | null; classroomId: string; matricule: string | null; guardianName: string; guardianPhone: string; guardianRelation: string | null };
export type PersonRow = { line: number; lastName: string; firstName: string; sex: "M" | "F"; phone: string | null; email: string | null; address: string | null; qualification: string | null; function: string | null; contract: string; status: string; hiredOn: string | null };
export type Stats = { read: number; valid: number; errors: number; duplicates: number; warnings: number };

export const studentKey = (ln: string, fn: string, birth: string | null) => `${norm(ln)}|${norm(fn)}|${birth ?? ""}`;
export const personKey = (ln: string, fn: string, sex: string, email: string | null) => (email ? "e:" + email.toLowerCase() : `n:${norm(ln)}|${norm(fn)}|${sex}`);
export const classKey = (s: string) => norm(s).replace(/ /g, "");
const MATRICULE = /^[A-Za-z0-9-]{3,20}$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRows(type: ImportType, rows: RawRow[], index: Record<string, number>, ctx: Ctx) {
  const issues: Issue[] = [], valid: (StudentRow | PersonRow)[] = [];
  const seen = new Map<string, number>(), mats = new Set<string>(), cls = new Map(ctx.classrooms.map((c) => [classKey(c.name), { ...c }]));
  const st: Stats = { read: 0, valid: 0, errors: 0, duplicates: 0, warnings: 0 };
  for (const r of rows) {
    if (r.cells.every(isBlank)) continue;
    st.read++;
    const cell = (f: string) => (f in index ? r.cells[index[f]] : undefined);
    const errs: Issue[] = [], warns: Issue[] = [];
    const E = (field: string, message: string) => errs.push({ line: r.line, field, level: "error", message });
    const W = (field: string, message: string) => warns.push({ line: r.line, field, level: "warning", message });
    const text = (f: string, label: string, max: number, required = false) => { const v = cleanText(cell(f), 400); if (!v) { if (required) E(f, `${label} obligatoire`); return null; } if (v.length > max) { E(f, `${label} trop long (${max} caractères maximum)`); return null; } return v; };
    const phone = (f: string, label: string, required = false) => { const p = parsePhone(cell(f)); if (!p.ok) { E(f, `${label} : ${p.error}`); return null; } if (p.warning) W(f, `${label} : ${p.warning}`); if (!p.value && required) E(f, `${label} obligatoire`); return p.value; };
    const lastName = text("lastName", "Nom", 80, true), firstName = text("firstName", "Prénoms", 120, true);
    const sexRaw = cell("sex"), sex = parseSex(sexRaw);
    if (!sex) E("sex", isBlank(sexRaw) ? "Sexe obligatoire" : `Sexe non reconnu : « ${cleanText(sexRaw, 20)} » (M ou F attendu)`);
    let row: StudentRow | PersonRow | null = null, key = "", dupMsg = "";

    if (type === "students") {
      const bd = parseDate(cell("birthDate")); let birth: string | null = null;
      if (!bd.ok) E("birthDate", `Date de naissance : ${bd.error}`);
      else if (bd.iso) { const a = ageYears(bd.iso, ctx.today); if (a < 4 || a > 30) E("birthDate", `Date de naissance invraisemblable (${bd.iso.split("-").reverse().join("/")} : âge hors de 4 à 30 ans)`); else birth = bd.iso; }
      const mat = text("matricule", "Matricule", 20);
      if (mat) { if (!MATRICULE.test(mat)) E("matricule", "Matricule invalide (3 à 20 lettres, chiffres ou tirets)"); else if (ctx.matricules.has(mat.toUpperCase()) || mats.has(mat.toUpperCase())) E("matricule", `Matricule « ${mat} » déjà utilisé`); }
      const cRaw = cleanText(cell("classroom"), 60), c = cRaw ? cls.get(classKey(cRaw)) : undefined;
      if (!cRaw) E("classroom", "Classe obligatoire");
      else if (!c) E("classroom", `Classe « ${cRaw} » inconnue. Classes de l'année : ${ctx.classrooms.slice(0, 6).map((x) => x.name).join(", ")}${ctx.classrooms.length > 6 ? "…" : ""}`);
      const gName = text("guardianName", "Parent ou tuteur", 120, true), gPhone = phone("guardianPhone", "Téléphone du parent", true);
      const out = { birthPlace: text("birthPlace", "Lieu de naissance", 120), nationality: text("nationality", "Nationalité", 60) ?? "Ivoirienne", address: text("address", "Adresse", 200), phone: phone("phone", "Téléphone de l'élève"), previousSchool: text("previousSchool", "Établissement d'origine", 120), lastClass: text("lastClass", "Dernière classe", 60), guardianRelation: text("guardianRelation", "Lien", 40) };
      if (!errs.length && lastName && firstName && sex && c && gName && gPhone) {
        key = studentKey(lastName, firstName, birth);
        if (ctx.studentKeys.has(key)) dupMsg = birth ? "Déjà inscrit dans l'établissement (même nom, prénoms et date de naissance)" : "Un élève de même nom et prénoms existe déjà (date de naissance absente : vérifiez s'il s'agit de la même personne)";
        else if (seen.has(key)) dupMsg = `Doublon de la ligne ${seen.get(key)} du fichier`;
        else if (c.used >= c.capacity) E("classroom", `Classe ${c.name} complète (${c.capacity} places)`);
        else row = { line: r.line, lastName: lastName.toUpperCase(), firstName, sex, birthDate: birth, matricule: mat, classroomId: c.id, guardianName: gName, guardianPhone: gPhone, ...out };
      }
      if (row && !dupMsg && !errs.length) { c!.used++; if (mat) mats.add(mat.toUpperCase()); }
    } else {
      const email = (() => { const v = cleanText(cell("email"), 120).toLowerCase(); if (!v) return null; if (!EMAIL.test(v)) { E("email", "Adresse e-mail invalide"); return null; } return v; })();
      const ph = phone("phone", "Téléphone");
      const fn = type === "staff" ? text("function", "Fonction", 80, true) : null;
      const contractRaw = cell("contract"), contract = isBlank(contractRaw) ? "CDI" : parseContract(contractRaw);
      if (!contract) E("contract", `Contrat non reconnu : « ${cleanText(contractRaw, 20)} » (CDI, CDD, vacataire ou stage)`);
      const statusRaw = cell("status"), status = isBlank(statusRaw) ? "ACTIVE" : parseWorkStatus(statusRaw);
      if (!status) E("status", `Statut non reconnu : « ${cleanText(statusRaw, 20)} » (actif, en congé, suspendu ou parti)`);
      const hd = parseDate(cell("hiredOn")); let hired: string | null = null;
      if (!hd.ok) E("hiredOn", `Date d'embauche : ${hd.error}`);
      else if (hd.iso) { if (hd.iso > ctx.today.toISOString().slice(0, 10) || hd.iso < "1950-01-01") E("hiredOn", "Date d'embauche invraisemblable"); else hired = hd.iso; }
      if (!errs.length && lastName && firstName && sex && contract && status) {
        key = personKey(lastName, firstName, sex, email);
        if (ctx.personKeys.has(key)) dupMsg = email ? "Une personne avec cette adresse e-mail existe déjà" : "Une personne de même nom, prénoms et sexe existe déjà";
        else if (seen.has(key)) dupMsg = `Doublon de la ligne ${seen.get(key)} du fichier`;
        else row = { line: r.line, lastName: lastName.toUpperCase(), firstName, sex, phone: ph, email, address: type === "teachers" ? text("address", "Adresse", 200) : null, qualification: type === "teachers" ? text("qualification", "Qualification", 120) : null, function: fn, contract, status, hiredOn: hired };
      }
    }
    if (errs.length) { st.errors++; issues.push(...errs); }
    else if (dupMsg) { st.duplicates++; issues.push({ line: r.line, level: "duplicate", message: dupMsg }); }
    else if (row) { valid.push(row); seen.set(key, r.line); st.valid++; if (warns.length) { st.warnings++; issues.push(...warns); } }
  }
  return { valid, issues, stats: st };
}

/**
 * Contrôle de dernière minute, juste avant l'écriture : entre l'aperçu et la validation, d'autres personnes ont pu inscrire les mêmes élèves
 * ou remplir une classe. Les lignes devenues impossibles sont ignorées et comptées, jamais écrites.
 */
export function recheck<T extends StudentRow | PersonRow>(type: ImportType, rows: T[], ctx: Ctx) {
  const ok: T[] = [], skipped: { line: number; reason: string }[] = [], seen = new Set<string>(), mats = new Set<string>(), cls = new Map(ctx.classrooms.map((c) => [c.id, { ...c }]));
  for (const r of rows) {
    if (type === "students") {
      const s = r as unknown as StudentRow, key = studentKey(s.lastName, s.firstName, s.birthDate), c = cls.get(s.classroomId), mat = s.matricule?.toUpperCase();
      if (ctx.studentKeys.has(key) || seen.has(key)) { skipped.push({ line: r.line, reason: "Élève déjà inscrit entre-temps" }); continue; }
      if (!c) { skipped.push({ line: r.line, reason: "Classe introuvable" }); continue; }
      if (c.used >= c.capacity) { skipped.push({ line: r.line, reason: `Classe ${c.name} devenue complète` }); continue; }
      if (mat && (ctx.matricules.has(mat) || mats.has(mat))) { skipped.push({ line: r.line, reason: "Matricule pris entre-temps" }); continue; }
      c.used++; seen.add(key); if (mat) mats.add(mat);
    } else {
      const p = r as unknown as PersonRow, key = personKey(p.lastName, p.firstName, p.sex, p.email);
      if (ctx.personKeys.has(key) || seen.has(key)) { skipped.push({ line: r.line, reason: "Personne déjà enregistrée entre-temps" }); continue; }
      seen.add(key);
    }
    ok.push(r);
  }
  return { ok, skipped };
}
