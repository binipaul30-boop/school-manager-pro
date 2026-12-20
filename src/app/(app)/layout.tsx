import Link from "next/link";
import { redirect } from "next/navigation";
import { requireSession, requireUser, endSession, audit } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, type Resource } from "@/lib/permissions";
import { hasFeature } from "@/lib/features";

const NAV: { href: string; label: string; res: Resource; ready: boolean }[] = [
  { href: "/mon-espace", label: "Mon espace", res: "dashboard", ready: true },
  { href: "/", label: "Tableau de bord", res: "dashboard", ready: true },
  { href: "/eleves", label: "Élèves et inscriptions", res: "students", ready: true },
  { href: "/classes", label: "Classes et effectifs", res: "classes", ready: true },
  { href: "/enseignants", label: "Enseignants", res: "teachers", ready: true },
  { href: "/personnel", label: "Personnel", res: "staff", ready: true },
  { href: "/notes", label: "Notes", res: "grades", ready: true },
  { href: "/bulletins", label: "Bulletins", res: "reports", ready: true },
  { href: "/vie-scolaire", label: "Absences et discipline", res: "absences", ready: true },
  { href: "/finances", label: "Scolarité et finances", res: "finance", ready: true },
  { href: "/regles", label: "Règles de calcul des notes", res: "settings", ready: true },
  { href: "/examens", label: "Examens et sujets", res: "exams", ready: true },
  { href: "/import", label: "Import Excel / CSV", res: "students", ready: true },
  { href: "/emploi-du-temps", label: "Emploi du temps", res: "schedule", ready: true },
  { href: "/services/bibliotheque", label: "Bibliothèque", res: "library", ready: true },
  { href: "/services/prets", label: "Prêts de livres", res: "library", ready: true },
  { href: "/services/cantine", label: "Cantine", res: "canteen", ready: true },
  { href: "/services/transport", label: "Transport", res: "transport", ready: true },
  { href: "/services/agenda", label: "Agenda", res: "agenda", ready: true },
  { href: "/services/salles", label: "Salles", res: "classes", ready: true },
  { href: "/annees", label: "Années scolaires", res: "settings", ready: true },
  { href: "/bareme", label: "Barème des frais", res: "settings", ready: true },
  { href: "/utilisateurs", label: "Utilisateurs", res: "users", ready: true },
  { href: "/audit", label: "Journal d’audit", res: "audit", ready: true },
];

async function signOut() {
  "use server";
  const u = await requireUser();
  await audit({ userId: u.id, action: "LOGOUT" });
  await endSession();
  redirect("/login");
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/mot-de-passe");
  const { school, features, state } = await requireSession();
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return (
    <div className="min-h-screen md:flex">
      <nav style={{ backgroundColor: school!.primaryColor }} className="print:hidden bg-navy-900 text-slate-200 md:w-60 md:shrink-0 p-3 flex md:block gap-1 overflow-x-auto">
        <div className="hidden md:block px-2 pb-4 font-bold" style={{ color: school!.secondaryColor }}>
          {school!.logoPath && /* eslint-disable-next-line @next/next/no-img-element */ <img src="/api/ecole/logo" alt="" className="mb-2 h-12 w-12 rounded bg-white object-contain" />}
          {school!.name}
        </div>
        {NAV.filter((n) => (["PARENT", "STUDENT"].includes(user.role) ? n.href !== "/" : n.href !== "/mon-espace") && can(user.role, n.res, "read") && hasFeature(features, n.href === "/import" ? "import" : n.res)).map((n) =>
          n.ready
            ? <Link key={n.href} href={n.href} className="block whitespace-nowrap rounded px-3 py-2 hover:bg-navy-800">{n.label}</Link>
            : <span key={n.href} title="Module à venir" className="block whitespace-nowrap rounded px-3 py-2 text-slate-500">{n.label}</span>)}
        <Link href="/notifications" className="block whitespace-nowrap rounded px-3 py-2 text-sm hover:bg-navy-800 md:mt-4">Notifications{unread ? ` (${unread})` : ""}</Link>
        {can(user.role, "settings", "read") && <Link href="/etablissement" className="block whitespace-nowrap rounded px-3 py-2 text-sm hover:bg-navy-800">Mon établissement</Link>}
        {can(user.role, "settings", "read") && <Link href="/abonnement" className="block whitespace-nowrap rounded px-3 py-2 text-sm hover:bg-navy-800">Abonnement</Link>}
        <Link href="/mot-de-passe" className="block whitespace-nowrap rounded px-3 py-2 text-sm text-slate-300 hover:bg-navy-800 md:mt-6">Mon mot de passe</Link>
        <form action={signOut}><button className="px-3 py-2 text-sm text-sky-400">Déconnexion ({user.name})</button></form>
      </nav>
      <main className="flex-1 p-4 md:p-8 min-w-0">
        {state === "grace" && <p role="alert" className="mb-4 rounded bg-amber-100 p-3 text-sm text-amber-900">Votre abonnement a expiré. Pendant la période de grâce, l’accès reste ouvert : <Link href="/abonnement" className="underline">renouvelez-le</Link>.</p>}
        {children}
      </main>
    </div>
  );
}
