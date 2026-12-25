"use server";
import { currentSchoolId } from "@/lib/tenant";
import { db } from "@/lib/db";
import { audit, authorize } from "@/lib/auth";
import { run } from "@/lib/flash";
import { UserError } from "@/lib/errors";

const OPTS = { "grades.absence": ["EXCLUDE", "ZERO"], "grades.rank": ["STANDARD", "DENSE"], "grades.method": ["WEIGHTED", "SIMPLE"] } as const;
export async function saveRules(fd: FormData) {
  const u = await authorize("settings", "update");
  await run("/regles", async () => {
    const entries = Object.entries(OPTS).map(([k, allowed]) => { const v = String(fd.get(k)); if (!(allowed as readonly string[]).includes(v)) throw new UserError("Valeur de règle invalide."); return [k, v] as const; });
    const schoolId = await currentSchoolId();
    await db.$transaction(entries.map(([key, value]) => db.setting.upsert({ where: { schoolId_key: { schoolId, key } }, create: { key, value }, update: { value } })));
    await audit({ userId: u.id, action: "UPDATE_RULES", entity: "Setting", after: Object.fromEntries(entries) });
    return "/regles?ok=1";
  });
}
