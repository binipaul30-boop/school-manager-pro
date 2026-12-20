import Link from "next/link";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { ALERT, KIND_LABEL, absenteeismRate, alerts, weekdaysBetween } from "@/lib/discipline";
import { recordScope } from "@/lib/vieScolaire";

const pct = (x: number) => (x * 100).toFixed(1).replace(".", ",") + " %";
export default async function VieScolaire() {
  const user = await authorize("absences", "read");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;

  if (user.role === "PARENT" || user.role === "STUDENT") {
    const ens = await db.enrollment.findMany({ where: { yearId: year.id, status: "ENROLLED", ...enrollmentScope(user) }, include: { student: true, classroom: true } });
    return (<><h1 className="mb-4 text-2xl font-bold text-navy-800">Vie scolaire</h1>{ens.map((e) => (<div key={e.id} className="mb-2 flex items-center justify-between rounded-lg border bg-white p-4"><span>{e.student.lastName} {e.student.firstName} · {e.classroom.name}</span><Link className="underline" href={`/vie-scolaire/eleve/${e.id}`}>Absences, retards et distinctions</Link></div>))}{!ens.length && <p className="text-slate-500">Aucun élève rattaché à votre compte.</p>}</>);
  }

  const now = new Date(), scope = recordScope(user);
  const [recs, ens] = await Promise.all([
    db.absence.findMany({ where: { ...scope, voidedAt: null, date: { gte: year.startsOn, lte: now } }, include: { enrollment: { include: { student: true, classroom: true } } }, orderBy: { date: "desc" } }),
    db.enrollment.findMany({ where: { yearId: year.id, status: "ENROLLED", student: { deletedAt: null }, ...(user.role === "TEACHER" ? { classroom: { subjects: { some: { teacherId: user.teacherId ?? "none" } } } } : {}) }, include: { classroom: true } }),
  ]);
  const abs = recs.filter((r) => r.kind === "ABSENCE"), days = weekdaysBetween(year.startsOn, now), rate = absenteeismRate(abs.length, ens.length, days);
  const count = (k: string) => recs.filter((r) => r.kind === k).length, unj = abs.filter((r) => !r.justified).length;
  const cls = new Map<string, { name: string; n: number; abs: number; late: number; sanc: number }>();
  for (const e of ens) cls.set(e.classroomId, { name: e.classroom.name, n: (cls.get(e.classroomId)?.n ?? 0) + 1, abs: 0, late: 0, sanc: 0 });
  for (const r of recs) { const c = cls.get(r.enrollment.classroomId); if (!c) continue; if (r.kind === "ABSENCE") c.abs++; else if (r.kind === "LATE") c.late++; else if (r.kind === "SANCTION") c.sanc++; }
  const month = new Map<string, { abs: number; late: number }>();
  for (const r of recs) if (r.kind === "ABSENCE" || r.kind === "LATE") { const k = r.date.toISOString().slice(0, 7), m = month.get(k) ?? { abs: 0, late: 0 }; r.kind === "ABSENCE" ? m.abs++ : m.late++; month.set(k, m); }
  const flagged = alerts(recs.map((r) => ({ enrollmentId: r.enrollmentId, kind: r.kind, date: r.date, justified: r.justified })), now);
  const who = new Map(recs.map((r) => [r.enrollmentId, `${r.enrollment.student.lastName} ${r.enrollment.student.firstName} (${r.enrollment.classroom.name})`]));
  const sanctions = new Map<string, number>(); for (const r of recs) if (r.kind === "SANCTION") sanctions.set(r.sanction ?? "—", (sanctions.get(r.sanction ?? "—") ?? 0) + 1);
  const K = (l: string, v: string) => <div key={l} className="rounded-lg border bg-white p-4"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold text-navy-800">Absences et discipline</h1>
        <div className="flex flex-wrap gap-2 text-sm">{can(user.role, "absences", "create") && <Link href="/vie-scolaire/appel" className="rounded bg-navy-700 px-3 py-2 text-white">Faire l’appel</Link>}<Link href="/vie-scolaire/registre" className="rounded border px-3 py-2">Registre</Link>{can(user.role, "absences", "update") && <Link href="/vie-scolaire/sms" className="rounded border px-3 py-2">File des SMS</Link>}</div></div>
      <p className="mb-3 text-sm text-slate-500">Année {year.label}, du début de l’année à aujourd’hui · {ens.length} élève(s)</p>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[K("Absences", String(abs.length)), K("dont non justifiées", `${unj}${abs.length ? " (" + Math.round((unj / abs.length) * 100) + " %)" : ""}`), K("Retards", String(count("LATE"))), K("Taux d’absentéisme (indicatif)", pct(rate)), K("Avertissements", String(count("WARNING"))), K("Sanctions", String(count("SANCTION"))), K("Distinctions", String(count("DISTINCTION"))), K("Élèves à surveiller", String(flagged.length))]}</div>
      <p className="-mt-4 mb-6 text-xs text-slate-500">Taux = jours d’absence / (élèves × jours ouvrés lundi-vendredi depuis la rentrée). Les vacances et jours fériés ne sont pas déduits : le taux réel est plus élevé.</p>
      <h2 className="mb-2 font-semibold">Élèves à surveiller</h2>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{flagged.map((f) => (<tr key={f.enrollmentId} className="border-t first:border-0"><td className="p-3"><Link className="underline" href={`/vie-scolaire/eleve/${f.enrollmentId}`}>{who.get(f.enrollmentId)}</Link></td><td>{f.abs} absence(s) non justifiée(s)</td><td>{f.late} retard(s)</td></tr>))}
        {!flagged.length && <tr><td className="p-4 text-slate-500">Aucun élève n’atteint les seuils ({ALERT.unjustifiedAbsences} absences non justifiées ou {ALERT.lates} retards sur {ALERT.windowDays} jours).</td></tr>}</tbody></table></div>
      <h2 className="mb-2 font-semibold">Par classe</h2>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Classe</th><th>Élèves</th><th>Absences</th><th>Retards</th><th>Sanctions</th><th>Absences par élève</th></tr></thead><tbody>
        {[...cls.values()].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (<tr key={c.name} className="border-t"><td className="p-3">{c.name}</td><td>{c.n}</td><td>{c.abs}</td><td>{c.late}</td><td>{c.sanc}</td><td>{c.n ? (c.abs / c.n).toFixed(1).replace(".", ",") : "—"}</td></tr>))}</tbody></table></div>
      <div className="grid gap-4 md:grid-cols-2"><div><h2 className="mb-2 font-semibold">Évolution mensuelle</h2><div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{[...month].sort().map(([k, v]) => (<tr key={k} className="border-t first:border-0"><td className="p-2">{k}</td><td>{v.abs} absence(s)</td><td>{v.late} retard(s)</td></tr>))}{!month.size && <tr><td className="p-3 text-slate-500">Aucune donnée.</td></tr>}</tbody></table></div></div>
        <div><h2 className="mb-2 font-semibold">Sanctions par type</h2><div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{[...sanctions].map(([k, v]) => (<tr key={k} className="border-t first:border-0"><td className="p-2">{k}</td><td>{v}</td></tr>))}{!sanctions.size && <tr><td className="p-3 text-slate-500">Aucune sanction.</td></tr>}</tbody></table></div></div></div>
      <h2 className="mb-2 mt-6 font-semibold">Dernières saisies</h2>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{recs.slice(0, 15).map((r) => (<tr key={r.id} className="border-t first:border-0"><td className="p-2">{r.date.toLocaleDateString("fr-FR", { timeZone: "UTC" })}</td><td><Link className="underline" href={`/vie-scolaire/eleve/${r.enrollmentId}`}>{r.enrollment.student.lastName} {r.enrollment.student.firstName}</Link></td><td>{KIND_LABEL[r.kind]}{r.sanction ? ` · ${r.sanction}` : ""}</td><td>{r.kind === "ABSENCE" || r.kind === "LATE" ? (r.justified ? "Justifiée" : "Non justifiée") : ""}</td></tr>))}{!recs.length && <tr><td className="p-4 text-slate-500">Aucune saisie.</td></tr>}</tbody></table></div>
    </>
  );
}
