import Link from "next/link";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDays } from "@/lib/scheduleData";
import { DAY_NAME, findConflicts, volumeReport } from "@/lib/timetable";

export default async function Checks() {
  await authorize("schedule", "update");
  const year = await db.academicYear.findFirst({ where: { current: true } });
  if (!year) return <p className="rounded bg-amber-50 p-4">Aucune année scolaire courante.</p>;
  const [lessons, css, slots, days, rooms, teachers, counts] = await Promise.all([db.lesson.findMany({ where: { yearId: year.id } }), db.classSubject.findMany({ where: { classroom: { yearId: year.id } }, include: { classroom: true, subject: true, teacher: true } }), db.timeSlot.findMany(), getDays(), db.room.findMany(), db.teacher.findMany(),
    db.enrollment.groupBy({ by: ["classroomId"], where: { yearId: year.id, status: { in: ["ENROLLED", "PENDING"] } }, _count: true })]);
  const L = lessons.map((l) => ({ id: l.id, classroomId: l.classroomId, teacherId: l.teacherId, roomId: l.roomId, classSubjectId: l.classSubjectId, day: l.day, slotId: l.slotId }));
  const csById = new Map(css.map((c) => [c.id, c])), slot = new Map(slots.map((s) => [s.id, s])), room = new Map(rooms.map((r) => [r.id, r])), teacher = new Map(teachers.map((t) => [t.id, t])), n = new Map(counts.map((c) => [c.classroomId, c._count]));
  const when = (l: { day: number; slotId: string }) => `${DAY_NAME[l.day]} ${slot.get(l.slotId)?.label ?? ""}`;
  const conflicts = findConflicts(L), vol = volumeReport(css.map((c) => ({ id: c.id, classroomId: c.classroomId, teacherId: c.teacherId, weeklyHours: c.weeklyHours })), L).filter((v) => v.status !== "OK");
  const noRoom = lessons.filter((l) => !l.roomId), small = lessons.filter((l) => l.roomId && (room.get(l.roomId)?.capacity ?? 999) < (n.get(l.classroomId) ?? 0)), unusable = lessons.filter((l) => l.roomId && room.get(l.roomId)?.status !== "AVAILABLE");
  const stale = lessons.filter((l) => (csById.get(l.classSubjectId)?.teacherId ?? null) !== l.teacherId), offDays = lessons.filter((l) => !days.includes(l.day) || slot.get(l.slotId)?.kind !== "COURSE");
  const load = new Map<string, number>(); for (const l of lessons) if (l.teacherId) load.set(l.teacherId, (load.get(l.teacherId) ?? 0) + 1);
  const Sec = ({ t, items, ok }: { t: string; items: React.ReactNode[]; ok: string }) => (<section className="mb-5"><h2 className="mb-1 font-semibold">{t} <span className={items.length ? "text-red-700" : "text-green-700"}>({items.length})</span></h2>{items.length ? <ul className="list-disc space-y-0.5 rounded-lg border bg-white p-3 pl-7 text-sm">{items.slice(0, 50).map((x, i) => <li key={i}>{x}</li>)}{items.length > 50 && <li>… et {items.length - 50} autres</li>}</ul> : <p className="text-sm text-green-700">{ok}</p>}</section>);
  const name = (l: { classSubjectId: string }) => { const c = csById.get(l.classSubjectId); return c ? `${c.classroom.name} · ${c.subject.name}` : "?"; };
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/emploi-du-temps" className="underline">← Emploi du temps</Link></p>
      <h1 className="mb-1 text-2xl font-bold text-navy-800">Contrôles de l’emploi du temps</h1><p className="mb-4 text-sm text-slate-500">Année {year.label} · {lessons.length} séance(s). La base interdit les doubles réservations ; ces contrôles repèrent aussi ce qui a pu changer après coup.</p>
      <Sec t="Conflits (classe, enseignant, salle)" ok="Aucun conflit." items={conflicts.map((c) => `${{ class: "Classe", teacher: "Enseignant", room: "Salle" }[c.kind]} ${c.kind === "class" ? csById.get(c.lessons[0].classSubjectId)?.classroom.name : c.kind === "teacher" ? teacher.get(c.ref)?.lastName : room.get(c.ref)?.code} réservé ${c.lessons.length} fois : ${when(c)}`)} />
      <Sec t="Volumes horaires non conformes" ok="Toutes les matières ont leur volume horaire exact." items={vol.map((v) => { const c = csById.get(v.classSubjectId)!; return `${c.classroom.name} · ${c.subject.name} : ${v.planned} h planifiées sur ${v.required} h (${v.status === "MISSING" ? "manque " + -v.delta : "dépassement de " + v.delta} h)`; })} />
      <Sec t="Séances dont l’enseignant a changé" ok="Les enseignants des séances correspondent à ceux des matières." items={stale.map((l) => `${name(l)} : ${when(l)}`)} />
      <Sec t="Séances hors des jours ou créneaux de cours" ok="Toutes les séances sont sur un jour et un créneau de cours." items={offDays.map((l) => `${name(l)} : ${when(l)}`)} />
      <Sec t="Salles indisponibles utilisées" ok="Aucune salle indisponible n’est utilisée." items={unusable.map((l) => `${name(l)} : salle ${room.get(l.roomId!)?.code} (${when(l)})`)} />
      <Sec t="Salles trop petites pour la classe" ok="Toutes les salles ont la capacité nécessaire." items={[...new Set(small.map((l) => `${csById.get(l.classSubjectId)?.classroom.name} : salle ${room.get(l.roomId!)?.code} (${room.get(l.roomId!)?.capacity} places pour ${n.get(l.classroomId)} élèves)`))]} />
      <Sec t="Séances sans salle" ok="Toutes les séances ont une salle." items={noRoom.map((l) => `${name(l)} : ${when(l)}`)} />
      <h2 className="mb-1 mt-2 font-semibold">Charge hebdomadaire des enseignants</h2>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full text-sm"><tbody>{[...load].sort((a, b) => b[1] - a[1]).map(([id, h]) => (<tr key={id} className="border-t first:border-0"><td className="p-2">{teacher.get(id)?.lastName} {teacher.get(id)?.firstName}</td><td>{h} h / semaine</td></tr>))}{!load.size && <tr><td className="p-3 text-slate-500">Aucune séance.</td></tr>}</tbody></table></div>
    </>
  );
}
