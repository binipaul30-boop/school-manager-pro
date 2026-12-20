// Règles pures de vie scolaire (testables sans serveur).
export const KIND_LABEL: Record<string, string> = { ABSENCE: "Absence", LATE: "Retard", WARNING: "Avertissement", SANCTION: "Sanction", DISTINCTION: "Distinction" };
export const SANCTIONS = ["Blâme", "Retenue", "Travail d'intérêt scolaire", "Exclusion temporaire de cours", "Exclusion temporaire de l'établissement", "Exclusion définitive"] as const;
export const DISTINCTIONS = ["Encouragements", "Félicitations", "Tableau d'honneur", "Prix d'excellence"] as const;
/** Seules ces sanctions exigent le censeur ou l'administrateur ; les autres, tout personnel de vie scolaire habilité. */
export const HEAVY_SANCTIONS: readonly string[] = ["Exclusion temporaire de l'établissement", "Exclusion définitive"];
export const ALERT = { unjustifiedAbsences: 3, lates: 5, windowDays: 30 } as const;

/** Nombre de jours ouvrés (lundi-vendredi) entre deux dates incluses. Indicatif : vacances et jours fériés non connus. */
export function weekdaysBetween(from: Date, to: Date) {
  let n = 0;
  for (let d = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()), end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()); d <= end; d += 864e5) { const w = new Date(d).getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
/** Taux d'absentéisme = jours d'absence / (élèves × jours ouvrés) ; 0 si le dénominateur est nul. */
export const absenteeismRate = (absentDays: number, students: number, weekdays: number) => (students > 0 && weekdays > 0 ? absentDays / (students * weekdays) : 0);

type Rec = { enrollmentId: string; kind: string; date: Date; justified: boolean; voidedAt?: Date | null };
/** Élèves à surveiller : trop d'absences non justifiées ou de retards sur la fenêtre glissante. */
export function alerts(records: Rec[], today: Date) {
  const from = today.getTime() - ALERT.windowDays * 864e5, by = new Map<string, { abs: number; late: number }>();
  for (const r of records) {
    if (r.voidedAt || r.date.getTime() < from || r.date.getTime() > today.getTime() + 864e5) continue;
    const x = by.get(r.enrollmentId) ?? { abs: 0, late: 0 };
    if (r.kind === "ABSENCE" && !r.justified) x.abs++; else if (r.kind === "LATE") x.late++;
    by.set(r.enrollmentId, x);
  }
  return [...by].filter(([, v]) => v.abs >= ALERT.unjustifiedAbsences || v.late >= ALERT.lates).map(([enrollmentId, v]) => ({ enrollmentId, ...v })).sort((a, b) => b.abs + b.late - (a.abs + a.late));
}

const fd = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
/** Texte envoyé aux parents (SMS court ou notification). Aucune donnée inutile : pas de note, pas de situation financière. */
export function parentMessage(p: { school: string; student: string; kind: string; date: Date; sanction?: string | null; minutes?: number | null }) {
  const when = fd(p.date);
  switch (p.kind) {
    case "ABSENCE": return `${p.school} : ${p.student} était absent(e) le ${when}. Merci de justifier cette absence auprès de l'établissement.`;
    case "LATE": return `${p.school} : ${p.student} est arrivé(e) en retard le ${when}${p.minutes ? ` (${p.minutes} min)` : ""}.`;
    case "WARNING": return `${p.school} : ${p.student} a reçu un avertissement le ${when}. Merci de prendre contact avec l'établissement.`;
    case "SANCTION": return `${p.school} : ${p.student} a reçu une sanction (${p.sanction ?? "voir établissement"}) le ${when}. Merci de prendre contact avec l'établissement.`;
    case "DISTINCTION": return `${p.school} : félicitations ! ${p.student} a obtenu une distinction (${p.sanction ?? ""}) le ${when}.`;
    default: return `${p.school} : information concernant ${p.student} (${when}).`;
  }
}
export const smsLength = (s: string) => s.length;
