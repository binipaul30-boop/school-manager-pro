import Link from "next/link";
import { notFound } from "next/navigation";
import { authorize } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { KIND_LABEL, STATUS_LABEL, displayStatus } from "@/lib/exams";
import { canManageExam, canViewDocs, examWhere } from "@/lib/examAccess";
import Err from "@/components/Err";
import UploadBox from "@/components/UploadBox";
import ConfirmButton from "@/components/ConfirmButton";
import { deleteDocument, deleteExam, examTransition, updateExam } from "../actions";

const c = "mt-1 w-full rounded border p-2 text-sm";
const sz = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + " Mo" : Math.ceil(n / 1024) + " Ko");
const Act = ({ id, act, label, danger }: { id: string; act: string; label: string; danger?: boolean }) => (
  <form action={examTransition}><input type="hidden" name="id" value={id} /><input type="hidden" name="act" value={act} /><button className={`rounded border px-3 py-2 text-sm ${danger ? "border-red-300 text-red-700" : ""}`}>{label}</button></form>);

export default async function ExamPage(
  props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await authorize("exams", "read");
  const e = await db.exam.findFirst({ where: { id: params.id, AND: [await examWhere(user)] }, include: { classroom: true, subject: true, room: true, teacher: true, term: true, year: true, documents: { orderBy: { uploadedAt: "asc" } } } });
  if (!e) notFound();
  const [manage, view, teachers, spaces, cs] = await Promise.all([
    canManageExam(user, e), canViewDocs(user, e), db.teacher.findMany({ where: { status: "ACTIVE" }, orderBy: { lastName: "asc" } }), db.room.findMany({ orderBy: { code: "asc" } }),
    db.classSubject.findUnique({ where: { classroomId_subjectId: { classroomId: e.classroomId, subjectId: e.subjectId } } }),
  ]);
  const validator = can(user.role, "examDocs", "validate"), st = displayStatus(e), editable = manage && !e.archivedAt && (e.status !== "VALIDATED" || validator);
  const log = validator ? await db.auditLog.findMany({ where: { entity: "Exam", entityId: e.id, action: { in: ["IMPORT_DOC", "VIEW_DOC", "DOWNLOAD_DOC", "DELETE_DOC", "EXAM_VALIDATE", "EXAM_PUBLISH", "REJECT_SUBJECT"] } }, orderBy: { createdAt: "desc" }, take: 30, include: { user: { select: { name: true } } } }) : [];
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/examens" className="underline">← Calendrier</Link></p>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">{e.title}</h1>
      <p className="mb-3 text-sm text-slate-500">{KIND_LABEL[e.kind]} · {e.classroom.name} · {e.subject.name} · {e.term.number === 1 ? "1er" : e.term.number + "e"} trimestre {e.year.label}</p>
      <Err msg={searchParams.error} />
      <div className="mb-4 grid max-w-3xl grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[["Date", `${e.date.toLocaleDateString("fr-FR")}${e.startTime ? " · " + e.startTime : ""}`], ["Durée", `${e.durationMin} min`], ["Barème / coef.", `/${e.maxScore} · ${e.coef}`], ["Salle", e.room?.code ?? "—"], ["Responsable", e.teacher ? `${e.teacher.lastName} ${e.teacher.firstName}` : "—"], ["Statut", STATUS_LABEL[st]], ["Publication", e.publishedAt ? e.publishedAt.toLocaleString("fr-FR") : "Non publié"]].map(([l, v]) => (
          <div key={l} className="rounded-lg border bg-white p-3"><div className="text-xs text-slate-500">{l}</div><div className="font-medium">{v}</div></div>))}
      </div>
      {cs && can(user.role, "grades", "read") && <p className="mb-4 text-sm"><Link className="underline" href={`/notes?cs=${cs.id}&term=${e.termId}`}>Saisir les résultats de cette épreuve →</Link> <span className="text-slate-500">(évaluation « {e.title} » créée automatiquement)</span></p>}

      {view && (<>
        <h2 className="mb-2 font-semibold">Sujets</h2>
        <div className="mb-3 max-w-3xl overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>
          {e.documents.map((d) => (<tr key={d.id} className="border-t first:border-0"><td className="p-3"><span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold">{d.ext.toUpperCase()}</span>{d.name} <span className="text-xs text-slate-500">({sz(d.size)} · importé le {d.uploadedAt.toLocaleDateString("fr-FR")})</span></td>
            <td className="space-x-2 whitespace-nowrap p-2"><a className="underline" target="_blank" rel="noopener" href={`/api/exams/documents/${d.id}`}>Ouvrir</a><a className="underline" href={`/api/exams/documents/${d.id}?dl=1`}>Télécharger</a>
              {manage && <form action={deleteDocument} className="inline"><input type="hidden" name="id" value={d.id} /><ConfirmButton message="Supprimer ce fichier ?" className="text-red-700 underline">Supprimer</ConfirmButton></form>}</td></tr>))}
          {!e.documents.length && <tr><td className="p-4 text-slate-500">Aucun fichier importé.</td></tr>}</tbody></table></div>
        {editable && can(user.role, "examDocs", "create") && <div className="mb-5 max-w-3xl"><UploadBox examId={e.id} /></div>}
      </>)}

      {!view && (user.role === "PARENT" || user.role === "STUDENT") && <p className="mb-4 rounded bg-slate-100 p-3 text-sm">Le sujet n’est pas encore publié.</p>}

      <div className="mb-5 flex max-w-3xl flex-wrap items-start gap-2">
        {manage && e.status === "IMPORTED" && <Act id={e.id} act="submit" label="Soumettre pour validation" />}
        {validator && e.status === "PENDING" && <Act id={e.id} act="validate" label="Valider le sujet" />}
        {validator && e.status === "PENDING" && (<form action={examTransition} className="flex gap-1"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="act" value="reject" /><input name="reason" required minLength={5} placeholder="Motif du rejet" className="rounded border p-2 text-sm" /><button className="rounded border px-3 py-2 text-sm">Rejeter</button></form>)}
        {validator && e.status === "VALIDATED" && !e.publishedAt && (<form action={examTransition} className="flex gap-1"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="act" value="publish" /><input name="publishAt" type="datetime-local" className="rounded border p-2 text-sm" title="Vide = maintenant" /><button className="rounded bg-navy-700 px-3 py-2 text-sm text-white">Publier aux élèves et parents</button></form>)}
        {validator && e.publishedAt && <Act id={e.id} act="unpublish" label="Retirer la publication" />}
        {validator && !e.archivedAt && <Act id={e.id} act="archive" label="Archiver" />}
        {validator && e.archivedAt && <Act id={e.id} act="restore" label="Restaurer" />}
        {can(user.role, "exams", "delete") && !e.validatedAt && (<form action={deleteExam}><input type="hidden" name="id" value={e.id} /><ConfirmButton message="Supprimer cette épreuve, ses fichiers et son évaluation vide ?" className="rounded border border-red-300 px-3 py-2 text-sm text-red-700">Supprimer l’épreuve</ConfirmButton></form>)}
      </div>

      {editable && (
        <details className="mb-5 max-w-3xl"><summary className="cursor-pointer text-sm underline">Modifier l’épreuve</summary>
          <form action={updateExam} className="mt-2 grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-3"><input type="hidden" name="id" value={e.id} />
            <label className="text-sm">Intitulé<input name="title" defaultValue={e.title} required className={c} /></label><label className="text-sm">Date<input name="date" type="date" defaultValue={e.date.toISOString().slice(0, 10)} required className={c} /></label>
            <label className="text-sm">Heure<input name="startTime" type="time" defaultValue={e.startTime ?? ""} className={c} /></label><label className="text-sm">Durée (min)<input name="durationMin" type="number" min="15" max="480" defaultValue={e.durationMin} required className={c} /></label>
            <label className="text-sm">Barème<input name="maxScore" type="number" min="1" max="100" defaultValue={e.maxScore} required className={c} /></label><label className="text-sm">Coefficient<input name="coef" type="number" step="0.5" min="0.5" defaultValue={e.coef} required className={c} /></label>
            <label className="text-sm">Salle<select name="roomId" defaultValue={e.roomId ?? ""} className={c}><option value="">—</option>{spaces.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</select></label>
            <label className="text-sm sm:col-span-2">Enseignant responsable<select name="teacherId" defaultValue={e.teacherId ?? ""} className={c}><option value="">—</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.lastName} {t.firstName}</option>)}</select></label>
            <div className="sm:col-span-3"><button className="rounded bg-navy-700 px-4 py-2 text-white">Enregistrer</button></div></form></details>)}

      {validator && (<><h2 className="mb-2 font-semibold">Journal des accès au sujet</h2>
        <div className="max-w-3xl overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>
          {log.map((l) => (<tr key={l.id} className="border-t first:border-0"><td className="whitespace-nowrap p-2">{l.createdAt.toLocaleString("fr-FR")}</td><td>{l.user?.name ?? "—"}</td><td>{l.action}</td></tr>))}
          {!log.length && <tr><td className="p-3 text-slate-500">Aucun accès enregistré.</td></tr>}</tbody></table></div></>)}
    </>
  );
}
