import { randomInt } from "node:crypto";
import { z } from "zod";

/** Politique : 10 caractères minimum, avec majuscule, minuscule et chiffre. */
export const passwordSchema = z.string().min(10, "10 caractères minimum").max(128, "128 caractères maximum")
  .regex(/[a-z]/, "Ajoutez une minuscule").regex(/[A-Z]/, "Ajoutez une majuscule").regex(/[0-9]/, "Ajoutez un chiffre");

const SETS = ["abcdefghjkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"]; // sans caractères ambigus (0/O, 1/l/I)
/** Mot de passe temporaire aléatoire (cryptographique), conforme à la politique. */
export function generateTempPassword(len = 12) {
  const all = SETS.join("");
  for (;;) {
    const p = Array.from({ length: len }, () => all[randomInt(all.length)]).join("");
    if (passwordSchema.safeParse(p).success) return p;
  }
}
