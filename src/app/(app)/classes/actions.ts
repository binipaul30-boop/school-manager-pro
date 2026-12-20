"use server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { classSubjectSchema, classroomSchema } from "@/lib/validation";

export async function createClassroom(fd: FormData) {
  const u = await authorize("classes", "create");
  await run("/classes", async () => {
    const v = parse(classroomSchema, fd);
    const y = await db.academicYear.findUniqueOrThrow({ where: { id: v.yearId } });
    if (y.archived) throw new UserError("Cette année est archivée.");
    const c = await db.classroom.create({ data: v });
    await audit({ userId: u.id, action: "CREATE", entity: "Classroom", entityId: c.id, after: { name: v.name, capacity: v.capacity } });
    return `/classes/${c.id}`;
  });
}

export async function setHeadTeacher(fd: FormData) {
  const u = await authorize("classes", "update");
  const id = String(fd.get("classroomId")), t = String(fd.get("headTeacherId") ?? "") || null;
  const before = await db.classroom.findUniqueOrThrow({ where: { id } });
  await db.classroom.update({ where: { id }, data: { headTeacherId: t } });
  await audit({ userId: u.id, action: "UPDATE", entity: "Classroom", entityId: id, before: { headTeacherId: before.headTeacherId }, after: { headTeacherId: t } });
  await run(`/classes/${id}`, async () => `/classes/${id}`);
}

export async function saveClassSubject(fd: FormData) {
  const u = await authorize("classes", "update");
  const id = String(fd.get("classroomId"));
  await run(`/classes/${id}`, async () => {
    const v = parse(classSubjectSchema, fd);
    const where = { classroomId_subjectId: { classroomId: v.classroomId, subjectId: v.subjectId } };
    const row = await db.$transaction(async (tx) => {
      const before = await tx.classSubject.findUnique({ where });
      const r = await tx.classSubject.upsert({ where, create: { ...v }, update: { teacherId: v.teacherId ?? null, coef: v.coef, weeklyHours: v.weeklyHours } });
      // l'emploi du temps suit le changement d'enseignant ; la base refuse s'il ou elle a déjà cours à ces créneaux
      if (before && (before.teacherId ?? null) !== (v.teacherId ?? null)) {
        try { await tx.lesson.updateMany({ where: { classSubjectId: r.id }, data: { teacherId: v.teacherId ?? null } }); }
        catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new UserError("Changement d'enseignant impossible : il ou elle a déjà cours à certains créneaux de cette matière. Modifiez d'abord l'emploi du temps."); throw e; }
      }
      return r;
    });
    await audit({ userId: u.id, action: "UPSERT", entity: "ClassSubject", entityId: row.id, after: { coef: v.coef, weeklyHours: v.weeklyHours, teacherId: v.teacherId ?? null } });
    return `/classes/${id}`;
  });
}

export async function removeClassSubject(fd: FormData) {
  const u = await authorize("classes", "update");
  const id = String(fd.get("id")), cid = String(fd.get("classroomId"));
  await run(`/classes/${cid}`, async () => {
    if (await db.evaluation.count({ where: { classSubjectId: id } })) throw new UserError("Cette matière a déjà des évaluations : elle ne peut plus être retirée de la classe.");
    if (await db.lesson.count({ where: { classSubjectId: id } })) throw new UserError("Cette matière a des séances dans l'emploi du temps : supprimez-les d'abord.");
    await db.classSubject.delete({ where: { id } });
    await audit({ userId: u.id, action: "DELETE", entity: "ClassSubject", entityId: id });
    return `/classes/${cid}`;
  });
}

export async function createSubject(fd: FormData) {
  const u = await authorize("classes", "create");
  const cid = String(fd.get("classroomId")), name = String(fd.get("name") ?? "").trim();
  await run(`/classes/${cid}`, async () => {
    if (!name || name.length > 60) throw new UserError("Nom de matière invalide (1 à 60 caractères).");
    const s = await db.subject.create({ data: { name } });
    await audit({ userId: u.id, action: "CREATE", entity: "Subject", entityId: s.id, after: { name } });
    return `/classes/${cid}`;
  });
}

/** Transfert entre deux classes du même niveau et de la même année (sinon : passage de classe). */
export async function transferStudent(fd: FormData) {
  const u = await authorize("classes", "update");
  const eid = String(fd.get("enrollmentId")), to = String(fd.get("toClassroomId")), from = String(fd.get("fromClassroomId"));
  await run(`/classes/${from}`, async () => {
    if (!to) throw new UserError("Choisissez la classe de destination.");
    await db.$transaction(async (tx) => {
      const e = await tx.enrollment.findUniqueOrThrow({ where: { id: eid }, include: { classroom: true } });
      const c = await tx.classroom.findUniqueOrThrow({ where: { id: to } });
      if (c.yearId !== e.yearId) throw new UserError("La classe de destination doit être de la même année.");
      if (c.levelId !== e.classroom.levelId) throw new UserError("Transfert limité au même niveau : utilisez « Passage de classe » pour changer de niveau.");
      const n = await tx.enrollment.count({ where: { classroomId: to, status: { in: ["ENROLLED", "PENDING"] } } });
      if (n >= c.capacity) throw new UserError(`La classe ${c.name} est complète (${c.capacity} places).`);
      await tx.enrollment.update({ where: { id: eid }, data: { classroomId: to } });
      await audit({ userId: u.id, action: "TRANSFER", entity: "Enrollment", entityId: eid, before: { classroomId: e.classroomId }, after: { classroomId: to } });
    });
    return `/classes/${from}`;
  });
}
