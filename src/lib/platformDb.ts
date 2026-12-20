/**
 * Client « plateforme » : il IGNORE la Row-Level Security. Réservé à la connexion, à l'espace SUPER_ADMIN,
 * aux abonnements et aux scripts. Toute autre utilisation est refusée par tests/platform-usage.test.js.
 */
import type { PrismaClient } from "@prisma/client";
import { makeClient } from "./prismaClient";

const g = globalThis as unknown as { platform?: PrismaClient };
function client() {
  if (!process.env.DATABASE_PLATFORM_URL) throw new Error("DATABASE_PLATFORM_URL manquant.");
  return (g.platform ??= makeClient(process.env.DATABASE_PLATFORM_URL));
}
export const platformDb = new Proxy({} as PrismaClient, {
  get: (_, p) => { const c = client(), v = Reflect.get(c, p); return typeof v === "function" ? v.bind(c) : v; },
});
