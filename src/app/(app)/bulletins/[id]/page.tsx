import { notFound } from "next/navigation";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { appreciation, round2 } from "@/lib/grades";
import { loadRules } from "@/lib/gradesAccess";
import { annualRows, classReport } from "@/lib/reportCard";
import Err from "@/components/Err";
import PrintButton from "@/components/PrintButton";
import { saveCouncil } from "../../notes/actions";

const f2 = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toFixed(2));
const DEC: Record<string, string> = { PROMOTED: "Admis en classe supérieure", REPEAT: "Redouble", EXCLUDED: "Exclu(e)" };

export default async function ReportCard(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ term?: string; error?: string }> }
) {
  const sp = await props.searchParams;
  const params = await props.params;
  const user = await authorize("reports", "read");
  const en = await db.enrollment.findFirst({ where: { id: params.id, ...enrollmentScope(user) }, include: { student: true, year: { include: { terms: { orderBy: { number: "asc" } } } }, classroom: { include: { level: true, headTeacher: true } } } });
  if (!en) notFound();
  const annual = sp.term === "annual", terms = en.year.terms, term = terms.find((t) => String(t.number) === sp.term) ?? terms[0];
  const family = user.role === "PARENT" || user.role === "STUDENT";
  const needed = annual ? [terms[terms.length - 1]] : [term];            // les familles ne voient que les trimestres verrouillés (publiés)
  if (family) { const locks = await db.gradeLock.findMany({ where: { classroomId: en.classroomId, termId: { in: needed.map((t) => t.id) } } }); if (locks.length !== needed.length) notFound(); }
  const rules = await loadRules();
  const school = en.year.label;
  const sig = (<div className="mt-8 flex justify-between text-sm"><div>Le professeur principal<div className="mt-10 border-t pt-1">{en.classroom.headTeacher ? `${en.classroom.headTeacher.lastName} ${en.classroom.headTeacher.firstName}` : ""}</div></div><div>Le chef d’établissement<div className="mt-10 border-t pt-1">(signature et cachet)</div></div></div>);
  const idBlock = (title: string) => (<><header className="mb-3 border-b-2 pb-2 text-center"><div className="text-xl font-bold">{title}</div><div className="text-sm text-slate-600">Année scolaire {school}</div></header>
    <table className="mb-3 w-full text-sm"><tbody><tr><td><b>Élève :</b> {en.student.lastName} {en.student.firstName}</td><td><b>Matricule :</b> {en.student.matricule}</td></tr><tr><td><b>Classe :</b> {en.classroom.name}</td><td><b>Né(e) le :</b> {en.student.birthDate ? en.student.birthDate.toLocaleDateString("fr-FR") : "—"}</td></tr></tbody></table></>);

  if (annual) {
    const { reps, annual: A } = await annualRows(en.classroomId, terms, rules);
    const me = A.find((a) => a.id === en.id)!, t3 = await db.termReport.findUnique({ where: { enrollmentId_termId: { enrollmentId: en.id, termId: terms[terms.length - 1].id } } });
    return (
      <article className="max-w-3xl">
        <div className="mb-3 flex justify-end print:hidden">{can(user.role, "reports", "print") && <PrintButton label="Imprimer / enregistrer en PDF" />}</div>
        <div className="rounded-lg border bg-white p-5">{idBlock("BULLETIN ANNUEL")}
          <table className="w-full text-sm"><thead className="text-left"><tr className="border-b"><th className="py-1">Matière</th><th>Coef.</th>{terms.map((t) => <th key={t.id}>T{t.number}</th>)}<th>Moy. annuelle</th></tr></thead><tbody>
            {reps[0].subjects.map((s) => { const v = reps.map((r) => r.rows.find((x) => x.enrollmentId === en.id)?.subs.get(s.id) ?? null), n = v.filter((x): x is number => x !== null);
              return (<tr key={s.id} className="border-b"><td className="py-1">{s.subject.name}</td><td>{s.coef}</td>{v.map((x, i) => <td key={i}>{f2(x)}</td>)}<td className="font-medium">{n.length ? f2(n.reduce((a, b) => a + b, 0) / n.length) : "—"}</td></tr>); })}
            <tr className="font-semibold"><td colSpan={2} className="py-1">Moyenne générale</td>{me.terms.map((x, i) => <td key={i}>{f2(x)}</td>)}<td>{f2(me.avg)}</td></tr></tbody></table>
          <p className="mt-3 text-sm"><b>Moyenne annuelle : {f2(me.avg)} / 20</b> · Rang : {me.rank ?? "—"} / {A.length} · {appreciation(me.avg)}</p>
          <p className="mt-1 text-sm"><b>Décision du conseil de classe :</b> {t3?.decision ? DEC[t3.decision] : "—"}{t3?.distinction ? ` · ${t3.distinction}` : ""}</p>{sig}</div>
      </article>);
  }

  const rep = await classReport(en.classroomId, term.id, rules), row = rep.rows.find((r) => r.enrollmentId === en.id);
  if (!row) notFound();
  const [apps, tr, lock] = await Promise.all([db.subjectAppreciation.findMany({ where: { enrollmentId: en.id, termId: term.id } }), db.termReport.findUnique({ where: { enrollmentId_termId: { enrollmentId: en.id, termId: term.id } } }), db.gradeLock.findUnique({ where: { classroomId_termId: { classroomId: en.classroomId, termId: term.id } } })]);
  const app = new Map(apps.map((a) => [a.classSubjectId, a.text]));
  const canCouncil = !family && can(user.role, "reports", "update") && (user.role !== "TEACHER" || en.classroom.headTeacherId === user.teacherId);
  return (
    <article className="max-w-3xl">
      <div className="mb-3 flex items-center justify-between print:hidden"><span className="text-sm text-slate-500">{lock ? "Trimestre verrouillé : bulletin publié." : "Trimestre ouvert : bulletin provisoire."}</span>{can(user.role, "reports", "print") && <PrintButton label="Imprimer / enregistrer en PDF" />}</div>
      <div className="rounded-lg border bg-white p-5">{idBlock(`BULLETIN DU TRIMESTRE ${term.number}`)}
        <table className="w-full text-sm"><thead className="text-left"><tr className="border-b"><th className="py-1">Matière</th><th>Coef.</th><th>Moyenne</th><th>Rang</th><th>Moy. classe</th><th>Appréciation de l’enseignant</th></tr></thead><tbody>
          {rep.subjects.map((s) => { const a = row.subs.get(s.id) ?? null; return (<tr key={s.id} className="border-b align-top"><td className="py-1">{s.subject.name}<div className="text-xs text-slate-500">{s.teacher ? `${s.teacher.lastName}` : ""}</div></td><td>{s.coef}</td><td className="font-medium">{f2(a)}</td><td>{row.subRank(s.id) ?? "—"}</td><td>{f2(rep.subjectStats.get(s.id)?.mean)}</td><td>{app.get(s.id) ?? appreciation(a)}</td></tr>); })}
          <tr className="font-semibold"><td colSpan={2} className="py-1">Moyenne générale</td><td>{f2(row.general)}</td><td>{row.rank ?? "—"}</td><td>{f2(rep.classStats?.mean)}</td><td>{appreciation(row.general)}</td></tr></tbody></table>
        <p className="mt-3 text-sm"><b>Rang : {row.rank ?? "—"} / {rep.rows.length}</b> · Moyenne de la classe {f2(rep.classStats ? round2(rep.classStats.mean) : null)} · plus forte {f2(rep.classStats?.max)} · plus faible {f2(rep.classStats?.min)}</p>
        <p className="mt-2 text-sm"><b>Appréciation du conseil de classe :</b> {tr?.councilComment || "—"}</p>
        <p className="mt-1 text-sm"><b>Décision :</b> {tr?.decision ? DEC[tr.decision] : "—"}{tr?.distinction ? ` · ${tr.distinction}` : ""}</p>{sig}</div>
      {canCouncil && (
        <form action={saveCouncil} className="mt-4 grid gap-3 rounded-lg border bg-white p-4 text-sm print:hidden"><Err msg={sp.error} /><input type="hidden" name="enrollmentId" value={en.id} /><input type="hidden" name="termId" value={term.id} /><input type="hidden" name="termNumber" value={term.number} />
          <h2 className="font-semibold">Conseil de classe</h2>
          <label>Appréciation<textarea name="comment" maxLength={300} defaultValue={tr?.councilComment ?? ""} className="mt-1 w-full rounded border p-2" rows={2} /></label>
          <div className="grid gap-3 sm:grid-cols-2"><label>Décision<select name="decision" defaultValue={tr?.decision ?? ""} className="mt-1 w-full rounded border p-2"><option value="">—</option><option value="PROMOTED">Admis en classe supérieure</option><option value="REPEAT">Redouble</option><option value="EXCLUDED">Exclu(e)</option></select></label>
            <label>Distinction ou avertissement<input name="distinction" maxLength={60} defaultValue={tr?.distinction ?? ""} placeholder="Félicitations, Encouragements, Avertissement…" className="mt-1 w-full rounded border p-2" /></label></div>
          <div><button className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</button></div></form>)}
    </article>
  );
}
