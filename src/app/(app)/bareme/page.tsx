import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import Err from "@/components/Err";
import { addFee, deleteFee } from "./actions";

const KIND: Record<string, string> = { REGISTRATION: "Inscription", TUITION: "Scolarité", CANTEEN: "Cantine", TRANSPORT: "Transport", OTHER: "Autre" };
export default async function Fees(props: { searchParams: Promise<{ year?: string; error?: string }> }) {
  const sp = await props.searchParams;
  const user = await authorize("settings", "read");
  const [years, levels] = await Promise.all([db.academicYear.findMany({ orderBy: { startsOn: "desc" } }), db.level.findMany({ orderBy: { rank: "asc" } })]);
  const year = years.find((y) => y.id === sp.year) ?? years.find((y) => y.current) ?? years[0];
  if (!year) return <p className="rounded bg-amber-50 p-4">Créez d’abord une année scolaire.</p>;
  const items = await db.feeItem.findMany({ where: { yearId: year.id }, orderBy: [{ levelCode: "asc" }, { kind: "asc" }] });
  const edit = can(user.role, "settings", "create");
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Barème des frais</h1>
      <form className="mb-4 flex gap-2 text-sm"><select name="year" defaultValue={year.id} className="rounded border p-2">{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select><button className="rounded border px-3">Afficher</button></form>
      <Err msg={sp.error} />
      <p className="mb-3 text-sm text-slate-500">Ces lignes sont appliquées à chaque nouvelle inscription validée de l’année. Les charges déjà générées ne changent pas.</p>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Type</th><th>Intitulé</th><th>Niveau</th><th>Montant (FCFA)</th><th></th></tr></thead><tbody>
        {items.map((i) => (<tr key={i.id} className="border-t"><td className="p-3">{KIND[i.kind]}</td><td>{i.label}</td><td>{i.levelCode ?? "Tous"}</td><td>{i.amount.toLocaleString("fr-FR")}</td>
          <td className="p-2">{can(user.role, "settings", "delete") && <form action={deleteFee}><input type="hidden" name="id" value={i.id} /><button className="rounded border border-red-300 px-2 py-1 text-red-700">Supprimer</button></form>}</td></tr>))}
        {!items.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucune ligne de barème pour cette année.</td></tr>}</tbody></table></div>
      {edit && (<form action={addFee} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-4"><input type="hidden" name="yearId" value={year.id} />
        <label className="text-sm">Type<select name="kind" className="mt-1 w-full rounded border p-2">{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm">Intitulé<input name="label" required className="mt-1 w-full rounded border p-2" /></label>
        <label className="text-sm">Niveau<select name="levelCode" defaultValue="" className="mt-1 w-full rounded border p-2"><option value="">Tous</option>{levels.map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}</select></label>
        <label className="text-sm">Montant<input name="amount" type="number" min="1" step="1" required className="mt-1 w-full rounded border p-2" /></label>
        <div className="sm:col-span-4"><button className="rounded bg-navy-700 px-4 py-2 text-white">Ajouter la ligne</button></div></form>)}
    </>
  );
}
