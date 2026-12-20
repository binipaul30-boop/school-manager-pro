import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { KIND_LABEL, STATUS_LABEL, displayStatus } from "@/lib/exams";
import { examWhere } from "@/lib/examAccess";
import Err from "@/components/Err";
import { createExam } from "./actions";

const c = "mt-1 w-full rounded border p-2 text-sm";
type SP = { term?: string; classroom?: string; subject?: string; status?: string; q?: string; error?: string };
export default async function Exams(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const user = await authorize("exams", "read");
  const year = await db.academicYear.findFirst({ where: { current: true }, include: { terms: { orderBy: { number: "asc" } } } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const scope = await examWhere(user);
  const where: Prisma.ExamWhereInput = { AND: [{ yearId: year.id }, scope, ...(sp.term ? [{ termId: sp.term }] : []), ...(sp.classroom ? [{ classroomId: sp.classroom }] : []), ...(sp.subject ? [{ subjectId: sp.subject }] : []), ...(sp.status && sp.status !== "DONE" ? [{ status: sp.status as "VALIDATED" }] : []), ...(sp.q ? [{ title: { contains: sp.q, mode: "insensitive" as const } }] : [])] };
  const mineCs = user.role === "TEACHER" ? { teacherId: user.teacherId ?? "none" } : {};
  const [exams, rooms, teachers, subjects, cs, spaces] = await Promise.all([
    db.exam.findMany({ where, orderBy: [{ date: "asc" }, { startTime: "asc" }], include: { classroom: true, subject: true, room: true, teacher: true, documents: { select: { ext: true } } }, take: 300 }),
    db.classroom.findMany({ where: { yearId: year.id }, orderBy: { name: "asc" } }), db.teacher.findMany({ where: { status: "ACTIVE" }, orderBy: { lastName: "asc" } }), db.subject.findMany({ orderBy: { name: "asc" } }),
    can(user.role, "exams", "create") ? db.classSubject.findMany({ where: { classroom: { yearId: year.id }, ...mineCs }, include: { classroom: true, subject: true }, orderBy: [{ classroom: { name: "asc" } }, { subject: { name: "asc" } }] }) : Promise.resolve([]),
    db.room.findMany({ orderBy: { code: "asc" } }),
  ]);
  const rows = exams.filter((e) => !sp.status || (sp.status === "DONE" ? displayStatus(e) === "DONE" : true));
  const docs = can(user.role, "examDocs", "read"), family = user.role === "PARENT" || user.role === "STUDENT";
  // Les familles ne voient même pas l'existence ou le format d'un sujet avant sa publication.
  const showDocs = (e: { documents: unknown[]; publishedAt: Date | null }) => docs && e.documents.length > 0 && (!family || (!!e.publishedAt && e.publishedAt <= new Date()));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold text-navy-800">Examens et sujets</h1>
        {docs && <Link href="/examens/bibliotheque" className="rounded border px-3 py-2 text-sm">Bibliothèque des sujets</Link>}</div>
      <p className="mb-3 text-sm text-slate-500">Année {year.label} · {rows.length} épreuve(s). Chaque épreuve programmée crée l’évaluation correspondante pour la saisie des notes.</p>
      <Err msg={sp.error} />
      <form className="mb-4 flex flex-wrap gap-2 text-sm"><input name="q" defaultValue={sp.q} placeholder="Intitulé" className="rounded border p-2" />
        <select name="term" defaultValue={sp.term ?? ""} className="rounded border p-2"><option value="">Toutes les périodes</option>{year.terms.map((t) => <option key={t.id} value={t.id}>Trimestre {t.number}</option>)}</select>
        <select name="classroom" defaultValue={sp.classroom ?? ""} className="rounded border p-2"><option value="">Toutes les classes</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <select name="subject" defaultValue={sp.subject ?? ""} className="rounded border p-2"><option value="">Toutes les matières</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className="rounded border p-2"><option value="">Tous les statuts</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="rounded border px-3">Filtrer</button></form>
      <div className="mb-6 overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Examen</th><th>Classe</th><th>Matière</th><th>Date</th><th>Durée</th><th>Salle</th><th>Responsable</th><th>Sujet</th><th>Statut</th></tr></thead><tbody>
        {rows.map((e) => { const st = displayStatus(e); return (<tr key={e.id} className="border-t"><td className="p-3"><Link className="text-navy-700 underline" href={`/examens/${e.id}`}>{e.title}</Link><div className="text-xs text-slate-500">{KIND_LABEL[e.kind]}</div></td><td>{e.classroom.name}</td><td>{e.subject.name}</td>
          <td className="whitespace-nowrap">{e.date.toLocaleDateString("fr-FR")}{e.startTime ? ` · ${e.startTime}` : ""}</td><td>{Math.floor(e.durationMin / 60)} h{e.durationMin % 60 ? String(e.durationMin % 60).padStart(2, "0") : ""}</td><td>{e.room?.code ?? "—"}</td><td>{e.teacher ? `${e.teacher.lastName} ${e.teacher.firstName}` : "—"}</td>
          <td>{showDocs(e) ? [...new Set(e.documents.map((d) => d.ext.toUpperCase()))].join(", ") : "—"}</td><td>{STATUS_LABEL[st]}</td></tr>); })}
        {!rows.length && <tr><td colSpan={9} className="p-4 text-slate-500">Aucune épreuve.</td></tr>}</tbody></table></div>
      {can(user.role, "exams", "create") && (
        <form action={createExam} className="grid max-w-4xl gap-3 rounded-lg border bg-white p-4 sm:grid-cols-3"><h2 className="font-semibold sm:col-span-3">Programmer une épreuve</h2>
          <label className="text-sm sm:col-span-2">Classe et matière<select name="cs" required defaultValue="" className={c}><option value="" disabled>Choisir</option>{cs.map((x) => <option key={x.id} value={`${x.classroomId}:${x.subjectId}`}>{x.classroom.name} · {x.subject.name}</option>)}</select></label>
          <label className="text-sm">Période<select name="termId" required className={c}>{year.terms.map((t) => <option key={t.id} value={t.id}>Trimestre {t.number}</option>)}</select></label>
          <label className="text-sm">Intitulé<input name="title" required placeholder="Composition 1" className={c} /></label>
          <label className="text-sm">Type<select name="kind" className={c}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-sm">Date<input name="date" type="date" required className={c} /></label>
          <label className="text-sm">Heure de début<input name="startTime" type="time" className={c} /></label>
          <label className="text-sm">Durée (minutes)<input name="durationMin" type="number" min="15" max="480" defaultValue="120" required className={c} /></label>
          <label className="text-sm">Barème<input name="maxScore" type="number" min="1" max="100" defaultValue="20" required className={c} /></label>
          <label className="text-sm">Coefficient<input name="coef" type="number" step="0.5" min="0.5" defaultValue="1" required className={c} /></label>
          <label className="text-sm">Salle<select name="roomId" defaultValue="" className={c}><option value="">—</option>{spaces.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</select></label>
          <label className="text-sm">Enseignant responsable<select name="teacherId" defaultValue="" className={c}><option value="">Celui de la matière</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select></label>
          <div className="sm:col-span-3"><button className="rounded bg-navy-700 px-4 py-2 text-white">Programmer</button></div></form>)}
    </>
  );
}
