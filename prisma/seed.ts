/** Forfaits, super administrateur et (avec --demo) deux établissements FICTIFS. À exécuter après les migrations. */
import { makeClient } from "../src/lib/prismaClient";
import { hashPassword } from "../src/lib/hash";
import { PLANS, provisionSchool } from "../src/lib/provision";
import { passwordSchema } from "../src/lib/password";

const db = makeClient(process.env.DATABASE_PLATFORM_URL);
const demo = process.argv.includes("--demo");

async function main() {
  for (const p of PLANS) await db.plan.upsert({ where: { code: p.code }, update: {}, create: p });

  const email = (process.env.PLATFORM_ADMIN_EMAIL ?? "plateforme@school.local").toLowerCase();
  const pwd = passwordSchema.safeParse(process.env.SEED_ADMIN_PASSWORD);
  if (!pwd.success) throw new Error("SEED_ADMIN_PASSWORD absent ou trop faible (10 caractères, majuscule, minuscule, chiffre).");
  if (!(await db.user.findUnique({ where: { email } })))
    await db.user.create({ data: { email, name: "Super administrateur", role: "SUPER_ADMIN", schoolId: null, passwordHash: await hashPassword(pwd.data), mustChangePassword: true } });

  if (demo) {
    const premium = await db.plan.findUniqueOrThrow({ where: { code: "PREMIUM" } });
    for (const [code, name] of [["DEMO-A", "École de démonstration A"], ["DEMO-B", "École de démonstration B"]]) {
      if (await db.school.findUnique({ where: { code } })) continue;
      await provisionSchool(db, { code, name, planId: premium.id, trialDays: 30, adminName: "Administrateur", adminEmail: `admin@${code.toLowerCase()}.local`, passwordHash: await hashPassword(pwd.data) });
    }
  }
}
main().finally(() => db.$disconnect());
