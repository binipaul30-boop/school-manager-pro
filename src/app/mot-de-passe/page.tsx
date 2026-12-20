import Link from "next/link";
import { requireSession } from "@/lib/auth";
import Err from "@/components/Err";
import { changePassword } from "./actions";

export default async function Page(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  const u = (await requireSession()).user;
  const c = "mt-1 w-full rounded border p-2";
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-4">
      <form action={changePassword} className="w-full max-w-sm space-y-3 rounded-xl border bg-white p-6 shadow">
        <h1 className="text-xl font-bold text-navy-800">{u.mustChangePassword ? "Choisissez votre mot de passe" : "Changer mon mot de passe"}</h1>
        {u.mustChangePassword && <p className="text-sm text-slate-600">Le mot de passe temporaire doit être remplacé avant de continuer.</p>}
        <Err msg={searchParams.error} />
        <label className="block text-sm">Mot de passe actuel<input name="current" type="password" required autoComplete="current-password" className={c} /></label>
        <label className="block text-sm">Nouveau mot de passe<input name="next" type="password" required minLength={10} autoComplete="new-password" className={c} /></label>
        <label className="block text-sm">Confirmation<input name="confirm" type="password" required autoComplete="new-password" className={c} /></label>
        <p className="text-xs text-slate-500">10 caractères minimum, avec majuscule, minuscule et chiffre.</p>
        <button className="w-full rounded bg-navy-700 py-2 font-medium text-white">Enregistrer</button>
        {!u.mustChangePassword && <Link href="/" className="block text-center text-sm underline">Annuler</Link>}
      </form>
    </main>
  );
}
