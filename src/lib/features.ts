import type { Resource } from "./permissions";

/** Modules vendus par forfait. Les autres ressources (élèves, classes, comptes…) sont toujours incluses. */
export const FEATURES = ["teachers", "grades", "reports", "absences", "staff", "finance", "import", "schedule", "exams", "examDocs", "library", "canteen", "transport", "agenda"] as const;
export type Feature = (typeof FEATURES)[number];
export const FEATURE_LABEL: Record<Feature, string> = {
  teachers: "Enseignants", grades: "Notes", reports: "Bulletins", absences: "Vie scolaire", staff: "Personnel",
  finance: "Finances", import: "Import Excel / CSV", schedule: "Emploi du temps", exams: "Calendrier des examens", examDocs: "Sujets d'examen", library: "Bibliothèque", canteen: "Cantine", transport: "Transport", agenda: "Agenda",
};
export const hasFeature = (features: string[], res: Resource | Feature) => !(FEATURES as readonly string[]).includes(res) || features.includes(res);

export type SubState = "trial" | "active" | "grace" | "expired" | "suspended" | "none";
export function subscriptionState(school: { status: string }, sub: { status: string; currentPeriodEnd: Date; graceDays: number } | null, now = new Date()): SubState {
  if (school.status === "SUSPENDED") return "suspended";
  if (!sub) return "none";
  if (now <= sub.currentPeriodEnd) return sub.status === "TRIAL" ? "trial" : "active";
  return now.getTime() <= sub.currentPeriodEnd.getTime() + sub.graceDays * 86_400_000 ? "grace" : "expired";
}
export const isBlocked = (s: SubState) => s === "expired" || s === "suspended" || s === "none";
