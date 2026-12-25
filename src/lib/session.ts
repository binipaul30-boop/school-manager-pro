import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { platformDb } from "./platformDb";
import { isBlocked, subscriptionState } from "./features";

export const COOKIE = "smp_session";
export const sessionKey = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (32 caractères min).");
  return new TextEncoder().encode(s);
};

/** Utilisateur, établissement et abonnement relus en base à chaque requête : révocation et suspension sont immédiates. */
export const sessionContext = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  let sid: string;
  try { sid = String((await jwtVerify(t, sessionKey())).payload.sid ?? ""); } catch { return null; }
  const s = sid ? await platformDb.session.findUnique({ where: { id: sid } }) : null;
  if (!s || s.revokedAt || s.expiresAt < new Date()) return null;
  const user = await platformDb.user.findUnique({ where: { id: s.userId } });
  if (!user || !user.active) return null;
  if (user.passwordChangedAt && s.createdAt < user.passwordChangedAt) return null;
  const school = user.schoolId ? await platformDb.school.findUnique({ where: { id: user.schoolId }, include: { subscription: { include: { plan: true } } } }) : null;
  const state = school ? subscriptionState(school, school.subscription) : null;
  return {
    sessionId: s.id, user, school, schoolId: user.schoolId, state,
    features: school?.subscription?.plan.features ?? [],
    blocked: state !== null && isBlocked(state),
  };
});
