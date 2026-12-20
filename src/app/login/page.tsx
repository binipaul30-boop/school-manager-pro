import { redirect } from "next/navigation";
import { z } from "zod";
import { login, startSession } from "@/lib/auth";
import { sessionContext } from "@/lib/session";

async function signIn(fd: FormData) {
  "use server";
  const p = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(Object.fromEntries(fd));
  const user = p.success ? await login(p.data.email, p.data.password) : null;
  if (!user) redirect("/login?error=1");
  await startSession(user);
  redirect("/");
}

export default async function LoginPage(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  if (await sessionContext()) redirect("/");
  return (
    <main className="min-h-screen grid place-items-center bg-navy-900 p-4">
      <form action={signIn} className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4">
        <h1 className="text-xl font-bold text-navy-800">SCHOOL MANAGER PRO</h1>
        {searchParams.error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-700">Identifiants incorrects ou compte temporairement verrouillé.</p>}
        <label className="block text-sm">Adresse e-mail<input name="email" type="email" required autoComplete="username" className="mt-1 w-full rounded border p-2" /></label>
        <label className="block text-sm">Mot de passe<input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded border p-2" /></label>
        <button className="w-full rounded bg-navy-700 py-2 font-medium text-white hover:bg-navy-800">Se connecter</button>
      </form>
    </main>
  );
}
