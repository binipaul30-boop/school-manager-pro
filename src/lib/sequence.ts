import { currentSchoolId } from "./tenant";
import type { Prisma } from "@prisma/client";

/** Incrément atomique d'un compteur, à appeler DANS une transaction (pas de trou, pas de doublon). */
export async function nextSeq(tx: Prisma.TransactionClient, key: string) {
  const schoolId = await currentSchoolId();
  const r = await tx.sequence.upsert({ where: { schoolId_key: { schoolId, key } }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
  return r.value;
}
export const formatMatricule = (yearLabel: string, n: number) => `E${yearLabel.slice(0, 4)}${String(n).padStart(4, "0")}`;
