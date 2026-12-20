import Link from "next/link";
import { redirect } from "next/navigation";
import { endSession, requireSuperAdmin } from "@/lib/auth";

async function signOut() { "use server"; await endSession(); redirect("/login"); }

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireSuperAdmin();
  return (
    <div className="min-h-screen">
      <nav className="flex flex-wrap items-center gap-4 bg-navy-900 p-4 text-slate-200">
        <strong className="text-sky-400">PLATEFORME</strong>
        <Link href="/plateforme">Établissements</Link><Link href="/plateforme/forfaits">Forfaits</Link><Link href="/mot-de-passe">Mot de passe</Link>
        <form action={signOut} className="ml-auto"><button>Déconnexion</button></form>
      </nav>
      <main className="mx-auto max-w-4xl p-4 md:p-8">{children}</main>
    </div>
  );
}
