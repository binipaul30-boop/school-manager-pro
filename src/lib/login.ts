import type { User } from "@prisma/client";
import { platformDb } from "./platformDb";
import { hashPassword, needsRehash, verifyPassword } from "./hash";

export const WINDOW_MIN = 15;
export const LIMITS = { pair: 5, ip: 30, account: 50 };

let dummy: Promise<string> | undefined; // égalise le temps de réponse quand le compte n'existe pas

/**
 * Limites sur 15 minutes : par couple (compte, IP) pour qu'un tiers ne puisse pas bloquer un utilisateur,
 * par IP, et par compte toutes IP confondues (attaque distribuée). Sans IP fiable, on limite par compte.
 */
export async function checkCredentials(email: string, password: string, ip: string | null): Promise<User | null> {
  email = email.toLowerCase().trim();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);
  const count = (where: object) => platformDb.loginAttempt.count({ where: { ...where, createdAt: { gte: since } } });
  const blocked = ip
    ? (await count({ email, ip })) >= LIMITS.pair || (await count({ ip })) >= LIMITS.ip || (await count({ email })) >= LIMITS.account
    : (await count({ email })) >= LIMITS.pair;
  if (blocked) return null;

  const user = await platformDb.user.findUnique({ where: { email } });
  const ok = await verifyPassword(password, user?.passwordHash ?? (await (dummy ??= hashPassword("mot-de-passe-inexistant"))));
  if (!user || !user.active || !ok) {
    await platformDb.loginAttempt.create({ data: { email, ip } });
    return null;
  }
  await platformDb.loginAttempt.deleteMany({ where: { email, ip } });
  return platformDb.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date(), ...(needsRehash(user.passwordHash) ? { passwordHash: await hashPassword(password) } : {}) },
  });
}
