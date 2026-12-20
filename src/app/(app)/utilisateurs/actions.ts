"use server";
import { platformDb } from "@/lib/platformDb";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { audit, authorize, hashPassword } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { parse, run } from "@/lib/flash";
import { generateTempPassword } from "@/lib/password";
import { userSchema } from "@/lib/validation";

export type AccountState = { error?: string; tempPassword?: string; email?: string } | undefined;
const LINK = { TEACHER: "teacherId", STUDENT: "studentId", PARENT: "guardianId" } as const;

/** Un rôle lié exige son lien (enseignant, élève, parent) ; les autres rôles n'en ont pas. */
function links(v: ReturnType<typeof userSchema.parse>) {
  const need = LINK[v.role as keyof typeof LINK];
  if (need && !v[need]) throw new UserError(v.role === "TEACHER" ? "Choisissez l'enseignant concerné." : v.role === "STUDENT" ? "Choisissez l'élève concerné." : "Choisissez le parent concerné.");
  return { teacherId: need === "teacherId" ? v.teacherId! : null, studentId: need === "studentId" ? v.studentId! : null, guardianId: need === "guardianId" ? v.guardianId! : null };
}
async function lastAdminGuard(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.role === "ADMIN" && u.active && (await db.user.count({ where: { role: "ADMIN", active: true, id: { not: userId } } })) === 0)
    throw new UserError("Il doit rester au moins un administrateur actif.");
}
const dupMsg = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return String(e.meta?.target).includes("email") ? "Cette adresse e-mail est déjà utilisée." : "Cette personne a déjà un compte.";
  return null;
};

/** Crée le compte avec un mot de passe temporaire, affiché UNE seule fois à l'administrateur. */
export async function createUser(_: AccountState, fd: FormData): Promise<AccountState> {
  const admin = await authorize("users", "create");
  try {
    const v = parse(userSchema, fd), l = links(v), temp = generateTempPassword();
    const u = await db.user.create({ data: { name: v.name, email: v.email, role: v.role, ...l, passwordHash: await hashPassword(temp), mustChangePassword: true } });
    await audit({ userId: admin.id, action: "CREATE", entity: "User", entityId: u.id, after: { email: v.email, role: v.role } });
    return { tempPassword: temp, email: v.email };
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    const d = dupMsg(e); if (d) return { error: d };
    throw e;
  }
}

export async function updateUser(fd: FormData) {
  const admin = await authorize("users", "update");
  const id = String(fd.get("id"));
  await run(`/utilisateurs/${id}`, async () => {
    const v = parse(userSchema, fd), l = links(v);
    const before = await db.user.findUniqueOrThrow({ where: { id } });
    if (before.id === admin.id && v.role !== before.role) throw new UserError("Vous ne pouvez pas modifier votre propre rôle.");
    if (before.role === "ADMIN" && v.role !== "ADMIN") await lastAdminGuard(id);
    try { await db.user.update({ where: { id }, data: { name: v.name, email: v.email, role: v.role, ...l } }); }
    catch (e) { const d = dupMsg(e); if (d) throw new UserError(d); throw e; }
    await audit({ userId: admin.id, action: "UPDATE", entity: "User", entityId: id, before: { email: before.email, role: before.role }, after: { email: v.email, role: v.role } });
    return `/utilisateurs/${id}`;
  });
}

/** Nouveau mot de passe temporaire : les sessions ouvertes du compte sont invalidées. */
export async function resetPassword(_: AccountState, fd: FormData): Promise<AccountState> {
  const admin = await authorize("users", "update");
  const id = String(fd.get("id"));
  if (id === admin.id) return { error: "Utilisez « Mon mot de passe » pour changer le vôtre." };
  const temp = generateTempPassword();
  const u = await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(temp), mustChangePassword: true, passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null } });
  await platformDb.loginAttempt.deleteMany({ where: { email: u.email } });
  await audit({ userId: admin.id, action: "RESET_PASSWORD", entity: "User", entityId: id });
  return { tempPassword: temp, email: u.email };
}

export async function toggleActive(fd: FormData) {
  const admin = await authorize("users", "update");
  const id = String(fd.get("id"));
  await run(`/utilisateurs/${id}`, async () => {
    if (id === admin.id) throw new UserError("Vous ne pouvez pas désactiver votre propre compte.");
    const u = await db.user.findUniqueOrThrow({ where: { id } });
    if (u.active) await lastAdminGuard(id);
    await db.user.update({ where: { id }, data: { active: !u.active, ...(u.active ? { passwordChangedAt: new Date() } : {}) } });
    await audit({ userId: admin.id, action: u.active ? "DEACTIVATE" : "ACTIVATE", entity: "User", entityId: id });
    return `/utilisateurs/${id}`;
  });
}
