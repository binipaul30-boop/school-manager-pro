"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { audit, hashPassword, requireSuperAdmin } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import { provisionSchool } from "@/lib/provision";
import { confirmPayment, requestPayment } from "@/lib/billing";
import { generateTempPassword } from "@/lib/password";
import { FEATURES } from "@/lib/features";
import { back, run, parse } from "@/lib/flash";
import { UserError } from "@/lib/errors";

export type Created = { error?: string; email?: string; password?: string } | undefined;
const schoolSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,20}$/, "Code : 2 à 20 lettres, chiffres ou tirets"),
  name: z.string().trim().min(2, "Nom trop court").max(100), planId: z.string().min(1), trialDays: z.coerce.number().int().min(0).max(365),
  adminName: z.string().trim().min(2, "Nom de l'administrateur requis"), adminEmail: z.string().email("E-mail invalide"),
});

export async function createSchool(_: Created, fd: FormData): Promise<Created> {
  const me = await requireSuperAdmin();
  const r = schoolSchema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const password = generateTempPassword();
  try {
    const school = await provisionSchool(platformDb, { ...r.data, passwordHash: await hashPassword(password) });
    await audit({ userId: me.id, action: "CREATE", entity: "School", entityId: school.id });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "Ce code d'établissement ou cette adresse e-mail existe déjà." };
    throw e;
  }
  revalidatePath("/plateforme");
  return { email: r.data.adminEmail.toLowerCase(), password };
}

export async function updateSchool(fd: FormData) {
  const me = await requireSuperAdmin(), id = String(fd.get("id")), to = `/plateforme/${id}`;
  await run(to, async () => {
    const v = parse(z.object({ name: z.string().trim().min(2), status: z.enum(["ACTIVE", "SUSPENDED"]), planId: z.string().min(1), periodEnd: z.coerce.date(), graceDays: z.coerce.number().int().min(0).max(90) }), fd);
    await platformDb.school.update({ where: { id }, data: { name: v.name, status: v.status } });
    const data = { planId: v.planId, currentPeriodEnd: new Date(v.periodEnd.getTime() + 86_399_000), graceDays: v.graceDays };
    await platformDb.subscription.upsert({ where: { schoolId: id }, create: { schoolId: id, ...data }, update: data });
    await audit({ userId: me.id, action: "UPDATE", entity: "School", entityId: id, after: { status: v.status, planId: v.planId } });
    return to;
  });
}

/** Règlement reçu hors ligne (espèces, virement), saisi par le super administrateur. */
export async function recordPayment(fd: FormData) {
  const me = await requireSuperAdmin(), id = String(fd.get("id")), to = `/plateforme/${id}`;
  await run(to, async () => {
    const reference = String(fd.get("reference") ?? "");
    let pay = reference ? await platformDb.subscriptionPayment.findFirst({ where: { reference, schoolId: id } }) : null;
    if (reference && !pay) throw new UserError("Commande introuvable.");
    pay ??= await requestPayment(platformDb, id, String(fd.get("planId")), Number(fd.get("months")));
    const r = await confirmPayment(platformDb, { reference: pay.reference, amount: pay.amount, eventId: `manual-${pay.reference}` });
    if (r !== "confirmed") throw new UserError("Ce paiement a déjà été traité.");
    await audit({ userId: me.id, action: "VALIDATE", entity: "SubscriptionPayment", entityId: pay.id });
    return to;
  });
}

export async function savePlan(fd: FormData) {
  const me = await requireSuperAdmin(), id = String(fd.get("id"));
  const price = Number(fd.get("priceMonthly"));
  if (!Number.isInteger(price) || price < 0) back("/plateforme/forfaits", "Prix invalide.");
  const features = fd.getAll("features").map(String).filter((f) => (FEATURES as readonly string[]).includes(f));
  await platformDb.plan.update({ where: { id }, data: { priceMonthly: price, features } });
  await audit({ userId: me.id, action: "UPDATE", entity: "Plan", entityId: id });
  revalidatePath("/plateforme/forfaits");
}
