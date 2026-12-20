import "server-only";
import type { Prisma, User } from "@prisma/client";
import { db } from "./db";
import { can } from "./permissions";
import { enrollmentScope } from "./auth";

/** Quelles épreuves un utilisateur voit-il dans le calendrier ? */
export async function examWhere(u: User): Promise<Prisma.ExamWhereInput> {
  if (u.role === "TEACHER") {
    const cs = await db.classSubject.findMany({ where: { teacherId: u.teacherId ?? "none" }, select: { classroomId: true, subjectId: true } });
    return { OR: [{ teacherId: u.teacherId ?? "none" }, ...cs.map((c) => ({ classroomId: c.classroomId, subjectId: c.subjectId }))] };
  }
  if (u.role === "PARENT" || u.role === "STUDENT") return { classroom: { enrollments: { some: enrollmentScope(u) } } };
  return {};
}

type ExamLite = { teacherId: string | null; classroomId: string; subjectId: string; publishedAt: Date | null };
/** Gérer une épreuve (modifier, importer des sujets) : administrateur, censeur, ou enseignant concerné. */
export async function canManageExam(u: User, e: ExamLite) {
  if (u.role === "ADMIN" || u.role === "CENSEUR") return true;
  if (u.role !== "TEACHER" || !u.teacherId) return false;
  if (e.teacherId === u.teacherId) return true;
  return !!(await db.classSubject.findFirst({ where: { classroomId: e.classroomId, subjectId: e.subjectId, teacherId: u.teacherId }, select: { id: true } }));
}

/** Accéder aux FICHIERS d'un sujet. Familles : seulement après publication, et pour la classe de l'élève. Secrétaire, comptable, éducateur : jamais. */
export async function canViewDocs(u: User, e: ExamLite, doc?: { uploadedById: string }) {
  if (!can(u.role, "examDocs", "read")) return false;
  if (u.role === "ADMIN" || u.role === "DIRECTOR" || u.role === "CENSEUR") return true;
  if (u.role === "TEACHER") return (doc?.uploadedById === u.id) || (await canManageExam(u, e));
  if (u.role === "PARENT" || u.role === "STUDENT") {
    if (!e.publishedAt || e.publishedAt > new Date()) return false;
    return !!(await db.enrollment.findFirst({ where: { classroomId: e.classroomId, ...enrollmentScope(u) }, select: { id: true } }));
  }
  return false;
}
