import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { canEnter, loadRules } from "@/lib/gradesAccess";
import Err from "@/components/Err";
import GradeGrid from "@/components/GradeGrid";
import ConfirmButton from "@/components/ConfirmButton";
import { createEvaluation, deleteEvaluation, unlockEvaluation, updateEvaluation, validateEvaluation } from "./actions";

const KIND: Record<string, string> = { INTERRO: "Interrogation écrite", DEVOIR: "Devoir surveillé", COMPOSITION: "Composition", PRATIQUE: "Évaluation pratique", EXPOSE: "Exposé", EXAMEN_BLANC: "Examen blanc" };
const c = "mt-1 w-full rounded border p-1.5 text-sm";
export default async function Notes(
  props: { searchParams: Promise<{ cs?: string; term?: string; error?: string }> }
) {
  const sp = await props.searchParams;
  const user = await authorize("grades", "read");
  if (user.role === "PARENT" || user.role === "STUDENT") return <p className="rounded bg-slate-100 p-4 text-sm">La saisie des notes est réservée au personnel de l’établissement. Vos résultats sont consultables dans les bulletins et dans « Mon espace ».</p>;
  const year = await db.academicYear.findFirst({ where: { current: true }, include: { terms: { orderBy: { number: "asc" } } } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const mine = user.role === "TEACHER" ? { teacherId: user.teacherId ?? "none" } : {};
  const list = await db.classSubject.findMany({ where: { classroom: { yearId: year.id }, ...mine }, include: { classroom: true, subject: true }, orderBy: [{ classroom: { name: "asc" } }, { subject: { name: "asc" } }] });
  const cs = list.find((x) => x.id === sp.cs) ?? list[0];
  const term = year.terms.find((t) => t.id === sp.term) ?? year.terms[0];
  const header = (
    <form className="mb-4 flex flex-wrap gap-2 text-sm"><select name="cs" defaultValue={cs?.id} className="rounded border p-2">{list.map((x) => <option key={x.id} value={x.id}>{x.classroom.name} · {x.subject.name}</option>)}</select>
      <select name="term" defaultValue={term?.id} className="rounded border p-2">{year.terms.map((t) => <option key={t.id} value={t.id}>Trimestre {t.number}</option>)}</select><button className="rounded border px-3">Afficher</button></form>);
  if (!cs || !term) return (<><h1 className="mb-3 text-2xl font-bold text-navy-800">Saisie des notes</h1><p className="rounded bg-amber-50 p-4 text-sm">{user.role === "TEACHER" ? "Aucune matière ne vous est attribuée. Demandez-le à l'administration (fiche de la classe)." : "Aucune matière attribuée aux classes de cette année."}</p></>);
  const [evals, students, apps, locked, rules] = await Promise.all([
    db.evaluation.findMany({ where: { classSubjectId: cs.id, termId: term.id }, include: { grades: true }, orderBy: [{ date: "asc" }, { title: "asc" }] }),
    db.enrollment.findMany({ where: { classroomId: cs.classroomId, status: "ENROLLED", student: { deletedAt: null } }, include: { student: true }, orderBy: { student: { lastName: "asc" } } }),
    db.subjectAppreciation.findMany({ where: { classSubjectId: cs.id, termId: term.id } }),
    db.gradeLock.findUnique({ where: { classroomId_termId: { classroomId: cs.classroomId, termId: term.id } } }),
    loadRules(),
  ]);
  const entry = canEnter(user, cs) && can(user.role, "grades", "update"), editable = entry && !locked;
  const initial: Record<string, string> = {};
  for (const e of evals) for (const g of e.grades) initial[`${e.id}|${g.enrollmentId}`] = g.absent ? "A" : g.score === null ? "" : String(Number(g.score));
  const total = evals.length * students.length, filled = Object.keys(initial).length;
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Saisie des notes</h1>
      <p className="mb-3 text-sm text-slate-500">{cs.classroom.name} · {cs.subject.name} · coefficient {cs.coef} · Trimestre {term.number}</p>
      {header}<Err msg={sp.error} />
      {locked && <p className="mb-3 rounded bg-amber-50 p-3 text-sm">Trimestre verrouillé pour cette classe : consultation seule.</p>}
      {!entry && !locked && <p className="mb-3 rounded bg-slate-100 p-3 text-sm">Consultation seule : la saisie est réservée à l’enseignant de la matière.</p>}
      <p className="mb-3 text-sm">Progression : <b>{filled} / {total}</b> notes saisies {total ? `(${Math.round(filled / total * 100)} %)` : ""}</p>
      <GradeGrid key={`${cs.id}-${term.id}-${evals.map((e) => e.id + e.validatedAt).join()}`} classSubjectId={cs.id} termId={term.id} rules={rules} readOnly={!editable}
        evals={evals.map((e) => ({ id: e.id, title: e.title, coef: e.coef, max: e.maxScore, validated: !!e.validatedAt }))}
        rows={students.map((s) => ({ enrollmentId: s.id, matricule: s.student.matricule, name: `${s.student.lastName} ${s.student.firstName}` }))}
        initial={initial} appreciations={Object.fromEntries(apps.map((a) => [a.enrollmentId, a.text]))} />
      <h2 className="mb-2 mt-8 font-semibold">Évaluations</h2>
      <div className="mb-4 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Intitulé</th><th>Type</th><th>Date</th><th>Coef.</th><th>Barème</th><th>État</th><th></th></tr></thead><tbody>
        {evals.map((e) => (<tr key={e.id} className="border-t align-top"><td className="p-3">{e.title}</td><td>{KIND[e.kind]}</td><td>{e.date ? e.date.toLocaleDateString("fr-FR") : "—"}</td><td>{e.coef}</td><td>/{e.maxScore}</td><td>{e.validatedAt ? "Validée" : e.validatedOnce ? "Déverrouillée (modifications tracées)" : "Brouillon"}</td>
          <td className="space-y-1 p-2">
            {editable && !e.validatedAt && (<form action={validateEvaluation}><input type="hidden" name="id" value={e.id} /><ConfirmButton message="Valider définitivement cette évaluation ? Les notes seront verrouillées ; seule une personne autorisée pourra les déverrouiller, avec un motif tracé." className="rounded bg-navy-700 px-2 py-1 text-white">Valider définitivement</ConfirmButton></form>)}
            {editable && !e.validatedAt && !e.validatedOnce && (<form action={deleteEvaluation}><input type="hidden" name="id" value={e.id} /><button className="rounded border border-red-300 px-2 py-1 text-red-700">Supprimer</button></form>)}
            {e.validatedAt && can(user.role, "grades", "validate") && !locked && (<form action={unlockEvaluation} className="flex gap-1"><input type="hidden" name="id" value={e.id} /><input name="reason" required minLength={5} placeholder="Motif du déverrouillage" className="rounded border p-1" /><button className="rounded border px-2 py-1">Déverrouiller</button></form>)}
          </td></tr>))}
        {!evals.length && <tr><td colSpan={7} className="p-4 text-slate-500">Aucune évaluation : créez la première ci-dessous.</td></tr>}</tbody></table></div>
      {editable && (
        <form action={createEvaluation} className="grid max-w-3xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-3"><input type="hidden" name="classSubjectId" value={cs.id} /><input type="hidden" name="termId" value={term.id} /><h3 className="font-semibold sm:col-span-3">Nouvelle évaluation</h3>
          <label className="text-sm">Type<select name="kind" className={c}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Intitulé<input name="title" required placeholder="Devoir surveillé 1" className={c} /></label>
          <label className="text-sm">Date<input name="date" type="date" className={c} /></label>
          <label className="text-sm">Coefficient<input name="coef" type="number" step="0.5" min="0.5" defaultValue="1" required className={c} /></label>
          <label className="text-sm">Barème (note maximale)<input name="max" type="number" min="1" max="100" defaultValue="20" required className={c} /></label>
          <div className="sm:col-span-3"><button className="rounded bg-navy-700 px-4 py-2 text-white">Créer l’évaluation</button></div></form>)}
      {editable && !!evals.filter((e) => !e.validatedAt).length && (
        <details className="mt-4 max-w-3xl text-sm"><summary className="cursor-pointer underline">Modifier une évaluation non validée</summary>
          {evals.filter((e) => !e.validatedAt).map((e) => (
            <form key={e.id} action={updateEvaluation} className="mt-2 grid gap-2 rounded border bg-white p-3 sm:grid-cols-6"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="classSubjectId" value={cs.id} /><input type="hidden" name="termId" value={term.id} />
              <select name="kind" defaultValue={e.kind} className={c}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><input name="title" defaultValue={e.title} required className={c} />
              <input name="date" type="date" defaultValue={e.date?.toISOString().slice(0, 10)} className={c} /><input name="coef" type="number" step="0.5" min="0.5" defaultValue={e.coef} className={c} /><input name="max" type="number" min="1" max="100" defaultValue={e.maxScore} className={c} /><button className="rounded border px-2">Enregistrer</button></form>))}</details>)}
    </>
  );
}
