import Link from "next/link";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { appreciation, round2 } from "@/lib/grades";
import { loadRules } from "@/lib/gradesAccess";
import { annualRows, classReport } from "@/lib/reportCard";
import Err from "@/components/Err";
import ConfirmButton from "@/components/ConfirmButton";
import { lockTerm, unlockTerm } from "../notes/actions";

const f2 = (n: number | null) => (n === null ? "—" : n.toFixed(2));
export default async function Reports(
  props: { searchParams: Promise<{ classroom?: string; term?: string; error?: string }> }
) {
  const sp = await props.searchParams;
  const user = await authorize("reports", "read");
  const year = await db.academicYear.findFirst({ where: { current: true }, include: { terms: { orderBy: { number: "asc" } } } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;

  if (user.role === "PARENT" || user.role === "STUDENT") {   // les familles ne parcourent pas la classe : leurs enfants seulement, trimestres publiés
    const ens = await db.enrollment.findMany({ where: { yearId: year.id, ...enrollmentScope(user) }, include: { student: true, classroom: { include: { gradeLocks: true } } } });
    return (<><h1 className="mb-4 text-2xl font-bold text-navy-800">Bulletins</h1>{ens.map((e) => (
      <div key={e.id} className="mb-3 rounded-lg border bg-white p-4"><div className="font-medium">{e.student.lastName} {e.student.firstName} · {e.classroom.name}</div>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">{year.terms.map((t) => e.classroom.gradeLocks.some((l) => l.termId === t.id) ? <Link key={t.id} className="underline" href={`/bulletins/${e.id}?term=${t.number}`}>Trimestre {t.number}</Link> : <span key={t.id} className="text-slate-400">Trimestre {t.number} (non publié)</span>)}
          {e.classroom.gradeLocks.some((l) => l.termId === year.terms[2]?.id) && <Link className="underline" href={`/bulletins/${e.id}?term=annual`}>Bulletin annuel</Link>}</div></div>))}
      {!ens.length && <p className="text-slate-500">Aucun bulletin disponible.</p>}</>);
  }

  const mine = user.role === "TEACHER" ? { subjects: { some: { teacherId: user.teacherId ?? "none" } } } : {};
  const rooms = await db.classroom.findMany({ where: { yearId: year.id, ...mine }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] });
  const room = rooms.find((r) => r.id === sp.classroom) ?? rooms[0];
  const annual = sp.term === "annual", term = year.terms.find((t) => t.id === sp.term) ?? year.terms[0];
  const head = (
    <form className="mb-4 flex flex-wrap gap-2 text-sm"><select name="classroom" defaultValue={room?.id} className="rounded border p-2">{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
      <select name="term" defaultValue={annual ? "annual" : term?.id} className="rounded border p-2">{year.terms.map((t) => <option key={t.id} value={t.id}>Trimestre {t.number}</option>)}<option value="annual">Annuel</option></select><button className="rounded border px-3">Afficher</button></form>);
  if (!room || !term) return (<><h1 className="mb-3 text-2xl font-bold text-navy-800">Bulletins</h1><p className="rounded bg-amber-50 p-4 text-sm">Aucune classe disponible.</p></>);
  const rules = await loadRules();

  if (annual) {
    const { reps, annual: A } = await annualRows(room.id, year.terms, rules);
    const rows = reps[0].rows.map((r) => ({ ...r, a: A.find((x) => x.id === r.enrollmentId)! })).sort((x, y) => (x.a.rank ?? 999) - (y.a.rank ?? 999));
    return (<><h1 className="mb-1 text-2xl font-bold text-navy-800">Bulletins annuels · {room.name}</h1><p className="mb-3 text-sm text-slate-500">Moyenne annuelle = moyenne des moyennes générales des trimestres notés.</p>{head}
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Rang</th><th>Élève</th>{year.terms.map((t) => <th key={t.id}>T{t.number}</th>)}<th>Moyenne annuelle</th><th></th></tr></thead><tbody>
        {rows.map((r) => (<tr key={r.enrollmentId} className="border-t"><td className="p-3">{r.a.rank ?? "—"}</td><td>{r.name}</td>{r.a.terms.map((v, i) => <td key={i}>{f2(v)}</td>)}<td className="font-semibold">{f2(r.a.avg)}</td><td><Link className="underline" href={`/bulletins/${r.enrollmentId}?term=annual`}>Bulletin</Link></td></tr>))}</tbody></table></div></>);
  }

  const [rep, lock, reports] = await Promise.all([classReport(room.id, term.id, rules), db.gradeLock.findUnique({ where: { classroomId_termId: { classroomId: room.id, termId: term.id } } }), db.termReport.findMany({ where: { termId: term.id, enrollment: { classroomId: room.id } } })]);
  const dec = new Map(reports.map((r) => [r.enrollmentId, r]));
  const rows = [...rep.rows].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Bulletins · {room.name} · Trimestre {term.number}</h1>
      <p className="mb-3 text-sm text-slate-500">{lock ? `Trimestre verrouillé le ${lock.lockedAt.toLocaleDateString("fr-FR")} : bulletins publiés aux familles.` : "Trimestre ouvert : les moyennes se recalculent à chaque modification de note."}</p>
      {head}<Err msg={sp.error} />
      <div className="mb-4 flex flex-wrap items-start gap-3">
        {can(user.role, "grades", "validate") && !lock && (<form action={lockTerm}><input type="hidden" name="classroomId" value={room.id} /><input type="hidden" name="termId" value={term.id} />
          <ConfirmButton message="Verrouiller les notes de cette classe pour ce trimestre ? Les moyennes et rangs seront figés et les bulletins publiés aux familles." className="rounded bg-navy-700 px-3 py-2 text-sm text-white">Verrouiller le trimestre et publier</ConfirmButton></form>)}
        {can(user.role, "grades", "validate") && lock && (<form action={unlockTerm} className="flex gap-1 text-sm"><input type="hidden" name="classroomId" value={room.id} /><input type="hidden" name="termId" value={term.id} /><input name="reason" required minLength={5} placeholder="Motif du déverrouillage" className="rounded border p-2" /><button className="rounded border px-3">Déverrouiller</button></form>)}
        {can(user.role, "reports", "export") && <a href={`/api/bulletins/export?classroom=${room.id}&term=${term.id}`} className="rounded border px-3 py-2 text-sm">Exporter (CSV)</a>}
      </div>
      {rep.classStats && <p className="mb-3 text-sm">Moyenne de la classe : <b>{f2(round2(rep.classStats.mean))}</b> · meilleure {f2(rep.classStats.max)} · plus faible {f2(rep.classStats.min)} · réussite <b>{rep.classStats.rate} %</b> ({rep.classStats.pass} / {rep.classStats.n})</p>}
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Rang</th><th>Élève</th>{rep.subjects.map((s) => <th key={s.id} title={s.subject.name}>{s.subject.name.slice(0, 8)}</th>)}<th>Moyenne</th><th>Appréciation</th><th>Décision</th><th></th></tr></thead><tbody>
        {rows.map((r) => (<tr key={r.enrollmentId} className="border-t"><td className="p-3">{r.rank ?? "—"}</td><td>{r.name}</td>{rep.subjects.map((s) => <td key={s.id}>{f2(r.subs.get(s.id) ?? null)}</td>)}<td className="font-semibold">{f2(r.general)}</td><td>{appreciation(r.general)}</td>
          <td>{dec.get(r.enrollmentId)?.decision ? { PROMOTED: "Admis", REPEAT: "Redouble", EXCLUDED: "Exclu" }[dec.get(r.enrollmentId)!.decision!] : ""}</td><td><Link className="underline" href={`/bulletins/${r.enrollmentId}?term=${term.number}`}>Bulletin</Link></td></tr>))}
        {!rows.length && <tr><td colSpan={rep.subjects.length + 5} className="p-4 text-slate-500">Aucun élève.</td></tr>}</tbody></table></div>
    </>
  );
}
