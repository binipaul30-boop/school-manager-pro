import "server-only";
import type { User } from "@prisma/client";
import { db } from "./db";
import { UserError } from "./errors";
import { DEFAULT_RULES, type Rules } from "./grades";

export async function loadRules(): Promise<Rules> {
  const rows = await db.setting.findMany({ where: { key: { in: ["grades.absence", "grades.rank", "grades.method"] } } });
  const m = new Map(rows.map((r) => [r.key, r.value]));
  return {
    absence: m.get("grades.absence") === "ZERO" ? "ZERO" : DEFAULT_RULES.absence,
    rank: m.get("grades.rank") === "DENSE" ? "DENSE" : DEFAULT_RULES.rank,
    method: m.get("grades.method") === "SIMPLE" ? "SIMPLE" : DEFAULT_RULES.method,
  };
}

/** Un enseignant ne saisit que ses propres matières/classes ; l'administrateur peut tout saisir ; les autres rôles ne saisissent pas. */
export function canEnter(u: User, cs: { teacherId: string | null }) {
  return u.role === "ADMIN" || (u.role === "TEACHER" && !!u.teacherId && cs.teacherId === u.teacherId);
}

export async function assertEditable(u: User, classSubjectId: string, termId: string) {
  const cs = await db.classSubject.findUniqueOrThrow({ where: { id: classSubjectId }, include: { classroom: true } });
  if (!canEnter(u, cs)) throw new UserError("Vous ne pouvez saisir que les notes de vos classes et matières.");
  if (await db.gradeLock.findUnique({ where: { classroomId_termId: { classroomId: cs.classroomId, termId } } }))
    throw new UserError("Les notes de cette classe sont verrouillées pour ce trimestre.");
  return cs;
}
