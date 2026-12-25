import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/money";
import Err from "@/components/Err";
import FinanceTabs from "@/components/FinanceTabs";
import PrintButton from "@/components/PrintButton";
import ConfirmButton from "@/components/ConfirmButton";
import { closeDay } from "../actions";

const METHOD: Record<string, string> = { CASH: "Espèces", TRANSFER: "Virement", MOBILE_MONEY: "Mobile money", CHEQUE: "Chèque" };
const day = (s: string | undefined, fallback: Date) => { const d = s ? new Date(s + "T00:00:00Z") : fallback; return isNaN(d.getTime()) ? fallback : d; };
export default async function Journal(
  props: { searchParams: Promise<{ from?: string; to?: string; method?: string; error?: string }> }
) {
  const sp = await props.searchParams;
  const user = await authorize("finance", "read");
  if (user.role === "PARENT") return <p className="rounded bg-slate-100 p-4 text-sm">Le journal de caisse est réservé au personnel de l’établissement. Votre situation financière est consultable dans « Finances ».</p>;
  const now = new Date(), today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const from = day(sp.from, new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))), to = day(sp.to, today), end = new Date(to.getTime() + 864e5);
  const mw = sp.method && METHOD[sp.method] ? { method: sp.method as "CASH" } : {};
  const [pays, exps, closures, opIn, opOut] = await Promise.all([
    db.payment.findMany({ where: { paidAt: { gte: from, lt: end }, ...mw }, include: { enrollment: { include: { student: true, classroom: true } } }, orderBy: { paidAt: "asc" } }),
    db.expense.findMany({ where: { spentOn: { gte: from, lt: end }, ...mw }, orderBy: { spentOn: "asc" } }),
    db.cashClosure.findMany({ orderBy: { date: "desc" }, take: 8 }),
    db.payment.aggregate({ _sum: { amount: true }, where: { voidedAt: null, paidAt: { lt: from }, ...mw } }), db.expense.aggregate({ _sum: { amount: true }, where: { voidedAt: null, spentOn: { lt: from }, ...mw } }),
  ]);
  type E = { at: Date; ref: string; label: string; method: string; inn: number; out: number; void: string | null };
  const entries: E[] = [...pays.map((p) => ({ at: p.paidAt, ref: p.receiptNo, label: `${p.enrollment.student.lastName} ${p.enrollment.student.firstName} (${p.enrollment.classroom.name})`, method: p.method, inn: p.amount, out: 0, void: p.voidedAt ? p.voidReason ?? "annulé" : null })), ...exps.map((x) => ({ at: x.spentOn, ref: "Dépense", label: `${x.label} · ${x.category}`, method: x.method, inn: 0, out: x.amount, void: x.voidedAt ? x.voidReason ?? "annulée" : null }))].sort((a, b) => a.at.getTime() - b.at.getTime());
  const opening = (opIn._sum.amount ?? 0) - (opOut._sum.amount ?? 0);
  const tin = entries.filter((e) => !e.void).reduce((s, e) => s + e.inn, 0), tout = entries.filter((e) => !e.void).reduce((s, e) => s + e.out, 0);
  let run = opening;
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Journal de caisse</h1><FinanceTabs current="caisse" /><Err msg={sp.error} />
      <form className="mb-3 flex flex-wrap gap-2 text-sm print:hidden"><label>Du <input type="date" name="from" defaultValue={from.toISOString().slice(0, 10)} className="rounded border p-2" /></label><label>au <input type="date" name="to" defaultValue={to.toISOString().slice(0, 10)} className="rounded border p-2" /></label>
        <select name="method" defaultValue={sp.method ?? ""} className="rounded border p-2"><option value="">Tous les modes</option>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="rounded border px-3">Afficher</button>
        {can(user.role, "finance", "export") && <a className="rounded border px-3 py-2" href={`/api/finances/export?type=journal&from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}${sp.method ? "&method=" + sp.method : ""}`}>Exporter (CSV)</a>}{can(user.role, "finance", "print") && <PrintButton label="Imprimer" />}</form>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Solde d’ouverture", fcfa(opening)], ["Entrées", fcfa(tin)], ["Sorties", fcfa(tout)], ["Solde de clôture", fcfa(opening + tin - tout)]].map(([l, v]) => <div key={l} className="rounded-lg border bg-white p-3"><div className="text-lg font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Date</th><th>Référence</th><th>Libellé</th><th>Mode</th><th className="text-right">Entrée</th><th className="text-right">Sortie</th><th className="text-right">Solde</th></tr></thead><tbody>
        {entries.map((e, i) => { if (!e.void) run += e.inn - e.out; return (<tr key={i} className={`border-t ${e.void ? "text-slate-400" : ""}`}><td className="p-3">{e.at.toLocaleDateString("fr-FR", { timeZone: "UTC" })}</td><td>{e.ref}</td><td>{e.label}{e.void && <span className="ml-2 rounded bg-slate-100 px-1 text-xs">ANNULÉ : {e.void}</span>}</td><td>{METHOD[e.method]}</td><td className={`text-right ${e.void ? "line-through" : ""}`}>{e.inn ? fcfa(e.inn) : ""}</td><td className={`text-right ${e.void ? "line-through" : ""}`}>{e.out ? fcfa(e.out) : ""}</td><td className="text-right">{e.void ? "" : fcfa(run)}</td></tr>); })}
        {!entries.length && <tr><td colSpan={7} className="p-4 text-slate-500">Aucune opération sur cette période.</td></tr>}</tbody></table></div>
      {can(user.role, "finance", "validate") && (<div className="grid gap-4 print:hidden sm:grid-cols-2">
        <form action={closeDay} className="rounded-lg border bg-white p-4 text-sm"><h2 className="mb-2 font-semibold">Clôturer la caisse</h2><p className="mb-2 text-xs text-slate-500">Après clôture, plus aucune écriture ni annulation n’est possible à cette date ou avant.</p>
          <label className="block">Jusqu’au<input name="date" type="date" required defaultValue={today.toISOString().slice(0, 10)} className="mt-1 w-full rounded border p-2" /></label><label className="mt-2 block">Espèces comptées (FCFA)<input name="counted" type="number" min="0" className="mt-1 w-full rounded border p-2" /></label><label className="mt-2 block">Note<input name="note" maxLength={200} className="mt-1 w-full rounded border p-2" /></label>
          <div className="mt-3"><ConfirmButton message="Clôturer la caisse à cette date ? Cette action est définitive." className="rounded bg-navy-700 px-4 py-2 text-white">Clôturer</ConfirmButton></div></form>
        <div className="rounded-lg border bg-white p-4 text-sm"><h2 className="mb-2 font-semibold">Dernières clôtures</h2>{closures.map((c) => (<div key={c.id} className="mb-1 border-b pb-1">{c.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })} · attendu {fcfa(c.expectedCash)}{c.countedCash !== null && <> · compté {fcfa(c.countedCash)} · <span className={c.countedCash === c.expectedCash ? "text-green-700" : "font-semibold text-red-700"}>écart {fcfa(c.countedCash - c.expectedCash)}</span></>}</div>))}{!closures.length && <p className="text-slate-500">Aucune clôture.</p>}</div></div>)}
    </>
  );
}
