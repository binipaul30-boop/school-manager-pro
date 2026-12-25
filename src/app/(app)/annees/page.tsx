import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import Err from "@/components/Err";
import { archiveYear, createYear, setCurrentYear } from "./actions";

const fd = (d: Date) => d.toLocaleDateString("fr-FR");
export default async function Years(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  const user = await authorize("settings", "read");
  const years = await db.academicYear.findMany({ orderBy: { startsOn: "desc" }, include: { _count: { select: { classrooms: true, enrollments: true } } } });
  const edit = can(user.role, "settings", "create");
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-navy-800">Années scolaires</h1>
      <Err msg={searchParams.error} />
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Année</th><th>Période</th><th>Classes</th><th>Inscriptions</th><th>Statut</th><th></th></tr></thead><tbody>
        {years.map((y) => (<tr key={y.id} className="border-t"><td className="p-3 font-medium">{y.label}</td><td>{fd(y.startsOn)} → {fd(y.endsOn)}</td><td>{y._count.classrooms}</td><td>{y._count.enrollments}</td><td>{y.current ? "Courante" : y.archived ? "Archivée" : "Préparée"}</td>
          <td className="space-x-2 p-2">{edit && !y.current && <form action={setCurrentYear} className="inline"><input type="hidden" name="id" value={y.id} /><button className="rounded border px-2 py-1">Définir comme courante</button></form>}
            {edit && !y.current && !y.archived && <form action={archiveYear} className="inline"><input type="hidden" name="id" value={y.id} /><button className="rounded border border-red-300 px-2 py-1 text-red-700">Archiver</button></form>}</td></tr>))}
        {!years.length && <tr><td colSpan={6} className="p-4 text-slate-500">Aucune année.</td></tr>}</tbody></table></div>
      {edit && (
        <form action={createYear} className="max-w-2xl space-y-3 rounded-lg border bg-white p-4"><h2 className="font-semibold">Préparer une nouvelle année</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm">Libellé<input name="label" placeholder="2027-2028" required className="mt-1 w-full rounded border p-2" /></label>
            <label className="text-sm">Début<input name="startsOn" type="date" required className="mt-1 w-full rounded border p-2" /></label>
            <label className="text-sm">Fin<input name="endsOn" type="date" required className="mt-1 w-full rounded border p-2" /></label></div>
          <label className="block text-sm">Copier les classes et le barème de<select name="copyFrom" className="mt-1 w-full rounded border p-2" defaultValue=""><option value="">Ne rien copier</option>{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></label>
          <button className="rounded bg-navy-700 px-4 py-2 text-white">Créer l’année</button><p className="text-xs text-slate-500">Les trois trimestres sont créés automatiquement.</p></form>)}
    </>
  );
}
