import Link from "next/link";
import { redirect } from "next/navigation";
import { audit, endSession, requireSession } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import { requestPayment } from "@/lib/billing";
import { FEATURE_LABEL, type Feature } from "@/lib/features";
import { can } from "@/lib/permissions";

const LABEL = { trial: "Essai en cours", active: "Actif", grace: "Expiré — période de grâce", expired: "Expiré", suspended: "Établissement suspendu", none: "Aucun abonnement" };

async function order(fd: FormData) {
  "use server";
  const ctx = await requireSession();
  if (!ctx.schoolId || !can(ctx.user.role, "settings", "update")) throw new Error("Accès refusé");
  const p = await requestPayment(platformDb, ctx.schoolId, String(fd.get("planId")), Number(fd.get("months")));
  await audit({ userId: ctx.user.id, action: "CREATE", entity: "SubscriptionPayment", entityId: p.id });
  redirect("/abonnement");
}
async function signOut() { "use server"; await endSession(); redirect("/login"); }

export default async function Page() {
  const ctx = await requireSession();
  if (!ctx.schoolId) redirect("/plateforme");
  const manager = can(ctx.user.role, "settings", "read");
  const [plans, payments] = manager ? await Promise.all([
    platformDb.plan.findMany({ where: { active: true }, orderBy: { priceMonthly: "asc" } }),
    platformDb.subscriptionPayment.findMany({ where: { schoolId: ctx.schoolId }, include: { plan: true, invoice: true }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]) : [[], []];
  const sub = ctx.school!.subscription;
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">Abonnement — {ctx.school!.name}</h1>
      <p>État : <strong>{LABEL[ctx.state!]}</strong>{sub && <> · forfait {sub.plan.name} · échéance {sub.currentPeriodEnd.toLocaleDateString("fr-FR")}</>}</p>
      {ctx.blocked && <p role="alert" className="rounded bg-red-50 p-3 text-red-800">L’accès est suspendu. Aucune donnée n’est supprimée.{!manager && " Contactez l’administration de votre établissement."}</p>}
      {plans.map((p) => (
        <form key={p.id} action={order} className="rounded border bg-white p-4">
          <input type="hidden" name="planId" value={p.id} />
          <h2 className="font-semibold">{p.name} — {p.priceMonthly.toLocaleString("fr-FR")} FCFA / mois</h2>
          <p className="text-sm text-slate-600">{p.features.map((f) => FEATURE_LABEL[f as Feature] ?? f).join(", ")}</p>
          {can(ctx.user.role, "settings", "update") && <p className="mt-2"><select name="months" className="mr-2 rounded border p-1"><option value="1">1 mois</option><option value="3">3 mois</option><option value="12">12 mois</option></select><button className="rounded bg-navy-700 px-3 py-1 text-white">Commander</button></p>}
        </form>
      ))}
      {payments.length > 0 && <table className="w-full text-sm"><thead><tr className="text-left"><th>Référence</th><th>Forfait</th><th>Montant</th><th>État</th></tr></thead><tbody>
        {payments.map((p) => <tr key={p.id} className="border-t"><td className="py-1">{p.reference}</td><td>{p.plan.name} × {p.months}</td><td>{p.amount.toLocaleString("fr-FR")}</td><td>{p.invoice ? `Payé · facture ${p.invoice.number}` : "En attente"}</td></tr>)}
      </tbody></table>}
      <p className="text-sm text-slate-600">Communiquez la référence de votre commande lors du règlement.</p>
      <div className="flex gap-4">{!ctx.blocked && <Link href="/" className="underline">Retour</Link>}<form action={signOut}><button className="underline">Déconnexion</button></form></div>
    </main>
  );
}
