"use server";
import { currentSchoolId } from "@/lib/tenant";
import { schoolDir } from "@/lib/storage";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { MAX_FILES, MAX_TOTAL, KIND_TO_EVAL, checkUpload, overlaps, safeName } from "@/lib/exams";
import { canManageExam } from "@/lib/examAccess";
import { docPath } from "@/lib/examFiles";

const emp = (v: unknown) => (v === "" ? undefined : v);
const examSchema = z.object({
  title: z.string().trim().min(1, "L'intitulé est obligatoire").max(80),
  kind: z.enum(["TRIMESTRIEL", "COMPOSITION", "BLANC", "FIN_ANNEE", "SPECIAL"], { message: "Type d'examen invalide" }),
  termId: z.string().min(1, "Choisissez la période"),
  cs: z.string().regex(/^[^:]+:[^:]+$/, "Choisissez la classe et la matière"),
  date: z.coerce.date({ message: "Date invalide" }),
  startTime: z.preprocess(emp, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide (ex. 08:00)").optional()),
  durationMin: z.coerce.number({ message: "Durée invalide" }).int().min(15, "Durée minimale : 15 min").max(480, "Durée maximale : 8 h"),
  maxScore: z.coerce.number({ message: "Barème invalide" }).int().min(1).max(100),
  coef: z.coerce.number({ message: "Coefficient invalide" }).positive("Le coefficient doit être positif").max(20),
  teacherId: z.preprocess(emp, z.string().optional()), roomId: z.preprocess(emp, z.string().optional()),
});
const to = (id: string) => `/examens/${id}`;

async function conflicts(tx: Prisma.TransactionClient, v: { date: Date; startTime?: string; durationMin: number; classroomId: string; roomId?: string }, exceptId?: string) {
  const next = new Date(v.date.getTime() + 864e5);
  const same = await tx.exam.findMany({ where: { id: { not: exceptId }, archivedAt: null, date: { gte: v.date, lt: next }, OR: [{ classroomId: v.classroomId }, ...(v.roomId ? [{ roomId: v.roomId }] : [])] }, include: { classroom: true, subject: true } });
  for (const x of same) if (overlaps(v, x)) throw new UserError(x.classroomId === v.classroomId ? `La classe ${x.classroom.name} a déjà une épreuve à cette heure (${x.subject.name}).` : "Cette salle est déjà occupée à cette heure.");
}

/** Programme l'épreuve ET crée l'évaluation correspondante (saisie des notes après l'examen). */
export async function createExam(fd: FormData) {
  const u = await authorize("exams", "create");
  await run("/examens", async () => {
    const v = parse(examSchema, fd), [classroomId, subjectId] = v.cs.split(":");
    const id = await db.$transaction(async (tx) => {
      const year = await tx.academicYear.findFirst({ where: { current: true } });
      if (!year) throw new UserError("Aucune année scolaire courante.");
      const [term, cs] = await Promise.all([tx.term.findUnique({ where: { id: v.termId } }), tx.classSubject.findUnique({ where: { classroomId_subjectId: { classroomId, subjectId } }, include: { classroom: true } })]);
      if (!term || term.yearId !== year.id) throw new UserError("Période invalide pour l'année en cours.");
      if (!cs || cs.classroom.yearId !== year.id) throw new UserError("Cette matière n'est pas attribuée à cette classe : attribuez-la d'abord sur la fiche de la classe.");
      if (u.role === "TEACHER" && cs.teacherId !== u.teacherId) throw new UserError("Vous ne pouvez programmer que vos propres épreuves.");
      if (await tx.gradeLock.findUnique({ where: { classroomId_termId: { classroomId, termId: term.id } } })) throw new UserError("Les notes de cette classe sont verrouillées pour ce trimestre.");
      await conflicts(tx, { ...v, classroomId });
      if (await tx.evaluation.findUnique({ where: { classSubjectId_termId_title: { classSubjectId: cs.id, termId: term.id, title: v.title } } })) throw new UserError("Une évaluation porte déjà cet intitulé pour cette matière et ce trimestre.");
      const ev = await tx.evaluation.create({ data: { classSubjectId: cs.id, termId: term.id, kind: KIND_TO_EVAL[v.kind], title: v.title, date: v.date, maxScore: v.maxScore, coef: v.coef } });
      const e = await tx.exam.create({ data: { yearId: year.id, termId: term.id, title: v.title, kind: v.kind, classroomId, subjectId, date: v.date, startTime: v.startTime, durationMin: v.durationMin, maxScore: v.maxScore, coef: v.coef, teacherId: v.teacherId ?? cs.teacherId, roomId: v.roomId, evaluationId: ev.id, createdById: u.id } });
      return e.id;
    });
    await audit({ userId: u.id, action: "CREATE", entity: "Exam", entityId: id, after: { title: v.title, date: v.date.toISOString().slice(0, 10) } });
    return to(id);
  });
}

export async function updateExam(fd: FormData) {
  const u = await authorize("exams", "update");
  const id = String(fd.get("id"));
  await run(to(id), async () => {
    const e = await db.exam.findUniqueOrThrow({ where: { id }, include: { evaluation: true } });
    if (!(await canManageExam(u, e))) throw new UserError("Vous ne pouvez modifier que vos propres épreuves.");
    if (e.archivedAt) throw new UserError("Épreuve archivée : restaurez-la d'abord.");
    const v = parse(examSchema.omit({ cs: true, termId: true, kind: true }), fd);
    await db.$transaction(async (tx) => {
      await conflicts(tx, { ...v, classroomId: e.classroomId }, id);
      const ev = e.evaluation;
      if (ev) {
        const changed = v.title !== ev.title || v.coef !== ev.coef || v.maxScore !== ev.maxScore;
        if (ev.validatedAt && changed) throw new UserError("L'évaluation liée est validée : seule la date, l'heure, la salle ou le responsable peuvent changer.");
        if (v.maxScore < ev.maxScore && await tx.grade.count({ where: { evaluationId: ev.id, score: { gt: v.maxScore } } })) throw new UserError("Des notes saisies dépassent ce barème.");
        if (v.title !== ev.title && await tx.evaluation.findUnique({ where: { classSubjectId_termId_title: { classSubjectId: ev.classSubjectId, termId: ev.termId, title: v.title } } })) throw new UserError("Une évaluation porte déjà cet intitulé.");
        await tx.evaluation.update({ where: { id: ev.id }, data: { title: v.title, date: v.date, coef: v.coef, maxScore: v.maxScore } });
      }
      await tx.exam.update({ where: { id }, data: { title: v.title, date: v.date, startTime: v.startTime ?? null, durationMin: v.durationMin, maxScore: v.maxScore, coef: v.coef, teacherId: v.teacherId ?? null, roomId: v.roomId ?? null } });
    });
    await audit({ userId: u.id, action: "UPDATE", entity: "Exam", entityId: id, before: { date: e.date.toISOString().slice(0, 10), title: e.title }, after: { date: v.date.toISOString().slice(0, 10), title: v.title } });
    return to(id);
  });
}

export async function deleteExam(fd: FormData) {
  const u = await authorize("exams", "delete");
  const id = String(fd.get("id"));
  await run(to(id), async () => {
    const e = await db.exam.findUniqueOrThrow({ where: { id }, include: { documents: true } });
    if (e.validatedAt || e.publishedAt) throw new UserError("Un sujet validé ou publié ne peut pas être supprimé : archivez l'épreuve.");
    await db.$transaction(async (tx) => {
      await tx.examDocument.deleteMany({ where: { examId: id } }); await tx.exam.delete({ where: { id } });
      if (e.evaluationId && !(await tx.grade.count({ where: { evaluationId: e.evaluationId } }))) await tx.evaluation.delete({ where: { id: e.evaluationId } });
    });
    for (const d of e.documents) await unlink(docPath(d)).catch(() => {});
    await audit({ userId: u.id, action: "DELETE", entity: "Exam", entityId: id, before: { title: e.title } });
    return "/examens";
  });
}

export type UploadState = { error?: string; ok?: string } | undefined;
/** Téléversement multiple : TOUT est validé avant d'écrire quoi que ce soit ; en cas d'échec en base, les fichiers écrits sont supprimés. */
export async function uploadDocuments(_: UploadState, fd: FormData): Promise<UploadState> {
  const u = await authorize("examDocs", "create");
  const id = String(fd.get("examId"));
  try {
    const e = await db.exam.findUniqueOrThrow({ where: { id }, include: { documents: true } });
    if (!(await canManageExam(u, e))) throw new UserError("Vous ne pouvez importer que les sujets de vos propres épreuves.");
    if (e.archivedAt) throw new UserError("Épreuve archivée.");
    if (e.status === "VALIDATED" && !can(u.role, "examDocs", "validate")) throw new UserError("Sujet déjà validé : seul le responsable des examens peut le modifier.");
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) throw new UserError("Choisissez au moins un fichier.");
    if (files.length > MAX_FILES) throw new UserError(`${MAX_FILES} fichiers maximum par import.`);
    if (files.reduce((a, f) => a + f.size, 0) > MAX_TOTAL) throw new UserError(`Import trop volumineux (${MAX_TOTAL / 1024 / 1024} Mo maximum au total).`);
    const prepared: { name: string; ext: string; buf: Buffer; sha: string }[] = [], seen = new Set(e.documents.map((d) => d.sha256));
    for (const f of files) {
      const buf = Buffer.from(await f.arrayBuffer()), c = checkUpload(f.name, buf.length, buf.subarray(0, 16));
      if (!c.ok) throw new UserError(c.error);
      const sha = createHash("sha256").update(buf).digest("hex");
      if (seen.has(sha)) throw new UserError(`« ${f.name} » est déjà importé pour cette épreuve.`);
      seen.add(sha); prepared.push({ name: safeName(f.name), ext: c.ext, buf, sha });
    }
    const dir = schoolDir(await currentSchoolId(), "exams", id); await mkdir(dir, { recursive: true });
    const written: string[] = [], rows: Prisma.ExamDocumentCreateManyInput[] = [];
    try {
      for (const p of prepared) { const stored = `${randomUUID()}.${p.ext}`; await writeFile(path.join(dir, stored), p.buf, { flag: "wx" }); written.push(stored); rows.push({ examId: id, name: p.name, storedName: stored, ext: p.ext, size: p.buf.length, sha256: p.sha, uploadedById: u.id }); }
      await db.$transaction([db.examDocument.createMany({ data: rows }), ...(e.status === "PREPARATION" ? [db.exam.update({ where: { id }, data: { status: "IMPORTED" } })] : [])]);
    } catch (err) { for (const w of written) await unlink(path.join(dir, w)).catch(() => {}); throw err; }
    for (const p of prepared) await audit({ userId: u.id, action: "IMPORT_DOC", entity: "Exam", entityId: id, after: { name: p.name, size: p.buf.length, sha256: p.sha } });
    return { ok: `${prepared.length} fichier(s) importé(s).` };
  } catch (err) { if (err instanceof UserError) return { error: err.message }; throw err; }
}

export async function deleteDocument(fd: FormData) {
  const u = await authorize("examDocs", "update");
  const docId = String(fd.get("id"));
  const d = await db.examDocument.findUniqueOrThrow({ where: { id: docId }, include: { exam: true } });
  await run(to(d.examId), async () => {
    const own = d.uploadedById === u.id && ["PREPARATION", "IMPORTED", "PENDING"].includes(d.exam.status);
    if (!own && !can(u.role, "examDocs", "delete")) throw new UserError("Suppression non autorisée : seul l'auteur peut retirer son fichier, tant que le sujet n'est pas validé.");
    await db.$transaction(async (tx) => { await tx.examDocument.delete({ where: { id: docId } }); if (!(await tx.examDocument.count({ where: { examId: d.examId } })) && ["IMPORTED", "PENDING"].includes(d.exam.status)) await tx.exam.update({ where: { id: d.examId }, data: { status: "PREPARATION" } }); });
    await unlink(docPath(d)).catch(() => {});
    await audit({ userId: u.id, action: "DELETE_DOC", entity: "Exam", entityId: d.examId, before: { name: d.name, sha256: d.sha256 } });
    return to(d.examId);
  });
}

/** Cycle de vie du sujet : soumettre → valider (ou rejeter) → publier → archiver. */
export async function examTransition(fd: FormData) {
  const act = String(fd.get("act")), id = String(fd.get("id"));
  const u = await authorize("exams", act === "submit" ? "update" : "validate");
  await run(to(id), async () => {
    const e = await db.exam.findUniqueOrThrow({ where: { id }, include: { _count: { select: { documents: true } } } });
    const need = (ok: boolean, msg: string) => { if (!ok) throw new UserError(msg); };
    let data: Prisma.ExamUpdateInput = {};
    switch (act) {
      case "submit": need(await canManageExam(u, e), "Réservé à l'enseignant concerné."); need(e.status === "IMPORTED" && e._count.documents > 0, "Importez d'abord au moins un fichier."); data = { status: "PENDING" }; break;
      case "validate": need(e.status === "PENDING", "Ce sujet n'est pas en attente de validation."); data = { status: "VALIDATED", validatedAt: new Date(), validatedById: u.id }; break;
      case "reject": { const r = String(fd.get("reason") ?? "").trim(); need(e.status === "PENDING", "Ce sujet n'est pas en attente de validation."); need(r.length >= 5, "Indiquez le motif du rejet (5 caractères minimum)."); data = { status: "IMPORTED" }; await audit({ userId: u.id, action: "REJECT_SUBJECT", entity: "Exam", entityId: id, after: { reason: r } }); break; }
      case "publish": { need(e.status === "VALIDATED", "Seul un sujet validé peut être publié."); const at = String(fd.get("publishAt") ?? ""); const d = at ? new Date(at) : new Date(); need(!isNaN(d.getTime()), "Date de publication invalide."); data = { publishedAt: d }; break; }
      case "unpublish": data = { publishedAt: null }; break;
      case "archive": data = { status: "ARCHIVED", archivedAt: new Date(), publishedAt: null }; break;
      case "restore": need(e.status === "ARCHIVED", "Cette épreuve n'est pas archivée."); data = { status: e.validatedAt ? "VALIDATED" : e._count.documents ? "IMPORTED" : "PREPARATION", archivedAt: null }; break;
      default: throw new UserError("Action inconnue.");
    }
    await db.exam.update({ where: { id }, data });
    await audit({ userId: u.id, action: "EXAM_" + act.toUpperCase(), entity: "Exam", entityId: id });
    return to(id);
  });
}
