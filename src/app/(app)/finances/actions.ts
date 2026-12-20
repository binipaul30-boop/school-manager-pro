"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { nextSeq } from "@/lib/sequence";
import { assertOpenDay, enrollmentLedger, utcDay } from "@/lib/finance";
import { discountAmount, fcfa, invoiceNo, receiptNo, splitInstallments } from "@/lib/money";

const emp = (v: unknown) => (v === "" ? undefined : v);
const KIND = z.enum(["REGISTRATION", "TUITION", "CANTEEN", "TRANSPORT", "OTHER"], { message: "Type de frais invalide" });
const METHOD = z.enum(["CASH", "TRANSFER", "MOBILE_MONEY", "CHEQUE"], { message: "Mode de paiement invalide" });
const intAmount = z.coerce.number({ message: "Montant invalide" }).int("Montant entier en FCFA").min(1, "Montant minimal : 1 FCFA").max(50_000_000, "Montant trop élevé");
const reasonOf = (fd: FormData) => { const r = String(fd.get("reason") ?? "").trim(); if (r.length < 5) throw new UserError("Indiquez le motif (5 caractères minimum)."); return r.slice(0, 200); };
const stmt = (id: string) => `/finances/eleve/${id}`;
const notFuture = (d: Date) => { if (utcDay(d) > utcDay(new Date())) throw new UserError("La date ne peut pas être dans le futur."); };

/** Encaissement : montant plafonné au reste dû du type de frais ; reçu numéroté sans trou (compteur dans la même transaction). */
export async function recordPayment(fd: FormData) {
  const u = await authorize("finance", "create");
  const enrollmentId = String(fd.get("enrollmentId"));
  await run(stmt(enrollmentId), async () => {
    const v = parse(z.object({ kind: KIND, amount: intAmount, method: METHOD, paidOn: z.preprocess(emp, z.coerce.date().optional()) }), fd);
    const id = await db.$transaction(async (tx) => {
      const en = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, include: { year: true } });
      if (en.status !== "ENROLLED") throw new UserError("Seule une inscription validée peut recevoir un paiement.");
      const paidAt = v.paidOn ?? new Date(); notFuture(paidAt); await assertOpenDay(tx, paidAt);
      const rem = (await enrollmentLedger(tx, enrollmentId)).remainingByKind[v.kind] ?? 0;
      if (rem <= 0) throw new UserError("Rien à payer pour ce type de frais.");
      if (v.amount > rem) throw new UserError(`Le montant dépasse le reste à payer pour ce type de frais (${fcfa(rem)}).`);
      const n = await nextSeq(tx, "receipt:" + en.year.label);
      const p = await tx.payment.create({ data: { receiptNo: receiptNo(en.year.label, n), enrollmentId, kind: v.kind, amount: v.amount, method: v.method, paidAt, cashierId: u.id } });
      return p.id;
    }, { isolationLevel: "Serializable" });   // deux encaissements simultanés ne peuvent pas dépasser ensemble le reste dû
    await audit({ userId: u.id, action: "PAYMENT", entity: "Payment", entityId: id, after: { enrollmentId, amount: v.amount, kind: v.kind, method: v.method } });
    return `/finances/recu/${id}`;
  });
}

/** Un paiement n'est jamais supprimé : il est annulé avec motif, auteur et date. Impossible après clôture de caisse. */
export async function voidPayment(fd: FormData) {
  const u = await authorize("finance", "validate");
  const id = String(fd.get("id")), p0 = await db.payment.findUniqueOrThrow({ where: { id } });
  await run(stmt(p0.enrollmentId), async () => {
    const reason = reasonOf(fd);
    await db.$transaction(async (tx) => {
      const p = await tx.payment.findUniqueOrThrow({ where: { id } });
      if (p.voidedAt) throw new UserError("Ce paiement est déjà annulé.");
      await assertOpenDay(tx, p.paidAt);
      await tx.payment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason, voidedById: u.id } });
    });
    await audit({ userId: u.id, action: "VOID_PAYMENT", entity: "Payment", entityId: id, before: { receiptNo: p0.receiptNo, amount: p0.amount }, after: { reason } });
    return stmt(p0.enrollmentId);
  });
}

const HALF = 0.5;   // au-delà de 50 % de la scolarité, la remise exige le chef d'établissement ou l'administrateur
export async function addDiscount(fd: FormData) {
  const u = await authorize("finance", "validate");
  const enrollmentId = String(fd.get("enrollmentId"));
  await run(stmt(enrollmentId), async () => {
    const v = parse(z.object({ type: z.enum(["PERCENT", "AMOUNT"], { message: "Type de remise invalide" }), value: z.coerce.number({ message: "Valeur invalide" }) }), fd), reason = reasonOf(fd);
    const L = await enrollmentLedger(db, enrollmentId), amount = discountAmount(L.tuition, v.type, v.value);
    if (amount === null || amount < 1) throw new UserError(v.type === "PERCENT" ? "Pourcentage invalide (entre 0 et 100)." : "Montant de remise invalide.");
    if (L.tuition <= 0) throw new UserError("Aucune scolarité sur laquelle appliquer une remise.");
    if (amount > L.remainingByKind.TUITION) throw new UserError(`La remise dépasse la scolarité restant due (${fcfa(L.remainingByKind.TUITION)}).`);
    if (L.discount + amount > L.tuition * HALF && u.role !== "ADMIN" && u.role !== "DIRECTOR") throw new UserError("Remises cumulées de plus de 50 % de la scolarité : approbation du chef d'établissement ou de l'administrateur requise.");
    const d = await db.discount.create({ data: { enrollmentId, amount, reason, approvedById: u.id } });
    await audit({ userId: u.id, action: "DISCOUNT", entity: "Discount", entityId: d.id, after: { enrollmentId, amount, reason } });
    return stmt(enrollmentId);
  });
}

export async function voidDiscount(fd: FormData) {
  const u = await authorize("finance", "validate");
  const id = String(fd.get("id")), d0 = await db.discount.findUniqueOrThrow({ where: { id } });
  await run(stmt(d0.enrollmentId), async () => {
    const reason = reasonOf(fd);
    if (d0.voidedAt) throw new UserError("Cette remise est déjà annulée.");
    await db.$transaction(async (tx) => {
      await tx.discount.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
      const L = await enrollmentLedger(tx, d0.enrollmentId);
      if (L.remaining < 0) throw new UserError("Annulation impossible : les paiements déjà reçus dépasseraient le nouveau montant dû. Annulez d'abord un paiement.");
    });
    await audit({ userId: u.id, action: "VOID_DISCOUNT", entity: "Discount", entityId: id, after: { reason } });
    return stmt(d0.enrollmentId);
  });
}

/** Échéancier : répartit le reste dû en n tranches mensuelles (remplace le précédent). */
export async function planInstallments(fd: FormData) {
  const u = await authorize("finance", "update");
  const enrollmentId = String(fd.get("enrollmentId"));
  await run(stmt(enrollmentId), async () => {
    const v = parse(z.object({ n: z.coerce.number().int().min(1, "1 tranche minimum").max(10, "10 tranches maximum"), firstDue: z.coerce.date({ message: "Date de première échéance invalide" }) }), fd);
    await db.$transaction(async (tx) => {
      const L = await enrollmentLedger(tx, enrollmentId);
      if (L.remaining <= 0) throw new UserError("Rien à échelonner : la situation est soldée.");
      // les tranches portent sur le RESTE dû ; les paiements déjà reçus sont donc déjà déduits
      const plan = splitInstallments(L.remaining, v.n, v.firstDue);
      await tx.installment.deleteMany({ where: { enrollmentId } });
      await tx.installment.createMany({ data: plan.map((p) => ({ enrollmentId, kind: "TUITION" as const, dueOn: p.dueOn, amount: p.amount })) });
    });
    await audit({ userId: u.id, action: "PLAN_INSTALLMENTS", entity: "Enrollment", entityId: enrollmentId, after: { n: v.n } });
    return stmt(enrollmentId);
  });
}

/** Facture numérotée : instantané figé des frais et remises au moment de l'émission. */
export async function issueInvoice(fd: FormData) {
  const u = await authorize("finance", "create");
  const enrollmentId = String(fd.get("enrollmentId"));
  await run(stmt(enrollmentId), async () => {
    const id = await db.$transaction(async (tx) => {
      const en = await tx.enrollment.findUniqueOrThrow({ where: { id: enrollmentId }, include: { year: true } }), L = await enrollmentLedger(tx, enrollmentId);
      if (!L.charges.length) throw new UserError("Aucun frais à facturer.");
      const lines = [...L.charges.map((c) => ({ label: (c as { label: string }).label, kind: c.kind, amount: c.amount })), ...L.activeDiscounts.map((d) => ({ label: "Remise : " + d.reason, kind: "DISCOUNT", amount: -d.amount }))];
      const n = await nextSeq(tx, "invoice:" + en.year.label);
      return (await tx.invoice.create({ data: { number: invoiceNo(en.year.label, n), enrollmentId, total: L.due, lines, issuedById: u.id } })).id;
    });
    await audit({ userId: u.id, action: "INVOICE", entity: "Invoice", entityId: id });
    return `/finances/facture/${id}`;
  });
}

const CATEGORIES = ["Salaires", "Fournitures", "Entretien", "Eau et électricité", "Transport", "Cantine", "Équipement", "Autre"] as const;
export async function recordExpense(fd: FormData) {
  const u = await authorize("finance", "validate");
  await run("/finances/depenses", async () => {
    const v = parse(z.object({ label: z.string().trim().min(2, "L'intitulé est obligatoire").max(120), category: z.enum(CATEGORIES, { message: "Catégorie invalide" }), amount: intAmount, method: METHOD, spentOn: z.coerce.date({ message: "Date invalide" }) }), fd);
    notFuture(v.spentOn); await assertOpenDay(db, v.spentOn);
    const e = await db.expense.create({ data: { ...v, recordedById: u.id } });
    await audit({ userId: u.id, action: "EXPENSE", entity: "Expense", entityId: e.id, after: { label: v.label, amount: v.amount } });
    return "/finances/depenses";
  });
}
export async function voidExpense(fd: FormData) {
  const u = await authorize("finance", "validate");
  const id = String(fd.get("id"));
  await run("/finances/depenses", async () => {
    const reason = reasonOf(fd), e = await db.expense.findUniqueOrThrow({ where: { id } });
    if (e.voidedAt) throw new UserError("Cette dépense est déjà annulée.");
    await assertOpenDay(db, e.spentOn);
    await db.expense.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason, voidedById: u.id } });
    await audit({ userId: u.id, action: "VOID_EXPENSE", entity: "Expense", entityId: id, after: { reason } });
    return "/finances/depenses";
  });
}

/** Clôture de caisse : fige la période jusqu'à cette date, avec espèces attendues et comptées. */
export async function closeDay(fd: FormData) {
  const u = await authorize("finance", "validate");
  await run("/finances/caisse", async () => {
    const v = parse(z.object({ date: z.coerce.date({ message: "Date invalide" }), counted: z.preprocess(emp, z.coerce.number().int().min(0).optional()), note: z.preprocess(emp, z.string().trim().max(200).optional()) }), fd);
    const day = utcDay(v.date); notFuture(day);
    const last = await db.cashClosure.findFirst({ orderBy: { date: "desc" } });
    if (last && day <= last.date) throw new UserError("Cette date est déjà clôturée ou antérieure à la dernière clôture.");
    const next = new Date(day.getTime() + 864e5);
    const [pays, exps] = await Promise.all([db.payment.findMany({ where: { voidedAt: null, paidAt: { gte: day, lt: next } } }), db.expense.findMany({ where: { voidedAt: null, spentOn: { gte: day, lt: next } } })]);
    const sum = (a: { amount: number }[]) => a.reduce((s, x) => s + x.amount, 0);
    const expected = sum(pays.filter((p) => p.method === "CASH")) - sum(exps.filter((e) => e.method === "CASH"));
    await db.cashClosure.create({ data: { date: day, totalIn: sum(pays), totalOut: sum(exps), expectedCash: expected, countedCash: v.counted ?? null, note: v.note, closedById: u.id } });
    await audit({ userId: u.id, action: "CASH_CLOSURE", entity: "CashClosure", after: { date: day.toISOString().slice(0, 10), expected, counted: v.counted ?? null } });
    return "/finances/caisse";
  });
}
