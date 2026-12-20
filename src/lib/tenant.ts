/**
 * L'établissement courant vient TOUJOURS de la session relue en base : jamais d'un formulaire ni d'une URL.
 * Les scripts et les tests le fixent explicitement avec withSchool().
 */
import { AsyncLocalStorage } from "node:async_hooks";

const store = new AsyncLocalStorage<string>();
export const withSchool = <T>(schoolId: string, fn: () => Promise<T>) => store.run(schoolId, async () => await fn());

export async function currentSchoolId(): Promise<string> {
  const forced = store.getStore();
  if (forced) return forced;
  const { sessionContext } = await import("./session");
  const ctx = await sessionContext();
  if (!ctx?.schoolId) throw new Error("Aucun établissement dans la session.");
  if (ctx.blocked) throw new Error("Accès suspendu : abonnement expiré ou établissement suspendu.");
  return ctx.schoolId;
}
