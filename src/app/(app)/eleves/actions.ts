"use server";
import { currentSchoolId } from "@/lib/tenant";
import { schoolDir } from "@/lib/storage";
import { redirect } from "next/navigation";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { UserError } from "@/lib/errors";
import { formatMatricule, nextSeq } from "@/lib/sequence";
import { balanceOf, generateCharges } from "@/lib/fees";
import { studentSchema } from "@/lib/validation";
import type { Prisma } from "@prisma/client";

export type FormState = { error?: string } | undefined;
const currentYear = async () => (await db.academicYear.findFirst({ where: { current: true } })) ?? (() => { throw new UserError("Aucune année scolaire courante."); })();

async function assertRoom(tx: Prisma.TransactionClient, classroomId: string) {
  const c = await tx.classroom.findUniqueOrThrow({ where: { id: classroomId } });
  const n = await tx.enrollment.count({ where: { classroomId, status: { in: ["ENROLLED", "PENDING"] } } });
  if (n + 1 > c.capacity) throw new UserError(`La classe ${c.name} est complète (${c.capacity} places).`);
  return c;
}

/** Inscription individuelle : élève + tuteur + inscription + matricule, en une transaction. */
export async function createStudent(_: FormState, fd: FormData): Promise<FormState> {
  const user = await authorize("students", "create");
  await authorize("enrollments", "create");
  const p = studentSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const v = p.data;
  let id: string;
  try {
    id = await db.$transaction(async (tx) => {
      const year = await currentYear();
      const room = await tx.classroom.findUnique({ where: { id: v.classroomId } });
      if (!room || room.yearId !== year.id) throw new UserError("Classe invalide pour l'année en cours.");
      await assertRoom(tx, room.id);
      if (!v.force) {
        const dup = await tx.student.findFirst({ where: { deletedAt: null, lastName: { equals: v.lastName, mode: "insensitive" }, firstName: { equals: v.firstName, mode: "insensitive" }, birthDate: v.birthDate ?? null } });
        if (dup) throw new UserError(`Doublon possible : ${dup.lastName} ${dup.firstName} (matricule ${dup.matricule}) existe déjà. Cochez « Inscrire quand même » si c'est une autre personne.`);
      }
      const matricule = formatMatricule(year.label, await nextSeq(tx, "matricule:" + year.label));
      const status = can(user.role, "enrollments", "validate") ? "ENROLLED" : "PENDING";
      const s = await tx.student.create({ data: {
        matricule, lastName: v.lastName.toUpperCase(), firstName: v.firstName, sex: v.sex, birthDate: v.birthDate, birthPlace: v.birthPlace,
        nationality: v.nationality, address: v.address, phone: v.phone, previousSchool: v.previousSchool, lastClass: v.lastClass,
        guardians: { create: { guardian: { create: { name: v.guardianName, phone: v.guardianPhone, relation: v.guardianRelation } } } },
        enrollments: { create: { yearId: year.id, classroomId: room.id, status, kind: "NEW" } },
      }, include: { enrollments: true } });
      if (status === "ENROLLED") await generateCharges(tx, s.enrollments[0].id);
      return s.id;
    });
  } catch (e) { if (e instanceof UserError) return { error: e.message }; throw e; }
  await audit({ userId: user.id, action: "CREATE", entity: "Student", entityId: id, after: { lastName: v.lastName, firstName: v.firstName, classroomId: v.classroomId } });
  redirect(`/eleves/${id}`);
}

/** Validation d'une inscription en attente (génère les frais). */
export async function validateEnrollment(fd: FormData) {
  const user = await authorize("enrollments", "validate");
  const id = String(fd.get("enrollmentId"));
  const before = await db.enrollment.findUniqueOrThrow({ where: { id } });
  if (before.status !== "PENDING") return;
  await db.$transaction(async (tx) => { await tx.enrollment.update({ where: { id }, data: { status: "ENROLLED" } }); await generateCharges(tx, id); });
  await audit({ userId: user.id, action: "VALIDATE", entity: "Enrollment", entityId: id, before: { status: before.status }, after: { status: "ENROLLED" } });
  redirect(`/eleves/${before.studentId}`);
}

/** Suppression logique : le dossier, ses notes et ses paiements sont conservés. */
export async function archiveStudent(fd: FormData) {
  const user = await authorize("students", "delete");
  const id = String(fd.get("studentId"));
  await db.student.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit({ userId: user.id, action: "SOFT_DELETE", entity: "Student", entityId: id });
  redirect("/eleves");
}

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  webp: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
};
/** Photo stockée HORS du dossier public ; servie par /api/photos/[id] après contrôle d'accès. */
export async function uploadPhoto(fd: FormData) {
  const user = await authorize("students", "update");
  const id = String(fd.get("studentId")), f = fd.get("photo");
  // L’élève doit exister dans l’établissement AVANT toute écriture : l’identifiant du formulaire ne construit jamais un chemin sans cette vérification.
  const student = await db.student.findUnique({ where: { id } });
  if (!student) redirect("/eleves");
  if (!(f instanceof File) || f.size === 0) redirect(`/eleves/${id}?error=${encodeURIComponent("Choisissez une image.")}`);
  if (f.size > 2 * 1024 * 1024) redirect(`/eleves/${id}?error=${encodeURIComponent("Image trop lourde (2 Mo maximum).")}`);
  const buf = Buffer.from(await f.arrayBuffer());
  const ext = Object.keys(MAGIC).find((k) => MAGIC[k](buf));
  if (!ext) redirect(`/eleves/${id}?error=${encodeURIComponent("Format refusé : JPG, PNG ou WebP uniquement.")}`);
  const dir = schoolDir(await currentSchoolId(), "students");
  await mkdir(dir, { recursive: true });
  const name = `${student.id}-${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), buf);
  const old = student.photoPath;
  await db.student.update({ where: { id }, data: { photoPath: name } });
  if (old) await unlink(path.join(dir, path.basename(old))).catch(() => {});
  await audit({ userId: user.id, action: "UPDATE_PHOTO", entity: "Student", entityId: id });
  redirect(`/eleves/${id}`);
}

/**
 * Passage en classe supérieure / redoublement : pour chaque élève sélectionné, décision de fin d'année sur
 * l'ancienne inscription + nouvelle inscription (réinscription) dans l'année cible + report des arriérés.
 */
export async function promoteStudents(_: FormState, fd: FormData): Promise<FormState> {
  const user = await authorize("enrollments", "validate");
  const toYearId = String(fd.get("toYearId")), up = String(fd.get("upClassroomId") ?? ""), same = String(fd.get("sameClassroomId") ?? "");
  const ids = fd.getAll("enrollmentId").map(String);
  if (!ids.length) return { error: "Sélectionnez au moins un élève." };
  let done = 0;
  try {
    await db.$transaction(async (tx) => {
      const toYear = await tx.academicYear.findUniqueOrThrow({ where: { id: toYearId } });
      if (toYear.archived) throw new UserError("L'année cible est archivée.");
      const olds = await tx.enrollment.findMany({ where: { id: { in: ids }, status: "ENROLLED" }, include: { year: true } });
      if (olds.some((o) => o.yearId === toYearId)) throw new UserError("Impossible de passer vers la même année.");
      const want = { up: 0, same: 0 };
      for (const o of olds) { const d = String(fd.get("decision_" + o.id)); if (d === "PROMOTED") want.up++; else if (d === "REPEAT") want.same++; }
      if (want.up && !up) throw new UserError("Choisissez la classe d'accueil des élèves admis.");
      if (want.same && !same) throw new UserError("Choisissez la classe des redoublants.");
      for (const [cid, n] of [[up, want.up], [same, want.same]] as const) if (cid && n) {
        const c = await tx.classroom.findUniqueOrThrow({ where: { id: cid } });
        if (c.yearId !== toYearId) throw new UserError("La classe d'accueil n'appartient pas à l'année cible.");
        const taken = await tx.enrollment.count({ where: { classroomId: cid, status: { in: ["ENROLLED", "PENDING"] } } });
        if (taken + n > c.capacity) throw new UserError(`La classe ${c.name} n'a pas assez de places (${c.capacity - taken} libres pour ${n} élèves).`);
      }
      for (const o of olds) {
        const d = String(fd.get("decision_" + o.id)) as "PROMOTED" | "REPEAT" | "EXCLUDED";
        if (!["PROMOTED", "REPEAT", "EXCLUDED"].includes(d)) throw new UserError("Décision manquante pour un élève.");
        await tx.enrollment.update({ where: { id: o.id }, data: { decision: d } });
        if (d === "EXCLUDED") continue;
        if (await tx.enrollment.findUnique({ where: { studentId_yearId: { studentId: o.studentId, yearId: toYearId } } })) continue;
        const n = await tx.enrollment.create({ data: { studentId: o.studentId, yearId: toYearId, classroomId: d === "PROMOTED" ? up : same, status: "ENROLLED", kind: "REENROLL" } });
        const due = await balanceOf(tx, o.id);
        if (due > 0) await tx.charge.create({ data: { enrollmentId: n.id, kind: "OTHER", label: `Arriérés ${o.year.label}`, amount: due } });
        await generateCharges(tx, n.id);
        done++;
      }
    });
  } catch (e) { if (e instanceof UserError) return { error: e.message }; throw e; }
  await audit({ userId: user.id, action: "PROMOTE", entity: "Enrollment", after: { toYearId, count: done } });
  redirect(`/eleves?ok=${done}`);
}
