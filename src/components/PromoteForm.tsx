"use client";
import { useFormState, useFormStatus } from "react-dom";
import { promoteStudents, type FormState } from "@/app/(app)/eleves/actions";

type Opt = { id: string; name: string };
function Submit() { const { pending } = useFormStatus(); return <button disabled={pending} className="rounded bg-navy-700 px-4 py-2 text-white disabled:opacity-50">{pending ? "Traitement…" : "Valider les décisions"}</button>; }

export default function PromoteForm({ toYearId, students, upRooms, sameRooms }: { toYearId: string; students: Opt[]; upRooms: Opt[]; sameRooms: Opt[] }) {
  const [state, action] = useFormState<FormState, FormData>(promoteStudents, undefined);
  const sel = "rounded border p-2";
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Enregistrer ces décisions et réinscrire les élèves ?")) e.preventDefault(); }} className="space-y-3">
      <input type="hidden" name="toYearId" value={toYearId} />
      {state?.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <div className="flex flex-wrap gap-3 text-sm">
        <label>Classe d’accueil des admis<select name="upClassroomId" className={sel} defaultValue=""><option value="">—</option>{upRooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label>Classe des redoublants<select name="sameClassroomId" className={sel} defaultValue=""><option value="">—</option>{sameRooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
      </div>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3"></th><th>Élève</th><th>Décision</th></tr></thead><tbody>
        {students.map((s) => (<tr key={s.id} className="border-t"><td className="p-3"><input type="checkbox" name="enrollmentId" value={s.id} defaultChecked /></td><td>{s.name}</td>
          <td><select name={`decision_${s.id}`} defaultValue="PROMOTED" className={sel}><option value="PROMOTED">Passe en classe supérieure</option><option value="REPEAT">Redouble</option><option value="EXCLUDED">Exclu(e)</option></select></td></tr>))}
        {!students.length && <tr><td colSpan={3} className="p-4 text-slate-500">Aucun élève inscrit dans cette classe.</td></tr>}</tbody></table></div>
      {!!students.length && <Submit />}
    </form>
  );
}
