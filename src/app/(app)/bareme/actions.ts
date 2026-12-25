"use server";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { parse, run } from "@/lib/flash";
import { feeSchema } from "@/lib/validation";

export async function addFee(fd: FormData) {
  const u = await authorize("settings", "create");
  await run("/bareme", async () => {
    const v = parse(feeSchema, fd);
    const f = await db.feeItem.create({ data: v });
    await audit({ userId: u.id, action: "CREATE", entity: "FeeItem", entityId: f.id, after: { label: v.label, amount: v.amount, levelCode: v.levelCode ?? null } });
    return `/bareme?year=${v.yearId}`;
  });
}
/** Supprimer une ligne de barème ne modifie pas les charges déjà générées pour les élèves. */
export async function deleteFee(fd: FormData) {
  const u = await authorize("settings", "delete");
  const id = String(fd.get("id"));
  const f = await db.feeItem.delete({ where: { id } });
  await audit({ userId: u.id, action: "DELETE", entity: "FeeItem", entityId: id, before: { label: f.label, amount: f.amount } });
  await run("/bareme", async () => `/bareme?year=${f.yearId}`);
}
