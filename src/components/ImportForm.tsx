"use client";
import { useFormState, useFormStatus } from "react-dom";
import { previewImport, type PreviewState } from "@/app/(app)/import/actions";

const LABEL: Record<string, string> = { students: "Élèves (inscription et parents)", teachers: "Enseignants", staff: "Personnel administratif" };
function Go() { const { pending } = useFormStatus(); return <button disabled={pending} className="rounded bg-navy-700 px-4 py-2 text-white disabled:opacity-50">{pending ? "Analyse du fichier…" : "Analyser le fichier"}</button>; }

export default function ImportForm({ types }: { types: string[] }) {
  const [state, action] = useFormState<PreviewState, FormData>(previewImport, undefined);
  return (
    <form action={action} className="max-w-2xl space-y-3 rounded-lg border bg-white p-4">
      <h2 className="font-semibold">1. Choisir le fichier</h2>
      {state?.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <label className="block text-sm">Type de données<select name="type" className="mt-1 w-full rounded border p-2">{types.map((t) => <option key={t} value={t}>{LABEL[t]}</option>)}</select></label>
      <label className="block text-sm">Fichier Excel (.xlsx) ou CSV<input name="file" type="file" required accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="mt-1 w-full rounded border p-2" /></label>
      <p className="text-xs text-slate-500">5 Mo et 5 000 lignes maximum. La première ligne doit contenir les noms de colonnes. Rien n’est enregistré à cette étape : vous verrez d’abord un rapport.</p>
      <Go />
    </form>
  );
}
