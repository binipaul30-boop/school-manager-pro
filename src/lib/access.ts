import "server-only";
import type { User } from "@prisma/client";
import { db } from "./db";
import { can } from "./permissions";
import { enrollmentScope } from "./auth";

const RESTRICTED = ["PARENT", "STUDENT", "TEACHER"];

/** Un utilisateur peut-il consulter ce dossier élève ? (contrôle par ligne, côté serveur) */
export async function canSeeStudent(u: User, studentId: string) {
  if (!can(u.role, "students", "read")) return false;
  if (!RESTRICTED.includes(u.role)) return true;
  return !!(await db.enrollment.findFirst({ where: { studentId, ...enrollmentScope(u) }, select: { id: true } }));
}
