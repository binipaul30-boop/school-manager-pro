"use client";
import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { createUser, type AccountState } from "@/app/(app)/utilisateurs/actions";
import { ROLE_LABEL } from "@/lib/roles";

type O = { id: string; label: string };
const c = "mt-1 w-full rounded border p-2";
function Submit() { const { pending } = useFormStatus(); return <button disabled={pending} className="rounded bg-navy-700 px-4 py-2 text-white disabled:opacity-50">{pending ? "Création…" : "Créer le compte"}</button>; }

export default function UserForm({ teachers, students, guardians }: { teachers: O[]; students: O[]; guardians: O[] }) {
  const [state, action] = useFormState<AccountState, FormData>(createUser, undefined);
  const [role, setRole] = useState("SECRETARY");
  return (
    <form action={action} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">Créer un compte</h2>
      {state?.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      {state?.tempPassword && (
        <div role="status" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm sm:col-span-2">
          Compte créé pour <b>{state.email}</b>. Mot de passe temporaire (affiché une seule fois, à transmettre à la personne) :
          <div className="mt-1 select-all rounded bg-white p-2 font-mono text-lg">{state.tempPassword}</div>
          Il devra être changé à la première connexion.</div>)}
      <label className="text-sm">Nom complet<input name="name" required className={c} /></label>
      <label className="text-sm">Adresse e-mail<input name="email" type="email" required autoComplete="off" className={c} /></label>
      <label className="text-sm sm:col-span-2">Rôle<select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={c}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {role === "TEACHER" && <label className="text-sm sm:col-span-2">Enseignant (sans compte)<select name="teacherId" required defaultValue="" className={c}><option value="" disabled>Choisir</option>{teachers.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
      {role === "STUDENT" && <label className="text-sm sm:col-span-2">Élève (sans compte)<select name="studentId" required defaultValue="" className={c}><option value="" disabled>Choisir</option>{students.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
      {role === "PARENT" && <label className="text-sm sm:col-span-2">Parent ou tuteur (sans compte)<select name="guardianId" required defaultValue="" className={c}><option value="" disabled>Choisir</option>{guardians.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
      <div className="sm:col-span-2"><Submit /></div>
    </form>
  );
}
