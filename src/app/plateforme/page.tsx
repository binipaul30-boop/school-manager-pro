import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { platformDb } from "@/lib/platformDb";
import { subscriptionState } from "@/lib/features";
import CreateSchool from "./CreateSchool";

export default async function Page() {
  await requireSuperAdmin();
  const [schools, plans] = await Promise.all([
    platformDb.school.findMany({ include: { subscription: { include: { plan: true } } }, orderBy: { name: "asc" } }),
    platformDb.plan.findMany({ where: { active: true }, orderBy: { priceMonthly: "asc" } }),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Établissements ({schools.length})</h1>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th>Code</th><th>Nom</th><th>Forfait</th><th>État</th><th>Échéance</th></tr></thead><tbody>
        {schools.map((s) => <tr key={s.id} className="border-t"><td className="py-2">{s.code}</td><td><Link className="underline" href={`/plateforme/${s.id}`}>{s.name}</Link></td><td>{s.subscription?.plan.name ?? "—"}</td><td>{subscriptionState(s, s.subscription)}</td><td>{s.subscription?.currentPeriodEnd.toLocaleDateString("fr-FR") ?? "—"}</td></tr>)}
      </tbody></table></div>
      <CreateSchool plans={plans} />
    </div>
  );
}
