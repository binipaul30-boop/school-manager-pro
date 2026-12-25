// Moteur de calcul PUR (aucune dépendance serveur) : utilisé côté serveur ET dans le tableau de saisie.
export type Rules = { absence: "EXCLUDE" | "ZERO"; rank: "STANDARD" | "DENSE"; method: "WEIGHTED" | "SIMPLE" };
export const DEFAULT_RULES: Rules = { absence: "EXCLUDE", rank: "STANDARD", method: "WEIGHTED" };
export type Ev = { id: string; coef: number; max: number };
export type G = { score: number | null; absent: boolean };

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Moyenne /20 d'un élève dans une matière. Notes ramenées à /20 ; absence exclue du calcul ou comptée 0 selon la règle. */
export function subjectAverage(evs: Ev[], grades: Map<string, G>, rules: Rules): number | null {
  let sum = 0, w = 0;
  for (const e of evs) {
    const g = grades.get(e.id);
    if (!g) continue;
    let x: number;
    if (g.absent) { if (rules.absence !== "ZERO") continue; x = 0; }
    else if (g.score === null) continue;
    else x = g.score;
    const c = rules.method === "SIMPLE" ? 1 : e.coef;
    sum += (x / e.max) * 20 * c; w += c;
  }
  return w > 0 ? sum / w : null;
}

/** Moyenne générale pondérée par les coefficients des matières ; les matières sans note sont ignorées. */
export function generalAverage(items: { avg: number | null; coef: number }[]): number | null {
  let s = 0, w = 0;
  for (const i of items) if (i.avg !== null) { s += i.avg * i.coef; w += i.coef; }
  return w > 0 ? s / w : null;
}

/** Rangs : mêmes moyennes (au centième) = même rang. STANDARD : 1,1,3 — DENSE : 1,1,2. Sans moyenne : pas de rang. */
export function ranks(items: { id: string; value: number | null }[], method: Rules["rank"]): Map<string, number> {
  const S = items.filter((i) => i.value !== null).sort((a, b) => b.value! - a.value!);
  const out = new Map<string, number>();
  let last: number | null = null, rk = 0;
  S.forEach((x, i) => { const k = Math.round(x.value! * 100); if (k !== last) { rk = method === "DENSE" ? rk + 1 : i + 1; last = k; } out.set(x.id, rk); });
  return out;
}

export function appreciation(avg: number | null): string {
  if (avg === null) return "";
  return avg >= 16 ? "Excellent" : avg >= 14 ? "Très bien" : avg >= 12 ? "Bien" : avg >= 10 ? "Assez bien" : avg >= 8 ? "Insuffisant" : "Très insuffisant";
}

export function stats(values: number[]) {
  if (!values.length) return null;
  const pass = values.filter((v) => v >= 10).length;
  return { n: values.length, mean: values.reduce((a, b) => a + b, 0) / values.length, min: Math.min(...values), max: Math.max(...values), pass, fail: values.length - pass, rate: Math.round((pass / values.length) * 100) };
}

/** Lecture d'une saisie : vide = effacer, A = absent, sinon nombre entre 0 et le barème (2 décimales max). */
export function parseScore(raw: string, max: number): { ok: true; score: number | null; absent: boolean } | { ok: false; error: string } {
  const t = raw.trim().replace(",", ".");
  if (t === "") return { ok: true, score: null, absent: false };
  if (/^a(bs\.?)?$/i.test(t)) return { ok: true, score: null, absent: true };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false, error: "Saisissez un nombre (2 décimales max) ou A pour absent." };
  const v = Number(t);
  if (v > max) return { ok: false, error: `La note doit être comprise entre 0 et ${max}.` };
  return { ok: true, score: v, absent: false };
}
