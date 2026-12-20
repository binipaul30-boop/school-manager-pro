import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";
import { recordPayment, updateSchool } from "../actions";

export default async function Page(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  await requireSuperAdmin();
  const s = await platformDb.school.findUnique({ where: { id: params.id }, include: { subscription: true, payments: { include: { plan: true }, orderBy: { createdAt: "desc" }, take: 20 } } });
  if (!s) notFound();
  const plans = await platformDb.plan.findMany({ orderBy: { priceMonthly: "asc" } });
  const c = "mt-1 w-full rounded border p-2", options = plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-bold">{s.name} <span className="text-base text-slate-500">{s.code}</span></h1>
      <Err msg={searchParams.error} />
      <form action={updateSchool} className="space-y-3">
        <input type="hidden" name="id" value={s.id} />
        <label className="block text-sm">Nom<input name="name" defaultValue={s.name} className={c} /></label>
        <label className="block text-sm">Statut<select name="status" defaultValue={s.status} className={c}><option value="ACTIVE">Actif</option><option value="SUSPENDED">Suspendu (données conservées)</option></select></label>
        <label className="block text-sm">Forfait<select name="planId" defaultValue={s.subscription?.planId} className={c}>{options}</select></label>
        <label className="block text-sm">Échéance<input type="date" name="periodEnd" required defaultValue={s.subscription?.currentPeriodEnd.toISOString().slice(0, 10)} className={c} /></label>
        <label className="block text-sm">Jours de grâce<input type="number" name="graceDays" defaultValue={s.subscription?.graceDays ?? 7} className={c} /></label>
        <SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</SubmitOnce>
      </form>
      <form action={recordPayment} className="space-y-3 rounded border p-4">
        <h2 className="font-semibold">Enregistrer un règlement reçu</h2>
        <input type="hidden" name="id" value={s.id} />
        <label className="block text-sm">Commande en attente<select name="reference" className={c}><option value="">— nouvelle —</option>{s.payments.filter((p) => p.status === "PENDING").map((p) => <option key={p.id} value={p.reference}>{p.reference} · {p.plan.name} × {p.months} · {p.amount} FCFA</option>)}</select></label>
        <label className="block text-sm">Si nouvelle : forfait<select name="planId" className={c}>{options}</select></label>
        <label className="block text-sm">Si nouvelle : mois<input type="number" name="months" defaultValue={1} min={1} max={24} className={c} /></label>
        <SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Valider le paiement</SubmitOnce>
      </form>
    </div>
  );
}
