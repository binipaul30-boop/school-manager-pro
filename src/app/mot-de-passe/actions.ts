"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { platformDb } from "@/lib/platformDb";
import { audit, hashPassword, requireSession, startSession, verifyPassword } from "@/lib/auth";
import { passwordSchema } from "@/lib/password";
import { back } from "@/lib/flash";

export async function changePassword(fd: FormData) {
  const u = (await requireSession()).user;
  const p = z.object({ current: z.string().min(1, "Saisissez votre mot de passe actuel"), next: passwordSchema, confirm: z.string() }).safeParse(Object.fromEntries(fd));
  if (!p.success) back("/mot-de-passe", p.error.issues[0].message);
  const v = p.data!;
  if (v.next !== v.confirm) back("/mot-de-passe", "La confirmation ne correspond pas au nouveau mot de passe.");
  if (!(await verifyPassword(v.current, u.passwordHash))) { await audit({ userId: u.id, action: "PASSWORD_CHANGE_FAILED", entity: "User", entityId: u.id }); back("/mot-de-passe", "Mot de passe actuel incorrect."); }
  if (v.next === v.current) back("/mot-de-passe", "Le nouveau mot de passe doit être différent de l'ancien.");
  const updated = await platformDb.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(v.next), mustChangePassword: false, passwordChangedAt: new Date() } });
  await audit({ userId: u.id, action: "PASSWORD_CHANGED", entity: "User", entityId: u.id });
  await startSession(updated); // les autres sessions ouvertes de ce compte sont invalidées
  redirect("/");
}
