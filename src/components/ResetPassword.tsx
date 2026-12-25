"use client";
import { useFormState } from "react-dom";
import { resetPassword, type AccountState } from "@/app/(app)/utilisateurs/actions";

export default function ResetPassword({ id }: { id: string }) {
  const [state, action] = useFormState<AccountState, FormData>(resetPassword, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Générer un nouveau mot de passe temporaire ? Les sessions ouvertes de ce compte seront fermées.")) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="rounded border px-3 py-2 text-sm">Réinitialiser le mot de passe</button>
      {state?.error && <p role="alert" className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      {state?.tempPassword && <div role="status" className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">Mot de passe temporaire (affiché une seule fois) :<div className="mt-1 select-all rounded bg-white p-2 font-mono text-lg">{state.tempPassword}</div></div>}
    </form>
  );
}
