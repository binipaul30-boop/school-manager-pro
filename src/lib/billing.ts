import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export async function requestPayment(platform: PrismaClient, schoolId: string, planId: string, months: number) {
  if (!Number.isInteger(months) || months < 1 || months > 24) throw new Error("Durée invalide.");
  const plan = await platform.plan.findFirstOrThrow({ where: { id: planId, active: true } });
  // Le montant est calculé ici, à partir du tarif en base : jamais reçu du navigateur.
  return platform.subscriptionPayment.create({ data: { schoolId, planId, months, amount: plan.priceMonthly * months, reference: `ABO-${randomBytes(8).toString("hex").toUpperCase()}` } });
}

export const addMonths = (d: Date, n: number) => {
  const r = new Date(d); r.setUTCMonth(r.getUTCMonth() + n);
  if (r.getUTCDate() !== d.getUTCDate()) r.setUTCDate(0); // 31 janvier + 1 mois = fin février
  return r;
};

/** Confirme un paiement UNE seule fois (notification rejouée ou concurrente sans effet). */
export function confirmPayment(platform: PrismaClient, p: { reference: string; amount: number; eventId: string }) {
  return platform.$transaction(async (tx) => {
    const pay = await tx.subscriptionPayment.findUnique({ where: { reference: p.reference } });
    if (!pay) return "unknown" as const;
    if (pay.amount !== p.amount) return "amount_mismatch" as const;
    const lock = await tx.subscriptionPayment.updateMany({ where: { id: pay.id, status: "PENDING" }, data: { status: "PAID", paidAt: new Date(), providerEventId: p.eventId } });
    if (lock.count !== 1) return "already_processed" as const;
    const sub = await tx.subscription.findUnique({ where: { schoolId: pay.schoolId } });
    const from = sub && sub.status === "ACTIVE" && sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date();
    const data = { planId: pay.planId, status: "ACTIVE" as const, currentPeriodEnd: addMonths(from, pay.months) };
    await tx.subscription.upsert({ where: { schoolId: pay.schoolId }, create: { schoolId: pay.schoolId, ...data }, update: data });
    const year = new Date().getUTCFullYear(), key = `invoice:${year}`;
    const seq = await tx.platformSequence.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
    await tx.subscriptionInvoice.create({ data: { number: `SMP-${year}-${String(seq.value).padStart(6, "0")}`, schoolId: pay.schoolId, paymentId: pay.id, amount: pay.amount } });
    return "confirmed" as const;
  });
}

export const signWebhook = (body: string, timestamp: string, secret: string) => createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
/** Signature HMAC-SHA256 de « horodatage.corps », valable 5 minutes. */
export function verifyWebhook(body: string, timestamp: string | null, signature: string | null, secret: string | undefined, now = Date.now()) {
  if (!secret || secret.length < 32 || !timestamp || !signature) return false;
  if (!(Math.abs(now / 1000 - Number(timestamp)) <= 300)) return false;
  const a = Buffer.from(signWebhook(body, timestamp, secret)), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Notifie les administrateurs 15, 7 et 1 jour(s) avant l'échéance (à lancer chaque jour ; sans doublon). */
export async function notifyExpiring(platform: PrismaClient, now = new Date()) {
  const subs = await platform.subscription.findMany({ where: { currentPeriodEnd: { gte: now, lte: new Date(now.getTime() + 15 * 86_400_000) } } });
  let sent = 0;
  for (const s of subs) {
    const days = Math.ceil((s.currentPeriodEnd.getTime() - now.getTime()) / 86_400_000);
    const step = days <= 1 ? 1 : days <= 7 ? 7 : 15;
    const title = `Abonnement : échéance du ${s.currentPeriodEnd.toISOString().slice(0, 10)} (rappel J-${step})`;
    for (const u of await platform.user.findMany({ where: { schoolId: s.schoolId, role: "ADMIN", active: true } })) {
      if (await platform.notification.count({ where: { userId: u.id, title } })) continue;
      await platform.notification.create({ data: { schoolId: s.schoolId, userId: u.id, title, body: "Renouvelez votre abonnement pour éviter une interruption. Vos données sont conservées.", link: "/abonnement" } });
      sent++;
    }
  }
  return sent;
}
