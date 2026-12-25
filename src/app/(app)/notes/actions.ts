"use server";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { parseScore } from "@/lib/grades";
import { assertEditable, loadRules } from "@/lib/gradesAccess";
import { classReport } from "@/lib/reportCard";
import { z } from "zod";

const evalSchema = z.object({
  classSubjectId: z.string().min(1), termId: z.string().min(1),
  kind: z.enum(["INTERRO", "DEVOIR", "COMPOSITION", "PRATIQUE", "EXPOSE", "EXAMEN_BLANC"], { message: "Type d'évaluation invalide" }),
  title: z.string().trim().min(1, "L'intitulé est obligatoire").max(80),
  date: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.date().optional()),
  coef: z.coerce.number({ message: "Coefficient invalide" }).positive("Le coefficient doit être positif").max(20),
  max: z.coerce.number({ message: "Barème invalide" }).int("Barème entier").min(1, "Barème minimal : 1").max(100),
});
const back = (cs: string, term: string) => `/notes?cs=${cs}&term=${term}`;

export async function createEvaluation(fd: FormData) {
  const u = await authorize("grades", "create");
  const cs = String(fd.get("classSubjectId")), term = String(fd.get("termId"));
  await run(back(cs, term), async () => {
    const v = parse(evalSchema, fd);
    await assertEditable(u, v.classSubjectId, v.termId);
    if (await db.evaluation.findUnique({ where: { classSubjectId_termId_title: { classSubjectId: v.classSubjectId, termId: v.termId, title: v.title } } })) throw new UserError("Une évaluation porte déjà cet intitulé pour cette matière et ce trimestre.");
    const e = await db.evaluation.create({ data: { classSubjectId: v.classSubjectId, termId: v.termId, kind: v.kind, title: v.title, date: v.date, coef: v.coef, maxScore: v.max } });
    await audit({ userId: u.id, action: "CREATE", entity: "Evaluation", entityId: e.id, after: { title: v.title, coef: v.coef, max: v.max } });
    return back(cs, term);
  });
}

export async function updateEvaluation(fd: FormData) {
  const u = await authorize("grades", "update");
  const id = String(fd.get("id"));
  const e0 = await db.evaluation.findUniqueOrThrow({ where: { id } });
  await run(back(e0.classSubjectId, e0.termId), async () => {
    const v = parse(evalSchema, fd);
    await assertEditable(u, e0.classSubjectId, e0.termId);
    if (e0.validatedAt) throw new UserError("Évaluation validée : demandez son déverrouillage avant de la modifier.");
    if (v.title !== e0.title && await db.evaluation.findUnique({ where: { classSubjectId_termId_title: { classSubjectId: e0.classSubjectId, termId: e0.termId, title: v.title } } })) throw new UserError("Une évaluation porte déjà cet intitulé.");
    const over = await db.grade.count({ where: { evaluationId: id, score: { gt: v.max } } });
    if (over) throw new UserError(`${over} note(s) dépassent ce barème : corrigez-les d'abord.`);
    await db.evaluation.update({ where: { id }, data: { kind: v.kind, title: v.title, date: v.date ?? null, coef: v.coef, maxScore: v.max } });
    await audit({ userId: u.id, action: "UPDATE", entity: "Evaluation", entityId: id, before: { title: e0.title, coef: e0.coef, max: e0.maxScore }, after: { title: v.title, coef: v.coef, max: v.max } });
    return back(e0.classSubjectId, e0.termId);
  });
}

export async function deleteEvaluation(fd: FormData) {
  const u = await authorize("grades", "update");
  const id = String(fd.get("id"));
  const e = await db.evaluation.findUniqueOrThrow({ where: { id } });
  await run(back(e.classSubjectId, e.termId), async () => {
    await assertEditable(u, e.classSubjectId, e.termId);
    if (e.validatedOnce) throw new UserError("Une évaluation déjà validée ne peut pas être supprimée (traçabilité des notes).");
    await db.$transaction([db.grade.deleteMany({ where: { evaluationId: id } }), db.evaluation.delete({ where: { id } })]);
    await audit({ userId: u.id, action: "DELETE", entity: "Evaluation", entityId: id, before: { title: e.title } });
    return back(e.classSubjectId, e.termId);
  });
}

export type CellResult = { ok: true; raw: string } | { ok: false; error: string };
/** Enregistrement automatique d'une cellule (brouillon). Toute modification après une 1re validation est historisée. */
export async function saveGrade(evaluationId: string, enrollmentId: string, raw: string): Promise<CellResult> {
  const u = await authorize("grades", "update");
  try {
    const e = await db.evaluation.findUniqueOrThrow({ where: { id: evaluationId } });
    const cs = await assertEditable(u, e.classSubjectId, e.termId);
    if (e.validatedAt) throw new UserError("Évaluation validée : saisie impossible.");
    const en = await db.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
    if (en.classroomId !== cs.classroomId) throw new UserError("Cet élève n'appartient pas à cette classe.");
    const p = parseScore(raw, e.maxScore);
    if (!p.ok) throw new UserError(p.error);
    const old = await db.grade.findUnique({ where: { evaluationId_enrollmentId: { evaluationId, enrollmentId } } });
    const fmt = (s: { score: unknown; absent: boolean } | null) => (!s ? "" : s.absent ? "A" : s.score === null ? "" : String(Number(s.score)));
    const next = p.absent ? "A" : p.score === null ? "" : String(p.score);
    if (fmt(old) === next) return { ok: true, raw: next };
    if (!p.absent && p.score === null) { if (old) await db.grade.delete({ where: { id: old.id } }); }
    else await db.grade.upsert({ where: { evaluationId_enrollmentId: { evaluationId, enrollmentId } }, create: { evaluationId, enrollmentId, score: p.score, absent: p.absent }, update: { score: p.score, absent: p.absent } });
    if (e.validatedOnce) await db.gradeChange.create({ data: { evaluationId, enrollmentId, oldValue: fmt(old) || null, newValue: next || null, reason: e.unlockReason, userId: u.id } });
    return { ok: true, raw: next };
  } catch (err) { if (err instanceof UserError) return { ok: false, error: err.message }; throw err; }
}

export async function saveAppreciation(classSubjectId: string, termId: string, enrollmentId: string, text: string): Promise<CellResult> {
  const u = await authorize("grades", "update");
  try {
    await assertEditable(u, classSubjectId, termId);
    const t = text.trim();
    if (t.length > 200) throw new UserError("Appréciation limitée à 200 caractères.");
    const key = { enrollmentId_termId_classSubjectId: { enrollmentId, termId, classSubjectId } };
    if (!t) await db.subjectAppreciation.delete({ where: key }).catch(() => {});
    else await db.subjectAppreciation.upsert({ where: key, create: { enrollmentId, termId, classSubjectId, text: t }, update: { text: t } });
    return { ok: true, raw: t };
  } catch (err) { if (err instanceof UserError) return { ok: false, error: err.message }; throw err; }
}

/** « Valider définitivement » : verrouille l'évaluation. Réservé au propriétaire (ou à l'administrateur). */
export async function validateEvaluation(fd: FormData) {
  const u = await authorize("grades", "update");
  const id = String(fd.get("id"));
  const e = await db.evaluation.findUniqueOrThrow({ where: { id } });
  await run(back(e.classSubjectId, e.termId), async () => {
    await assertEditable(u, e.classSubjectId, e.termId);
    if (e.validatedAt) return back(e.classSubjectId, e.termId);
    await db.evaluation.update({ where: { id }, data: { validatedAt: new Date(), validatedOnce: true } });
    await audit({ userId: u.id, action: "VALIDATE", entity: "Evaluation", entityId: id, after: { title: e.title } });
    return back(e.classSubjectId, e.termId);
  });
}

/** Déverrouillage : autorisation de validation requise (chef, censeur, administrateur) et motif obligatoire, conservé. */
export async function unlockEvaluation(fd: FormData) {
  const u = await authorize("grades", "validate");
  const id = String(fd.get("id")), reason = String(fd.get("reason") ?? "").trim();
  const e = await db.evaluation.findUniqueOrThrow({ where: { id }, include: { classSubject: true } });
  await run(back(e.classSubjectId, e.termId), async () => {
    if (reason.length < 5) throw new UserError("Indiquez le motif du déverrouillage (5 caractères minimum).");
    if (await db.gradeLock.findUnique({ where: { classroomId_termId: { classroomId: e.classSubject.classroomId, termId: e.termId } } })) throw new UserError("Déverrouillez d'abord le trimestre de la classe (page Bulletins).");
    await db.evaluation.update({ where: { id }, data: { validatedAt: null, unlockReason: reason } });
    await audit({ userId: u.id, action: "UNLOCK", entity: "Evaluation", entityId: id, after: { reason } });
    return back(e.classSubjectId, e.termId);
  });
}

/** Verrouillage d'un trimestre pour une classe : fige moyennes et rangs, publie les bulletins aux familles. */
export async function lockTerm(fd: FormData) {
  const u = await authorize("grades", "validate");
  const classroomId = String(fd.get("classroomId")), termId = String(fd.get("termId")), to = `/bulletins?classroom=${classroomId}&term=${termId}`;
  await run(to, async () => {
    const open = await db.evaluation.count({ where: { termId, classSubject: { classroomId }, validatedAt: null } });
    if (open) throw new UserError(`${open} évaluation(s) ne sont pas encore validées par leurs enseignants.`);
    const rep = await classReport(classroomId, termId, await loadRules());
    await db.$transaction([
      ...rep.rows.map((r) => db.termReport.upsert({ where: { enrollmentId_termId: { enrollmentId: r.enrollmentId, termId } }, create: { enrollmentId: r.enrollmentId, termId, average: r.general === null ? null : Math.round(r.general * 100) / 100, rank: r.rank }, update: { average: r.general === null ? null : Math.round(r.general * 100) / 100, rank: r.rank } })),
      db.gradeLock.create({ data: { classroomId, termId, lockedById: u.id } }),
    ]);
    await audit({ userId: u.id, action: "LOCK_TERM", entity: "Classroom", entityId: classroomId, after: { termId, students: rep.rows.length } });
    return to;
  });
}

export async function unlockTerm(fd: FormData) {
  const u = await authorize("grades", "validate");
  const classroomId = String(fd.get("classroomId")), termId = String(fd.get("termId")), reason = String(fd.get("reason") ?? "").trim(), to = `/bulletins?classroom=${classroomId}&term=${termId}`;
  await run(to, async () => {
    if (reason.length < 5) throw new UserError("Indiquez le motif du déverrouillage (5 caractères minimum).");
    await db.gradeLock.delete({ where: { classroomId_termId: { classroomId, termId } } });
    await audit({ userId: u.id, action: "UNLOCK_TERM", entity: "Classroom", entityId: classroomId, after: { termId, reason } });
    return to;
  });
}

/** Appréciation du conseil de classe et décision : professeur principal, censeur ou administrateur. */
export async function saveCouncil(fd: FormData) {
  const u = await authorize("reports", "update");
  const enrollmentId = String(fd.get("enrollmentId")), termId = String(fd.get("termId")), tn = String(fd.get("termNumber"));
  await run(`/bulletins/${enrollmentId}?term=${tn}`, async () => {
    const en = await db.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, include: { classroom: true } });
    if (u.role === "TEACHER" && en.classroom.headTeacherId !== u.teacherId) throw new UserError("Seul le professeur principal de la classe renseigne le conseil de classe.");
    const comment = String(fd.get("comment") ?? "").trim().slice(0, 300), distinction = String(fd.get("distinction") ?? "").trim().slice(0, 60);
    const d = String(fd.get("decision") ?? ""), decision = (["PROMOTED", "REPEAT", "EXCLUDED"].includes(d) ? d : null) as "PROMOTED" | "REPEAT" | "EXCLUDED" | null;
    await db.termReport.upsert({ where: { enrollmentId_termId: { enrollmentId, termId } }, create: { enrollmentId, termId, councilComment: comment || null, decision, distinction: distinction || null }, update: { councilComment: comment || null, decision, distinction: distinction || null } });
    await audit({ userId: u.id, action: "COUNCIL", entity: "Enrollment", entityId: enrollmentId, after: { termId, decision, distinction } });
    return `/bulletins/${enrollmentId}?term=${tn}`;
  });
}
