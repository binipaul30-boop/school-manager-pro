"use client";
import { useFormState } from "react-dom";
import { createSchool } from "./actions";
import SubmitOnce from "@/components/SubmitOnce";

export default function CreateSchool({ plans }: { plans: { id: string; name: string }[] }) {
  const [state, action] = useFormState(createSchool, undefined);
  const c = "rounded border p-2";
  return (
    <form action={action} className="grid gap-2 rounded border bg-white p-4 md:grid-cols-2">
      <h2 className="font-semibold md:col-span-2">Nouvel établissement</h2>
      {state?.error && <p role="alert" className="rounded bg-red-50 p-2 text-red-700 md:col-span-2">{state.error}</p>}
      {state?.password && <p role="status" className="rounded bg-emerald-50 p-2 md:col-span-2">Créé. Administrateur : {state.email} · mot de passe temporaire (affiché une seule fois) : <code>{state.password}</code></p>}
      <input name="code" required placeholder="Code (ex. LYC-COCODY)" className={c} /><input name="name" required placeholder="Nom de l’établissement" className={c} />
      <input name="adminName" required placeholder="Nom de l’administrateur" className={c} /><input name="adminEmail" type="email" required placeholder="E-mail de l’administrateur" className={c} />
      <select name="planId" className={c}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <label className="text-sm">Jours d’essai<input name="trialDays" type="number" defaultValue={30} min={0} max={365} className={`${c} ml-2 w-24`} /></label>
      <SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white md:col-span-2">Créer</SubmitOnce>
    </form>
  );
}
