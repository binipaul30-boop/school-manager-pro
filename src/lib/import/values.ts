// Lecture tolérante des valeurs d'une cellule : texte, sexe, date (JJ/MM/AAAA, ISO, numéro de série Excel), téléphone, contrat, statut.
import { norm } from "./columns";

export const isBlank = (v: unknown) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");
export function cleanText(v: unknown, max = 200): string {
  if (v === null || v === undefined || typeof v === "object") return "";
  return String(v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
export function parseSex(v: unknown): "M" | "F" | null {
  const s = norm(v);
  if (["m", "masculin", "garcon", "homme", "h", "g"].includes(s)) return "M";
  if (["f", "feminin", "fille", "femme"].includes(s)) return "F";
  return null;
}
const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};
export type DateResult = { ok: true; iso: string | null } | { ok: false; error: string };
/** Date lue comme JJ/MM/AAAA (usage français) — jamais MM/JJ. Accepte aussi AAAA-MM-JJ, un objet Date et un numéro de série Excel. */
export function parseDate(v: unknown): DateResult {
  if (isBlank(v)) return { ok: true, iso: null };
  const bad = (m = "Format de date non reconnu (JJ/MM/AAAA attendu)"): DateResult => ({ ok: false, error: m });
  if (v instanceof Date) return isNaN(v.getTime()) ? bad("Date invalide") : { ok: true, iso: v.toISOString().slice(0, 10) };
  if (typeof v === "number") {
    if (!(v >= 1 && v < 80000)) return bad("Date invalide");
    return { ok: true, iso: new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10) };
  }
  const t = String(v).trim();
  let m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (m) { const r = iso(+m[3], +m[2], +m[1]); return r ? { ok: true, iso: r } : bad("Date inexistante"); }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) { const r = iso(+m[1], +m[2], +m[3]); return r ? { ok: true, iso: r } : bad("Date inexistante"); }
  return bad();
}
export type PhoneResult = { ok: true; value: string | null; warning?: string } | { ok: false; error: string };
export function parsePhone(v: unknown): PhoneResult {
  if (isBlank(v)) return { ok: true, value: null };
  const numeric = typeof v === "number";
  let s = (numeric ? String(Math.trunc(v as number)) : String(v)).replace(/[\s.\-()]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (!/^\+?\d{8,15}$/.test(s)) return { ok: false, error: "Numéro de téléphone invalide (8 à 15 chiffres)" };
  if (numeric && /^\d{9}$/.test(s)) return { ok: true, value: "0" + s, warning: "Zéro initial restauré (Excel l'avait supprimé) : vérifiez le numéro" };
  return { ok: true, value: s };
}
const lookup = <T extends string>(v: unknown, table: Record<string, T>): T | null => table[norm(v)] ?? null;
export const parseContract = (v: unknown) => lookup(v, { cdi: "CDI", cdd: "CDD", vacataire: "VACATAIRE", vacation: "VACATAIRE", stage: "STAGE", stagiaire: "STAGE" } as const);
export const parseWorkStatus = (v: unknown) => lookup(v, { actif: "ACTIVE", active: "ACTIVE", "en activite": "ACTIVE", conge: "LEAVE", "en conge": "LEAVE", suspendu: "SUSPENDED", parti: "LEFT", "a quitte": "LEFT", demission: "LEFT" } as const);
export const ageYears = (isoDate: string, today: Date) => (today.getTime() - new Date(isoDate + "T00:00:00Z").getTime()) / 3.15576e10;
