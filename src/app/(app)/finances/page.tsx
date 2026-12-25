import Link from "next/link";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fcfa, installmentStatus, ledger } from "@/lib/money";
import FinanceTabs from "@/components/FinanceTabs";

export default async function Finances(
  props: { searchParams: Promise<{ classroom?: string; min?: string; q?: string }> }
) {
  const sp = await props.searchParams;
  const user = await authorize("finance", "read");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const today = new Date();
  const base = { yearId: year.id, status: "ENROLLED" as const, student: { deletedAt: null } };

  if (user.role === "PARENT") {      // les parents ne voient que la situation de leurs enfants
    const ens = await db.enrollment.findMany({ where: { ...base, ...enrollmentScope(user) }, include: { student: true, classroom: true, charges: true, discounts: { where: { voidedAt: null } }, payments: { where: { voidedAt: null } } } });
    return (<><h1 className="mb-4 text-2xl font-bold text-navy-800">Scolarité de mes enfants</h1>{ens.map((e) => { const L = ledger(e.charges, e.discounts, e.payments);
      return (<div key={e.id} className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white p-4"><div><div className="font-medium">{e.student.lastName} {e.student.firstName} · {e.classroom.name}</div><div className="text-sm text-slate-500">Payé {fcfa(L.paid)} sur {fcfa(L.due)} · reste <b>{fcfa(L.remaining)}</b></div></div><Link className="underline" href={`/finances/eleve/${e.id}`}>Détail et reçus</Link></div>); })}
      {!ens.length && <p className="text-slate-500">Aucun élève rattaché à votre compte.</p>}</>);
  }

  const mineQ = sp.q?.trim();
  const [ens, rooms, exp, receipts] = await Promise.all([
    db.enrollment.findMany({ where: { ...base, ...(sp.classroom ? { classroomId: sp.classroom } : {}), ...(mineQ ? { student: { deletedAt: null, OR: [{ lastName: { contains: mineQ, mode: "insensitive" } }, { firstName: { contains: mineQ, mode: "insensitive" } }, { matricule: { contains: mineQ, mode: "insensitive" } }] } } : {}) },
      include: { student: { include: { guardians: { include: { guardian: true }, take: 1 } } }, classroom: true, charges: { select: { kind: true, amount: true } }, discounts: { where: { voidedAt: null }, select: { amount: true } }, payments: { where: { voidedAt: null }, select: { kind: true, amount: true } }, installments: { orderBy: { dueOn: "asc" } } } }),
    db.classroom.findMany({ where: { yearId: year.id }, orderBy: { name: "asc" } }),
    db.expense.aggregate({ _sum: { amount: true }, where: { voidedAt: null, spentOn: { gte: year.startsOn, lte: year.endsOn } } }),
    db.payment.aggregate({ _sum: { amount: true }, where: { voidedAt: null, enrollment: { yearId: year.id } } }),
  ]);
  const rows = ens.map((e) => { const L = ledger(e.charges, e.discounts, e.payments), late = installmentStatus(e.installments, L.paid, today).filter((s) => s.state === "LATE").length; return { e, L, late }; });
  const tot = rows.reduce((a, r) => ({ due: a.due + r.L.due, paid: a.paid + r.L.paid }), { due: 0, paid: 0 });
  const byClass = new Map<string, { name: string; due: number; paid: number; debtors: number }>();
  for (const r of rows) { const c = byClass.get(r.e.classroomId) ?? { name: r.e.classroom.name, due: 0, paid: 0, debtors: 0 }; c.due += r.L.due; c.paid += r.L.paid; if (r.L.remaining > 0) c.debtors++; byClass.set(r.e.classroomId, c); }
  const min = Number(sp.min) || 0, debtors = rows.filter((r) => r.L.remaining > 0 && r.L.remaining >= min).sort((a, b) => b.L.remaining - a.L.remaining);
  const dep = exp._sum.amount ?? 0, rec = receipts._sum.amount ?? 0, rate = tot.due ? Math.round((tot.paid / tot.due) * 100) : 0;
  const K = (l: string, v: string) => <div key={l} className="rounded-lg border bg-white p-4"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>;
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Scolarité et finances</h1><p className="mb-3 text-sm text-slate-500">Année {year.label}</p>
      <FinanceTabs current="bord" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[K("Total à encaisser", fcfa(tot.due)), K("Encaissé (scolarité et frais)", fcfa(rec)), K("Reste à recouvrer", fcfa(tot.due - tot.paid)), K("Taux de recouvrement", rate + " %"), K("Dépenses", fcfa(dep)), K("Solde (recettes − dépenses)", fcfa(rec - dep)), K("Élèves en impayé", String(rows.filter((r) => r.L.remaining > 0).length)), K("Tranches en retard", String(rows.reduce((a, r) => a + r.late, 0)))]}</div>
      <h2 className="mb-2 font-semibold">Par classe</h2>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Classe</th><th>À encaisser</th><th>Encaissé</th><th>Reste</th><th>Recouvrement</th><th>Élèves en impayé</th></tr></thead><tbody>
        {[...byClass.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (<tr key={c.name} className="border-t"><td className="p-3">{c.name}</td><td>{fcfa(c.due)}</td><td>{fcfa(c.paid)}</td><td>{fcfa(c.due - c.paid)}</td><td>{c.due ? Math.round((c.paid / c.due) * 100) : 0} %</td><td>{c.debtors}</td></tr>))}</tbody></table></div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Élèves en impayé ({debtors.length})</h2>{can(user.role, "finance", "export") && <a className="rounded border px-3 py-1.5 text-sm" href={`/api/finances/export?type=debtors${sp.classroom ? "&classroom=" + sp.classroom : ""}`}>Exporter (CSV)</a>}</div>
      <form className="mb-3 flex flex-wrap gap-2 text-sm"><input name="q" defaultValue={sp.q} placeholder="Nom ou matricule" className="rounded border p-2" /><select name="classroom" defaultValue={sp.classroom ?? ""} className="rounded border p-2"><option value="">Toutes les classes</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select><input name="min" type="number" min="0" defaultValue={sp.min} placeholder="Reste minimum" className="rounded border p-2" /><button className="rounded border px-3">Filtrer</button></form>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Élève</th><th>Classe</th><th>Reste</th><th>Retard</th><th>Contact parent</th><th></th></tr></thead><tbody>
        {debtors.slice(0, 100).map((r) => (<tr key={r.e.id} className="border-t"><td className="p-3">{r.e.student.lastName} {r.e.student.firstName}</td><td>{r.e.classroom.name}</td><td className="font-medium">{fcfa(r.L.remaining)}</td><td>{r.late ? <span className="text-red-700">{r.late} tranche(s)</span> : "—"}</td><td>{r.e.student.guardians[0]?.guardian.phone ?? "—"}</td><td><Link className="underline" href={`/finances/eleve/${r.e.id}`}>Dossier</Link></td></tr>))}
        {!debtors.length && <tr><td colSpan={6} className="p-4 text-slate-500">Aucun impayé.</td></tr>}</tbody></table></div>
      {debtors.length > 100 && <p className="mt-2 text-sm text-slate-500">100 premières lignes affichées sur {debtors.length} : affinez par classe ou exportez.</p>}
    </>
  );
}
