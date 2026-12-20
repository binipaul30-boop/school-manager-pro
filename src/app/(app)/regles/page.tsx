import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { loadRules } from "@/lib/gradesAccess";
import Err from "@/components/Err";
import { saveRules } from "./actions";

export default async function Rules(props: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await props.searchParams;
  const user = await authorize("settings", "read");
  const r = await loadRules(), edit = can(user.role, "settings", "update"), c = "mt-1 w-full rounded border p-2";
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Règles de calcul des notes</h1>
      <p className="mb-4 max-w-2xl text-sm text-slate-500">Ces règles s'appliquent à tout l'établissement et recalculent immédiatement moyennes et rangs. Les moyennes déjà figées par un verrouillage de trimestre ne changent pas.</p>
      <Err msg={sp.error} />{sp.ok && <p className="mb-3 rounded bg-green-50 p-3 text-sm text-green-800">Règles enregistrées.</p>}
      <form action={saveRules} className="grid max-w-2xl gap-3 rounded-lg border bg-white p-4">
        <label className="text-sm">Méthode de moyenne<select name="grades.method" defaultValue={r.method} disabled={!edit} className={c}><option value="WEIGHTED">Pondérée : Σ(note × coefficient) / Σ coefficients</option><option value="SIMPLE">Simple : tous les coefficients valent 1</option></select></label>
        <label className="text-sm">Élève absent à une évaluation<select name="grades.absence" defaultValue={r.absence} disabled={!edit} className={c}><option value="EXCLUDE">L'évaluation est exclue du calcul</option><option value="ZERO">L'absence compte comme 0</option></select></label>
        <label className="text-sm">Ex æquo<select name="grades.rank" defaultValue={r.rank} disabled={!edit} className={c}><option value="STANDARD">Même rang puis saut : 1, 1, 3</option><option value="DENSE">Même rang sans saut : 1, 1, 2</option></select></label>
        {edit && <div><button className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</button></div>}
      </form>
    </>
  );
}
