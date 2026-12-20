import Link from "next/link";
import { authorize, enrollmentScope } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getDays } from "@/lib/scheduleData";
import TimetableGrid, { type GridCell } from "@/components/TimetableGrid";
import PrintButton from "@/components/PrintButton";

type SP = { view?: string; id?: string };
export default async function Timetable(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const user = await authorize("schedule", "read");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const family = user.role === "PARENT" || user.role === "STUDENT";
  const [slots, days, rooms, teachers] = await Promise.all([db.timeSlot.findMany({ orderBy: { position: "asc" } }), getDays(), db.room.findMany({ orderBy: { code: "asc" } }), db.teacher.findMany({ where: { status: "ACTIVE" }, orderBy: { lastName: "asc" } })]);
  const mine = family ? [...new Set((await db.enrollment.findMany({ where: { yearId: year.id, ...enrollmentScope(user) }, select: { classroomId: true } })).map((e) => e.classroomId))] : null;
  const classrooms = await db.classroom.findMany({ where: { yearId: year.id, ...(mine ? { id: { in: mine } } : {}) }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] });
  const view = family ? "class" : sp.view === "teacher" || sp.view === "room" ? sp.view : user.role === "TEACHER" && user.teacherId && !sp.view ? "teacher" : "class";
  const wanted = sp.id ?? (view === "teacher" ? (user.role === "TEACHER" ? user.teacherId ?? "" : teachers[0]?.id) : view === "room" ? rooms[0]?.id : classrooms[0]?.id) ?? "";
  // Parents et élèves : jamais d'autre classe que la leur, même en modifiant l'adresse de la page.
  const id = mine && !mine.includes(wanted) ? mine[0] ?? "" : wanted;
  const where = view === "class" ? { classroomId: id } : view === "teacher" ? { teacherId: id } : { roomId: id };
  const lessons = id ? await db.lesson.findMany({ where: { yearId: year.id, ...where }, include: { classSubject: { include: { subject: true, classroom: true, teacher: true } } } }) : [];
  const code = new Map(rooms.map((r) => [r.id, r.code])), cells: Record<string, GridCell[]> = {};
  for (const l of lessons) {
    const cs = l.classSubject, t = cs.teacher ? cs.teacher.lastName : "", room = l.roomId ? `Salle ${code.get(l.roomId)}` : "";
    (cells[`${l.day}|${l.slotId}`] ??= []).push({ id: l.id, lines: view === "class" ? [cs.subject.name, t, room] : view === "teacher" ? [cs.classroom.name, cs.subject.name, room] : [cs.classroom.name, cs.subject.name, t] });
  }
  const title = view === "class" ? classrooms.find((c) => c.id === id)?.name : view === "teacher" ? teachers.find((t) => t.id === id) && `${teachers.find((t) => t.id === id)!.lastName} ${teachers.find((t) => t.id === id)!.firstName}` : rooms.find((r) => r.id === id)?.code;
  const opt = view === "class" ? classrooms.map((c) => [c.id, c.name]) : view === "teacher" ? teachers.map((t) => [t.id, `${t.lastName} ${t.firstName}`]) : rooms.map((r) => [r.id, r.code]);
  const nav = (v: string, l: string) => <Link key={v} href={`/emploi-du-temps?view=${v}`} className={`rounded px-3 py-1.5 ${view === v ? "bg-navy-700 text-white" : "border"}`}>{l}</Link>;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden"><h1 className="text-2xl font-bold text-navy-800">Emploi du temps</h1>
        <div className="flex flex-wrap gap-2 text-sm">{can(user.role, "schedule", "create") && <Link href="/emploi-du-temps/edition" className="rounded bg-navy-700 px-3 py-1.5 text-white">Modifier</Link>}{can(user.role, "schedule", "create") && <Link href="/emploi-du-temps/generer" className="rounded border px-3 py-1.5">Générer</Link>}{can(user.role, "schedule", "update") && <><Link href="/emploi-du-temps/controles" className="rounded border px-3 py-1.5">Contrôles</Link><Link href="/emploi-du-temps/creneaux" className="rounded border px-3 py-1.5">Créneaux et jours</Link></>}{can(user.role, "schedule", "export") && <a href="/api/emploi-du-temps/export" className="rounded border px-3 py-1.5">Exporter (CSV)</a>}{can(user.role, "schedule", "print") && <PrintButton label="Imprimer / PDF" />}</div></div>
      {!family && <div className="mb-3 flex flex-wrap gap-2 text-sm print:hidden">{nav("class", "Par classe")}{nav("teacher", "Par enseignant")}{nav("room", "Par salle")}</div>}
      <form className="mb-3 flex gap-2 text-sm print:hidden"><input type="hidden" name="view" value={view} /><select name="id" defaultValue={id} className="rounded border p-2">{opt.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><button className="rounded border px-3">Afficher</button></form>
      <h2 className="mb-2 font-semibold">{view === "class" ? "Classe" : view === "teacher" ? "Enseignant" : "Salle"} : {title ?? "—"} <span className="text-sm font-normal text-slate-500">· année {year.label} · {lessons.length} séance(s)</span></h2>
      <TimetableGrid slots={slots} days={days} cells={cells} />
    </>
  );
}
