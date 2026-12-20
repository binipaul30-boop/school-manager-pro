import "server-only";
import { SignJWT } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Prisma, User } from "@prisma/client";
import { platformDb } from "./platformDb";
import { can, type Action, type Resource } from "./permissions";
import { hasFeature, type Feature } from "./features";
import { COOKIE, sessionContext, sessionKey } from "./session";
import { checkCredentials } from "./login";
import { clientIp } from "./ip";

export { hashPassword, verifyPassword } from "./hash";

const TTL = 8 * 3600; // 8 h
const ip = async () => clientIp((await headers()).get("x-forwarded-for"));

export async function audit(a: { userId?: string | null; action: string; entity?: string; entityId?: string; before?: Prisma.InputJsonValue; after?: Prisma.InputJsonValue }) {
  const u = a.userId ? await platformDb.user.findUnique({ where: { id: a.userId }, select: { schoolId: true } }) : null;
  await platformDb.auditLog.create({ data: { ...a, ip: await ip(), schoolId: u?.schoolId ?? null } });
}

/** Retourne null si identifiants invalides ou trop d'essais (message volontairement unique). */
export async function login(email: string, password: string): Promise<User | null> {
  const user = await checkCredentials(email, password, await ip());
  if (user) await audit({ userId: user.id, action: "LOGIN", entity: "User", entityId: user.id });
  else {
    const known = await platformDb.user.findUnique({ where: { email: email.toLowerCase().trim() }, select: { id: true } });
    await audit({ userId: known?.id, action: "LOGIN_FAILED", entity: "User", entityId: known?.id });
  }
  return user;
}

/** Session enregistrée en base : elle peut être révoquée côté serveur. */
export async function startSession(user: User) {
  const s = await platformDb.session.create({ data: { userId: user.id, expiresAt: new Date(Date.now() + TTL * 1000), ip: await ip(), userAgent: (await headers()).get("user-agent")?.slice(0, 200) } });
  const token = await new SignJWT({ sid: s.id }).setSubject(user.id).setIssuedAt().setExpirationTime(`${TTL}s`).setProtectedHeader({ alg: "HS256" }).sign(sessionKey());
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TTL });
}
export async function endSession() {
  const ctx = await sessionContext();
  if (ctx) await platformDb.session.update({ where: { id: ctx.sessionId }, data: { revokedAt: new Date() } });
  (await cookies()).delete(COOKIE);
}

/** Utilisateur d'un établissement à jour de son abonnement ; null sinon (routes d'API). */
export async function currentUser(): Promise<User | null> {
  const ctx = await sessionContext();
  return ctx && ctx.schoolId && !ctx.blocked ? ctx.user : null;
}
/** Tout utilisateur connecté, plateforme comprise (connexion, changement de mot de passe). */
export async function requireSession() {
  const ctx = await sessionContext();
  if (!ctx) redirect("/login");
  return ctx;
}
export async function requireUser() {
  const ctx = await requireSession();
  if (!ctx.schoolId) redirect("/plateforme");
  if (ctx.blocked) redirect("/abonnement");
  return ctx.user;
}
export async function requireSuperAdmin() {
  const ctx = await requireSession();
  if (ctx.user.role !== "SUPER_ADMIN" || ctx.schoolId) redirect("/");
  if (ctx.user.mustChangePassword) redirect("/mot-de-passe");
  return ctx.user;
}

/** Forfait d'abord, puis rôle. Utilisé par les routes d'API et les menus. */
export async function allowed(u: User, res: Resource, action: Action) {
  const ctx = await sessionContext();
  return !!ctx && hasFeature(ctx.features, res) && can(u.role, res, action);
}
export async function requireFeature(f: Feature) {
  const ctx = await requireSession();
  if (!hasFeature(ctx.features, f)) throw new Error("Module non compris dans votre forfait.");
}
/** À appeler au début de CHAQUE page et action serveur : le contrôle ne repose jamais sur l'interface. */
export async function authorize(res: Resource, action: Action) {
  const u = await requireUser();
  if (!(await allowed(u, res, action))) throw new Error("Accès refusé");
  return u;
}

/** Restriction par ligne : quels élèves (inscriptions) l'utilisateur peut-il voir ? */
export function enrollmentScope(u: User): Prisma.EnrollmentWhereInput {
  switch (u.role) {
    case "PARENT":  return { student: { guardians: { some: { guardian: { user: { id: u.id } } } } } };
    case "STUDENT": return { studentId: u.studentId ?? "none" };
    case "TEACHER": return { classroom: { subjects: { some: { teacherId: u.teacherId ?? "none" } } } };
    default:        return {};
  }
}
