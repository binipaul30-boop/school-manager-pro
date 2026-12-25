import { hash, verify } from "@node-rs/argon2";
import bcrypt from "bcryptjs";

// Argon2id (paramètres OWASP : 19 Mio, 2 itérations). Les anciens condensats bcrypt restent acceptés puis sont re-hachés.
export const hashPassword = (p: string) => hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export const needsRehash = (h: string) => !h.startsWith("$argon2id$");
export async function verifyPassword(p: string, h: string) {
  try { return h.startsWith("$argon2") ? await verify(h, p) : await bcrypt.compare(p, h); } catch { return false; }
}
