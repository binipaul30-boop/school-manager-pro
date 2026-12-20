import type { Prisma } from "@prisma/client";

/** Génère les charges d'une inscription à partir du barème de l'année (une seule fois). */
export async function generateCharges(tx: Prisma.TransactionClient, enrollmentId: string) {
  const e = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, include: { classroom: { include: { level: true } } } });
  if (await tx.charge.count({ where: { enrollmentId, kind: { not: "OTHER" } } })) return;
  const items = await tx.feeItem.findMany({ where: { yearId: e.yearId, OR: [{ levelCode: null }, { levelCode: e.classroom.level.code }] } });
  if (items.length) await tx.charge.createMany({ data: items.map((i) => ({ enrollmentId, kind: i.kind, label: i.label, amount: i.amount })) });
}

/** Charges de plusieurs inscriptions d'un coup (import) : une seule lecture du barème. */
export async function bulkCharges(tx: Prisma.TransactionClient, yearId: string, items: { enrollmentId: string; levelCode: string }[]) {
  const fees = await tx.feeItem.findMany({ where: { yearId } });
  const data = items.flatMap((i) => fees.filter((f) => f.levelCode === null || f.levelCode === i.levelCode).map((f) => ({ enrollmentId: i.enrollmentId, kind: f.kind, label: f.label, amount: f.amount })));
  if (data.length) await tx.charge.createMany({ data });
}

/** Solde restant dû d'une inscription : charges − remises − paiements non annulés. */
export async function balanceOf(tx: Prisma.TransactionClient, enrollmentId: string) {
  const [c, d, p] = await Promise.all([
    tx.charge.aggregate({ _sum: { amount: true }, where: { enrollmentId } }),
    tx.discount.aggregate({ _sum: { amount: true }, where: { enrollmentId } }),
    tx.payment.aggregate({ _sum: { amount: true }, where: { enrollmentId, voidedAt: null } }),
  ]);
  return (c._sum.amount ?? 0) - (d._sum.amount ?? 0) - (p._sum.amount ?? 0);
}
