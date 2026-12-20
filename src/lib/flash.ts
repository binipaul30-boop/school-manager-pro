import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { UserError } from "./errors";

/** Retour vers un écran avec un message d'erreur affichable. */
export const back = (to: string, msg: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);

/** Exécute une action ; les erreurs « utilisateur » deviennent un message, les autres restent des erreurs serveur. */
export async function run(to: string, fn: () => Promise<string | void>) {
  let next: string | void;
  try { next = await fn(); } catch (e) {
    if (e instanceof UserError) back(to, e.message);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(to, "Cet élément existe déjà.");
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") back(to, "Un autre utilisateur a modifié ce dossier au même moment : réessayez.");
    throw e;
  }
  if (next) redirect(next);
}

export function parse<S extends z.ZodTypeAny>(schema: S, fd: FormData): z.infer<S> {
  const r = schema.safeParse(Object.fromEntries(fd));
  if (!r.success) throw new UserError(r.error.issues[0].message);
  return r.data;
}
