import { redirect } from "next/navigation";
import { allowed, authorize, enrollmentScope } from "@/lib/auth";
import Bars from "@/components/Bars";
import { db } from "@/lib/db";

const fcfa = (n: number) => n.toLocaleString("fr-FR") + " FCFA";

export default async function Dashboard() {
  const user = await authorize("dashboard", "read");
  if (user.role === "PARENT" || user.role === "STUDENT") redirect("/mon-espace");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante. Lancez le seed ou créez-en une.</p>;

  const scope = { yearId: year.id, status: "ENROLLED" as const, ...enrollmentScope(user) };
  const money = user.role === "ADMIN" || user.role === "DIRECTOR" || user.role === "ACCOUNTANT";
  const [total, girls, teachers, staff, classes, absent, paid, charges, discounts, expenses, perClass] = await Promise.all([
    db.enrollment.count({ where: scope }),
    db.enrollment.count({ where: { ...scope, student: { sex: "F" } } }),
    db.teacher.count({ where: { status: "ACTIVE" } }),
    db.staff.count({ where: { status: "ACTIVE" } }),
    db.classroom.count({ where: { yearId: year.id } }),
    db.absence.count({ where: { kind: "ABSENCE", enrollment: scope, date: { gte: new Date(Date.now() - 30 * 864e5) } } }),
    money ? db.payment.aggregate({ _sum: { amount: true }, where: { voidedAt: null, enrollment: { yearId: year.id } } }) : null,
    money ? db.charge.aggregate({ _sum: { amount: true }, where: { enrollment: { yearId: year.id } } }) : null,
    money ? db.discount.aggregate({ _sum: { amount: true }, where: { enrollment: { yearId: year.id } } }) : null,
    money ? db.expense.aggregate({ _sum: { amount: true }, where: { spentOn: { gte: year.startsOn, lte: year.endsOn } } }) : null,
    db.enrollment.groupBy({ by: ["classroomId"], where: scope, _count: true }),
  ]);
  const rec = paid?._sum.amount ?? 0, dep = expenses?._sum.amount ?? 0;
  const due = (charges?._sum.amount ?? 0) - (discounts?._sum.amount ?? 0);
  const names = new Map((await db.classroom.findMany({ where: { yearId: year.id }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
  const months = money && (await allowed(user, "finance", "read"))
    ? (await db.payment.findMany({ where: { voidedAt: null, enrollment: { yearId: year.id } }, select: { amount: true, paidAt: true } }))
        .reduce((m, p) => { const k = p.paidAt.toISOString().slice(0, 7); return m.set(k, (m.get(k) ?? 0) + p.amount); }, new Map<string, number>())
    : new Map<string, number>();
  const cards: [string, string][] = [
    ["Élèves inscrits", String(total)], ["Filles / garçons", `${girls} / ${total - girls}`],
    ["Enseignants actifs", String(teachers)], ["Personnel actif", String(staff)], ["Classes", String(classes)],
    ["Absences (30 jours)", String(absent)],
    ...(money ? ([["Recettes", fcfa(rec)], ["Dépenses", fcfa(dep)], ["Solde", fcfa(rec - dep)],
      ["Taux de recouvrement", due > 0 ? Math.round((rec / due) * 100) + " %" : "—"]] as [string, string][]) : []),
  ];
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Tableau de bord</h1>
      <p className="mb-6 text-sm text-slate-500">Année scolaire {year.label} · chiffres calculés sur les données enregistrées</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([l, v]) => (<div key={l} className="rounded-lg border bg-white p-4"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>))}
      </div>
      <Bars title="Effectifs par classe" rows={perClass.map((c) => [names.get(c.classroomId) ?? "", c._count])} />
      {months.size > 0 && <Bars title="Encaissements par mois (FCFA)" rows={[...months].sort(([x], [y]) => x.localeCompare(y))} />}
    </>
  );
}
