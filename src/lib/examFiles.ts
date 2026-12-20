import "server-only";
import { schoolDir } from "./storage";
import type { User } from "@prisma/client";
import { db } from "./db";
import { canViewDocs } from "./examAccess";

export const docPath = (d: { schoolId: string; examId: string; storedName: string }) => schoolDir(d.schoolId, "exams", d.examId, d.storedName);

/** Charge les documents demandés et ne garde que ceux que l'utilisateur a le droit de voir. */
export async function permittedDocs(u: User, ids: string[]) {
  const docs = await db.examDocument.findMany({ where: { id: { in: ids.slice(0, 100) } }, include: { exam: { include: { classroom: true, subject: true } } } });
  const out = [];
  for (const d of docs) if (await canViewDocs(u, d.exam, d)) out.push(d);
  return { docs: out, denied: docs.length - out.length };
}
