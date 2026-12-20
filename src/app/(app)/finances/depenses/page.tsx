import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fcfa } from "@/lib/money";
import Err from "@/components/Err";
import FinanceTabs from "@/components/FinanceTabs";
import SubmitOnce from "@/components/SubmitOnce";
import ConfirmButton from "@/components/ConfirmButton";
import { recordExpense, voidExpense } from "../actions";

const CAT = ["Salaires", "Fournitures", "Entretien", "Eau et électricité", "Transport", "Cantine", "Équipement", "Autre"];
const METHOD: Record<string, string> = { CASH: "Espèces", TRANSFER: "Virement", MOBILE_MONEY: "Mobile money", CHEQUE: "Chèque" };
const c = "mt-1 w-full rounded border p-2 text-sm";
export default async function Expenses(props: { searchParams: Promise<{ cat?: string; error?: string }> }) {
  const sp = await props.searchParams;
  const user = await authorize("finance", "read");
  if (!can(user.role, "finance", "validate")) return <p className="rounded bg-slate-100 p-4 text-sm">Les dépenses sont réservées à la comptabilité et à la direction.</p>;
  const year = await db.academicYear.findFirst({ where: { current: true } });
  const list = await db.expense.findMany({ where: { ...(year ? { spentOn: { gte: year.startsOn, lte: year.endsOn } } : {}), ...(sp.cat ? { category: sp.cat } : {}) }, orderBy: { spentOn: "desc" }, take: 200 });
  const total = list.filter((e) => !e.voidedAt).reduce((s, e) => s + e.amount, 0);
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Dépenses</h1><FinanceTabs current="depenses" /><Err msg={sp.error} />
      <form className="mb-3 flex gap-2 text-sm"><select name="cat" defaultValue={sp.cat ?? ""} className="rounded border p-2"><option value="">Toutes les catégories</option>{CAT.map((x) => <option key={x}>{x}</option>)}</select><button className="rounded border px-3">Filtrer</button><span className="self-center">Total : <b>{fcfa(total)}</b></span></form>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Date</th><th>Intitulé</th><th>Catégorie</th><th>Mode</th><th className="text-right">Montant</th><th></th></tr></thead><tbody>
        {list.map((e) => (<tr key={e.id} className={`border-t ${e.voidedAt ? "text-slate-400" : ""}`}><td className="p-3">{e.spentOn.toLocaleDateString("fr-FR", { timeZone: "UTC" })}</td><td>{e.label}{e.voidedAt && <span className="ml-2 rounded bg-slate-100 px-1 text-xs">ANNULÉE : {e.voidReason}</span>}</td><td>{e.category}</td><td>{METHOD[e.method]}</td><td className={`text-right ${e.voidedAt ? "line-through" : ""}`}>{fcfa(e.amount)}</td>
          <td className="p-2">{!e.voidedAt && (<form action={voidExpense} className="flex gap-1"><input type="hidden" name="id" value={e.id} /><input name="reason" required minLength={5} placeholder="Motif" className="w-28 rounded border p-1 text-xs" /><ConfirmButton message="Annuler cette dépense ? Elle restera visible et tracée." className="rounded border border-red-300 px-2 text-xs text-red-700">Annuler</ConfirmButton></form>)}</td></tr>))}
        {!list.length && <tr><td colSpan={6} className="p-4 text-slate-500">Aucune dépense.</td></tr>}</tbody></table></div>
      <form action={recordExpense} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-3"><h2 className="font-semibold sm:col-span-3">Enregistrer une dépense</h2>
        <label className="text-sm sm:col-span-2">Intitulé<input name="label" required className={c} /></label><label className="text-sm">Catégorie<select name="category" className={c}>{CAT.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="text-sm">Montant (FCFA)<input name="amount" type="number" min="1" step="1" required className={c} /></label><label className="text-sm">Mode<select name="method" className={c}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label className="text-sm">Date<input name="spentOn" type="date" required className={c} /></label>
        <div className="sm:col-span-3"><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</SubmitOnce></div></form>
    </>
  );
}
