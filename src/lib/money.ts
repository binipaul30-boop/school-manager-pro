// Calculs financiers PURS (FCFA entiers) : testables sans serveur, partagés par les pages et les actions.
export const fcfa = (n: number) => n.toLocaleString("fr-FR").replace(/\u202f/g, " ") + " FCFA";

const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const T = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
function lt100(n: number, final: boolean): string {
  if (n < 17) return U[n];
  if (n < 20) return "dix-" + U[n - 10];
  const t = Math.floor(n / 10), u = n % 10;
  if (t <= 6) return u === 0 ? T[t] : u === 1 ? T[t] + " et un" : T[t] + "-" + U[u];
  if (t === 7) return u === 1 ? "soixante et onze" : "soixante-" + lt100(10 + u, final);
  if (t === 8) return u === 0 ? "quatre-vingt" + (final ? "s" : "") : "quatre-vingt-" + U[u];
  return "quatre-vingt-" + lt100(10 + u, final);
}
/** final = le groupe termine le nombre ou précède « million » : « cents » et « quatre-vingts » prennent alors leur s. */
function lt1000(n: number, final: boolean): string {
  const h = Math.floor(n / 100), r = n % 100, out: string[] = [];
  if (h) out.push(h === 1 ? "cent" : U[h] + " cent" + (r === 0 && final ? "s" : ""));
  if (r) out.push(lt100(r, final));
  return out.join(" ");
}
/** Montant en lettres (français), jusqu'à 999 999 999. Ex. 75500 → « soixante-quinze mille cinq cents ». */
export function amountInWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) throw new RangeError("Montant hors limites");
  if (n === 0) return "zéro";
  const mil = Math.floor(n / 1_000_000), mille = Math.floor((n % 1_000_000) / 1000), rest = n % 1000, parts: string[] = [];
  if (mil) parts.push(lt1000(mil, true) + (mil === 1 ? " million" : " millions"));
  if (mille) parts.push(mille === 1 ? "mille" : lt1000(mille, false) + " mille");
  if (rest) parts.push(lt1000(rest, true));
  return parts.join(" ");
}

export const receiptNo = (yearLabel: string, n: number) => `REC-${yearLabel.slice(0, 4)}-${String(n).padStart(6, "0")}`;
export const invoiceNo = (yearLabel: string, n: number) => `FAC-${yearLabel.slice(0, 4)}-${String(n).padStart(6, "0")}`;

/** Remise : pourcentage ou montant fixe, calculée sur la base (arrondie au franc) ; null si invalide. */
export function discountAmount(base: number, type: "PERCENT" | "AMOUNT", value: number): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  if (type === "PERCENT") return value > 100 ? null : Math.round((base * value) / 100);
  return Number.isInteger(value) ? value : null;
}

export type Charge = { kind: string; amount: number };
export type Pay = { kind: string; amount: number };
/** Situation : dû = frais − remises (les remises portent sur la scolarité) ; reste par type de frais. */
export function ledger(charges: Charge[], discounts: { amount: number }[], payments: Pay[]) {
  const sum = (a: { amount: number }[]) => a.reduce((s, x) => s + x.amount, 0), kinds = [...new Set(charges.map((c) => c.kind))];
  const disc = sum(discounts), remainingByKind: Record<string, number> = {};
  for (const k of kinds) remainingByKind[k] = sum(charges.filter((c) => c.kind === k)) - (k === "TUITION" ? disc : 0) - sum(payments.filter((p) => p.kind === k));
  const due = sum(charges) - disc, paid = sum(payments);
  return { due, paid, remaining: due - paid, discount: disc, remainingByKind, tuition: sum(charges.filter((c) => c.kind === "TUITION")) };
}

/** Échéancier : montant réparti en n tranches mensuelles ; le reste du franc va à la dernière. */
export function splitInstallments(total: number, n: number, firstDue: Date) {
  if (!Number.isInteger(total) || total <= 0 || !Number.isInteger(n) || n < 1 || n > 10) throw new RangeError("Paramètres d'échéancier invalides");
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(firstDue.getUTCFullYear(), firstDue.getUTCMonth() + i, firstDue.getUTCDate())); return { dueOn: d, amount: i < n - 1 ? base : total - base * (n - 1) }; });
}
/** Les paiements couvrent les tranches dans l'ordre ; en retard = échéance passée et tranche non soldée. */
export function installmentStatus(insts: { dueOn: Date; amount: number }[], paid: number, today: Date) {
  let left = paid;
  return insts.map((i) => { const got = Math.min(left, i.amount); left -= got; const state = got >= i.amount ? "PAID" : i.dueOn < today ? "LATE" : got > 0 ? "PARTIAL" : "UPCOMING"; return { ...i, paidPart: got, state }; });
}
