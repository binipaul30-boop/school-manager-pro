import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import Err from "@/components/Err";
import { createSubject, removeClassSubject, saveClassSubject, setHeadTeacher, transferStudent } from "../actions";

export default async function ClassDetail(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await authorize("classes", "read");
  const c = await db.classroom.findUnique({ where: { id: params.id }, include: { year: true, level: true, room: true, headTeacher: true, subjects: { include: { subject: true, teacher: true }, orderBy: { subject: { name: "asc" } } } } });
  if (!c) notFound();
  const [students, teachers, subjects, sameLevel] = await Promise.all([
    db.enrollment.findMany({ where: { classroomId: c.id, status: { in: ["ENROLLED", "PENDING"] }, student: { deletedAt: null } }, include: { student: true }, orderBy: { student: { lastName: "asc" } } }),
    db.teacher.findMany({ where: { status: "ACTIVE" }, orderBy: { lastName: "asc" } }), db.subject.findMany({ orderBy: { name: "asc" } }),
    db.classroom.findMany({ where: { yearId: c.yearId, levelId: c.levelId, id: { not: c.id } }, orderBy: { name: "asc" } }),
  ]);
  const girls = students.filter((s) => s.student.sex === "F").length, edit = can(user.role, "classes", "update");
  const inp = "rounded border p-1.5 text-sm";
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Classe {c.name}</h1>
      <p className="mb-4 text-sm text-slate-500">{c.level.code} · année {c.year.label} · salle {c.room?.code ?? "non attribuée"}</p>
      <Err msg={searchParams.error} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Effectif", `${students.length} / ${c.capacity}`], ["Filles", girls], ["Garçons", students.length - girls], ["Places libres", Math.max(0, c.capacity - students.length)]].map(([l, v]) => (<div key={String(l)} className="rounded-lg border bg-white p-3"><div className="text-xl font-bold text-navy-700">{v}</div><div className="text-xs text-slate-500">{l}</div></div>))}
      </div>
      {edit && (<form action={setHeadTeacher} className="mb-5 flex flex-wrap items-center gap-2 text-sm"><input type="hidden" name="classroomId" value={c.id} /><label>Professeur principal</label>
        <select name="headTeacherId" defaultValue={c.headTeacherId ?? ""} className={inp}><option value="">—</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select><button className="rounded border px-3 py-1.5">Enregistrer</button></form>)}
      <h2 className="mb-2 font-semibold">Matières, coefficients et enseignants</h2>
      <div className="mb-3 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Matière</th><th>Enseignant</th><th>Coef.</th><th>Heures / sem.</th><th></th></tr></thead><tbody>
        {c.subjects.map((s) => (<tr key={s.id} className="border-t"><td className="p-3">{s.subject.name}</td>
          {edit ? (<td colSpan={4} className="p-2"><form action={saveClassSubject} className="flex flex-wrap items-center gap-2"><input type="hidden" name="classroomId" value={c.id} /><input type="hidden" name="subjectId" value={s.subjectId} />
            <select name="teacherId" defaultValue={s.teacherId ?? ""} className={inp}><option value="">Non attribué</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select>
            <input name="coef" type="number" min="1" max="10" defaultValue={s.coef} className={inp + " w-16"} /><input name="weeklyHours" type="number" min="1" max="20" defaultValue={s.weeklyHours} className={inp + " w-16"} /><button className="rounded border px-2 py-1">Enregistrer</button>
            <button formAction={removeClassSubject} name="id" value={s.id} className="rounded border border-red-300 px-2 py-1 text-red-700">Retirer</button></form></td>)
            : (<><td>{s.teacher ? `${s.teacher.lastName} ${s.teacher.firstName}` : "—"}</td><td>{s.coef}</td><td>{s.weeklyHours}</td><td /></>)}</tr>))}
        {!c.subjects.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucune matière attribuée.</td></tr>}</tbody></table></div>
      {edit && (<div className="mb-6 flex flex-wrap gap-4">
        <form action={saveClassSubject} className="flex flex-wrap items-end gap-2 rounded-lg border bg-white p-3 text-sm"><input type="hidden" name="classroomId" value={c.id} />
          <label>Matière<select name="subjectId" required defaultValue="" className={inp + " block"}><option value="" disabled>Choisir</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Enseignant<select name="teacherId" defaultValue="" className={inp + " block"}><option value="">—</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select></label>
          <label>Coef.<input name="coef" type="number" min="1" max="10" defaultValue="1" className={inp + " block w-16"} /></label><label>Heures<input name="weeklyHours" type="number" min="1" max="20" defaultValue="3" className={inp + " block w-16"} /></label>
          <button className="rounded bg-navy-700 px-3 py-1.5 text-white">Ajouter</button></form>
        {can(user.role, "classes", "create") && (<form action={createSubject} className="flex items-end gap-2 rounded-lg border bg-white p-3 text-sm"><input type="hidden" name="classroomId" value={c.id} /><label>Nouvelle matière<input name="name" className={inp + " block"} /></label><button className="rounded border px-3 py-1.5">Créer</button></form>)}</div>)}
      <h2 className="mb-2 font-semibold">Élèves</h2>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Matricule</th><th>Nom et prénoms</th><th>Sexe</th><th>Statut</th><th></th></tr></thead><tbody>
        {students.map((e) => (<tr key={e.id} className="border-t"><td className="p-3">{e.student.matricule}</td><td>{e.student.lastName} {e.student.firstName}</td><td>{e.student.sex}</td><td>{e.status === "PENDING" ? "En attente" : "Inscrit"}</td>
          <td className="p-2">{edit && !!sameLevel.length && (<form action={transferStudent} className="flex gap-1"><input type="hidden" name="enrollmentId" value={e.id} /><input type="hidden" name="fromClassroomId" value={c.id} />
            <select name="toClassroomId" defaultValue="" className={inp}><option value="">Transférer vers…</option>{sameLevel.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select><button className="rounded border px-2">OK</button></form>)}</td></tr>))}
        {!students.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucun élève dans cette classe.</td></tr>}</tbody></table></div>
    </>
  );
}
