import { requireSuperAdmin } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import { FEATURES, FEATURE_LABEL } from "@/lib/features";
import Err from "@/components/Err";
import { savePlan } from "../actions";

export default async function Page(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  await requireSuperAdmin();
  const plans = await platformDb.plan.findMany({ orderBy: { priceMonthly: "asc" } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Forfaits</h1>
      <Err msg={searchParams.error} />
      {plans.map((p) => (
        <form key={p.id} action={savePlan} className="space-y-2 rounded border bg-white p-4">
          <input type="hidden" name="id" value={p.id} />
          <h2 className="font-semibold">{p.name}</h2>
          <label className="block text-sm">Prix mensuel (FCFA)<input type="number" name="priceMonthly" defaultValue={p.priceMonthly} min={0} className="ml-2 rounded border p-1" /></label>
          <div className="flex flex-wrap gap-3 text-sm">{FEATURES.map((f) => <label key={f}><input type="checkbox" name="features" value={f} defaultChecked={p.features.includes(f)} /> {FEATURE_LABEL[f]}</label>)}</div>
          <button className="rounded bg-navy-700 px-3 py-1 text-white">Enregistrer</button>
        </form>
      ))}
    </div>
  );
}
