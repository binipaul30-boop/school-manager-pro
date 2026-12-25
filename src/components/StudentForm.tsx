"use client";
import { useFormState, useFormStatus } from "react-dom";
import { createStudent, type FormState } from "@/app/(app)/eleves/actions";

type Room = { id: string; name: string; free: number };
const input = "mt-1 w-full rounded border p-2";
function Submit() { const { pending } = useFormStatus(); return <button disabled={pending} className="rounded bg-navy-700 px-4 py-2 font-medium text-white disabled:opacity-50">{pending ? "Enregistrement…" : "Inscrire l’élève"}</button>; }

export default function StudentForm({ rooms }: { rooms: Room[] }) {
  const [state, action] = useFormState<FormState, FormData>(createStudent, undefined);
  const dup = state?.error?.startsWith("Doublon");
  return (
    <form action={action} className="max-w-3xl space-y-4">
      {state?.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Nom<input name="lastName" required className={input} /></label>
        <label className="text-sm">Prénoms<input name="firstName" required className={input} /></label>
        <label className="text-sm">Sexe<select name="sex" required className={input} defaultValue=""><option value="" disabled>Choisir</option><option value="M">Masculin</option><option value="F">Féminin</option></select></label>
        <label className="text-sm">Date de naissance<input name="birthDate" type="date" className={input} /></label>
        <label className="text-sm">Lieu de naissance<input name="birthPlace" className={input} /></label>
        <label className="text-sm">Nationalité<input name="nationality" defaultValue="Ivoirienne" className={input} /></label>
        <label className="text-sm">Adresse<input name="address" className={input} /></label>
        <label className="text-sm">Contact de l’élève<input name="phone" type="tel" className={input} /></label>
        <label className="text-sm">Établissement d’origine<input name="previousSchool" className={input} /></label>
        <label className="text-sm">Dernière classe fréquentée<input name="lastClass" className={input} /></label>
        <label className="text-sm sm:col-span-2">Classe d’affectation
          <select name="classroomId" required className={input} defaultValue="">
            <option value="" disabled>Choisir</option>
            {rooms.map((r) => <option key={r.id} value={r.id} disabled={r.free <= 0}>{r.name} ({r.free} place{r.free > 1 ? "s" : ""} libre{r.free > 1 ? "s" : ""})</option>)}
          </select></label>
      </div>
      <fieldset className="rounded border p-3"><legend className="px-1 text-sm font-medium">Parent ou tuteur</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Nom<input name="guardianName" required className={input} /></label>
          <label className="text-sm">Contact<input name="guardianPhone" type="tel" required className={input} /></label>
          <label className="text-sm">Lien<input name="guardianRelation" placeholder="Père, mère, oncle…" className={input} /></label>
        </div></fieldset>
      {dup && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="force" /> Inscrire quand même (ce n’est pas un doublon)</label>}
      <Submit />
    </form>
  );
}
