import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { UserError } from "./errors";
import { ledger } from "./money";

type Tx = Prisma.TransactionClient | typeof db;
/** Jour civil (UTC) d'une date : base des clôtures de caisse. */
export const utcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export async function enrollmentLedger(tx: Tx, enrollmentId: string) {
  const [charges, discounts, payments, installments] = await Promise.all([
    tx.charge.findMany({ where: { enrollmentId }, orderBy: { kind: "asc" } }),
    tx.discount.findMany({ where: { enrollmentId }, orderBy: { createdAt: "asc" } }),
    tx.payment.findMany({ where: { enrollmentId }, orderBy: { paidAt: "asc" } }),
    tx.installment.findMany({ where: { enrollmentId }, orderBy: { dueOn: "asc" } }),
  ]);
  const activeD = discounts.filter((d) => !d.voidedAt), activeP = payments.filter((p) => !p.voidedAt);
  return { charges, discounts, payments, installments, activeDiscounts: activeD, activePayments: activeP, ...ledger(charges, activeD, activeP) };
}

/** Caisse clôturée jusqu'à une date : aucune écriture ni annulation à cette date ou avant. */
export async function assertOpenDay(tx: Tx, date: Date) {
  const last = await tx.cashClosure.findFirst({ orderBy: { date: "desc" } });
  if (last && utcDay(date) <= last.date) throw new UserError(`La caisse est clôturée jusqu'au ${last.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })} : aucune écriture ni annulation n'est possible à cette date.`);
}
