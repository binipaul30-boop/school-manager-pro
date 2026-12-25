import type { PrismaClient } from "@prisma/client";

export const PLANS = [
  { code: "STARTER", name: "Starter", priceMonthly: 15000, features: ["teachers", "grades", "reports", "absences"] },
  { code: "PRO", name: "Pro", priceMonthly: 30000, features: ["teachers", "grades", "reports", "absences", "staff", "finance", "import", "schedule", "library", "canteen", "transport", "agenda"] },
  { code: "PREMIUM", name: "Premium", priceMonthly: 50000, features: ["teachers", "grades", "reports", "absences", "staff", "finance", "import", "schedule", "exams", "examDocs", "library", "canteen", "transport", "agenda"] },
];
const LEVELS = ["6e", "5e", "4e", "3e", "2nde", "1re", "Tle"];
const SUBJECTS = ["Français", "Mathématiques", "Anglais", "Histoire-Géographie", "SVT", "Physique-Chimie", "EPS", "Éducation civique", "Arts / Musique"];

export type NewSchool = { code: string; name: string; planId: string; trialDays: number; adminName: string; adminEmail: string; passwordHash: string };

/** Crée un établissement complet (essai, niveaux, matières, premier administrateur) en une seule transaction. */
export function provisionSchool(platform: PrismaClient, s: NewSchool) {
  return platform.$transaction(async (tx) => {
    const school = await tx.school.create({ data: { code: s.code, name: s.name } });
    await tx.$executeRaw`SELECT set_config('app.school_id', ${school.id}, true)`;
    await tx.subscription.create({ data: { schoolId: school.id, planId: s.planId, status: "TRIAL", currentPeriodEnd: new Date(Date.now() + s.trialDays * 86_400_000) } });
    await tx.level.createMany({ data: LEVELS.map((code, i) => ({ schoolId: school.id, code, rank: i + 1 })) });
    await tx.subject.createMany({ data: SUBJECTS.map((name) => ({ schoolId: school.id, name })) });
    await tx.setting.create({ data: { schoolId: school.id, key: "school.name", value: s.name } });
    await tx.user.create({ data: { schoolId: school.id, name: s.adminName, email: s.adminEmail.toLowerCase().trim(), role: "ADMIN", passwordHash: s.passwordHash, mustChangePassword: true } });
    return school;
  });
}
