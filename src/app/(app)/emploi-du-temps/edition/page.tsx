import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDays } from "@/lib/scheduleData";
import { DAY_NAME, volumeReport } from "@/lib/timetable";
import Err from "@/components/Err";
import SubmitOnce from "@/components/SubmitOnce";
import ConfirmButton from "@/components/ConfirmButton";
import TimetableGrid, { type GridCell } from "@/components/TimetableGrid";
import { addLesson, clearClass } from "../actions";

const c = "mt-1 w-full rounded border p-2 text-sm", RS: Record<string, string> = { AVAILABLE: "", WORKS: " (travaux)", RESERVED: " (réservée)", OUT_OF_ORDER: " (hors service)" };
export default async function Edit(props: { searchParams: Promise<{ classroom?: string; error?: string }> }) {
  const sp = await props.searchParams;
  await authorize("schedule", "create");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const classrooms = await db.classroom.findMany({ where: { yearId: year.id }, orderBy: [{ level: { rank: "asc" } }, { name: "asc" }] }), room = classrooms.find((x) => x.id === sp.classroom) ?? classrooms[0];
  if (!room) return <p className="rounded bg-amber-50 p-4">Aucune classe cette année.</p>;
  const [slots, days, rooms, css, lessons] = await Promise.all([db.timeSlot.findMany({ orderBy: { position: "asc" } }), getDays(), db.room.findMany({ orderBy: { code: "asc" } }),
    db.classSubject.findMany({ where: { classroomId: room.id }, include: { subject: true, teacher: true }, orderBy: { subject: { name: "asc" } } }), db.lesson.findMany({ where: { yearId: year.id, classroomId: room.id } })]);
  const vol = new Map(volumeReport(css.map((x) => ({ id: x.id, classroomId: x.classroomId, teacherId: x.teacherId, weeklyHours: x.weeklyHours })), lessons).map((v) => [v.classSubjectId, v]));
  const by = new Map(css.map((x) => [x.id, x])), code = new Map(rooms.map((r) => [r.id, r.code])), cells: Record<string, GridCell[]> = {};
  for (const l of lessons) { const cs = by.get(l.classSubjectId)!; (cells[`${l.day}|${l.slotId}`] ??= []).push({ id: l.id, lines: [cs.subject.name, cs.teacher?.lastName ?? "sans enseignant", l.roomId ? `Salle ${code.get(l.roomId)}` : "sans salle"] }); }
  const back = `/emploi-du-temps/edition?classroom=${room.id}`;
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/emploi-du-temps" className="underline">← Emploi du temps</Link></p>
      <h1 className="mb-3 text-2xl font-bold text-navy-800">Modifier l’emploi du temps · {room.name}</h1>
      <form className="mb-3 flex gap-2 text-sm"><select name="classroom" defaultValue={room.id} className="rounded border p-2">{classrooms.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className="rounded border px-3">Afficher</button></form>
      <Err msg={sp.error} />
      <form action={addLesson} className="mb-4 grid gap-3 rounded-lg border bg-white p-4 sm:grid-cols-5"><input type="hidden" name="classroomId" value={room.id} />
        <label className="text-sm sm:col-span-2">Matière<select name="classSubjectId" required defaultValue="" className={c}><option value="" disabled>Choisir</option>{css.map((x) => { const v = vol.get(x.id)!; return <option key={x.id} value={x.id}>{x.subject.name} · {x.teacher ? x.teacher.lastName : "sans enseignant"} ({v.planned}/{v.required})</option>; })}</select></label>
        <label className="text-sm">Jour<select name="day" className={c}>{days.map((d) => <option key={d} value={d}>{DAY_NAME[d]}</option>)}</select></label>
        <label className="text-sm">Créneau<select name="slotId" className={c}>{slots.filter((s) => s.kind === "COURSE").map((s) => <option key={s.id} value={s.id}>{s.label} ({s.startTime})</option>)}</select></label>
        <label className="text-sm">Salle<select name="roomId" defaultValue={room.roomId ?? ""} className={c}><option value="">Sans salle</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.code}{RS[r.status]}</option>)}</select></label>
        <div className="sm:col-span-5"><SubmitOnce className="rounded bg-navy-700 px-4 py-2 text-white">Ajouter la séance</SubmitOnce><span className="ml-3 text-xs text-slate-500">Les doubles réservations (classe, enseignant, salle), les pauses et les dépassements de volume sont refusés avec explication.</span></div></form>
      <TimetableGrid slots={slots} days={days} cells={cells} editable back={back} />
      <h2 className="mb-2 mt-6 font-semibold">Volumes horaires de la classe</h2>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr><th className="p-3">Matière</th><th>Enseignant</th><th>Prévu</th><th>Planifié</th><th>État</th></tr></thead><tbody>
        {css.map((x) => { const v = vol.get(x.id)!; return (<tr key={x.id} className="border-t"><td className="p-3">{x.subject.name}</td><td>{x.teacher ? `${x.teacher.lastName} ${x.teacher.firstName}` : "—"}</td><td>{v.required} h</td><td>{v.planned} h</td><td className={v.status === "OK" ? "text-green-700" : v.status === "MISSING" ? "text-amber-700" : "font-medium text-red-700"}>{v.status === "OK" ? "Complet" : v.status === "MISSING" ? `Il manque ${-v.delta} h` : `Dépassement de ${v.delta} h`}</td></tr>); })}
        {!css.length && <tr><td colSpan={5} className="p-4 text-slate-500">Aucune matière attribuée à cette classe (fiche de la classe).</td></tr>}</tbody></table></div>
      <form action={clearClass} className="mt-4"><input type="hidden" name="classroomId" value={room.id} /><ConfirmButton message={`Supprimer toutes les séances de ${room.name} ?`} className="rounded border border-red-300 px-3 py-2 text-sm text-red-700">Vider l’emploi du temps de cette classe</ConfirmButton></form>
    </>
  );
}
