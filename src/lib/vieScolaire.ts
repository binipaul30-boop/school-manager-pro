import "server-only";
import type { Prisma, User } from "@prisma/client";
import { db } from "./db";
import { enrollmentScope } from "./auth";

/** Qui voit quelles saisies ? Enseignant : ses classes ; familles : leurs enfants ; vie scolaire et direction : tout. */
export function recordScope(u: User): Prisma.AbsenceWhereInput {
  if (u.role === "TEACHER") return { enrollment: { classroom: { subjects: { some: { teacherId: u.teacherId ?? "none" } } } } };
  if (u.role === "PARENT" || u.role === "STUDENT") return { enrollment: enrollmentScope(u) };
  return {};
}
/** Peut-on saisir pour cette classe ? Vie scolaire : toutes ; enseignant : les classes où il enseigne. */
export async function canActOnClass(u: User, classroomId: string) {
  if (u.role === "ADMIN" || u.role === "CENSEUR" || u.role === "EDUCATOR") return true;
  if (u.role !== "TEACHER" || !u.teacherId) return false;
  return !!(await db.classSubject.findFirst({ where: { classroomId, teacherId: u.teacherId }, select: { id: true } }));
}
